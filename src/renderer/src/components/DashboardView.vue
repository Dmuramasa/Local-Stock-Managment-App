<!-- src/renderer/src/components/DashboardView.vue -->
<script setup>
import { ref, onMounted } from 'vue'

const todayRevenue = ref(0)
const pastSales = ref([])

// Load the history logs when this page opens
const loadHistory = async () => {
  // 1. Call your exact API function for daily totals
  const summary = await window.api.getDashboardSummary()
  if (summary?.success) {
    todayRevenue.value = summary.data.revenueToday
  }

  // 2. Call your exact API function for the receipts report list
  const report = await window.api.getSalesReport({})
  if (report?.success) {
    pastSales.value = report.data.sales
  }
}

// Cancel a sale and put the oil back into the barrels
const cancelSale = async (id) => {
  if (!confirm('Cancel this receipt and return the oil to stock?')) return

  // 3. Call your exact API function for deleting/voiding the invoice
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
  <div style="padding: 20px; color: white;">
    <h2>📜 Store Sales History</h2>
    <hr style="border-color: #333;" />

    <!-- TODAY'S TOTAL -->
    <div style="background: #222; padding: 15px; border-radius: 5px; margin: 20px 0;">
      <h3>Today's Money Made: <span style="color: #4ade80;">{{ todayRevenue }} DA</span></h3>
    </div>

    <!-- RECENT RECEIPTS LIST -->
    <h3>All Logged Invoices</h3>
    <p v-if="pastSales.length === 0">No sales recorded yet.</p>

    <div v-else style="display: flex; flex-direction: column; gap: 15px;">
      <div 
        v-for="sale in pastSales" 
        :key="sale.id" 
        style="background: #1a1a1a; border: 1px solid #333; padding: 15px; border-radius: 5px;"
      >
        <div style="display: flex; justify-content: space-between; margin-bottom: 10px;">
          <span><b>Receipt #{{ sale.id }}</b> ({{ new Date(sale.createdAt).toLocaleTimeString() }})</span>
          <button @click="cancelSale(sale.id)" style="color: red;">Void/Refund</button>
        </div>

        <!-- Items inside this specific receipt -->
        <ul>
          <li v-for="item in sale.items" :key="item.id" style="font-size: 13px; color: #ccc;">
            Oil: {{ item.product?.name }} | Bottle: {{ item.bottle?.name }} ({{ item.bottle?.capacityMl }}ml) x {{ item.quantitySold }}
          </li>
        </ul>

        <div style="margin-top: 10px; text-align: right; font-weight: bold; color: #4ade80;">
          Total Price: {{ sale.totalRevenue }} DA
        </div>
      </div>
    </div>
  </div>
</template>