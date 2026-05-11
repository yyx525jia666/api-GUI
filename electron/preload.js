const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electronAPI', {
  selectImages: () => ipcRenderer.invoke('dialog:selectImages'),
  uploadFile: (params) => ipcRenderer.invoke('github:uploadFile', params),
  uploadFileData: (params) => ipcRenderer.invoke('github:uploadFileData', params),
  selectDirectory: () => ipcRenderer.invoke('dialog:selectDirectory'),
  downloadAndSave: (url, saveDir) => ipcRenderer.invoke('file:downloadAndSave', url, saveDir),
})
