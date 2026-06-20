// src/preload/index.js
import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

// Custom APIs for your store database functions
const storeAPI = {
  // Auth Methods
login: (credentials) => ipcRenderer.invoke('auth:login', credentials),
  updateCredentials: (newDetails) => ipcRenderer.invoke('auth:update-credentials', newDetails),
  // Product Methods
  createProduct: (productData) => ipcRenderer.invoke('products:create', productData),
  getAllProducts: () => ipcRenderer.invoke('products:get-all'),
  getOneProduct: (lookupData) => ipcRenderer.invoke('products:get-one', lookupData),
  updateProduct: (id, updateData) => ipcRenderer.invoke('products:update', { id, updateData }),
  deleteProduct: (id) => ipcRenderer.invoke('products:delete', id),

  // Sales Methods
  logSale: (saleData) => ipcRenderer.invoke('sales:log', saleData),
  getSalesReport: (filters) => ipcRenderer.invoke('sales:get-report', filters),
  deleteSale: (id) => ipcRenderer.invoke('sales:delete', id),
  getTopProducts: (limit) => ipcRenderer.invoke('sales:get-top-products', limit),
  getDashboardSummary: () => ipcRenderer.invoke('sales:get-dashboard-summary')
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