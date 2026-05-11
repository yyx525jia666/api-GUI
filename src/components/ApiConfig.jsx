import { useState } from 'react'
import { useApi } from '../hooks/useApi'
import styles from './ApiConfig.module.css'

export default function ApiConfig() {
  const {
    apiKey, saveApiKey,
    endpoint, saveEndpoint,
    detailEndpoint, saveDetailEndpoint,
    pollInterval, savePollInterval,
    testResult, isTesting, testConnection,
  } = useApi()

  const [showKey, setShowKey] = useState(false)
  const [showResultConfig, setShowResultConfig] = useState(false)
  const [savePath, setSavePath] = useState(() => {
    try { return localStorage.getItem('gpt_image_save_path') || '' }
    catch { return '' }
  })

  return (
    <div className={styles.panel}>
      <h2 className={styles.title}>API 配置</h2>
      <p className={styles.subtitle}>配置速创API GPT-Image-2 接口参数</p>

      <div className={styles.card}>
        <label className={styles.label}>API Key</label>
        <div className={styles.inputRow}>
          <input
            type={showKey ? 'text' : 'password'}
            className={styles.input}
            value={apiKey}
            onChange={(e) => saveApiKey(e.target.value)}
            placeholder="输入你的接口密钥"
          />
          <button
            className={styles.iconBtn}
            onClick={() => setShowKey(!showKey)}
            title={showKey ? '隐藏' : '显示'}
          >
            {showKey ? '\u{1F648}' : '\u{1F441}'}
          </button>
        </div>
      </div>

      <div className={styles.card}>
        <label className={styles.label}>生成接口地址 (POST)</label>
        <input
          type="text"
          className={styles.input}
          value={endpoint}
          onChange={(e) => saveEndpoint(e.target.value)}
          placeholder="https://api.wuyinkeji.com/api/async/image_gpt"
        />
      </div>

      <div className={styles.card}>
        <label className={styles.label}>结果查询地址 (GET)</label>
        <input
          type="text"
          className={styles.input}
          value={detailEndpoint}
          onChange={(e) => saveDetailEndpoint(e.target.value)}
          placeholder="https://api.wuyinkeji.com/api/async/detail"
        />
      </div>

      <div className={styles.card}>
        <label className={styles.label}>本地保存路径</label>
        <div className={styles.inputRow}>
          <input
            type="text"
            className={styles.input}
            value={savePath}
            onChange={(e) => {
              setSavePath(e.target.value)
              try { localStorage.setItem('gpt_image_save_path', e.target.value) } catch {}
            }}
            placeholder="留空则保存到系统图片目录"
          />
          <button
            className={styles.iconBtn}
            onClick={async () => {
              try {
                const dir = await window.electronAPI.selectDirectory()
                if (dir) {
                  setSavePath(dir)
                  localStorage.setItem('gpt_image_save_path', dir)
                }
              } catch {}
            }}
            title="选择文件夹"
          >
            {'\u{1F4C1}'}
          </button>
        </div>
      </div>

      <div className={styles.card}>
        <button
          className={styles.toggleBtn}
          onClick={() => setShowResultConfig(!showResultConfig)}
        >
          <span>{showResultConfig ? '\u25BC' : '\u25B6'} 结果轮询配置（高级）</span>
        </button>
        {showResultConfig && (
          <div className={styles.advanced}>
            <label className={styles.label}>轮询间隔</label>
            <div className={styles.sliderRow}>
              <input
                type="range"
                min="2"
                max="60"
                value={pollInterval}
                onChange={(e) => savePollInterval(Number(e.target.value))}
                className={styles.slider}
              />
              <span className={styles.sliderVal}>{pollInterval} 秒</span>
            </div>
          </div>
        )}
      </div>

      <button
        className={styles.testBtn}
        onClick={testConnection}
        disabled={isTesting}
      >
        {isTesting ? '测试中...' : '测试连接'}
      </button>

      {testResult && (
        <div className={`${styles.testResult} ${testResult.ok ? styles.testOk : styles.testFail}`}>
          {testResult.ok ? '\u2705 ' : '\u274C '}{testResult.msg}
        </div>
      )}
    </div>
  )
}
