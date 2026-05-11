import { useState, useEffect } from 'react'
import styles from './ResultViewer.module.css'

export default function ResultViewer({ result }) {
  const [history, setHistory] = useState(() => {
    try {
      const saved = localStorage.getItem('gpt_image_history')
      return saved ? JSON.parse(saved) : []
    } catch { return [] }
  })

  useEffect(() => {
    if (result) {
      const newEntry = {
        id: result.taskId || Date.now().toString(36),
        url: result.url,
        prompt: result.prompt,
        size: result.size,
        refUrls: result.refUrls,
        time: result.time || Date.now(),
      }
      const updated = [newEntry, ...history.slice(0, 49)]
      setHistory(updated)
      try { localStorage.setItem('gpt_image_history', JSON.stringify(updated)) } catch {}
    }
  }, [result])

  const copyUrl = (url) => {
    navigator.clipboard.writeText(url)
  }

  const downloadImage = async (url) => {
    try {
      const a = document.createElement('a')
      a.href = url
      a.download = url.split('/').pop() || 'generated.png'
      a.target = '_blank'
      a.rel = 'noopener'
      a.click()
    } catch {}
  }

  const formatDate = (ts) => {
    const d = new Date(ts)
    const pad = (n) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
  }

  return (
    <>
      {result && (
        <div className={styles.card}>
          <div className={styles.label}>生成结果</div>
          <img className={styles.resultImage} src={result.url} alt="生成结果" />
          <div className={styles.resultMeta}>
            <div className={styles.metaRow}>
              <span className={styles.metaKey}>任务ID</span>
              <span className={styles.metaVal}>{result.taskId}</span>
            </div>
            <div className={styles.metaRow}>
              <span className={styles.metaKey}>提示词</span>
              <span className={styles.metaVal}>{result.prompt}</span>
            </div>
          </div>
          <div className={styles.actions}>
            <button className={styles.actionBtn} onClick={() => copyUrl(result.url)}>
              &#x1F4CB; 复制图片URL
            </button>
            <button className={styles.actionBtn} onClick={() => downloadImage(result.url)}>
              &#x2B07; 下载图片
            </button>
          </div>
        </div>
      )}

      {history.length > 0 && (
        <>
          <h3 className={styles.historyTitle}>历史记录</h3>
          <div className={styles.historyList}>
            {history.map((item) => (
              <div key={item.id} className={styles.historyItem} onClick={() => copyUrl(item.url)} title="点击复制图片URL">
                <img
                  className={styles.historyThumb}
                  src={item.url}
                  alt=""
                  onError={(e) => { e.target.style.display = 'none' }}
                />
                <div className={styles.historyInfo}>
                  <div className={styles.historyPrompt}>{item.prompt}</div>
                  <div className={styles.historyTime}>{formatDate(item.time)}</div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  )
}
