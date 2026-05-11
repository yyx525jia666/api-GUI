import { useState, useRef } from 'react'
import { useTemplates } from '../hooks/useTemplates'
import styles from './TemplateManager.module.css'

export default function TemplateManager({ onUseTemplate }) {
  const { templates, addTemplate, deleteTemplate, exportTemplates, importTemplates } = useTemplates()
  const [showNew, setShowNew] = useState(false)
  const [showImport, setShowImport] = useState(false)
  const [importMsg, setImportMsg] = useState(null)
  const [importError, setImportError] = useState(null)
  const [newName, setNewName] = useState('')
  const [newPrompt, setNewPrompt] = useState('')
  const timerRef = useRef(null)

  const handleAdd = () => {
    if (!newName.trim()) return
    addTemplate({ name: newName.trim(), prompt: newPrompt.trim(), size: 'auto', refUrls: [] })
    setNewName('')
    setNewPrompt('')
    setShowNew(false)
  }

  const handleExport = () => {
    const json = exportTemplates()
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `gpt-image-templates-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleImport = () => {
    setImportMsg(null)
    setImportError(null)
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.json'
    input.onchange = async (e) => {
      const file = e.target.files[0]
      if (!file) return
      try {
        const text = await file.text()
        const count = importTemplates(text)
        setImportMsg(`成功导入 ${count} 个模板`)
        if (timerRef.current) clearTimeout(timerRef.current)
        timerRef.current = setTimeout(() => setImportMsg(null), 3000)
      } catch (err) {
        setImportError(err.message)
      }
    }
    input.click()
  }

  const formatDate = (ts) => {
    const d = new Date(ts)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  }

  return (
    <div className={styles.panel}>
      <h2 className={styles.title}>提示词模板</h2>
      <p className={styles.subtitle}>保存和管理常用的图片生成提示词模板</p>

      <div className={styles.toolbar}>
        <button className={styles.actionBtnPrimary} onClick={() => setShowNew(!showNew)}>
          + 新建模板
        </button>
        <button className={styles.actionBtn} onClick={handleExport}>
          &#x1F4E4; 导出
        </button>
        <button className={styles.actionBtn} onClick={handleImport}>
          &#x1F4E5; 导入
        </button>
      </div>

      {importMsg && <div className={styles.importMsg}>{importMsg}</div>}
      {importError && <div className={styles.importError}>{importError}</div>}

      {showNew && (
        <div className={styles.templateCard} style={{ marginBottom: 16 }}>
          <input
            type="text"
            className={styles.input}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="模板名称"
            style={{ marginBottom: 8 }}
          />
          <textarea
            className={styles.textarea}
            value={newPrompt}
            onChange={(e) => setNewPrompt(e.target.value)}
            placeholder="提示词内容..."
          />
          <div className={styles.toolbar} style={{ marginBottom: 0 }}>
            <button className={styles.actionBtnPrimary} onClick={handleAdd}>保存</button>
            <button className={styles.actionBtn} onClick={() => setShowNew(false)}>取消</button>
          </div>
        </div>
      )}

      <div className={styles.templateList}>
        {templates.length === 0 ? (
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}>&#x1F4CB;</div>
            <div>还没有模板，点击"新建模板"创建第一个吧</div>
          </div>
        ) : (
          templates.map((tpl) => (
            <div key={tpl.id} className={styles.templateCard}>
              <div className={styles.templateHeader}>
                <span className={styles.templateName}>{tpl.name}</span>
                <span className={styles.templateMeta}>{formatDate(tpl.createdAt)}</span>
              </div>
              {tpl.prompt && (
                <div className={styles.templatePrompt}>{tpl.prompt}</div>
              )}
              <div className={styles.templateActions}>
                {onUseTemplate && (
                  <button
                    className={styles.useBtn}
                    onClick={() => onUseTemplate(tpl)}
                    title="加载此模板到生图面板"
                  >
                    使用
                  </button>
                )}
                <button className={styles.smallBtnDanger} onClick={() => deleteTemplate(tpl.id)}>
                  删除
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
