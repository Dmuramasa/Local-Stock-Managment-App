<script setup>
import { ref, onActivated, computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  CalendarDays,
  ChartNoAxesCombined,
  Clock3,
  Droplet,
  Package,
  Search,
  X
} from 'lucide-vue-next'
import TimelineChart from './TimelineChart.vue'
import ComparisonChart from './ComparisonChart.vue'

const { t } = useI18n()

// API Data States
const todayRevenue = ref(0)
const todayNetProfit = ref(0)
const glassStockCount = ref(0)
const pastSales = ref([])
const productsList = ref([])

// UI Filter States
const searchQuery = ref('')
const startDate = ref('')
const endDate = ref('')
const timelineProductFilter = ref('all')
const comparisonSelectedProducts = ref([])

// 🔢 Pagination States
const currentPage = ref(1)
const itemsPerPage = ref(10)

// 🔍 Modal Details Management States
const isDetailsModalOpen = ref(false)
const activeSelectedSale = ref(null)

const loadDashboardData = async () => {
  const summary = await window.api.getDashboardSummary?.()
  if (summary?.success) {
    todayRevenue.value = summary.data.revenueToday || 0
    todayNetProfit.value = summary.data.netProfitToday ?? summary.data.totalProfit ?? 0
    glassStockCount.value = summary.data.glassStockTotal || 0
  }

  const report = await window.api.getSalesReport?.({})
  if (report?.success) {
    pastSales.value = report.data.sales || []
  }

  const prods = await window.api.getProducts?.()
  if (prods?.success) {
    productsList.value = prods.data || []
  }
}

const oilProductsStock = computed(() => {
  return productsList.value.filter(
    (product) => product && (product.name || product.id !== undefined)
  )
})

const oilProductCount = computed(() => {
  return oilProductsStock.value.length
})

const oilStockUnits = computed(() => {
  return oilProductsStock.value.reduce((total, product) => {
    return total + Number(product?.stockMl ?? product?.stock ?? 0)
  }, 0)
})

// 1. Master Filtered Array (Search + Dates)
const filteredSales = computed(() => {
  return pastSales.value.filter((sale) => {
    const matchesId = String(sale.id).includes(searchQuery.value)
    const matchesItems = sale.items?.some((item) => {
      const oilName = item.product?.name?.toLowerCase() || ''
      const bottleName = item.bottle?.name?.toLowerCase() || ''
      return (
        oilName.includes(searchQuery.value.toLowerCase()) ||
        bottleName.includes(searchQuery.value.toLowerCase())
      )
    })
    const matchesSearch = !searchQuery.value || matchesId || matchesItems

    let matchesDateRange = true
    const saleTimestamp = new Date(sale.createdAt).setHours(0, 0, 0, 0)

    if (startDate.value) {
      const startTimestamp = new Date(startDate.value).setHours(0, 0, 0, 0)
      if (saleTimestamp < startTimestamp) matchesDateRange = false
    }

    if (endDate.value) {
      const endTimestamp = new Date(endDate.value).setHours(0, 0, 0, 0)
      if (saleTimestamp > endTimestamp) matchesDateRange = false
    }

    return matchesSearch && matchesDateRange
  })
})

const totalPages = computed(() => {
  return Math.ceil(filteredSales.value.length / itemsPerPage.value) || 1
})

const paginatedSales = computed(() => {
  const start = (currentPage.value - 1) * itemsPerPage.value
  const end = start + itemsPerPage.value
  return filteredSales.value.slice(start, end)
})

watch([searchQuery, startDate, endDate], () => {
  currentPage.value = 1
})

const changePage = (page) => {
  if (page >= 1 && page <= totalPages.value) {
    currentPage.value = page
  }
}

const handleToggleComparison = (id) => {
  const index = comparisonSelectedProducts.value.indexOf(id)
  if (index > -1) {
    comparisonSelectedProducts.value.splice(index, 1)
  } else {
    if (comparisonSelectedProducts.value.length >= 5) {
      alert(t('dashboard.maxCompare'))
      return
    }
    comparisonSelectedProducts.value.push(id)
  }
}

const clearDateRange = () => {
  startDate.value = ''
  endDate.value = ''
}

const cancelSale = async (id) => {
  if (!confirm(t('dashboard.cancelConfirm'))) return

  // 1. Fetch current configurations from localStorage
  const currentStockMl = parseFloat(localStorage.getItem('setting_alcohol_stock')) || 10000.0
  const settingsPayload = {
    alcoholPricePerLiter: parseFloat(localStorage.getItem('setting_alcohol_price')) || 1200.0,
    defaultOilPercentage: parseFloat(localStorage.getItem('setting_oil_percentage')) || 20.0
  }

  // 2. Call deleteSale passing the structured object required by the backend
  const res = await window.api.deleteSale?.({
    saleId: id,
    settings: settingsPayload
  })

  if (res?.success) {
    // 🟢 Restore the precisely calculated bulk alcohol back to your local stock
    const alcoholRefunded = res.refundedAlcoholMl || 0
    if (alcoholRefunded > 0) {
      const newStock = currentStockMl + alcoholRefunded
      localStorage.setItem('setting_alcohol_stock', newStock.toFixed(1))
    }

    // 3. Refresh dashboard charts, analytics KPIs, and local state
    loadDashboardData()
  } else {
    alert(t('sales.deleteError', { message: res?.error || 'Could not process refund' }))
  }
}

// Open modal handler
const openSaleDetails = (sale) => {
  activeSelectedSale.value = sale
  isDetailsModalOpen.value = true
}

const closeDetailsModal = () => {
  activeSelectedSale.value = null
  isDetailsModalOpen.value = false
}

// Helper calculation to isolate profit margins per single product item inside the template scope
const calculateItemProfit = (item) => {
  const quantitySold = Number(item?.quantitySold ?? 1)
  const unitPrice = Number(item?.priceAtSale ?? item?.pricePaid ?? item?.price ?? 0)
  const unitCost = Number(item?.costAtSale ?? 0)

  if (item?.isFidelity || item?.isFree || unitPrice === 0) {
    return 0
  }

  return (unitPrice - unitCost) * quantitySold
}

// Loops through all products in a selected receipt block to provide the global aggregate profit metric
const calculateTotalSaleProfit = (sale) => {
  if (!sale || !sale.items) return 0
  return sale.items.reduce((sum, item) => sum + calculateItemProfit(item), 0)
}

onActivated(() => {
  loadDashboardData()
})
</script>

<template>
  <div class="dashboard-container">
    <header class="dashboard-header">
      <div class="header-title">
        <ChartNoAxesCombined :size="24" class="header-icon" aria-hidden="true" />
        <div>
          <h2>{{ t('dashboard.title') }}</h2>
          <p class="subtitle">{{ t('dashboard.subtitle') }}</p>
        </div>
      </div>
    </header>

    <section class="metrics-grid">
      <div class="metric-card gold-border">
        <span class="metric-label">{{ t('dashboard.profit') }}</span>
        <h3 class="metric-value text-gold">
          {{ todayNetProfit.toLocaleString() }}
          <span class="currency">{{ t('common.currencyDa') }}</span>
        </h3>
      </div>

      <div class="metric-card product-stock-card">
        <span class="metric-label">{{ t('dashboard.oilStock') }}</span>
        <h3 class="metric-value text-blue">
          {{ oilProductCount }} <span class="currency">{{ t('dashboard.products') }}</span>
        </h3>
        <div class="product-stock-list">
          <div class="product-stock-row">
            <span class="p-name">
              <Package :size="14" class="inline-icon" aria-hidden="true" />
              {{ t('dashboard.totalUnits') }}
            </span>
            <span class="p-count"
              >{{ oilStockUnits.toLocaleString() }} <small>{{ t('dashboard.ml') }}</small></span
            >
          </div>
        </div>
      </div>

      <div class="metric-card">
        <span class="metric-label">{{ t('dashboard.glassStock') }}</span>
        <h3 class="metric-value text-purple">
          {{ glassStockCount }} <span class="currency">{{ t('dashboard.units') }}</span>
        </h3>
      </div>
      <div class="metric-card">
        <span class="metric-label">{{ t('dashboard.revenue') }}</span>
        <h3 class="metric-value text-green">
          {{ todayRevenue.toLocaleString() }}
          <span class="currency">{{ t('common.currencyDa') }}</span>
        </h3>
      </div>
    </section>

    <div class="analytics-workspace">
      <TimelineChart
        :sales="pastSales"
        :products="productsList"
        v-model:selectedProduct="timelineProductFilter"
      />
      <ComparisonChart
        :sales="pastSales"
        :products="productsList"
        :selectedProducts="comparisonSelectedProducts"
        @toggle-product="handleToggleComparison"
      />
    </div>

    <section class="table-card">
      <div class="table-card-header">
        <h3 class="panel-title">{{ t('dashboard.registryTitle') }}</h3>
        <div class="table-toolbar">
          <div class="search-box">
            <Search :size="15" class="search-icon" aria-hidden="true" />
            <input
              v-model="searchQuery"
              type="text"
              class="form-control-search"
              :placeholder="t('dashboard.searchPlaceholder')"
            />
          </div>

          <div class="date-range-group">
            <div class="date-input-field">
              <span class="field-lbl">{{ t('dashboard.from') }}</span>
              <input v-model="startDate" type="date" class="form-date-filter" />
            </div>
            <div class="date-input-field">
              <span class="field-lbl">{{ t('dashboard.to') }}</span>
              <input v-model="endDate" type="date" class="form-date-filter" :min="startDate" />
            </div>
            <button
              v-if="startDate || endDate"
              @click="clearDateRange"
              class="btn-reset"
              type="button"
            >
              {{ t('dashboard.reset') }}
            </button>
          </div>
        </div>
      </div>

      <div class="table-scroll-wrapper">
        <table class="data-table">
          <thead>
            <tr>
              <th>{{ t('dashboard.receiptId') }}</th>
              <th>{{ t('dashboard.timestamp') }}</th>
              <th>{{ t('dashboard.items') }}</th>
              <th>{{ t('dashboard.settled') }}</th>
              <th class="text-right">{{ t('dashboard.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="paginatedSales.length === 0">
              <td colspan="5" class="empty-table-state">{{ t('dashboard.empty') }}</td>
            </tr>
            <tr v-for="sale in paginatedSales" :key="sale.id" class="table-row">
              <td class="font-bold text-white">#{{ sale.id }}</td>
              <td class="text-muted text-xs">
                <Clock3 :size="13" class="table-meta-icon" aria-hidden="true" />
                {{
                  new Date(sale.createdAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit'
                  })
                }}<br />
                <span>
                  <CalendarDays :size="13" class="table-meta-icon" aria-hidden="true" />
                  {{ new Date(sale.createdAt).toLocaleDateString() }}
                </span>
              </td>
              <td>
                <div class="inline-items-list">
                  <div v-for="item in sale.items" :key="item.id" class="inline-item-badge">
                    <span class="inline-item-product">
                      <Droplet :size="13" class="inline-icon" aria-hidden="true" />
                      <b>{{ item.product?.name || t('dashboard.unknownConcentrate') }}</b>
                    </span>
                    <span class="text-muted text-xs"
                      >({{ item.bottle?.name || t('common.unknown') }})</span
                    >
                    <span class="qty-tag">×{{ item.quantitySold }}</span>
                  </div>
                </div>
              </td>
              <td class="font-mono font-bold text-accent">
                {{ sale.totalRevenue.toLocaleString() }} DA
              </td>
              <td class="text-right">
                <div class="action-btn-group">
                  <button type="button" @click="openSaleDetails(sale)" class="btn-action-view">
                    {{ t('dashboard.details') }}
                  </button>
                  <button type="button" @click="cancelSale(sale.id)" class="btn-action-void">
                    {{ t('dashboard.void') }}
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="pagination-footer">
        <span class="pagination-info">
          {{ t('dashboard.showing') }} <b>{{ (currentPage - 1) * itemsPerPage + 1 }}</b>
          {{ t('dashboard.to') }}
          <b>{{ Math.min(currentPage * itemsPerPage, filteredSales.length) }}</b>
          {{ t('dashboard.of') }} <b>{{ filteredSales.length }}</b> {{ t('dashboard.entries') }}
        </span>

        <div class="pagination-buttons">
          <button
            class="btn-page"
            :disabled="currentPage === 1"
            @click="changePage(currentPage - 1)"
          >
            {{ t('dashboard.previous') }}
          </button>
          <span class="page-indicator"
            >{{ t('dashboard.page') }} {{ currentPage }} {{ t('dashboard.ofPages') }}
            {{ totalPages }}</span
          >
          <button
            class="btn-page"
            :disabled="currentPage === totalPages"
            @click="changePage(currentPage + 1)"
          >
            {{ t('dashboard.next') }}
          </button>
        </div>
      </div>
    </section>

    <div
      v-if="isDetailsModalOpen && activeSelectedSale"
      class="modal-backdrop"
      @click.self="closeDetailsModal"
    >
      <div class="modal-surface-card">
        <div class="modal-header">
          <div>
            <h3 class="modal-title">{{ t('dashboard.detailsTitle') }}</h3>
            <span class="modal-subtitle">{{
              t('dashboard.detailsSubtitle', {
                id: activeSelectedSale.id,
                date: new Date(activeSelectedSale.createdAt).toLocaleString()
              })
            }}</span>
          </div>
          <button type="button" class="modal-close-btn" @click="closeDetailsModal">
            <X :size="16" aria-hidden="true" />
          </button>
        </div>

        <div class="modal-body-content">
          <h4 class="section-title-tag">{{ t('dashboard.orderedSlices') }}</h4>
          <div class="modal-items-grid">
            <div
              v-for="item in activeSelectedSale.items"
              :key="item.id"
              class="modal-item-row-card"
            >
              <div class="item-primary-info">
                <Droplet :size="18" class="item-icon-tag" aria-hidden="true" />
                <div>
                  <div class="item-title-name">
                    {{ item.product?.name || t('dashboard.unknownConcentrate') }}
                  </div>
                  <div class="item-sub-desc">
                    {{ t('dashboard.glasswareVariant') }}
                    <span class="text-white">{{ item.bottle?.name || t('common.unknown') }}</span>
                  </div>
                </div>
              </div>

              <div class="item-breakdown-metrics">
                <div class="metric-pill-block">
                  <span class="lbl">{{ t('dashboard.volumeTraded') }}</span>
                  <span class="val"
                    >{{ item.quantitySold }} <small>{{ t('dashboard.ml') }}</small></span
                  >
                </div>
                <div class="metric-pill-block">
                  <span class="lbl">{{ t('dashboard.itemMargin') }}</span>
                  <span class="val text-gold"
                    >{{ calculateItemProfit(item).toLocaleString() }}
                    {{ t('common.currencyDa') }}</span
                  >
                </div>
              </div>
            </div>
          </div>

          <div class="modal-summary-panel-matrix">
            <div class="summary-sub-box">
              <span class="lbl">{{ t('dashboard.grossTurnover') }}</span>
              <span class="val text-green"
                >{{ activeSelectedSale.totalRevenue.toLocaleString() }}
                {{ t('common.currencyDa') }}</span
              >
            </div>
            <div class="summary-sub-box highlighted-profit-box">
              <span class="lbl">{{ t('dashboard.netProfit') }}</span>
              <span class="val text-gold"
                >{{ calculateTotalSaleProfit(activeSelectedSale).toLocaleString() }}
                {{ t('common.currencyDa') }}</span
              >
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.dashboard-container {
  --bg-dark: #0f0f11;
  --bg-card: #18181c;
  --bg-input: #222227;
  --border-subtle: #2d2d34;
  --text-primary: #f4f4f7;
  --text-muted: #8e8e9b;
  --color-accent: #34d399;
  --color-danger: #f43f5e;
  --text-gold: #fbbf24;
  --text-blue: #60a5fa;
  --text-purple: #c084fc;
  font-family: system-ui, sans-serif;
  background-color: var(--bg-dark);
  color: var(--text-primary);
  height: 100vh;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  padding: 32px 24px;
  box-sizing: border-box;
  width: 100%;
}
.dashboard-header {
  border-bottom: 1px solid var(--border-subtle);
  padding-bottom: 16px;
  margin-bottom: 24px;
}
.header-title {
  display: flex;
  align-items: center;
  gap: 14px;
}
.header-icon {
  flex-shrink: 0;
  color: var(--color-accent);
}
.header-title h2 {
  margin: 0;
  font-size: 1.6rem;
  font-weight: 700;
  letter-spacing: -0.02em;
}
.subtitle {
  margin: 4px 0 0 0;
  color: var(--text-muted);
  font-size: 0.85rem;
}

.metrics-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
  margin-bottom: 24px;
}
.metric-card {
  background-color: var(--bg-card);
  border: 1px solid var(--border-subtle);
  border-radius: 12px;
  padding: 20px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-height: 100px;
}
.gold-border {
  border-color: rgba(251, 191, 36, 0.25);
  background: linear-gradient(135deg, var(--bg-card) 0%, #201b10 100%);
}
.metric-label {
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  color: var(--text-muted);
  letter-spacing: 0.05em;
  margin-bottom: 4px;
}
.metric-value {
  margin: 4px 0 0 0;
  font-size: 1.8rem;
  font-weight: 800;
}
.metric-value .currency {
  font-size: 1rem;
  font-weight: 500;
  color: var(--text-muted);
  margin-left: 2px;
}
.text-gold {
  color: var(--text-gold);
}
.text-blue {
  color: var(--text-blue);
}
.text-purple {
  color: var(--text-purple);
}
.text-green {
  color: var(--color-accent);
}
.text-danger {
  color: var(--color-danger) !important;
}

.product-stock-card {
  justify-content: flex-start;
}
.product-stock-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 8px;
  max-height: 85px;
  overflow-y: auto;
  padding-right: 4px;
}
.product-stock-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1px solid #222227;
  padding-bottom: 4px;
  font-size: 0.85rem;
}
.product-stock-row:last-child {
  border-bottom: none;
}
.p-name {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: #f4f4f7;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 140px;
}
.p-count {
  color: var(--text-blue);
  font-weight: 700;
  font-family: monospace;
}
.p-count small {
  font-size: 0.7rem;
  color: var(--text-muted);
  font-weight: 400;
}
.inline-icon {
  flex-shrink: 0;
  color: var(--text-blue);
}
.inline-item-product {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.analytics-workspace {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
  gap: 20px;
  margin-bottom: 24px;
}
.table-card {
  background-color: var(--bg-card);
  border: 1px solid var(--border-subtle);
  border-radius: 14px;
  padding: 24px;
}
.table-card-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  margin-bottom: 20px;
}
.panel-title {
  margin: 0;
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--text-muted);
}
.table-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: center;
}
.search-box {
  position: relative;
  display: flex;
  align-items: center;
}
.search-icon {
  position: absolute;
  top: 50%;
  left: 10px;
  transform: translateY(-50%);
  color: var(--text-muted);
  pointer-events: none;
}
.table-meta-icon {
  display: inline-block;
  vertical-align: middle;
  margin-right: 4px;
  color: var(--text-muted);
}
.form-control-search {
  background-color: var(--bg-input);
  border: 1px solid var(--border-subtle);
  border-radius: 6px;
  padding: 8px 12px 8px 32px;
  font-size: 0.8rem;
  color: #fff;
  outline: none;
  width: 220px;
}
.date-range-group {
  display: flex;
  align-items: center;
  gap: 12px;
  background-color: rgba(255, 255, 255, 0.02);
  padding: 4px 12px;
  border-radius: 8px;
  border: 1px solid var(--border-subtle);
}
.date-input-field {
  display: flex;
  align-items: center;
  gap: 6px;
}
.field-lbl {
  font-size: 0.75rem;
  color: var(--text-muted);
  font-weight: 600;
  text-transform: uppercase;
}
.form-date-filter {
  background-color: var(--bg-input);
  border: 1px solid var(--border-subtle);
  border-radius: 6px;
  padding: 6px 10px;
  font-size: 0.8rem;
  color: #fff;
  outline: none;
  cursor: pointer;
}
.btn-reset {
  background: none;
  border: none;
  color: var(--color-danger);
  font-size: 0.8rem;
  cursor: pointer;
  font-weight: 600;
  padding: 0 4px;
}
.table-scroll-wrapper {
  overflow-x: auto;
}
.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.85rem;
  text-align: left;
}
.data-table th {
  color: var(--text-muted);
  font-size: 0.7rem;
  text-transform: uppercase;
  font-weight: 700;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--border-subtle);
}
.table-row {
  border-bottom: 1px solid #202025;
}
.table-row td {
  padding: 14px 0;
  vertical-align: middle;
}
.inline-items-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  max-width: 500px;
}
.inline-item-badge {
  background-color: var(--bg-input);
  border: 1px solid var(--border-subtle);
  border-radius: 6px;
  padding: 4px 8px;
  display: flex;
  align-items: center;
  gap: 6px;
}
.qty-tag {
  font-family: monospace;
  font-weight: 700;
  background-color: rgba(255, 255, 255, 0.06);
  padding: 1px 5px;
  border-radius: 4px;
  color: #fff;
}

.action-btn-group {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 8px;
}
.btn-action-void {
  background: none;
  border: 1px solid rgba(244, 63, 94, 0.25);
  color: var(--color-danger);
  font-size: 0.75rem;
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 4px;
  cursor: pointer;
}
.btn-action-void:hover {
  background-color: var(--color-danger);
  color: #fff;
}
.btn-action-view {
  background-color: #222227;
  border: 1px solid var(--border-subtle);
  color: var(--text-blue);
  font-size: 0.75rem;
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 4px;
  cursor: pointer;
}
.btn-action-view:hover {
  background-color: var(--border-subtle);
  color: #fff;
}

.text-right {
  text-align: right;
}
.text-white {
  color: #fff;
}
.font-mono {
  font-family: monospace;
}
.font-bold {
  font-weight: 700;
}
.text-accent {
  color: var(--color-accent);
}
.empty-table-state {
  text-align: center;
  color: var(--text-muted);
  padding: 32px 0 !important;
  font-style: italic;
}

.pagination-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid var(--border-subtle);
  flex-wrap: wrap;
  gap: 12px;
}
.pagination-info {
  font-size: 0.8rem;
  color: var(--text-muted);
}
.pagination-info b {
  color: var(--text-primary);
}
.pagination-buttons {
  display: flex;
  align-items: center;
  gap: 12px;
}
.page-indicator {
  font-size: 0.8rem;
  color: var(--text-muted);
  min-width: 80px;
  text-align: center;
}
.btn-page {
  background-color: var(--bg-input);
  border: 1px solid var(--border-subtle);
  color: var(--text-primary);
  border-radius: 6px;
  padding: 6px 12px;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}
.btn-page:hover:not(:disabled) {
  border-color: var(--color-accent);
  color: var(--color-accent);
}
.btn-page:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.modal-backdrop {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  background-color: rgba(10, 10, 12, 0.85);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 999;
  backdrop-filter: blur(4px);
  padding: 20px;
  box-sizing: border-box;
}
.modal-surface-card {
  background-color: var(--bg-card);
  border: 1px solid var(--border-subtle);
  border-radius: 14px;
  width: 100%;
  max-width: 540px;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.6);
  display: flex;
  flex-direction: column;
}
.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 16px 20px;
  border-bottom: 1px solid var(--border-subtle);
}
.modal-title {
  margin: 0;
  font-size: 1.05rem;
  font-weight: 700;
  color: #fff;
}
.modal-subtitle {
  font-size: 0.75rem;
  color: var(--text-muted);
  display: block;
  margin-top: 4px;
}
.modal-close-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  background: none;
  border: none;
  color: var(--text-muted);
  font-size: 1rem;
  cursor: pointer;
  padding: 4px;
  line-height: 1;
  transition: color 0.1s;
}
.modal-close-btn:hover {
  color: #fff;
}

.modal-body-content {
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.section-title-tag {
  margin: 0;
  font-size: 0.7rem;
  font-weight: 700;
  text-transform: uppercase;
  color: var(--text-muted);
  letter-spacing: 0.05em;
}
.modal-items-grid {
  max-height: 200px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-right: 4px;
}

.modal-item-row-card {
  background-color: var(--bg-input);
  border: 1px solid var(--border-subtle);
  border-radius: 8px;
  padding: 10px 14px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}
.item-primary-info {
  display: flex;
  align-items: center;
  gap: 10px;
}
.item-icon-tag {
  flex-shrink: 0;
  color: var(--text-blue);
}
.item-title-name {
  font-size: 0.85rem;
  font-weight: 700;
  color: #fff;
}
.item-sub-desc {
  font-size: 0.75rem;
  color: var(--text-muted);
  margin-top: 2px;
}
.item-breakdown-metrics {
  display: flex;
  gap: 16px;
  text-align: right;
}
.metric-pill-block {
  display: flex;
  flex-direction: column;
}
.metric-pill-block .lbl {
  font-size: 0.65rem;
  color: var(--text-muted);
  text-transform: uppercase;
  font-weight: 600;
}
.metric-pill-block .val {
  font-size: 0.8rem;
  font-weight: 700;
  margin-top: 2px;
  font-family: monospace;
}

.modal-summary-panel-matrix {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  margin-top: 8px;
  border-top: 1px solid var(--border-subtle);
  padding-top: 16px;
}
.summary-sub-box {
  background-color: rgba(255, 255, 255, 0.02);
  border: 1px solid var(--border-subtle);
  border-radius: 8px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.highlighted-profit-box {
  background: linear-gradient(135deg, var(--bg-input) 0%, #1e1a12 100%);
  border-color: rgba(251, 191, 36, 0.2);
}
.summary-sub-box .lbl {
  font-size: 0.7rem;
  font-weight: 700;
  text-transform: uppercase;
  color: var(--text-muted);
}
.summary-sub-box .val {
  font-size: 1.2rem;
  font-weight: 800;
  font-family: monospace;
}

.modal-items-grid::-webkit-scrollbar {
  width: 5px;
}
.modal-items-grid::-webkit-scrollbar-track {
  background: transparent;
}
.modal-items-grid::-webkit-scrollbar-thumb {
  background: var(--border-subtle);
  border-radius: 3px;
}

@media (max-width: 990px) {
  .table-card-header {
    flex-direction: column;
    align-items: flex-start;
  }
  .table-toolbar {
    width: 100%;
    flex-direction: column;
    align-items: stretch;
  }
  .date-range-group {
    flex-direction: column;
    align-items: stretch;
    padding: 10px;
  }
  .date-input-field {
    justify-content: space-between;
  }
  .form-control-search {
    width: 100%;
  }
}
</style>
