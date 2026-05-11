import { useState, useCallback } from 'react'

export function useTemplates() {
  const [templates, setTemplates] = useState(() => {
    try {
      const saved = localStorage.getItem('gpt_image_templates')
      return saved ? JSON.parse(saved) : []
    } catch {
      return []
    }
  })

  const persist = useCallback((list) => {
    setTemplates(list)
    try { localStorage.setItem('gpt_image_templates', JSON.stringify(list)) } catch {}
  }, [])

  const addTemplate = useCallback((template) => {
    persist([...templates, { ...template, id: Date.now().toString(36), createdAt: Date.now() }])
  }, [templates, persist])

  const updateTemplate = useCallback((id, updates) => {
    persist(templates.map((t) => (t.id === id ? { ...t, ...updates } : t)))
  }, [templates, persist])

  const deleteTemplate = useCallback((id) => {
    persist(templates.filter((t) => t.id !== id))
  }, [templates, persist])

  const exportTemplates = useCallback(() => {
    return JSON.stringify(templates, null, 2)
  }, [templates])

  const importTemplates = useCallback((jsonStr) => {
    const imported = JSON.parse(jsonStr)
    if (!Array.isArray(imported)) throw new Error('格式错误：应为模板数组')
    persist([...imported, ...templates])
    return imported.length
  }, [templates, persist])

  return {
    templates,
    addTemplate,
    updateTemplate,
    deleteTemplate,
    exportTemplates,
    importTemplates,
  }
}
