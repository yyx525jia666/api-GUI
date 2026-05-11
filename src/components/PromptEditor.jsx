import { useState, useCallback, useEffect } from 'react'
import { useApi } from '../hooks/useApi'
import { useTemplates } from '../hooks/useTemplates'
import ResultViewer from './ResultViewer'
import styles from './PromptEditor.module.css'

const SIZE_OPTIONS = [
  { value: 'auto', label: '自动' },
  { value: '1:1', label: '1:1 方形' },
  { value: '16:9', label: '16:9 宽屏' },
  { value: '9:16', label: '9:16 竖屏' },
  { value: '4:3', label: '4:3 标准' },
  { value: '3:4', label: '3:4 竖幅' },
  { value: '3:2', label: '3:2 摄影' },
  { value: '2:3', label: '2:3 人像' },
  { value: '21:9', label: '21:9 超宽' },
  { value: '9:21', label: '9:21 超高' },
  { value: '2:1', label: '2:1 全景' },
  { value: '1:2', label: '1:2 长幅' },
  { value: '3:1', label: '3:1 超全景' },
  { value: '1:3', label: '1:3 超长幅' },
]

export default function PromptEditor() {
  const { sendRequest, pollResult, cancelPolling, manualQuery } = useApi()
  const { templates, addTemplate } = useTemplates()
  const [prompt, setPrompt] = useState(() => {
    try { return localStorage.getItem('gpt_image_current_prompt') || '' }
    catch { return '' }
  })
  const [size, setSize] = useState(() => {
    try { return localStorage.getItem('gpt_image_current_size') || 'auto' }
    catch { return 'auto' }
  })
  const [refUrls, setRefUrls] = useState(() => {
    try {
      const saved = localStorage.getItem('gpt_image_current_refs')
      return saved ? JSON.parse(saved) : []
    } catch { return [] }
  })
  const [urlInput, setUrlInput] = useState('')
  const [showPreview, setShowPreview] = useState(false)
  const [isGenerating, setIsGenerating] = useState(false)
  const [error, setError] = useState(null)
  const [taskStatus, setTaskStatus] = useState(null)
  const [result, setResult] = useState(null)
  const [saveMsg, setSaveMsg] = useState('')
  const [saveName, setSaveName] = useState('')
  const [queryTaskId, setQueryTaskId] = useState(() => {
    try { return localStorage.getItem('gpt_image_last_task_id') || '' }
    catch { return '' }
  })
  const [queryResult, setQueryResult] = useState(null)
  const [isQuerying, setIsQuerying] = useState(false)

  const persistPrompt = useCallback((val) => {
    setPrompt(val)
    try { localStorage.setItem('gpt_image_current_prompt', val) } catch {}
  }, [])

  const persistSize = useCallback((val) => {
    setSize(val)
    try { localStorage.setItem('gpt_image_current_size', val) } catch {}
  }, [])

  const persistRefs = useCallback((list) => {
    setRefUrls(list)
    try { localStorage.setItem('gpt_image_current_refs', JSON.stringify(list)) } catch {}
  }, [])

  const addRefUrl = () => {
    const trimmed = urlInput.trim()
    if (trimmed && !refUrls.includes(trimmed)) {
      persistRefs([...refUrls, trimmed])
    }
    setUrlInput('')
  }

  const removeRefUrl = (url) => {
    persistRefs(refUrls.filter((u) => u !== url))
  }

  const loadTemplate = (tpl) => {
    if (tpl.prompt) persistPrompt(tpl.prompt)
    if (tpl.size) persistSize(tpl.size)
    if (tpl.refUrls) persistRefs(tpl.refUrls)
  }

  useEffect(() => {
    const handler = (e) => {
      loadTemplate(e.detail)
    }
    window.addEventListener('templateLoaded', handler)
    return () => window.removeEventListener('templateLoaded', handler)
  }, [])

  useEffect(() => {
    const handler = (e) => {
      persistRefs(e.detail)
    }
    window.addEventListener('refsUpdated', handler)
    return () => window.removeEventListener('refsUpdated', handler)
  }, [])

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      setError('请输入提示词')
      return
    }
    setError(null)
    setResult(null)
    setTaskStatus({ state: 'submitting' })
    setIsGenerating(true)
    try {
      const taskId = await sendRequest({ prompt: prompt.trim(), size, urls: refUrls })
      try { localStorage.setItem('gpt_image_last_task_id', taskId) } catch {}
      setTaskStatus({ state: 'polling', taskId })
      pollResult(taskId,
        (data) => setTaskStatus({ state: 'polling', taskId, progress: data }),
        (res) => {
          setIsGenerating(false)
          if (res.success) {
            setTaskStatus({ state: 'done', taskId })
            setResult({ url: res.url, taskId, prompt: prompt.trim(), size, refUrls, time: Date.now() })
            try {
              const savePath = localStorage.getItem('gpt_image_save_path') || ''
              window.electronAPI.downloadAndSave(res.url, savePath).then((r) => {
                if (r?.success) setSaveMsg(`已保存: ${r.filePath}`)
              })
            } catch {}
          } else {
            setTaskStatus({ state: 'error', taskId })
            setError(res.error || '获取结果失败')
          }
        }
      )
    } catch (e) {
      setIsGenerating(false)
      const lastId = taskStatus?.taskId
      if (lastId) {
        setTaskStatus({ state: 'error', taskId: lastId })
        try { localStorage.setItem('gpt_image_last_task_id', lastId) } catch {}
      } else {
        setTaskStatus({ state: 'error' })
      }
      setError(e.message)
    }
  }

  const handleSaveTemplate = () => {
    if (!saveName.trim()) return
    addTemplate({
      name: saveName.trim(),
      prompt: prompt.trim(),
      size,
      refUrls,
    })
    setSaveName('')
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && urlInput.trim()) {
      e.preventDefault()
      addRefUrl()
    }
  }

  const requestBody = JSON.stringify({
    prompt: prompt.trim() || '(提示词)',
    size,
    urls: refUrls.length > 0 ? refUrls : undefined,
  }, null, 2)

  return (
    <div className={styles.panel}>
      <div className={styles.card}>
        <div className={styles.editor}>
          <textarea
            className={styles.textarea}
            value={prompt}
            onChange={(e) => persistPrompt(e.target.value)}
            placeholder="在这里输入你的图片生成提示词...&#10;&#10;例如：一只可爱的橘猫坐在窗边，午后阳光透过百叶窗洒在地板上，电影质感，4K高清"
          />
          <div className={styles.toolbar}>
            <span className={styles.label}>比例</span>
            <select
              className={styles.select}
              value={size}
              onChange={(e) => persistSize(e.target.value)}
            >
              {SIZE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
            <span className={styles.charCount}>{prompt.length} 字符</span>
          </div>
        </div>
      </div>

      <div className={styles.card}>
        <label className={styles.label}>参考图 URL</label>
        <div className={styles.toolbar}>
          <input
            type="text"
            className={styles.input}
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="粘贴或输入图片URL，按Enter添加"
            style={{ flex: 1 }}
          />
          <button className={styles.secondaryBtn} onClick={addRefUrl}>添加</button>
        </div>
        {refUrls.length > 0 && (
          <div className={styles.refUrls} style={{ marginTop: 12 }}>
            {refUrls.map((url) => (
              <span key={url} className={styles.refTag}>
                <span>{url.split('/').pop()}</span>
                <button className={styles.refTagRemove} onClick={() => removeRefUrl(url)}>
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {templates.length > 0 && (
        <div className={styles.card}>
          <label className={styles.label}>快速加载模板</label>
          <div className={styles.quickActions}>
            {templates.slice(0, 6).map((tpl) => (
              <button
                key={tpl.id}
                className={styles.secondaryBtn}
                onClick={() => loadTemplate(tpl)}
                title={`${tpl.prompt?.slice(0, 60)}...`}
              >
                {tpl.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className={styles.toolbar}>
        <button
          className={styles.generateBtn}
          onClick={handleGenerate}
          disabled={isGenerating || !prompt.trim()}
        >
          {isGenerating ? '生成中...' : '生成图片'}
        </button>

        <button
          className={styles.secondaryBtn}
          onClick={() => setShowPreview(!showPreview)}
        >
          {showPreview ? '隐藏' : '显示'}请求体预览
        </button>
      </div>

      {showPreview && (
        <div className={styles.previewSection}>
          <div className={styles.previewCode}>{requestBody}</div>
        </div>
      )}

      <div className={styles.saveTemplateRow}>
        <input
          type="text"
          className={styles.input}
          value={saveName}
          onChange={(e) => setSaveName(e.target.value)}
          placeholder="模板名称"
        />
        <button
          className={styles.secondaryBtn}
          onClick={handleSaveTemplate}
          disabled={!saveName.trim()}
        >
          保存为模板
        </button>
      </div>

      {error && (
        <div className={styles.errorCard}>
          <div className={styles.errorMsg}>{error}</div>
          {taskStatus?.taskId && (
            <div className={styles.errorTaskId}>
              <span className={styles.taskIdLabel}>Task ID（可用于手动查询）：</span>
              <code className={styles.taskIdCode}>{taskStatus.taskId}</code>
              <button
                className={styles.copyBtn}
                onClick={() => navigator.clipboard.writeText(taskStatus.taskId)}
              >
                复制
              </button>
            </div>
          )}
        </div>
      )}

      {isGenerating && (
        <div className={styles.card}>
          <div className={styles.progressHeader}>
            <span className={styles.label}>
              任务状态：{taskStatus?.state === 'submitting' ? '提交中...' : '轮询中'}
            </span>
            {taskStatus?.state === 'polling' && (
              <button
                className={styles.stopBtn}
                onClick={() => {
                  cancelPolling()
                  const tid = taskStatus?.taskId
                  setIsGenerating(false)
                  setTaskStatus({ state: 'error', taskId: tid })
                  setError('已手动停止轮询，可使用下方Task ID手动查询')
                }}
              >
                停止轮询
              </button>
            )}
          </div>
          {taskStatus?.taskId && (
            <div className={styles.taskIdRow}>
              <span className={styles.taskIdLabel}>Task ID：</span>
              <code className={styles.taskIdCode}>{taskStatus.taskId}</code>
              <button
                className={styles.copyBtn}
                onClick={() => navigator.clipboard.writeText(taskStatus.taskId)}
                title="复制Task ID"
              >
                复制
              </button>
            </div>
          )}
          <div className={styles.progressBar}>
            <div className={styles.progressFill} />
          </div>
        </div>
      )}

      {result && <ResultViewer result={result} />}

      {saveMsg && <div className={styles.saveMsg}>{saveMsg}</div>}

      <div className={styles.card}>
        <label className={styles.label}>手动查询结果</label>
        <p className={styles.manualHint}>如果生成过程中出错或轮询中断，可在此输入Task ID手动获取结果</p>
        <div className={styles.manualQueryRow}>
          <input
            type="text"
            className={styles.input}
            value={queryTaskId}
            onChange={(e) => setQueryTaskId(e.target.value)}
            placeholder="输入Task ID手动查询"
          />
          <button
            className={styles.manualQueryBtn}
            disabled={isQuerying || !queryTaskId.trim()}
            onClick={async () => {
              setIsQuerying(true)
              setQueryResult(null)
              try {
                const r = await manualQuery(queryTaskId.trim())
                setQueryResult(r)
                if (r.success && r.url) {
                  setResult({ url: r.url, taskId: queryTaskId.trim(), prompt: '(手动查询)', size: 'auto', refUrls: [], time: Date.now() })
                  try {
                    const savePath = localStorage.getItem('gpt_image_save_path') || ''
                    window.electronAPI.downloadAndSave(r.url, savePath).then((sr) => {
                      if (sr?.success) setSaveMsg(`已保存: ${sr.filePath}`)
                    })
                  } catch {}
                }
              } catch (e) {
                setQueryResult({ success: false, error: e.message })
              } finally {
                setIsQuerying(false)
              }
            }}
          >
            {isQuerying ? '查询中...' : '查询结果'}
          </button>
        </div>
        {queryResult && (
          <div className={`${styles.manualQueryResult} ${queryResult.success ? styles.manualQueryOk : styles.manualQueryFail}`}>
            {queryResult.success ? (
              <>
                <div className={styles.manualQueryLabel}>查询成功</div>
                <img className={styles.manualQueryImage} src={queryResult.url} alt="查询结果" />
                <div className={styles.manualQueryUrl}>{queryResult.url}</div>
                <button
                  className={styles.manualQueryCopyBtn}
                  onClick={() => navigator.clipboard.writeText(queryResult.url)}
                >
                  复制URL
                </button>
              </>
            ) : (
              <div className={styles.manualQueryError}>{queryResult.error}</div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
