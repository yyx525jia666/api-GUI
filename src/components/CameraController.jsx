import { useRef, useState, useEffect, useCallback } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { cameraToPrompt, getParamDisplay } from '../utils/cameraPrompt'
import styles from './CameraController.module.css'

const MIN_DIST = 2.5
const MAX_DIST = 12
const DEFAULT_DIST = 5

const PRESETS = [
  { label: '正面', azimuth: 0, elevation: 0, distance: DEFAULT_DIST },
  { label: '侧面', azimuth: 90, elevation: 0, distance: DEFAULT_DIST },
  { label: '背面', azimuth: 180, elevation: 0, distance: DEFAULT_DIST },
  { label: '俯视', azimuth: 0, elevation: 60, distance: DEFAULT_DIST },
  { label: '仰视', azimuth: 0, elevation: -45, distance: DEFAULT_DIST },
  { label: '特写', azimuth: 45, elevation: 0, distance: MIN_DIST },
  { label: '远景', azimuth: 0, elevation: 15, distance: MAX_DIST },
]

export default function CameraController() {
  const containerRef = useRef(null)
  const sceneRef = useRef(null)
  const cameraRef = useRef(null)
  const rendererRef = useRef(null)
  const controlsRef = useRef(null)
  const sphereRef = useRef(null)
  const animFrameRef = useRef(null)
  const textureLoaderRef = useRef(null)

  const [params, setParams] = useState({ azimuth: 0, elevation: 0, distance: DEFAULT_DIST })
  const [prompt, setPrompt] = useState('')
  const [copied, setCopied] = useState(false)
  const [textureUrl, setTextureUrl] = useState('')
  const [urlInput, setUrlInput] = useState('')
  const [uploadedUrls, setUploadedUrls] = useState(() => {
    try { return JSON.parse(localStorage.getItem('gpt_image_current_refs') || '[]') }
    catch { return [] }
  })
  const [selectedTexture, setSelectedTexture] = useState(() => {
    try { return localStorage.getItem('camera_texture_url') || '' }
    catch { return '' }
  })

  const updateParams = useCallback(() => {
    if (!cameraRef.current || !controlsRef.current) return
    const cam = cameraRef.current
    const ctrl = controlsRef.current
    const pos = cam.position
    const dist = pos.length()
    const azimuth = Math.atan2(pos.x, pos.z) * (180 / Math.PI)
    const elevation = Math.asin(Math.max(-1, Math.min(1, pos.y / dist))) * (180 / Math.PI)

    const clamped = {
      azimuth: ((azimuth % 360) + 360) % 360,
      elevation: Math.round(Math.max(-90, Math.min(90, elevation))),
      distance: Math.max(MIN_DIST, Math.min(MAX_DIST, dist)),
    }

    setParams(clamped)

    const promptText = cameraToPrompt(clamped.azimuth, clamped.elevation, clamped.distance, MIN_DIST, MAX_DIST)
    setPrompt(promptText)
  }, [])

  const applyPreset = useCallback((preset) => {
    if (!controlsRef.current || !cameraRef.current) return
    const radAz = preset.azimuth * (Math.PI / 180)
    const radEl = preset.elevation * (Math.PI / 180)
    const d = Math.max(MIN_DIST, Math.min(MAX_DIST, preset.distance))

    const x = d * Math.cos(radEl) * Math.sin(radAz)
    const y = d * Math.sin(radEl)
    const z = d * Math.cos(radEl) * Math.cos(radAz)

    cameraRef.current.position.set(x, y, z)
    controlsRef.current.target.set(0, 0, 0)
    controlsRef.current.update()
    updateParams()
  }, [updateParams])

  const loadTexture = useCallback((url) => {
    if (!sphereRef.current) return
    setSelectedTexture(url)
    try { localStorage.setItem('camera_texture_url', url) } catch {}

    new THREE.TextureLoader().load(
      url,
      (texture) => {
        if (sphereRef.current) {
          texture.colorSpace = THREE.SRGBColorSpace
          sphereRef.current.material.map = texture
          sphereRef.current.material.color.set(0xffffff)
          sphereRef.current.material.needsUpdate = true
        }
      },
      undefined,
      () => {
        if (sphereRef.current) {
          sphereRef.current.material.map = null
          sphereRef.current.material.color.set(0x3a4a5a)
          sphereRef.current.material.needsUpdate = true
        }
      }
    )
  }, [])

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (ev) => {
      const dataUrl = ev.target.result
      setUploadedUrls(prev => [...prev, dataUrl])
      loadTexture(dataUrl)
    }
    reader.readAsDataURL(file)
  }

  const handleLoadFromUrl = () => {
    if (!urlInput.trim()) return
    loadTexture(urlInput.trim())
    setUrlInput('')
  }

  const copyPrompt = () => {
    navigator.clipboard.writeText(prompt)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const sendToPrompt = () => {
    try {
      const existing = prompt
      localStorage.setItem('gpt_image_current_prompt', existing)
      window.dispatchEvent(new CustomEvent('promptUpdated', { detail: existing }))
    } catch {}
  }

  useEffect(() => {
    if (!containerRef.current) return

    const container = containerRef.current
    const width = container.clientWidth || 800
    const height = container.clientHeight || 500

    const scene = new THREE.Scene()
    scene.background = new THREE.Color(0x111822)
    scene.fog = new THREE.Fog(0x111822, 10, 30)
    sceneRef.current = scene

    const camera = new THREE.PerspectiveCamera(50, width / height, 0.5, 50)
    camera.position.set(0, 0, DEFAULT_DIST)
    cameraRef.current = camera

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setSize(width, height)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.2
    container.appendChild(renderer.domElement)
    rendererRef.current = renderer

    const ambientLight = new THREE.AmbientLight(0x404060, 1.8)
    scene.add(ambientLight)

    const keyLight = new THREE.DirectionalLight(0xffeedd, 8)
    keyLight.position.set(5, 5, 5)
    keyLight.castShadow = true
    keyLight.shadow.mapSize.width = 1024
    keyLight.shadow.mapSize.height = 1024
    keyLight.shadow.camera.near = 0.5
    keyLight.shadow.camera.far = 30
    keyLight.shadow.bias = -0.0005
    scene.add(keyLight)

    const rimLight = new THREE.DirectionalLight(0x6666aa, 3)
    rimLight.position.set(-3, 1, -5)
    scene.add(rimLight)

    const fillLight = new THREE.DirectionalLight(0x445566, 2)
    fillLight.position.set(0, -2, 3)
    scene.add(fillLight)

    const cubeGeo = new THREE.BoxGeometry(2, 2, 2)
    const cubeMat = new THREE.MeshStandardMaterial({
      color: 0x5a7ea0,
      roughness: 0.35,
      metalness: 0.15,
    })
    const cube = new THREE.Mesh(cubeGeo, cubeMat)
    cube.castShadow = true
    cube.receiveShadow = true
    scene.add(cube)
    sphereRef.current = cube

    const ringGeo = new THREE.TorusGeometry(1.5, 0.015, 16, 100)
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x6a8aaa,
      roughness: 0.3,
      metalness: 0.5,
    })
    const ring = new THREE.Mesh(ringGeo, ringMat)
    ring.rotation.x = -Math.PI / 2
    ring.receiveShadow = true
    ring.position.y = -1.5
    scene.add(ring)

    const gridHelper = new THREE.PolarGridHelper(4, 32, 24, 64, 0x334455, 0x222a35)
    gridHelper.position.y = -1.5
    scene.add(gridHelper)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.target.set(0, 0, 0)
    controls.enableDamping = true
    controls.dampingFactor = 0.08
    controls.minDistance = MIN_DIST
    controls.maxDistance = MAX_DIST
    controls.maxPolarAngle = Math.PI * 0.85
    controls.minPolarAngle = Math.PI * 0.05
    controls.update()
    controlsRef.current = controls

    controls.addEventListener('change', updateParams)
    controls.addEventListener('end', updateParams)

    const animate = () => {
      animFrameRef.current = requestAnimationFrame(animate)
      controls.update()
      renderer.render(scene, camera)
    }
    animate()

    updateParams()

    const handleResize = () => {
      if (!containerRef.current || !rendererRef.current || !cameraRef.current) return
      const w = containerRef.current.clientWidth
      const h = containerRef.current.clientHeight
      if (w === 0 || h === 0) return
      rendererRef.current.setSize(w, h)
      cameraRef.current.aspect = w / h
      cameraRef.current.updateProjectionMatrix()
    }

    const resizeObserver = new ResizeObserver(handleResize)
    resizeObserver.observe(containerRef.current)

    return () => {
      resizeObserver.disconnect()
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current)
      if (controlsRef.current) {
        controlsRef.current.removeEventListener('change', updateParams)
        controlsRef.current.removeEventListener('end', updateParams)
        controlsRef.current.dispose()
      }
      if (rendererRef.current) {
        rendererRef.current.dispose()
      }
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement)
      }
    }
  }, [updateParams])

  useEffect(() => {
    if (selectedTexture) {
      loadTexture(selectedTexture)
    }
  }, [selectedTexture, loadTexture])

  const display = getParamDisplay(params.azimuth, params.elevation, params.distance)

  return (
    <div className={styles.panel}>
      <div className={styles.titleRow}>
        <h2 className={styles.title}>镜头调度</h2>
      </div>

      <div className={styles.layout}>
        <div className={styles.viewport}>
          <div ref={containerRef} className={styles.canvas} />
          <div className={styles.viewportOverlay}>
            {PRESETS.map((preset) => (
              <button
                key={preset.label}
                className={styles.presetBtn}
                onClick={() => applyPreset(preset)}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.controlsPanel}>
          <div className={styles.card}>
            <label className={styles.label}>参考纹理</label>
            <div className={styles.refImageSelect}>
              <input
                type="text"
                className={styles.input}
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleLoadFromUrl()}
                placeholder="贴图URL"
              />
              <button className={styles.secondaryBtn} onClick={handleLoadFromUrl}>加载</button>
            </div>
            <div className={styles.uploadZone} onClick={() => document.getElementById('camera-file-input')?.click()}>
              点击上传纹理贴图
              <input
                id="camera-file-input"
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={handleFileUpload}
              />
            </div>
            {uploadedUrls.length > 0 && (
              <div className={styles.urlList}>
                {uploadedUrls.map((url, i) => (
                  <div
                    key={i}
                    className={`${styles.urlTag} ${url === selectedTexture ? styles.urlTagActive : ''}`}
                    onClick={() => setSelectedTexture(url)}
                  >
                    {url.slice(0, 40)}...
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className={styles.card}>
            <label className={styles.label}>相机参数</label>
            <div className={styles.paramRow}>
              <span className={styles.paramKey}>方位角</span>
              <span className={styles.paramVal}>{display.azimuth}°</span>
            </div>
            <div className={styles.paramRow}>
              <span className={styles.paramKey} />
              <span className={styles.paramDesc}>{display.azimuthDesc}</span>
            </div>
            <div className={styles.paramRow}>
              <span className={styles.paramKey}>仰角</span>
              <span className={styles.paramVal}>{display.elevation}°</span>
            </div>
            <div className={styles.paramRow}>
              <span className={styles.paramKey} />
              <span className={styles.paramDesc}>{display.elevationDesc}</span>
            </div>
            <div className={styles.paramRow}>
              <span className={styles.paramKey}>距离</span>
              <span className={styles.paramVal}>{display.distance}</span>
            </div>
            <div className={styles.paramRow}>
              <span className={styles.paramKey} />
              <span className={styles.paramDesc}>{display.distanceDesc}</span>
            </div>
          </div>

          <div className={styles.card}>
            <label className={styles.label}>镜头提示词</label>
            <div className={styles.promptsCard}>
              <div
                className={`${styles.promptBox} ${copied ? styles.promptBoxCopied : ''}`}
                onClick={copyPrompt}
                title="点击复制到剪贴板"
              >
                {prompt || '拖拽球体调整镜头...'}
              </div>
              {copied && <span className={styles.copiedToast}>已复制到剪贴板</span>}
              <div className={styles.hint}>
                拖拽鼠标旋转镜头 | 滚轮拉近拉远 | 右键平移
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
