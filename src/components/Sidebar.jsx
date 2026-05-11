import styles from './Sidebar.module.css'

const NAV_ITEMS = [
  { id: 'generate', icon: '\u{1F5BC}\uFE0F', label: '图片生成' },
  { id: 'templates', icon: '\u{1F4DD}', label: '提示词模板' },
  { id: 'github', icon: '\u{1F4F7}', label: 'GitHub 图床' },
  { id: 'camera', icon: '\u{1F3A5}', label: '镜头调度' },
  { id: 'settings', icon: '\u2699\uFE0F', label: 'API 设置' },
]

export default function Sidebar({ activePanel, onNavigate, panels }) {
  return (
    <aside className={styles.sidebar}>
      <div className={styles.logo}>
        <div className={styles.logoText}>GPT-Image Studio</div>
        <div className={styles.logoSub}>SuChuang API Client</div>
      </div>
      <nav className={styles.nav}>
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            className={`${styles.navItem} ${activePanel === panels[item.id] ? styles.navItemActive : ''}`}
            onClick={() => onNavigate(panels[item.id])}
          >
            <span className={styles.navIcon}>{item.icon}</span>
            <span className={styles.navLabel}>{item.label}</span>
          </button>
        ))}
      </nav>
      <div className={styles.footer}>
        <span className={styles.version}>v1.0.0</span>
        <a
          className={styles.repoLink}
          href="https://github.com/yyx525jia666/justajoke"
          target="_blank"
          rel="noreferrer"
        >
          justajoke
        </a>
      </div>
    </aside>
  )
}
