之前玩image-2的api发现没地方用，用POSTMAN又麻烦，就搞了一个GUI，直接用的本身的github本身的图床，除了没有隐私其他没毛，然后加了一个镜头调度的控制，比较方便

经过测试发现全是bug，随缘吧(⊙o⊙)…

要准备：

1.api key：我这里默认是智创 api https://api.wuyinkeji.com/doc/53

2.github的token，支持repo就行 可以参考 [https://blog.csdn.net/u014303349/article/details/133833184](https://zhuanlan.zhihu.com/p/501872439)

3.一个用来放的图片仓库

## 🚀 快速开始
直接下载安装 releases 即可



# GPT-Image Studio

GPT-Image Studio 是一款基于 Electron 开发的企业级 API 图片生成桌面客户端。它旨在为创作者提供一个高效、直观的界面，用于通过 GPT-Image-2 等 API 生成高质量图片，并集成了强大的镜头控制、模板管理及 GitHub 图床同步功能。

## ✨ 功能特性

- **🚀 快速生成**: 界面化的 API 调用，告别复杂的命令行或代码编写。
- **📸 镜头控制**: 内续集成了镜头位置、旋转、焦距等参数的可视化调节工具。
- **📂 模板管理**: 轻松保存和加载常用的 Prompt 模板，提高创作效率。
- **☁️ GitHub 同步**: 生成的图片可自动上传至个人 GitHub 仓库（由 `electron/github.js` 支持），获取 Raw 链接。
- **🖥️ 跨平台支持**: 基于 Electron 架构，支持 Windows 构建（已优化 NSIS 安装程序）。
- **🎨 现代 UI**: 使用 React + CSS Modules 构建的优雅暗色主题界面。

## 🛠️ 技术栈

- **前端**: React, Vite, Three.js (用于 Camera 控制)
- **桌面运行**: Electron
- **部署发布**: GitHub Actions & Electron-Builder
- **API 通讯**: Octokit (GitHub API), Fetch


### 1. 克隆仓库
```bash
git clone https://github.com/你的用户名/gpt-image-studio.git
cd gpt-image-studio
```

### 2. 安装依赖
```bash
npm install
```

### 3. 开发模式运行
```bash
npm run electron:dev
```

### 4. 构建软件
```bash
npm run electron:build
```

## 📖 使用教程

1. **API 配置**: 启动软件后，在侧边栏的“设置”中配置您的 API Key。
2. **编写 Prompt**: 在主编辑区输入您的图片生成需求，或从“模板库”加载预设。
3. **调整镜头**: 使用可选的镜头控制器（CameraController）微调视角参数，系统会自动将其转化为 Prompt 语法。
4. **保存与分享**: 点击生成后，图片会显示在结果面板。若配置了 GitHub Token，可一键同步至云端。

## 📦 发布 Release 版本

该项目已配置 GitHub Actions。当您推送以 `v` 开头的标签（如 `v1.0.0`）到 GitHub 仓库时，会自动触发构建流程并发布 Release 版本。

```bash
git tag v1.0.0
git push origin v1.0.0
```

## 📄 开源协议

MIT License
