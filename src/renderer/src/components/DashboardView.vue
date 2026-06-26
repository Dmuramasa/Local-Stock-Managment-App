<!-- src/renderer/src/components/DashboardView.vue -->
<script setup>
import { ref, onMounted } from 'vue'

const todayRevenue = ref(0)
const pastSales = ref([])

// Load the history logs when this page opens
const loadHistory = async () => {
  const summary = await window.api.getDashboardSummary()
  if (summary?.success) {
    todayRevenue.value = summary.data.revenueToday
  }

  const report = await window.api.getSalesReport({})
  if (report?.success) {
    pastSales.value = report.data.sales
  }
}

// Cancel a sale and put the oil back into the barrels
const cancelSale = async (id) => {
  if (!confirm('Cancel this receipt and return the oil to stock?')) return

  const res = await window.api.deleteSale(id)
  if (res && res.success) {
    alert('Sale cancelled!')
    loadHistory() // Refresh the lists on screen
  } else {
    alert('Error cancelling sale: ' + (res?.error || 'Unknown error'))
  }
}

onMounted(() => {
  loadHistory()
})
</script>

<template>
  <div class="dashboard-container">
    <!-- Header -->
    <header class="dashboard-header">
      <div class="header-title">
        <span class="icon">📜</span>
        <div>
          <h2>Store Sales History</h2>
          <p class="subtitle">Review vault transactions and process inventory returns</p>
        </div>
      </div>
    </header>

    <!-- METRICS OVERVIEW CARD -->
    <section class="metrics-card">
      <div class="metric-info">
        <span class="metric-label">Today's Revenue Total</span>
        <h3 class="metric-value">{{ todayRevenue.toLocaleString() }} <span class="currency">DA</span></h3>
      </div>
      <div class="metric-badge">Live</div>
    </section>

    <!-- LOGGED INVOICES BLOCK -->
    <section class="history-panel">
      <h3 class="panel-title">All Logged Invoices</h3>
      
      <p v-if="pastSales.length === 0" class="empty-state">
        No sales recorded during this operating interval.
      </p>

      <div v-else class="receipts-stack">
        <div 
          v-for="sale in pastSales" 
          :key="sale.id" 
          class="receipt-card"
        >
          <!-- Receipt Header Row -->
          <div class="receipt-header">
            <div class="receipt-meta">
              <span class="receipt-id">Receipt #{{ sale.id }}</span>
              <span class="receipt-time">
                ⏱️ {{ new Date(sale.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }}
              </span>
            </div>
            <button @click="cancelSale(sale.id)" class="btn-void">
              Void / Refund
            </button>
          </div>

          <!-- Items Breakdown Nested Inside -->
          <ul class="nested-items-list">
            <li v-for="item in sale.items" :key="item.id" class="nested-item">
              <div class="item-main">
                <span class="dot"></span>
                <span>Oil: <b>{{ item.product?.name || 'Unknown Concentrate' }}</b></span>
              </div>
              <div class="item-specs">
                <span>Bottle: {{ item.bottle?.name || 'Standard' }} ({{ item.bottle?.capacityMl }}ml)</span>
                <span class="item-qty">×{{ item.quantitySold }}</span>
              </div>
            </li>
          </ul>

          <!-- Receipt Footer Row -->
          <div class="receipt-footer">
            <span class="footer-label">Settled Amount:</span>
            <span class="footer-total">{{ sale.totalRevenue.toLocaleString() }} DA</span>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.dashboard-container {
  --bg-primary: #121214;
  --bg-surface: #1e1e24;
  --bg-input: #161615;
  --bg-card: #21211f;
  --text-main: #f3f4f6;
  --text-muted: #9ca3af;
  --accent-success: #10b981;
  --accent-danger: #ef4444;
  --border-color: #2b2b28;
  --radius-lg: 12px;
  --radius-md: 8px;

  font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  color: var(--text-main);
  background-color: var(--bg-primary);
  min-height: 100vh;
  padding: 24px;
  box-sizing: border-box;
  width: 100%;
}

/* Header UI Elements */
.dashboard-header {
  margin-bottom: 24px;
  border-bottom: 1px solid var(--border-color);
  padding-bottom: 20px;
}
.header-title {
  display: flex;
  align-items: center;
  gap: 14px;
}
.header-title h2 {
  margin: 0;
  font-size: 1.5rem;
  font-weight: 700;
  letter-spacing: -0.025em;
}
.header-title .icon {
  font-size: 2rem;
}
.subtitle {
  margin: 4px 0 0 0;
  color: var(--text-muted);
  font-size: 0.85rem;
}

/* Today's Total Summary Revenue Card */
.metrics-card {
  background: linear-gradient(135deg, var(--bg-surface) 0%, #25252b 100%);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  padding: 24px;
  margin-bottom: 32px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}
.metric-info {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.metric-label {
  font-size: 0.75rem;
  text-transform: uppercase;
  font-weight: 700;
  letter-spacing: 0.05em;
  color: var(--text-muted);
}
.metric-value {
  margin: 0;
  font-size: 2rem;
  font-weight: 800;
  color: var(--accent-success);
}
.metric-value .currency {
  font-size: 1.1rem;
  font-weight: 500;
  color: var(--text-muted);
  margin-left: 4px;
}
.metric-badge {
  background-color: rgba(16, 185, 129, 0.1);
  border: 1px solid rgba(16, 185, 129, 0.2);
  color: #34d399;
  font-size: 0.7rem;
  font-weight: 700;
  text-transform: uppercase;
  padding: 4px 10px;
  border-radius: 20px;
  letter-spacing: 0.05em;
}

/* History Ledger Blocks */
.panel-title {
  font-size: 0.85rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text-muted);
  margin-bottom: 16px;
}
.empty-state {
  text-align: center;
  padding: 40px 0;
  color: var(--text-muted);
  font-style: italic;
  font-size: 0.9rem;
  background-color: var(--bg-surface);
  border: 1px dashed var(--border-color);
  border-radius: var(--radius-md);
}

.receipts-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* Individual Invoice Cards */
.receipt-card {
  background-color: var(--bg-surface);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  padding: 20px;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.1);
  transition: border-color 0.2s, transform 0.2s;
}
.receipt-card:hover {
  border-color: #3f3f46;
}

.receipt-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-b: 1px dashed var(--border-color);
  padding-bottom: 12px;
  margin-bottom: 14px;
}
.receipt-meta {
  display: flex;
  align-items: center;
  gap: 12px;
}
.receipt-id {
  font-weight: 700;
  font-size: 0.95rem;
  color: #ffffff;
}
.receipt-time {
  font-size: 0.8rem;
  color: var(--text-muted);
  background: var(--bg-input);
  padding: 2px 8px;
  border-radius: 4px;
}

.btn-void {
  background: transparent;
  border: 1px solid rgba(239, 68, 68, 0.3);
  color: #f87171;
  font-size: 0.75rem;
  font-weight: 600;
  padding: 6px 12px;
  border-radius: var(--radius-md);
  cursor: pointer;
  transition: all 0.2s ease;
}
.btn-void:hover {
  background-color: var(--accent-danger);
  color: #ffffff;
  border-color: var(--accent-danger);
}

/* Nested Items Mapping Layout */
.nested-items-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.nested-item {
  background-color: var(--bg-input);
  padding: 10px 14px;
  border-radius: var(--radius-md);
  display: flex;
  flex-direction: column;
  gap: 4px;
}
@media (min-width: 640px) {
  .nested-item {
    flex-direction: row;
    justify-content: space-between;
    align-items: center;
  }
}
.item-main {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.85rem;
}
.item-main .dot {
  width: 6px;
  height: 6px;
  background-color: var(--text-muted);
  border-radius: 50%;
}
.item-specs {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 0.8rem;
  color: var(--text-muted);
}
.item-qty {
  font-family: monospace;
  background-color: rgba(255, 255, 255, 0.05);
  padding: 1px 6px;
  border-radius: 4px;
  color: #ffffff;
  font-weight: 600;
}

/* Receipt Footer Block */
.receipt-footer {
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid rgba(255, 255, 255, 0.03);
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 8px;
}
.footer-label {
  font-size: 0.8rem;
  color: var(--text-muted);
}
.footer-total {
  font-size: 1.1rem;
  font-weight: 700;
  color: var(--accent-success);
}
</style>