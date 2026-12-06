// electron/ipc/productIPC.js
import { ipcMain } from 'electron'
import prisma from '../database/client.js'

export function registerProductHandlers() {
  // 1. Route to add a new raw perfume oil concentrate
  ipcMain.removeHandler && ipcMain.removeHandler('products:create')
  ipcMain.handle('products:create', async (event, productData) => {
    try {
      // 1. Destructure the array of category IDs out of the payload
      const { categoryIds, ...restOfData } = productData

      const newProduct = await prisma.product.create({
        data: {
          barcode: restOfData.barcode,
          name: restOfData.name,
          costPerMl: parseFloat(restOfData.costPerMl),
          priceMultiplier: parseInt(restOfData.priceMultiplier) || 1, // X1, X2, X3
          stockMl: parseFloat(restOfData.stockMl) || 0.0,

          // 🔗 2. Establish links to multiple categories in the join table
          categories: {
            connect: (categoryIds || []).map((id) => ({ id: parseInt(id) }))
          }
        },
        // 🔗 3. Include 'categories' (plural!) in the returned payload
        include: { categories: true }
      })

      // 4. Safely serialize and return to the renderer process
      return { success: true, data: JSON.parse(JSON.stringify(newProduct)) }
    } catch (error) {
      return { success: false, error: error.message }
    }
  })

  // 2. Route to get products with optional search and multiplier filtering
  ipcMain.removeHandler && ipcMain.removeHandler('products:get-all')
  ipcMain.handle('products:get-all', async (event, filterOptions = {}) => {
    try {
      const { search, priceMax, multiplier } = filterOptions
      const whereClause = {}

      if (search) {
        whereClause.name = { contains: String(search), mode: 'insensitive' }
      }

      if (priceMax !== undefined && priceMax !== null && priceMax !== '') {
        whereClause.costPerMl = { lte: parseFloat(priceMax) }
      }

      if (multiplier !== undefined && multiplier !== null && multiplier !== '') {
        whereClause.priceMultiplier = parseInt(multiplier)
      }

      const products = await prisma.product.findMany({
        where: whereClause,
        include: { categories: true }, // Include category data
        orderBy: { name: 'asc' }
      })

      return { success: true, data: JSON.parse(JSON.stringify(products)) }
    } catch (error) {
      return { success: false, error: error.message }
    }
  })

  // 3. Route to get a single oil profile by ID or Barcode
  ipcMain.removeHandler && ipcMain.removeHandler('products:get-one')
  ipcMain.handle('products:get-one', async (event, lookupData) => {
    try {
      const { id, barcode } = lookupData
      const product = await prisma.product.findFirst({
        where: {
          OR: [
            id ? { id: parseInt(id) } : undefined,
            barcode ? { barcode: barcode } : undefined
          ].filter(Boolean)
        },
        include: { category: true } // Include category data
      })

      if (!product) {
        return { success: false, error: 'Perfume concentrate not found.' }
      }
      return { success: true, data: JSON.parse(JSON.stringify(product)) }
    } catch (error) {
      return { success: false, error: error.message }
    }
  })

  // 4. Route to update an oil variant (e.g., refilling liquid stock or changing tier)
  // 4. Route to update an oil variant (Flat payload version)
  ipcMain.removeHandler && ipcMain.removeHandler('products:update')
  ipcMain.handle('products:update', async (event, flatPayload) => {
    try {
      const { id, categoryIds, ...restOfData } = flatPayload

      if (!id) {
        return { success: false, error: 'Product ID is required for updating.' }
      }

      const updatedProduct = await prisma.product.update({
        where: { id: parseInt(id) },
        data: {
          name: restOfData.name,
          costPerMl:
            restOfData.costPerMl !== undefined && restOfData.costPerMl !== ''
              ? parseFloat(restOfData.costPerMl)
              : undefined,
          priceMultiplier:
            restOfData.priceMultiplier !== undefined && restOfData.priceMultiplier !== ''
              ? parseInt(restOfData.priceMultiplier)
              : undefined,
          stockMl:
            restOfData.stockMl !== undefined && restOfData.stockMl !== ''
              ? parseFloat(restOfData.stockMl)
              : undefined,

          categories: {
            set: (categoryIds || []).map((catId) => ({ id: parseInt(catId) }))
          }
        },
        include: { categories: true }
      })

      return { success: true, data: JSON.parse(JSON.stringify(updatedProduct)) }
    } catch (error) {
      console.error('IPC Update Error:', error)
      return { success: false, error: error.message }
    }
  })

  // 5. Route to delete an oil from inventory entirely
  ipcMain.removeHandler && ipcMain.removeHandler('products:delete')
  ipcMain.handle('products:delete', async (event, id) => {
    try {
      await prisma.product.delete({
        where: { id: parseInt(id) }
      })
      return { success: true, message: 'Perfume profile deleted successfully.' }
    } catch (error) {
      return { success: false, error: error.message }
    }
  })
}
