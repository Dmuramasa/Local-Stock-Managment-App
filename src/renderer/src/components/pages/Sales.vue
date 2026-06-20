<script setup>
import { ref, onMounted, computed } from 'vue'

// Data Catalogs
const products = ref([])
const salesLogs = ref([])
const isLoading = ref(false)

// Checkout Form State
const selectedProductId = ref('')
const quantityInput = ref(1)
const orderItems = ref([])

// Dropdown Helper: Filter out unselected products to keep list clean
const availableProducts = computed(() => {
  return products.value.filter(p => !orderItems.value.some(item => item.productId === p.id))
})

// Calculate running checkout totals
const orderTotal = computed(() => {
  return orderItems.value.reduce((sum, item) => sum + (item.sellingPrice * item.quantity), 0)
})

// Calculate global transaction summaries from logs
const totalRevenue = computed(() => {
  return salesLogs.value.reduce((sum, log) => sum + log.totalAmount, 0)
})

// Fetch foundational catalog sets from database bridge channels
const loadDashboardData = async () => {
  isLoading.value = true
  try {
    const prodRes = await window.api.getAllProducts()
    if (prodRes.success) products.value = prodRes.data

    const salesRes = await window.api.getSalesReport({})
    if (salesRes.success) salesLogs.value = salesRes.data
  } catch (err) {
    console.error('Failed to resolve dashboard payloads:', err)
  } finally {
    isLoading.value = false
  }
}

// Append item temporary stack matrix array before commit stage
const addItemToOrder = () => {
  if (!selectedProductId.value) return
  
  const product = products.value.find(p => p.id === parseInt(selectedProductId.value))
  if (!product) return

  orderItems.value.push({
    productId: product.id,
    name: product.name,
    sellingPrice: product.sellingPrice,
    quantity: quantityInput.value
  })

  // Reset inputs
  selectedProductId.value = ''
  quantityInput.value = 1
}

const removeItemFromOrder = (index) => {
  orderItems.value.splice(index, 1)
}

// Commit local transaction arrays down database runtime pipelines
const handleCheckoutSubmit = async () => {
  if (orderItems.value.length === 0) return

  try {
    const saleData = {
      items: orderItems.value.map(item => ({
        productId: item.productId,
        quantity: item.quantity,
        priceAtSale: item.sellingPrice
      })),
      totalAmount: orderTotal.value
    }

    const response = await window.api.logSale(saleData)
    if (response.success) {
      orderItems.value = [] // Clear basket array
      await loadDashboardData() // Refresh records list cleanly
      alert('Transaction logged successfully!')
    } else {
      alert(response.error || 'Failed to complete transaction registration.')
    }
  } catch (err) {
    alert('Communication channel fault across IPC interface.')
  }
}

onMounted(() => {
  loadDashboardData()
})
</script>

<template>
  <div class="w-full bg-slate-50 min-h-screen p-6 grid grid-cols-1 xl:grid-cols-3 gap-6">
    
    <div class="xl:col-span-2 space-y-6">
      
      <div class="grid grid-cols-2 gap-4">
        <div class="bg-white p-4 rounded-xl shadow-sm border border-slate-200">
          <span class="text-xs font-bold uppercase tracking-wider text-slate-400">Gross Sales Turnover</span>
          <h3 class="text-2xl font-black text-slate-800 mt-1">{{ totalRevenue.toFixed(2) }} DA</h3>
        </div>
        <div class="bg-white p-4 rounded-xl shadow-sm border border-slate-200">
          <span class="text-xs font-bold uppercase tracking-wider text-slate-400">Receipt Volumes</span>
          <h3 class="text-2xl font-black text-slate-800 mt-1">{{ salesLogs.length }} Invoices</h3>
        </div>
      </div>

      <div class="bg-white shadow-sm rounded-xl border border-slate-200 overflow-hidden">
        <div class="p-4 bg-slate-900 border-b border-slate-800 flex justify-between items-center">
          <h3 class="text-sm font-bold uppercase tracking-wider text-white">Recent Transaction Ledger</h3>
          <button @click="loadDashboardData" class="text-xs text-slate-400 hover:text-white transition-colors">🔄 Sync Logs</button>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead class="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-500 uppercase">
              <tr>
                <th class="p-3">Receipt Ref</th>
                <th class="p-3">Timestamp Date</th>
                <th class="p-3 text-right">Items volume</th>
                <th class="p-3 text-right">Settled Amount</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 text-sm text-slate-700">
              <tr v-if="salesLogs.length === 0">
                <td colSpan="4" class="p-8 text-center text-slate-400 italic">No sales transactions committed on file yet.</td>
              </tr>
              <tr v-for="log in salesLogs" :key="log.id" class="hover:bg-slate-50/80 transition-colors">
                <td class="p-3 font-mono text-xs text-slate-400">#INV-{{ log.id.toString().padStart(4, '0') }}</td>
                <td class="p-3 text-slate-500">{{ new Date(log.createdAt).toLocaleString() }}</td>
                <td class="p-3 text-right font-medium">{{ log.items?.length || 0 }} entries</td>
                <td class="p-3 text-right font-bold text-slate-900">{{ log.totalAmount.toFixed(2) }} DA</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <div class="bg-white rounded-xl shadow-sm border border-slate-200 flex flex-col h-[calc(100vh-3rem)] sticky top-6 overflow-hidden">
      <div class="p-4 bg-emerald-600 text-white shadow-sm">
        <h3 class="font-bold text-base flex items-center gap-2">🛒 Live Register Terminal</h3>
        <p class="text-[11px] text-emerald-100 mt-0.5">Build cart arrays and check out to modify local logs</p>
      </div>

      <div class="p-4 bg-slate-50 border-b border-slate-200 space-y-3">
        <div>
          <label class="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Pick Product Catalog Item</label>
          <select v-model="selectedProductId" class="w-full px-3 py-2 border border-slate-300 rounded-md text-sm bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500">
            <option value="" disabled selected>Select from active records...</option>
            <option v-for="prod in availableProducts" :key="prod.id" :value="prod.id">
              {{ prod.name }} ({{ prod.sellingPrice.toFixed(2) }} DA)
            </option>
          </select>
        </div>

        <div class="flex gap-3 items-end">
          <div class="flex-1">
            <label class="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Quantity</label>
            <input v-model.number="quantityInput" type="number" min="1" class="w-full px-3 py-1.5 border border-slate-300 rounded-md text-sm text-center font-bold focus:outline-none focus:ring-1 focus:ring-emerald-500" />
          </div>
          <button @click="addItemToOrder" :disabled="!selectedProductId" class="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white font-semibold rounded-md text-sm transition-colors disabled:bg-slate-300 disabled:cursor-not-allowed">
            Add Row
          </button>
        </div>
      </div>

      <div class="flex-1 overflow-y-auto p-4 divide-y divide-slate-100">
        <div v-if="orderItems.length === 0" class="h-full flex flex-col justify-center items-center text-slate-400 italic text-xs py-12">
          <span>Cart bucket is empty.</span>
          <span>Pick items above to process bills.</span>
        </div>
        
        <div v-for="(item, index) in orderItems" :key="index" class="py-2.5 flex justify-between items-center group">
          <div class="max-w-[70%]">
            <h4 class="text-sm font-semibold text-slate-800 truncate">{{ item.name }}</h4>
            <span class="text-xs text-slate-500 font-mono">{{ item.quantity }}x @ {{ item.sellingPrice.toFixed(2) }} DA</span>
          </div>
          <div class="flex items-center gap-3">
            <span class="text-sm font-bold text-slate-900">{{ (item.sellingPrice * item.quantity).toFixed(2) }} DA</span>
            <button @click="removeItemFromOrder(index)" class="text-slate-300 hover:text-red-500 font-bold transition-colors text-xs">&times;</button>
          </div>
        </div>
      </div>

      <div class="p-4 border-t border-slate-200 bg-slate-50 space-y-3">
        <div class="flex justify-between items-baseline">
          <span class="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Charge Due:</span>
          <span class="text-2xl font-black text-emerald-600 font-mono">{{ orderTotal.toFixed(2) }} DA</span>
        </div>

        <button 
          @click="handleCheckoutSubmit"
          :disabled="orderItems.length === 0"
          class="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg shadow-sm tracking-wide transition-colors disabled:bg-slate-300 disabled:cursor-not-allowed uppercase text-xs"
        >
          Finalize & Commit Receipt
        </button>
      </div>

    </div>
  </div>
</template>