import { useState, useEffect } from 'react'
import Sidebar from './components/Sidebar'
import ApiConfig from './components/ApiConfig'
import PromptEditor from './components/PromptEditor'
import TemplateManager from './components/TemplateManager'
import GitHubManager from './components/GitHubManager'
import CameraController from './components/CameraController'
import styles from './App.module.css'

const PANELS = {
  generate: 'generate',
  templates: 'templates',
  github: 'github',
  camera: 'camera',
  settings: 'settings',
}

const PANEL_COMPONENTS = {
  [PANELS.generate]: PromptEditor,
  [PANELS.templates]: TemplateManager,
  [PANELS.github]: GitHubManager,
  [PANELS.camera]: CameraController,
  [PANELS.settings]: ApiConfig,
}

export default function App() {
  const [currentPanel, setCurrentPanel] = useState(PANELS.generate)

  const handleNavigate = (panel) => {
    if (panel === currentPanel) return
    setCurrentPanel(panel)
  }

  useEffect(() => {
    const handler = () => setCurrentPanel(PANELS.generate)
    window.addEventListener('navigateToGenerate', handler)
    return () => window.removeEventListener('navigateToGenerate', handler)
  }, [])

  const handleUseTemplate = (template) => {
    try {
      localStorage.setItem('gpt_image_current_prompt', template.prompt || '')
      localStorage.setItem('gpt_image_current_size', template.size || 'auto')
      localStorage.setItem('gpt_image_current_refs', JSON.stringify(template.refUrls || []))
    } catch {}
    if (currentPanel !== PANELS.generate) {
      setCurrentPanel(PANELS.generate)
    }
    window.dispatchEvent(new CustomEvent('templateLoaded', { detail: template }))
  }

  return (
    <div className={styles.app}>
      <Sidebar
        activePanel={currentPanel}
        onNavigate={handleNavigate}
        panels={PANELS}
      />
      <main className={styles.main}>
        {Object.entries(PANEL_COMPONENTS).map(([key, Comp]) => {
          const isActive = key === currentPanel
          const props = key === PANELS.templates ? { onUseTemplate: handleUseTemplate } : {}
          return (
            <div key={key} className={isActive ? styles.panelActive : styles.panelHidden}>
              <Comp {...props} />
            </div>
          )
        })}
      </main>
    </div>
  )
}
