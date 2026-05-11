import { useState, useCallback, useRef } from 'react'
import { useGitHub } from '../hooks/useGitHub'
import styles from './GitHubManager.module.css'

export default function GitHubManager() {
  const {
    token, saveToken,
    repo, saveRepo,
    branch, saveBranch,
    basePath, saveBasePath,
    getDatePath,
    uploadImage,
    listImages,
  } = useGitHub()

  const [files, setFiles] = useState([])
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [uploadResults, setUploadResults] = useState([])
  const [error, setError] = useState(null)
  const [dragOver, setDragOver] = useState(false)
  const [copiedIdx, setCopiedIdx] = useState(null)
  const [refSelections, setRefSelections] = useState({})
  const fileInputRef = useRef(null)

  const todayStr = () => {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }
  const yesterdayStr = () => {
    const d = new Date()
    d.setDate(d.getDate() - 1)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }

  const [galleryDate, setGalleryDate] = useState(todayStr)
  const [galleryImages, setGalleryImages] = useState([])
  const [isBrowsing, setIsBrowsing] = useState(false)
  const [galleryError, setGalleryError] = useState(null)
  const [galleryCopiedIdx, setGalleryCopiedIdx] = useState(null)

  const handleBrowse = async () => {
    if (!galleryDate) return
    setIsBrowsing(true)
    setGalleryError(null)
    setGalleryImages([])
    try {
      const [y, m, d] = galleryDate.split('-')
      const datePath = getDatePath(new Date(+y, +m - 1, +d))
      const images = await listImages(datePath)
      setGalleryImages(images)
      if (images.length === 0) setGalleryError('该日期没有图片')
    } catch (e) {
      setGalleryError(e.message)
    } finally {
      setIsBrowsing(false)
    }
  }

  const copyGalleryUrl = (url, idx) => {
    navigator.clipboard.writeText(url)
    setGalleryCopiedIdx(idx)
    setTimeout(() => setGalleryCopiedIdx(null), 2000)
  }

  const toggleGalleryRef = (url) => {
    setRefSelections(prev => {
      const next = { ...prev }
      if (next[url]) delete next[url]
      else next[url] = true
      return next
    })
  }

  const handleSelectFiles = async () => {
    if (window.electronAPI && window.electronAPI.selectImages) {
      const result = await window.electronAPI.selectImages()
      if (!result.canceled && result.filePaths.length > 0) {
        setFiles(prev => [...prev, ...result.filePaths.map(f => ({ path: f, name: f.split('\\').pop() }))])
      }
    } else {
      fileInputRef.current?.click()
    }
  }

  const handleFileInputChange = (e) => {
    const selected = Array.from(e.target.files || []).map(f => ({ path: null, name: f.name, file: f }))
    if (selected.length > 0) {
      setFiles(prev => [...prev, ...selected])
    }
    e.target.value = ''
  }

  const handleDrop = useCallback((e) => {
    e.preventDefault()
    setDragOver(false)
    const dropped = Array.from(e.dataTransfer.files || []).map(f => ({ path: null, name: f.name, file: f }))
    if (dropped.length > 0) {
      setFiles(prev => [...prev, ...dropped])
    }
  }, [])

  const handleDragOver = (e) => {
    e.preventDefault()
    setDragOver(true)
  }

  const removeFile = (idx) => {
    setFiles(prev => prev.filter((_, i) => i !== idx))
  }

  const handleUpload = async () => {
    if (!token || files.length === 0) return
    setUploading(true)
    setError(null)
    setProgress(0)
    const results = []
    const datePath = getDatePath()
    const [owner, repoName] = repo.split('/')
    const isElectron = !!window.electronAPI

    for (let i = 0; i < files.length; i++) {
      const f = files[i]
      try {
        let result

        if (f.path && isElectron) {
          const ipcResult = await window.electronAPI.uploadFile({
            filePath: f.path, token, repo, branch, basePath: datePath,
          })
          if (!ipcResult.success) throw new Error(ipcResult.error)
          result = ipcResult.data
        } else if (f.file && isElectron) {
          const base64 = await new Promise((resolve) => {
            const reader = new FileReader()
            reader.onload = () => resolve(reader.result.split(',')[1])
            reader.readAsDataURL(f.file)
          })
          const ipcResult = await window.electronAPI.uploadFileData({
            fileName: f.name, content: base64, token, repo, branch, basePath: datePath,
          })
          if (!ipcResult.success) throw new Error(ipcResult.error)
          result = ipcResult.data
        } else if (f.file) {
          const base64 = await new Promise((resolve) => {
            const reader = new FileReader()
            reader.onload = () => resolve(reader.result.split(',')[1])
            reader.readAsDataURL(f.file)
          })
          const remotePath = `${datePath}/${f.name}`
          const apiRes = await fetch(
            `https://api.github.com/repos/${owner}/${repoName}/contents/${remotePath}`,
            {
              method: 'PUT',
              headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                message: `Upload ${f.name}`,
                content: base64,
                branch,
              }),
            }
          )
          if (!apiRes.ok) {
            const errBody = await apiRes.json().catch(() => ({}))
            throw new Error(errBody.message || `HTTP ${apiRes.status}`)
          }
          const data = await apiRes.json()
          result = {
            fileName: f.name,
            remotePath,
            rawUrl: `https://raw.githubusercontent.com/${owner}/${repoName}/${branch}/${remotePath}`,
            sha: data.content?.sha,
          }
        } else if (f.path) {
          result = await uploadImage(f.path)
        }

        if (result) {
          results.push({ ...result, ok: true, name: f.name })
        }
      } catch (err) {
        results.push({ ok: false, name: f.name, error: err.message })
      }
      setProgress(((i + 1) / files.length) * 100)
    }

    setUploadResults(results)
    setFiles([])
    setUploading(false)
  }

  const copyUrl = (url, idx) => {
    navigator.clipboard.writeText(url)
    setCopiedIdx(idx)
    setTimeout(() => setCopiedIdx(null), 2000)
  }

  const toggleRefSelection = (url) => {
    setRefSelections(prev => {
      const next = { ...prev }
      if (next[url]) {
        delete next[url]
      } else {
        next[url] = true
      }
      return next
    })
  }

  const applyRefsToPrompt = () => {
    const selectedUrls = Object.keys(refSelections).filter(u => refSelections[u])
    if (selectedUrls.length === 0) return
    try {
      const existing = JSON.parse(localStorage.getItem('gpt_image_current_refs') || '[]')
      const merged = [...new Set([...existing, ...selectedUrls])]
      localStorage.setItem('gpt_image_current_refs', JSON.stringify(merged))
      setRefSelections({})
      window.dispatchEvent(new CustomEvent('refsUpdated', { detail: merged }))
      window.dispatchEvent(new CustomEvent('navigateToGenerate'))
    } catch {}
  }

  return (
    <div className={styles.panel}>
      <h2 className={styles.title}>GitHub 图床</h2>
      <p className={styles.subtitle}>上传图片到 GitHub 仓库作为参考图，一键提取外链</p>

      <div className={styles.card}>
        <label className={styles.label}>GitHub Token</label>
        <input
          type="password"
          className={styles.input}
          value={token}
          onChange={(e) => saveToken(e.target.value)}
          placeholder="ghp_xxxxxxxxxxxxxxxxxxxx (需要 repo 权限)"
        />
        <div className={styles.inputRow}>
          <input
            type="text"
            className={styles.halfInput}
            value={repo}
            onChange={(e) => saveRepo(e.target.value)}
            placeholder="仓库 (owner/repo)"
          />
          <input
            type="text"
            className={styles.halfInput}
            value={branch}
            onChange={(e) => saveBranch(e.target.value)}
            placeholder="分支"
          />
        </div>
        <label className={styles.label}>路径模板</label>
        <input
          type="text"
          className={styles.input}
          value={basePath}
          onChange={(e) => saveBasePath(e.target.value)}
          placeholder="留空使用 {YYYY}/{MM}/{DD} 自动日期路径"
        />
        <span className={styles.note}>当前上传路径：{getDatePath()}/文件名</span>
      </div>

      <div
        className={`${styles.dropZone} ${dragOver ? styles.dropZoneActive : ''}`}
        onClick={handleSelectFiles}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={() => setDragOver(false)}
      >
        <div className={styles.dropIcon}>&#x1F4C1;</div>
        <div className={styles.dropText}>点击选择 或 拖拽图片到这里</div>
        <div className={styles.dropHint}>支持 JPG / PNG / WebP / GIF</div>
      </div>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        style={{ display: 'none' }}
        onChange={handleFileInputChange}
      />

      {files.length > 0 && (
        <div className={styles.uploadList}>
          {files.map((f, i) => (
            <div key={i} className={styles.uploadItem}>
              <span className={styles.uploadName}>{f.name}</span>
              <button onClick={() => removeFile(i)} style={{ background: 'none', border: 'none', color: 'var(--text-error)', cursor: 'pointer', fontSize: 16 }}>×</button>
            </div>
          ))}
        </div>
      )}

      <button
        className={styles.uploadBtn}
        onClick={handleUpload}
        disabled={uploading || files.length === 0 || !token}
      >
        {uploading ? `上传中... ${Math.round(progress)}%` : `上传 ${files.length} 个文件`}
      </button>

      {uploading && (
        <div className={styles.progressBar}>
          <div className={styles.progressFill} style={{ width: `${progress}%` }} />
        </div>
      )}

      {error && <div className={styles.error}>{error}</div>}

      {uploadResults.length > 0 && (
        <div className={styles.card}>
          <div className={styles.label}>上传结果 ({uploadResults.filter(r => r.ok).length}/{uploadResults.length} 成功)</div>
          <div className={styles.urlList}>
            {uploadResults.map((r, i) => (
              r.ok ? (
                <div key={i} className={styles.urlItem}>
                  <img className={styles.urlThumb} src={r.rawUrl} alt="" onError={(e) => { e.target.style.display = 'none' }} />
                  <span className={styles.urlText} onClick={() => copyUrl(r.rawUrl, i)} title={r.rawUrl}>
                    {r.rawUrl}
                  </span>
                  <div className={styles.urlActions}>
                    <label className={styles.refSelect}>
                      <input
                        type="checkbox"
                        className={styles.refCheck}
                        checked={!!refSelections[r.rawUrl]}
                        onChange={() => toggleRefSelection(r.rawUrl)}
                      />
                      参考图
                    </label>
                    <button className={styles.actionBtnSecondary} onClick={() => copyUrl(r.rawUrl, i)}>
                      {copiedIdx === i ? '\u2713 已复制' : '复制外链'}
                    </button>
                  </div>
                </div>
              ) : (
                <div key={i} className={styles.uploadItem}>
                  <span className={styles.uploadName}>{r.name}</span>
                  <span className={`${styles.uploadStatus} ${styles.uploadFail}`}>{r.error}</span>
                </div>
              )
            ))}
          </div>
          {Object.values(refSelections).some(v => v) && (
            <button
              className={styles.actionBtn}
              onClick={applyRefsToPrompt}
              style={{ marginTop: 12 }}
            >
              将选中图片添加到当前提示词的参考图列表
            </button>
          )}
        </div>
      )}

      <div className={styles.card}>
        <div className={styles.sectionTitle}>图库浏览</div>
        <p className={styles.sectionHint}>浏览仓库中已上传的图片，支持按日期筛选</p>

        <div className={styles.dateRow}>
          <button
            className={`${styles.dateBtn} ${galleryDate === todayStr() ? styles.dateBtnActive : ''}`}
            onClick={() => setGalleryDate(todayStr())}
          >
            今天
          </button>
          <button
            className={`${styles.dateBtn} ${galleryDate === yesterdayStr() ? styles.dateBtnActive : ''}`}
            onClick={() => setGalleryDate(yesterdayStr())}
          >
            昨天
          </button>
          <input
            type="date"
            className={styles.dateInput}
            value={galleryDate}
            onChange={(e) => setGalleryDate(e.target.value)}
          />
          <button
            className={styles.browseBtn}
            onClick={handleBrowse}
            disabled={isBrowsing || !token}
          >
            {isBrowsing ? '加载中...' : '浏览'}
          </button>
        </div>

        {galleryError && !isBrowsing && (
          <div className={styles.galleryMsg}>{galleryError}</div>
        )}

        {isBrowsing && (
          <div className={styles.galleryLoading}>正在加载图片列表...</div>
        )}

        {galleryImages.length > 0 && (
          <div className={styles.galleryGrid}>
            {galleryImages.map((img, i) => (
              <div key={img.sha || i} className={styles.galleryItem}>
                <div className={styles.galleryImgWrap}>
                  <img
                    className={styles.galleryThumb}
                    src={img.rawUrl}
                    alt={img.name}
                    loading="lazy"
                    onError={(e) => { e.target.style.display = 'none' }}
                  />
                </div>
                <div className={styles.galleryInfo}>
                  <span className={styles.galleryName} title={img.name}>{img.name}</span>
                  <span className={styles.gallerySize}>
                    {img.size > 1024 ? `${(img.size / 1024).toFixed(1)} KB` : `${img.size} B`}
                  </span>
                  <div className={styles.galleryActions}>
                    <label className={styles.refSelect}>
                      <input
                        type="checkbox"
                        className={styles.refCheck}
                        checked={!!refSelections[img.rawUrl]}
                        onChange={() => toggleGalleryRef(img.rawUrl)}
                      />
                      参考图
                    </label>
                    <button
                      className={styles.galleryCopyBtn}
                      onClick={() => copyGalleryUrl(img.rawUrl, i)}
                    >
                      {galleryCopiedIdx === i ? '✓ 已复制' : '复制外链'}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {Object.values(refSelections).some(v => v) && (
          <button
            className={styles.actionBtn}
            onClick={applyRefsToPrompt}
            style={{ marginTop: 12 }}
          >
            将选中图片添加到当前提示词的参考图列表
          </button>
        )}
      </div>
    </div>
  )
}
