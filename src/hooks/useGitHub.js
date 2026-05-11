import { useState, useCallback } from 'react'

export function useGitHub() {
  const [token, setToken] = useState(() => {
    try { return localStorage.getItem('github_token') || '' }
    catch { return '' }
  })
  const [repo, setRepo] = useState(() => {
    try { return localStorage.getItem('github_repo') || 'yyx525jia666/justajoke' }
    catch { return 'yyx525jia666/justajoke' }
  })
  const [branch, setBranch] = useState(() => {
    try { return localStorage.getItem('github_branch') || 'main' }
    catch { return 'main' }
  })
  const [basePath, setBasePath] = useState(() => {
    try { return localStorage.getItem('github_base_path') || '' }
    catch { return '' }
  })

  const saveToken = useCallback((val) => {
    setToken(val)
    try { localStorage.setItem('github_token', val) } catch {}
  }, [])

  const saveRepo = useCallback((val) => {
    setRepo(val)
    try { localStorage.setItem('github_repo', val) } catch {}
  }, [])

  const saveBranch = useCallback((val) => {
    setBranch(val)
    try { localStorage.setItem('github_branch', val) } catch {}
  }, [])

  const saveBasePath = useCallback((val) => {
    setBasePath(val)
    try { localStorage.setItem('github_base_path', val) } catch {}
  }, [])

  const getDatePath = useCallback((date) => {
    const d = date || new Date()
    const pad = (n) => String(n).padStart(2, '0')
    const year = String(d.getFullYear())
    const month = pad(d.getMonth() + 1)
    const day = pad(d.getDate())
    const template = basePath || '{YYYY}/{MM}/{DD}'
    return template.replace(/\{YYYY\}/g, year)
      .replace(/\{MM\}/g, month)
      .replace(/\{DD\}/g, day)
  }, [basePath])

  const listImages = useCallback(async (datePath) => {
    if (!token || !repo) throw new Error('请先配置 GitHub Token 和仓库')
    const [owner, repoName] = repo.split('/')
    if (!owner || !repoName) throw new Error('仓库格式错误，应为 owner/repo')

    const res = await fetch(
      `https://api.github.com/repos/${owner}/${repoName}/contents/${datePath}`,
      {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Accept': 'application/vnd.github.v3+json',
        },
      }
    )

    if (res.status === 404) return []
    if (!res.ok) {
      const err = await res.json().catch(() => ({}))
      throw new Error(err.message || `请求失败 (${res.status})`)
    }

    const data = await res.json()
    const items = Array.isArray(data) ? data : [data]

    return items
      .filter(item => item.type === 'file' && /\.(jpg|jpeg|png|webp|gif|bmp|svg)$/i.test(item.name))
      .map(item => ({
        name: item.name,
        path: item.path,
        sha: item.sha,
        size: item.size,
        rawUrl: `https://raw.githubusercontent.com/${owner}/${repoName}/${branch}/${item.path}`,
        downloadUrl: item.download_url,
      }))
  }, [token, repo, branch])

  const uploadImage = useCallback(async (filePath) => {
    if (!token) throw new Error('请先配置 GitHub Token')

    const fs = window.require ? window.require('fs') : null
    const pathMod = window.require ? window.require('path') : null

    let fileName, base64Content
    if (fs && pathMod) {
      fileName = pathMod.basename(filePath)
      const fileBuffer = fs.readFileSync(filePath)
      base64Content = fileBuffer.toString('base64')
    } else {
      try {
        const response = await fetch(filePath)
        const blob = await response.blob()
        fileName = filePath.split('/').pop().split('\\').pop()
        base64Content = await new Promise((resolve) => {
          const reader = new FileReader()
          reader.onload = () => resolve(reader.result.split(',')[1])
          reader.readAsDataURL(blob)
        })
      } catch {
        throw new Error('浏览器环境无法读取本地文件路径，请通过拖拽或文件选择上传')
      }
    }

    const [owner, repoName] = repo.split('/')
    const remotePath = `${getDatePath()}/${fileName}`

    const res = await fetch(
      `https://api.github.com/repos/${owner}/${repoName}/contents/${remotePath}`,
      {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: `Upload ${fileName}`,
          content: base64Content,
          branch,
        }),
      }
    )

    if (!res.ok) {
      const err = await res.json()
      throw new Error(err.message || `上传失败 (${res.status})`)
    }

    const data = await res.json()
    const rawUrl = `https://raw.githubusercontent.com/${owner}/${repoName}/${branch}/${remotePath}`

    return { fileName, remotePath, rawUrl, sha: data.content.sha }
  }, [token, repo, branch, getDatePath])

  return {
    token, saveToken,
    repo, saveRepo,
    branch, saveBranch,
    basePath, saveBasePath,
    getDatePath,
    uploadImage,
    listImages,
  }
}
