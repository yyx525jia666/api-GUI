# GPT-Image-2 GUI 桌面应用 — 实施计划

## 一、概要

构建一个 Electron + React + Three.js 桌面应用，作为速创API（wuyinkeji.com）GPT-Image-2 图片生成接口的图形化客户端。核心功能包括：提示词模板编辑管理、GitHub 参考图自动上传与外链提取、3D 球体镜头调度工具（360°旋转/拉近拉远/生成镜头提示词），整体采用深色优雅主题统一风格。

## 二、当前状态分析

- 工作区 `e:\历史文件\api GUI` 为空目录，全新项目。
- API 信息已明确：
  - 生成接口：`POST https://api.wuyinkeji.com/api/async/image_gpt`
  - 认证方式：Header `Authorization` + `Content-Type: application/json`
  - 请求参数：`prompt`(必填), `size`(可选，支持 auto/1:1/16:9 等14种比例), `urls`(可选，参考图片URL数组)
  - 返回：`{code, msg, data: {id, count}}`，异步模式，通过 GET 带 id 参数轮询获取结果
- GitHub 仓库：`https://github.com/yyx525jia666/justajoke`，按日期分目录（如 `main/2026/04/23/`），raw URL 格式为 `https://raw.githubusercontent.com/yyx525jia666/justajoke/main/2026/04/23/filename.jpg`

## 三、技术选型

| 层面 | 选择 | 理由 |
|------|------|------|
| 桌面框架 | Electron 28+ | 用户明确要求 Electron 桌面应用 |
| 前端框架 | React 18 + Vite | 组件化开发，适合多面板复杂交互 |
| 3D 渲染 | Three.js | 镜头调度工具需要 WebGL 3D 球体交互 |
| GitHub API | @octokit/rest | 官方 GitHub REST API 客户端，上传图片 |
| HTTP 请求 | 原生 fetch（Electron renderer） | 调用速创API，无需额外依赖 |
| 本地存储 | electron-store | 持久化 API Key、Token、模板、历史记录 |
| 样式方案 | CSS Modules + CSS 变量 | 统一暗色主题，glass-morphism 风格 |
| 打包 | electron-builder | 打包为 Windows .exe |

## 四、项目结构

```
e:\历史文件\api GUI\
├── package.json
├── vite.config.js
├── index.html
├── electron/
│   ├── main.js                # Electron 主进程
│   ├── preload.js             # 预加载脚本，暴露 IPC 接口
│   └── github.js              # GitHub API 上传/外链提取逻辑
├── src/
│   ├── main.jsx               # React 入口
│   ├── App.jsx                # 根布局（左侧导航 + 右侧面板）
│   ├── App.module.css
│   ├── components/
│   │   ├── Sidebar.jsx        # 左侧导航栏
│   │   ├── Sidebar.module.css
│   │   ├── ApiConfig.jsx      # API 密钥与端点配置面板
│   │   ├── ApiConfig.module.css
│   │   ├── PromptEditor.jsx   # 提示词编辑器 + 一键发送
│   │   ├── PromptEditor.module.css
│   │   ├── TemplateManager.jsx # 模板保存/加载/删除管理
│   │   ├── TemplateManager.module.css
│   │   ├── GitHubManager.jsx  # GitHub 上传 & 外链提取面板
│   │   ├── GitHubManager.module.css
│   │   ├── CameraController.jsx # 3D 球体镜头调度工具
│   │   ├── CameraController.module.css
│   │   ├── ResultViewer.jsx   # 生成结果展示与历史
│   │   └── ResultViewer.module.css
│   ├── hooks/
│   │   ├── useApi.js          # API 调用 hook
│   │   ├── useTemplates.js    # 模板管理 hook
│   │   └── useGitHub.js       # GitHub 操作 hook
│   ├── styles/
│   │   └── theme.css          # 全局 CSS 变量（颜色/字体/间距）
│   └── utils/
│       └── cameraPrompt.js    # 相机参数→自然语言提示词转换
```

## 五、模块详细设计

### 5.1 全局主题 (`theme.css`)

- **色调**：深色底（#0f0f1a / #1a1a2e）+ 柔和金/琥珀色点缀（#d4a574 / #e8c97a）
- **卡片**：半透明玻璃质感（`backdrop-filter: blur()` + 微妙边框）
- **字体**：系统默认中文字体栈，代码区用等宽字体
- **动效**：面板切换 fade+slide，按钮 hover 微缩放，输入框 focus 发光边框
- **布局**：左侧 220px 固定导航 + 右侧弹性内容区

### 5.2 左侧导航 (`Sidebar.jsx`)

- Logo 区：应用名称 "GPT-Image Studio"
- 导航项（图标+文字）：
  1. 🖼️ 图片生成
  2. 📝 提示词模板
  3. 📷 GitHub 图床
  4. 🎥 镜头调度
  5. ⚙️ API 设置
- 底部：版本号 + GitHub 仓库链接

### 5.3 API 配置面板 (`ApiConfig.jsx`)

- **API Key 输入框**（密码类型，带显示/隐藏切换）
- **生成接口地址**（默认 `https://api.wuyinkeji.com/api/async/image_gpt`，可编辑）
- **结果查询接口地址**（默认同域名下轮询，可编辑）
- **轮询间隔**（滑块，1-10秒）
- **连接测试按钮**：发送轻量请求验证配置
- 所有配置通过 `electron-store` 持久化

### 5.4 提示词模板系统 (`PromptEditor.jsx` + `TemplateManager.jsx`)

**PromptEditor：**
- 多行文本编辑器（textarea，等宽字体，行号显示）
- 底部工具栏：图像比例选择器（14种比例下拉）、参考图 URL 列表
- "生成图片" 按钮（主操作，金色高亮）
- 字符计数 + 实时预览请求体 JSON

**TemplateManager：**
- 模板列表（侧边栏/弹出面板）
- 每个模板：名称、提示词内容、预设比例、预设参考图
- 操作：新建、保存当前为模板、加载模板、删除模板、导出/导入 JSON
- 存储：`electron-store` 中 `templates` 数组

### 5.5 GitHub 图床管理 (`GitHubManager.jsx`)

**配置区：**
- GitHub Personal Access Token 输入（需 `repo` 权限）
- 仓库路径（默认 `yyx525jia666/justajoke`）
- 分支（默认 `main`）
- 基础路径（默认 `{YYYY}/{MM}/{DD}`，自动替换日期）

**上传区：**
- 拖拽或点击上传图片文件
- 支持批量上传（多选文件）
- 上传进度条
- 上传完成后自动显示 raw URL 列表

**外链管理：**
- 已上传图片列表（显示缩略图 + raw URL）
- 一键复制外链按钮
- "添加到当前参考图" 按钮（将 URL 加入当前生成请求的 urls 数组）
- 一键清除已选参考图

**技术实现：**
- 主进程 `github.js` 处理文件读取 + Base64 编码 + GitHub API 调用
- 使用 `@octokit/rest` 调用 `repos.createOrUpdateFileContents`
- Raw URL 格式：`https://raw.githubusercontent.com/{owner}/{repo}/{branch}/{path}/{filename}`

### 5.6 3D 镜头调度工具 (`CameraController.jsx`)

这是应用的核心亮点功能。

**3D 场景：**
- 使用 Three.js 渲染一个球体（半径可调），球体贴上用户上传的参考图纹理
- 周围渲染参考网格/地面环，帮助感知空间方向
- 灯光：环境光 + 方向光（模拟主光源）

**交互控制：**
- **OrbitControls**：鼠标拖拽旋转（360° 水平 + 180° 垂直），滚轮缩放（拉近/拉远）
- **控制面板**（右侧或底部）：
  - 方位角（Azimuth）：0°~360°，显示数值
  - 仰角（Elevation）：-90°~90°
  - 距离（Distance）：滑块显示相对距离
  - 重置视角按钮
  - 预设视角快捷按钮：正面、侧面、背面、俯视、仰视、特写、远景

**提示词生成（`cameraPrompt.js`）：**
- 将相机参数映射为自然语言摄影术语：
  - 方位角 → "正面拍摄" / "侧面45度角" / "背面"
  - 仰角 → "平视" / "俯视" / "仰视(低角度)"
  - 距离 → "特写镜头" / "中景" / "远景/广角"
  - 组合示例："从对象右侧45度角的低角度特写镜头，营造威严感"
- **一键复制**按钮，复制后可直接粘贴到提示词编辑器

**参考图处理：**
- 支持从本地上传或从 GitHub 外链加载参考图
- 图片自动裁剪/缩放适配球体贴图

### 5.7 结果查看 (`ResultViewer.jsx`)

- 异步轮询：提交生成请求后，按设定间隔轮询结果接口
- 轮询状态指示器（动画加载中 / 成功 / 失败）
- 生成结果展示：图片预览 + 下载按钮 + 复制图片URL
- 生成历史列表（按时间倒序），存储到 `electron-store`
- 每条历史记录：时间戳、提示词、比例、参考图、生成结果 URL、请求 ID

## 六、数据流

```
用户操作
  │
  ├─ 编辑提示词 ──→ PromptEditor
  │                    │
  ├─ 上传参考图 ──→ GitHubManager ──→ GitHub API ──→ raw URL
  │                    │                              │
  ├─ 镜头调度 ────→ CameraController ──→ cameraPrompt.js ──→ 镜头提示词文本
  │                                                          │
  └─ 点击生成 ────→ 组装请求体 {prompt, size, urls} ────────┘
                         │
                         ▼
                  POST /api/async/image_gpt
                         │
                         ▼
                  返回 {id}
                         │
                         ▼
                  轮询 GET /result?id=xxx
                         │
                         ▼
                  返回图片URL ──→ ResultViewer 展示
```

## 七、关键实现细节

### 7.1 Electron 主进程 (`electron/main.js`)

```javascript
// 核心职责：
// 1. 创建 BrowserWindow，加载 Vite dev server 或打包后的静态文件
// 2. 通过 IPC 暴露 GitHub 上传接口（避免在主进程处理文件）
// 3. 处理文件对话框（选择图片上传）
// 4. 窗口管理（最小尺寸 1200x800）
```

### 7.2 Preload 脚本 (`electron/preload.js`)

```javascript
// 通过 contextBridge 安全暴露以下 API：
// - github.uploadImage(filePath, token, repo, branch, basePath)
// - github.getRawUrl(owner, repo, branch, path)
// - dialog.selectImages()
// - store.get(key) / store.set(key, value)
```

### 7.3 安全注意事项

- API Key 和 GitHub Token 存储在 `electron-store` 中（加密存储）
- 不在 renderer 进程中直接暴露 Node.js API，通过 preload 桥接
- GitHub Token 仅用于 `repo` 范围，最小权限原则
- HTTP 请求在 renderer 进程通过 fetch 发起（API 调用不涉及敏感本地资源）

## 八、实施步骤

按优先级和依赖关系排序：

### Step 1: 项目初始化
- 创建 `package.json`，安装依赖（electron, react, vite, three, @octokit/rest, electron-store, electron-builder）
- 配置 `vite.config.js`（支持 React + Electron）
- 创建 `electron/main.js` 和 `electron/preload.js`
- 创建 `index.html` 和 `src/main.jsx`

### Step 2: 全局样式与布局框架
- 创建 `src/styles/theme.css`（CSS 变量、暗色主题）
- 创建 `App.jsx` + `App.module.css`（左右分栏布局）
- 创建 `Sidebar.jsx` + `Sidebar.module.css`（导航切换）

### Step 3: API 配置模块
- 创建 `ApiConfig.jsx` + 样式
- 创建 `useApi.js` hook（封装 fetch 调用）
- 集成 `electron-store` 持久化配置

### Step 4: 提示词编辑器与模板系统
- 创建 `PromptEditor.jsx` + 样式
- 创建 `TemplateManager.jsx` + 样式
- 创建 `useTemplates.js` hook
- 实现模板 CRUD + 导入导出

### Step 5: GitHub 图床模块
- 创建 `electron/github.js`（主进程 GitHub API 封装）
- 创建 `GitHubManager.jsx` + 样式
- 创建 `useGitHub.js` hook
- 实现图片上传、外链提取、一键复制、添加到参考图

### Step 6: 3D 镜头调度工具
- 创建 `CameraController.jsx` + Three.js 场景
- 实现 OrbitControls 交互
- 实现参考图球体贴图
- 创建 `src/utils/cameraPrompt.js`（参数→提示词转换）
- 添加控制面板 + 预设视角

### Step 7: 结果查看与生成流程
- 创建 `ResultViewer.jsx` + 样式
- 实现异步轮询逻辑
- 实现历史记录存储与展示
- 串联完整生成流程：提示词编辑 → 发送 → 轮询 → 展示

### Step 8: 整合测试与打包配置
- 所有面板切换逻辑
- 端到端流程验证
- 配置 `electron-builder` 打包为 Windows .exe
- 最终样式打磨与动效优化

## 九、验收标准

1. **API 配置**：能保存 API Key，连接测试返回正确/错误状态
2. **提示词模板**：能新建、保存、加载、删除模板，能导出/导入 JSON
3. **GitHub 上传**：选择图片→上传到指定仓库日期目录→获取 raw URL→一键复制
4. **外链提取**：已上传图片列表可查看，raw URL 可一键复制，可添加到参考图列表
5. **镜头调度**：3D 球体可拖拽旋转360°、滚轮缩放，参考图正确贴图，实时显示角度/距离参数
6. **镜头提示词**：根据当前相机参数生成自然语言提示词，支持一键复制
7. **图片生成**：填写提示词+选择比例+添加参考图URL→点击生成→异步轮询→展示结果
8. **UI 风格**：全局暗色主题统一，玻璃质感卡片，流畅动效，优雅排版

## 十、假设与约束

1. 用户已有 wuyinkeji.com 的 API Key 和 GitHub Personal Access Token（`repo` 权限）
2. 结果查询接口默认与生成接口同域名，具体路径在实现时根据实际情况配置
3. 参考图建议使用 jpg/png/webp 格式，单张不超过 GitHub 的 100MB 限制
4. 仅支持 Windows 平台打包（用户当前环境为 Windows）
5. 镜头调度工具中的参考图球体贴图仅支持单张图片，如需多角度参考可上传多张
