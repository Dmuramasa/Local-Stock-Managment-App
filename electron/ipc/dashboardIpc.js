// src/main/dashboardIpc.js
import { ipcMain } from 'electron'
import prisma from '../database/client.js'

/**
 * Registers all Dashboard and Analytics IPC handlers.
 */
export function setupDashboardIPCs() {
  
  // 1. Core Metrics Summary Channel
  ipcMain.removeHandler && ipcMain.removeHandler('get-dashboard-summary')
  ipcMain.handle('get-dashboard-summary', async () => {
    try {
      const todayStart = new Date()
      todayStart.setHours(0, 0, 0, 0)

      const revenueToday = await prisma.sale.aggregate({
        _sum: { totalRevenue: true },
        where: { createdAt: { gte: todayStart } }
      })

      const totals = await prisma.sale.aggregate({
        _sum: { totalRevenue: true, totalCost: true }
      })

      const glassStockTotal = await prisma.bottle.count()
      const oilStockTotal = await prisma.product.aggregate({
        _sum: { stockMl: true }
      })

      return {
        success: true,
        data: {
          revenueToday: revenueToday._sum.totalRevenue || 0,
          totalProfit: (totals._sum.totalRevenue || 0) - (totals._sum.totalCost || 0),
          glassStockTotal,
          oilStockTotal: oilStockTotal._sum.stockMl || 0
        }
      }
    } catch (error) {
      console.error('[IPC ERROR] get-dashboard-summary failed:', error)
      return { success: false, error: error.message }
    }
  })

  // 2. Comprehensive Deep Sales Report History Channel
  ipcMain.removeHandler && ipcMain.removeHandler('get-sales-report')
  ipcMain.handle('get-sales-report', async () => {
    try {
      const salesRecords = await prisma.sale.findMany({
        orderBy: { createdAt: 'desc' },
        include: {
          items: {
            include: {
              product: true,
              bottle: true
            }
          }
        }
      })

      const formattedSales = salesRecords.map((sale) => ({
        ...sale,
        items: sale.items.map((item) => ({
          id: item.id,
          quantitySold: item.quantitySold,
          product: {
            id: item.product?.id,
            name: item.product?.name
          },
          bottle: {
            id: item.bottle?.id,
            name: item.bottle?.name
          }
        }))
      }))

      return {
        success: true,
        data: {
          sales: JSON.parse(JSON.stringify(formattedSales))
        }
      }
    } catch (error) {
      console.error('[IPC ERROR] get-sales-report failed:', error)
      return { success: false, error: error.message }
    }
  })

  // 3. Products List Sync Channel (For Stock Metrics and Filters)
  ipcMain.removeHandler && ipcMain.removeHandler('get-products')
  ipcMain.handle('get-products', async () => {
    try {
      const products = await prisma.product.findMany({
        select: {
          id: true,
          barcode: true,
          name: true,
          stockMl: true,
          costPerMl: true,
          priceMultiplier: true
        }
      })
      return {
        success: true,
        data: JSON.parse(JSON.stringify(products))
      }
    } catch (error) {
      console.error('[IPC ERROR] get-products failed:', error)
      return { success: false, error: error.message }
    }
  })
}