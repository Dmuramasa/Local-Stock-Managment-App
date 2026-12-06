import { app, shell, BrowserWindow, ipcMain, dialog } from 'electron'
import { join, extname } from 'path' // Added extname here
import fs from 'fs' // Added fs to read the image file
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import { registerProductHandlers } from '../../electron/ipc/productIPC.js'
import { registerSaleHandlers } from '../../electron/ipc/saleIPC.js'
import { registerAuthHandlers } from '../../electron/ipc/authIPC.js'
import { registerBottleHandlers } from '../../electron/ipc/bottleIPC.js'
import { registerCategoryHandlers } from '../../electron/ipc/categoryIPC.js'
import { setupDashboardIPCs } from '../../electron/ipc/dashboardIpc.js'
import { registerNotificationHandlers } from '../../electron/ipc/notificationIPC.js'
import { registerSettingsHandlers } from '../../electron/ipc/settingsIPC.js'

function createWindow() {
  // Create the browser window.
  const mainWindow = new BrowserWindow({
    width: 1280,
    height: 900,
    minWidth: 1050,
    minHeight: 700,
    show: false,
    autoHideMenuBar: true,
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
    preload: join(__dirname, '../preload/index.mjs'),
    sandbox: false,
    contextIsolation: true,
    nodeIntegration: false
}
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  // HMR for renderer base on electron-vite cli.
  // Load the remote URL for development or the local html file for production.
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }

  registerProductHandlers()
  registerSaleHandlers()
  registerAuthHandlers()
  registerBottleHandlers()
  registerCategoryHandlers()
  setupDashboardIPCs()
  registerNotificationHandlers()
  registerSettingsHandlers()
}

// This method will be called when Electron has finished initialization
app.whenReady().then(() => {
  // Set app user model id for windows
  electronApp.setAppUserModelId('com.electron')

  // Default open or close DevTools by F12 in development
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  // IPC test
  ipcMain.on('ping', () => console.log('pong'))
  ipcMain.handle('read-image-base64', async (event, filePath) => {
    try {
      if (!filePath || !fs.existsSync(filePath)) {
        return { success: false, error: 'File does not exist' }
      }

      const fileBuffer = fs.readFileSync(filePath)
      let extensionName = extname(filePath).replace('.', '').toLowerCase()

      // Normalize safe mime types (e.g., jpg -> jpeg)
      if (extensionName === 'jpg') extensionName = 'jpeg'

      const base64Image = `data:image/${extensionName};base64,${fileBuffer.toString('base64')}`

      return {
        success: true,
        data: base64Image
      }
    } catch (err) {
      console.error('Error reading saved image file:', err)
      return { success: false, error: err.message }
    }
  })
  // FIX: Isolated and fully completed the openImage dialog channel
  ipcMain.handle('dialog:openImage', async () => {
    const result = await dialog.showOpenDialog({
      title: 'Select Product Reference Image',
      properties: ['openFile'],
      filters: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'webp', 'svg'] }]
    })

    // If the user cancelled the dialog, return failure cleanly
    if (result.canceled || result.filePaths.length === 0) {
      return { success: false }
    }

    const filePath = result.filePaths[0]

    try {
      // Convert the file into a base64 Data URI string so Vue can render it directly
      const fileBuffer = fs.readFileSync(filePath)
      const extensionName = extname(filePath).replace('.', '')
      const base64Image = `data:image/${extensionName};base64,${fileBuffer.toString('base64')}`

      return {
        success: true,
        filePath: filePath, // This goes into your database
        previewUrl: base64Image // This is used by your Vue <img> src tag
      }
    } catch (err) {
      console.error('Error reading image file:', err)
      return { success: false, error: err.message }
    }
  })

  // Boot the UI layout window
  createWindow()

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

// Quit when all windows are closed, except on macOS.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
