import { useState, useCallback, useRef, useEffect } from 'react'

const DEFAULT_ENDPOINT = 'https://api.wuyinkeji.com/api/async/image_gpt'
const DEFAULT_DETAIL_ENDPOINT = 'https://api.wuyinkeji.com/api/async/detail'

export function useApi() {
  const [apiKey, setApiKey] = useState(() => {
    try { return localStorage.getItem('gpt_image_api_key') || '' }
    catch { return '' }
  })
  const apiKeyRef = useRef(apiKey)
  useEffect(() => { apiKeyRef.current = apiKey }, [apiKey])

  const [endpoint, setEndpoint] = useState(() => {
    try { return localStorage.getItem('gpt_image_endpoint') || DEFAULT_ENDPOINT }
    catch { return DEFAULT_ENDPOINT }
  })
  const [detailEndpoint, setDetailEndpoint] = useState(() => {
    try { return localStorage.getItem('gpt_image_detail_endpoint') || DEFAULT_DETAIL_ENDPOINT }
    catch { return DEFAULT_DETAIL_ENDPOINT }
  })
  const [pollInterval, setPollInterval] = useState(() => {
    try { return Number(localStorage.getItem('gpt_image_poll_interval')) || 10 }
    catch { return 10 }
  })
  const [testResult, setTestResult] = useState(null)
  const [isTesting, setIsTesting] = useState(false)
  const pollingRef = useRef(null)

  const saveApiKey = useCallback((key) => {
    setApiKey(key)
    apiKeyRef.current = key
    try { localStorage.setItem('gpt_image_api_key', key) } catch {}
  }, [])

  const saveEndpoint = useCallback((url) => {
    setEndpoint(url)
    try { localStorage.setItem('gpt_image_endpoint', url) } catch {}
  }, [])

  const saveDetailEndpoint = useCallback((url) => {
    setDetailEndpoint(url)
    try { localStorage.setItem('gpt_image_detail_endpoint', url) } catch {}
  }, [])

  const savePollInterval = useCallback((sec) => {
    setPollInterval(sec)
    try { localStorage.setItem('gpt_image_poll_interval', String(sec)) } catch {}
  }, [])

  /* ---------- POST: key 只放 Authorization header ---------- */

  const testConnection = useCallback(async () => {
    const currentKey = apiKeyRef.current
    if (!currentKey) {
      setTestResult({ ok: false, msg: '请先输入 API Key' })
      return
    }
    setIsTesting(true)
    setTestResult(null)
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': currentKey,
        },
        body: JSON.stringify({ prompt: 'test', size: 'auto' }),
      })
      const text = await res.text()
      let json
      try { json = JSON.parse(text) }
      catch {
        setTestResult({ ok: false, msg: `服务器返回非JSON (HTTP ${res.status})，请检查endpoint` })
        return
      }
      if (json.code === 200) {
        setTestResult({ ok: true, msg: '连接成功' })
      } else {
        setTestResult({ ok: false, msg: json.msg || json.message || `错误码 ${json.code}` })
      }
    } catch (e) {
      setTestResult({ ok: false, msg: `网络错误: ${e.message}` })
    } finally {
      setIsTesting(false)
    }
  }, [endpoint])

  const sendRequest = useCallback(async ({ prompt, size = 'auto', urls = [] }) => {
    const currentKey = apiKeyRef.current
    if (!currentKey) {
      throw new Error('请先在API配置中输入有效的接口密钥')
    }
    const body = { prompt, size }
    if (urls && urls.length > 0) {
      body.urls = urls
    }
    console.log('[sendRequest] POST', endpoint, 'body:', JSON.stringify(body).slice(0, 300))
    let res
    try {
      res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': currentKey,
        },
        body: JSON.stringify(body),
      })
    } catch (fetchErr) {
      console.error('[sendRequest] 网络错误:', fetchErr)
      throw new Error(`网络请求失败: ${fetchErr.message}`)
    }
    const text = await res.text()
    console.log('[sendRequest] 响应:', text.slice(0, 500))
    let json
    try { json = JSON.parse(text) }
    catch {
      console.error('[sendRequest] 非JSON响应:', text.slice(0, 200))
      throw new Error(`服务器返回非JSON (HTTP ${res.status})，请检查接口地址`)
    }

    const taskId = json.data?.id || json.data?.task_id || json.data?.taskId
      || json.id || json.task_id || json.taskId
    if (taskId) {
      return taskId
    }

    const errMsg = json.msg || json.message || json.error || json.errMsg || ''
    if (errMsg) {
      throw new Error(errMsg)
    }
    if (json.code && json.code !== 200) {
      throw new Error(`请求失败 (code: ${json.code})`)
    }

    throw new Error('服务器返回异常：未找到任务ID，请检查API返回格式\n' + JSON.stringify(json).slice(0, 300))
  }, [endpoint])

  /* ---------- GET: key 放在 URL 查询参数 ---------- */

  function findImageUrl(obj, depth = 0) {
    if (!obj || typeof obj !== 'object' || depth > 6) return null

    const resultKeys = ['result', 'output']
    for (const k of resultKeys) {
      const v = obj[k]
      if (typeof v === 'string' && (v.startsWith('http://') || v.startsWith('https://'))) {
        return v
      }
      if (v && typeof v === 'object') {
        const found = findImageUrl(v, depth + 1)
        if (found) return found
      }
    }

    const imageKeys = ['image_url', 'url', 'image', 'images', 'data', 'src', 'link']
    for (const k of imageKeys) {
      const v = obj[k]
      if (typeof v === 'string' && (v.startsWith('http://') || v.startsWith('https://'))) {
        return v
      }
      if (Array.isArray(v) && v.length > 0 && typeof v[0] === 'string' && (v[0].startsWith('http://') || v[0].startsWith('https://'))) {
        return v[0]
      }
    }

    const skipKeys = new Set(['urls', 'input', 'input_urls', 'ref_urls', 'reference', 'references', 'prompt', 'request', 'params'])
    for (const k of Object.keys(obj)) {
      if (skipKeys.has(k)) continue
      const v = obj[k]
      if (typeof v === 'string' && (v.startsWith('http://') || v.startsWith('https://'))) {
        return v
      }
      if (v && typeof v === 'object') {
        const found = findImageUrl(v, depth + 1)
        if (found) return found
      }
    }

    for (const k of Object.keys(obj)) {
      const v = obj[k]
      if (typeof v === 'string' && (v.startsWith('http://') || v.startsWith('https://'))) {
        return v
      }
      if (v && typeof v === 'object') {
        const found = findImageUrl(v, depth + 1)
        if (found) return found
      }
    }
    return null
  }

  const pollResult = useCallback(async (taskId, onProgress, onComplete) => {
    if (pollingRef.current) {
      clearInterval(pollingRef.current)
    }
    const currentKey = apiKeyRef.current
    let pollCount = 0
    const maxPolls = 120

    const poll = async () => {
      pollCount++
      if (pollCount > maxPolls) {
        if (pollingRef.current) {
          clearInterval(pollingRef.current)
          pollingRef.current = null
        }
        onComplete({ success: false, error: `轮询已超时（${maxPolls}次），请手动查询结果` })
        return
      }
      try {
        const url = `${detailEndpoint}?id=${encodeURIComponent(taskId)}&key=${encodeURIComponent(currentKey)}`
        console.log(`[pollResult #${pollCount}] GET`, url)
        const res = await fetch(url)
        const text = await res.text()
        let json
        try { json = JSON.parse(text) }
        catch {
          console.error('[pollResult] 非JSON响应:', text.slice(0, 200))
          if (pollingRef.current) {
            clearInterval(pollingRef.current)
            pollingRef.current = null
          }
          onComplete({ success: false, error: `结果查询返回非JSON (HTTP ${res.status})` })
          return
        }
        console.log(`[pollResult #${pollCount}] 响应:`, JSON.stringify(json))
        if (json.code === 200) {
          const imgUrl = findImageUrl(json.data?.result) || findImageUrl(json.data?.output)
            || findImageUrl(json.result) || findImageUrl(json.output)
          if (imgUrl) {
            if (pollingRef.current) {
              clearInterval(pollingRef.current)
              pollingRef.current = null
            }
            onComplete({ success: true, url: imgUrl, data: json.data })
            return
          }
          onProgress(json.data || json)
        } else if (json.code !== 200) {
          if (pollingRef.current) {
            clearInterval(pollingRef.current)
            pollingRef.current = null
          }
          onComplete({ success: false, error: json.msg || json.message || `结果获取失败 (code: ${json.code})` })
        } else {
          onProgress(json.data || json)
        }
      } catch (e) {
        if (pollingRef.current) {
          clearInterval(pollingRef.current)
          pollingRef.current = null
        }
        onComplete({ success: false, error: `网络错误: ${e.message}` })
      }
    }

    poll()
    pollingRef.current = setInterval(poll, pollInterval * 1000)
  }, [detailEndpoint, pollInterval])

  const cancelPolling = useCallback(() => {
    if (pollingRef.current) {
      clearInterval(pollingRef.current)
      pollingRef.current = null
    }
  }, [])

  const manualQuery = useCallback(async (taskId) => {
    const currentKey = apiKeyRef.current
    if (!currentKey) {
      throw new Error('请先输入 API Key')
    }
    if (!taskId) {
      throw new Error('请输入任务ID')
    }
    const url = `${detailEndpoint}?id=${encodeURIComponent(taskId)}&key=${encodeURIComponent(currentKey)}`
    console.log('[manualQuery] GET', url)
    const res = await fetch(url)
    const text = await res.text()
    let json
    try { json = JSON.parse(text) }
    catch {
      console.error('[manualQuery] 非JSON响应:', text.slice(0, 200))
      throw new Error(`服务器返回非JSON (HTTP ${res.status})，请检查taskId是否正确`)
    }
    console.log('[manualQuery] 完整响应:', JSON.stringify(json, null, 2))
    if (json.code === 200) {
      const imgUrl = findImageUrl(json.data) || findImageUrl(json)
      if (imgUrl) {
        return { success: true, url: imgUrl, data: json.data }
      }
      return { success: false, error: '任务已完成但未找到图片URL，请检查返回数据', raw: json }
    }
    return { success: false, error: json.msg || json.message || `状态码 ${json.code}` }
  }, [detailEndpoint])

  return {
    apiKey, saveApiKey,
    endpoint, saveEndpoint,
    detailEndpoint, saveDetailEndpoint,
    pollInterval, savePollInterval,
    testResult, isTesting, testConnection,
    sendRequest, pollResult, cancelPolling, manualQuery,
  }
}
