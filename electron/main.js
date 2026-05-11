const { app, BrowserWindow, ipcMain, dialog } = require('electron')
const path = require('path')
const fs = require('fs')
const https = require('https')
const http = require('http')
const { uploadImage, uploadImageData } = require('./github')

let mainWindow = null

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1200,
    minHeight: 800,
    title: 'GPT-Image Studio',
    backgroundColor: '#080c14',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: false,
    },
  })

  if (!app.isPackaged) {
    mainWindow.loadURL('http://localhost:5173')
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  }
}

app.whenReady().then(() => {
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

ipcMain.handle('dialog:selectImages', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: '图片文件', extensions: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp'] },
    ],
  })
  return result
})

ipcMain.handle('github:uploadFile', async (_event, { filePath, token, repo, branch, basePath }) => {
  try {
    const result = await uploadImage(filePath, token, repo, branch, basePath)
    return { success: true, data: result }
  } catch (error) {
    return { success: false, error: error.message }
  }
})

ipcMain.handle('github:uploadFileData', async (_event, { fileName, content, token, repo, branch, basePath }) => {
  try {
    const result = await uploadImageData({ fileName, content, token, repo, branch, basePath })
    return { success: true, data: result }
  } catch (error) {
    return { success: false, error: error.message }
  }
})

ipcMain.handle('dialog:selectDirectory', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory', 'createDirectory'],
    title: '选择图片保存文件夹',
  })
  if (result.canceled) return null
  return result.filePaths[0]
})

ipcMain.handle('file:downloadAndSave', async (_event, url, saveDir) => {
  const dir = saveDir || path.join(app.getPath('pictures'), 'GPT-Image-Studio')
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true })
  }
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
  const ext = '.png'
  const fileName = `gpt-image-${timestamp}${ext}`
  const filePath = path.join(dir, fileName)

  return new Promise((resolve, reject) => {
    const protocol = url.startsWith('https') ? https : http
    protocol.get(url, (response) => {
      if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
        const redirect = response.headers.location
        resolve(ipcMain.emit('file:downloadAndSave-sync', { url: redirect, saveDir: dir }))
        // Recursive redirect handling is tricky with IPC, just download the redirect
        const protocol2 = redirect.startsWith('https') ? https : http
        protocol2.get(redirect, (resp2) => {
          const chunks = []
          resp2.on('data', (chunk) => chunks.push(chunk))
          resp2.on('end', () => {
            const buffer = Buffer.concat(chunks)
            fs.writeFileSync(filePath, buffer)
            resolve({ success: true, filePath })
          })
          resp2.on('error', (err) => reject(err))
        })
        return
      }
      const chunks = []
      response.on('data', (chunk) => chunks.push(chunk))
      response.on('end', () => {
        const buffer = Buffer.concat(chunks)
        fs.writeFileSync(filePath, buffer)
        resolve({ success: true, filePath })
      })
      response.on('error', (err) => reject(err))
    }).on('error', (err) => {
      reject(err)
    })
  })
})
