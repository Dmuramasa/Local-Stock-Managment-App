// src/preload/index.js
import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

// Custom APIs for your store database functions
const storeAPI = {
  // 🔑 AUTHENTICATION METHODS
  login: (credentials) => ipcRenderer.invoke('auth:login', credentials),
  updateCredentials: (newDetails) => ipcRenderer.invoke('auth:update-credentials', newDetails),

  // 🧪 RAW PERFUME OIL CONCENTRATES METHODS
  createProduct: (productData) => ipcRenderer.invoke('products:create', productData),
  getProducts: () => ipcRenderer.invoke('products:get-all'), // Renamed to match Vue call
  getAllProducts: () => ipcRenderer.invoke('products:get-all'), // Kept for safety
  getOneProduct: (lookupData) => ipcRenderer.invoke('products:get-one', lookupData),
  updateProduct: (id, updateData) => ipcRenderer.invoke('products:update', { id, updateData }),
  deleteProduct: (id) => ipcRenderer.invoke('products:delete', id),

  // 🍾 GLASSWARE BOTTLE METHODS (Added these so your system can fetch bottle sizes!)
  createBottle: (bottleData) => ipcRenderer.invoke('bottles:create', bottleData),
  getBottles: () => ipcRenderer.invoke('bottles:get-all'), 
  getAllBottles: () => ipcRenderer.invoke('bottles:get-all'),
  deleteBottle: (id) => ipcRenderer.invoke('bottles:delete', id),

  // 💳 SHOPPING CART / SALES SYSTEM METHODS
  logSale: (cartItems) => ipcRenderer.invoke('sales:log', cartItems),
  getSalesReport: (filters) => ipcRenderer.invoke('sales:get-report', filters),
  deleteSale: (id) => ipcRenderer.invoke('sales:delete', id),
  getTopProducts: (limit) => ipcRenderer.invoke('sales:get-top-products', limit),
  getDashboardSummary: () => ipcRenderer.invoke('sales:get-dashboard-summary'),

  // 🛠️ UNIVERSAL DIRECT RUN PASSTHROUGH
  // This allows window.api.invoke('channel', data) to work directly inside simple views!
  invoke: (channel, data) => ipcRenderer.invoke(channel, data),
  openImageDialog: () => ipcRenderer.invoke('dialog:openImage'),
    readImageBase64: (filePath) => ipcRenderer.invoke('read-image-base64', filePath),

}

// Safely expose these APIs to the frontend renderer process
if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', storeAPI) // Accessible via window.api
  } catch (error) {
    console.error(error)
  }
} else {
  window.electron = electronAPI
  window.api = storeAPI
}