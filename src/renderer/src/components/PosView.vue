<script setup>
import { ref, onMounted, computed } from 'vue'

// Data loaded from your database
const products = ref([])
const bottles = ref([])

// Search Input States
const oilSearchQuery = ref('')
const bottleSearchQuery = ref('')

// What the user has currently selected in the grids
const selectedProductId = ref(null)
const selectedBottleId = ref(null)
const quantity = ref(1)

// The current shopping basket (local list)
const cart = ref([])
const alertInfo = ref('')

// This tells Vite to bundle your local oil image asset safely at build-time
const standardOilImage = new URL('../assets/oilImage.jpg', import.meta.url).href

onMounted(async () => {
  const prodRes = await window.api.getProducts()
  if (prodRes?.success) products.value = prodRes.data

  const botRes = await window.api.getBottles()
  if (botRes?.success) {
    const rawBottles = botRes.data

    for (const bottle of rawBottles) {
      if (!bottle.imagePath) continue

      // Already a base64 URI, nothing else to do.
      if (typeof bottle.imagePath === 'string' && bottle.imagePath.startsWith('data:image/')) {
        continue
      }

      const base64Result = await window.api.readImageBase64(bottle.imagePath)
      if (base64Result?.success) {
        bottle.imagePath = base64Result.data
      } else {
        bottle.imagePath = null
      }
    }

    bottles.value = rawBottles
  }
})

// Custom path resolution helper for local bottle images and base64 image URIs
const formatBottleImagePath = (rawPath) => {
  if (!rawPath) return ''
  if (rawPath.startsWith('data:image/')) {
    return rawPath
  }

  // 1. Normalize Windows backslashes to standard forward slashes
  let cleanPath = rawPath.replace(/\\/g, '/')
  // 2. Remove any existing file:// prefix
  cleanPath = cleanPath.replace(/^file:\/\//i, '')
  // 3. Use a standard file:// URL for local filesystem images
  return `file://${cleanPath}`
}

// Clean fallback handler replacing uncompiled inline HTML string execution to maintain strict CSP rules
const handleImageError = (event) => {
  event.target.style.opacity = '0.2'
}

// Computed Live Search Filter Rules
const filteredOils = computed(() => {
  if (!oilSearchQuery.value) return products.value
  return products.value.filter(p => 
    p.name.toLowerCase().includes(oilSearchQuery.value.toLowerCase())
  )
})

const filteredBottles = computed(() => {
  if (!bottleSearchQuery.value) return bottles.value
  return bottles.value.filter(b => 
    b.name.toLowerCase().includes(bottleSearchQuery.value.toLowerCase())
  )
})

// Add the selected mix to your temporary basket list
const addItemToBasket = () => {
  if (!selectedProductId.value || !selectedBottleId.value) {
    alert('Please select an oil concentrate card AND a glassware size card first!')
    return
  }

  const prod = products.value.find(p => p.id === selectedProductId.value)
  const bot = bottles.value.find(b => b.id === selectedBottleId.value)

  cart.value.push({
    productId: prod.id,
    bottleId: bot.id,
    quantitySold: quantity.value,
    name: prod.name,
    size: bot.capacityMl
  })

  triggerToast(`Added ${prod.name} into layout distribution stream.`)

  // Reset choices cleanly
  selectedProductId.value = null
  selectedBottleId.value = null
  quantity.value = 1
}

// Send the entire basket to the backend database to save the sale
const checkout = async () => {
  if (cart.value.length === 0) {
    alert('Your checkout basket queue is empty!')
    return
  }

  const cleanPayload = cart.value.map(item => ({
    productId: item.productId,
    bottleId: item.bottleId,
    quantitySold: item.quantitySold
  }))

  const response = await window.api.logSale(cleanPayload)

  if (response && response.success) {
    triggerToast('Sale finalized and registered successfully!')
    cart.value = []
  } else {
    alert('Error saving sale: ' + (response?.error || 'Could not connect to backend'))
  }
}

const triggerToast = (msg) => {
  alertInfo.value = msg
  setTimeout(() => { alertInfo.value = '' }, 3000)
}
</script>

<template>
  <div class="pos-container">
    <header class="pos-header">
      <div>
        <h1 class="header-title">Cashier Desk Terminal</h1>
        <p class="header-subtitle">Interactive visual matrix grid terminal for high-velocity distribution logging</p>
      </div>
    </header>

    <transition name="fade">
      <div v-if="alertInfo" class="toast-alert">
        <span class="alert-icon">✓</span> {{ alertInfo }}
      </div>
    </transition>

    <div class="pos-workspace-grid">
      
      <section class="selection-matrix-stage">
        
        <div class="form-card matrix-group-wrapper">
          <div class="matrix-subheader">
            <h3 class="card-title">1. Select Concentrate Base</h3>
            <input 
              type="text" 
              v-model="oilSearchQuery" 
              class="form-control matrix-search-bar" 
              placeholder="🔍 Search oils catalog..." 
            />
          </div>
          
          <div class="component-squares-grid">
            <div 
              v-for="p in filteredOils" 
              :key="p.id" 
              :class="['square-card', selectedProductId === p.id ? 'selected' : '']"
              @click="selectedProductId = p.id"
            >
              <div class="square-image-wrapper">
                <img :src="standardOilImage" @error="handleImageError" alt="Oil Concentrate Frame" />
              </div>
              <div class="square-details">
                <p class="square-title">{{ p.name }}</p>
                <span class="square-meta">Stock: {{ p.stockMl ? p.stockMl.toFixed(0) : '0' }}ml</span>
              </div>
            </div>
            <div v-if="filteredOils.length === 0" class="empty-grid-state">No matching oils found.</div>
          </div>
        </div>

        <div class="form-card matrix-group-wrapper">
          <div class="matrix-subheader">
            <h3 class="card-title">2. Select Glassware Vessel</h3>
            <input 
              type="text" 
              v-model="bottleSearchQuery" 
              class="form-control matrix-search-bar" 
              placeholder="🔍 Search glassware..." 
            />
          </div>

          <div class="component-squares-grid">
            <div 
              v-for="b in filteredBottles" 
              :key="b.id" 
              :class="['square-card', selectedBottleId === b.id ? 'selected' : '']"
              @click="selectedBottleId = b.id"
            >
              <div class="square-image-wrapper glass-bg">
                <img 
                  v-if="b.imagePath" 
                  :src="formatBottleImagePath(b.imagePath)" 
                  @error="handleImageError" 
                  alt="Glassware Framework" 
                />
                <span v-else class="vessel-placeholder-icon">🍾</span>
              </div>
              <div class="square-details">
                <p class="square-title">{{ b.name }}</p>
                <div class="square-split-meta">
                  <span class="square-meta font-mono">{{ b.capacityMl }}ml</span>
                  <span class="square-price-badge">{{ b.baseRetailPrice }} DA</span>
                </div>
              </div>
            </div>
            <div v-if="filteredBottles.length === 0" class="empty-grid-state">No matching glassware specifications.</div>
          </div>
        </div>

        <div class="form-card distribution-action-strip">
          <div class="quantity-inline-input">
            <label for="quantity">Batch Count Distribution:</label>
            <input 
              id="quantity" 
              type="number" 
              v-model.number="quantity" 
              min="1" 
              class="form-control action-count-field"
            />
          </div>
          <button @click="addItemToBasket" class="btn btn-primary stage-form-btn">
            Stage Compound Mix into Queue
          </button>
        </div>
      </section>

      <section class="table-card fluid-basket-layout">
        <div class="basket-headline-wrapper">
          <h3 class="card-title">Current Transaction Queue</h3>
          <span class="multiplier-badge" v-if="cart.length">{{ cart.length }} batches staged</span>
        </div>
        
        <div class="table-scroll-wrapper basket-table-growth">
          <table class="data-table">
            <thead>
              <tr>
                <th>Staged Formula Mixture</th>
                <th>Capacity</th>
                <th class="text-right">Quantity</th>
                <th class="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="cart.length === 0">
                <td colspan="4" class="empty-table-state">
                  Checkout transaction queue is empty. Choose configuration components on the left.
                </td>
              </tr>
              <tr v-for="(item, index) in cart" :key="index" class="table-row">
                <td class="font-bold text-highlight">💧 {{ item.name }}</td>
                <td class="font-mono text-muted">{{ item.size }} ml</td>
                <td class="font-mono font-bold text-right text-accent">× {{ item.quantitySold }}</td>
                <td class="text-right">
                  <button @click="cart.splice(index, 1)" class="btn-clear-img positional-remove" title="Remove row item">✕</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="checkout-action-footer">
          <button 
            @click="checkout" 
            class="btn btn-primary commit-checkout-btn" 
            :disabled="cart.length === 0"
          >
            Commit Complete Registry Sale (DA)
          </button>
        </div>
      </section>

    </div>
  </div>
</template>

<style scoped>
/* Core Theming Variables */
.pos-container {
  --bg-dark: #0f0f11;
  --bg-card: #18181c;
  --bg-input: #222227;
  --border-subtle: #2d2d34;
  --text-primary: #f4f4f7;
  --text-muted: #8e8e9b;
  
  --color-accent: #10b981;
  --color-accent-dim: rgba(16, 185, 129, 0.15);
  --color-danger: #f43f5e;
  --color-interactive: #e4e4e7;
  
  font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  background-color: var(--bg-dark);
  color: var(--text-primary);
  min-height: 100vh;
  padding: 32px 24px;
  box-sizing: border-box;
}

.pos-header {
  border-bottom: 1px solid var(--border-subtle);
  padding-bottom: 20px;
  margin-bottom: 28px;
}
.header-title {
  font-size: 1.6rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  margin: 0;
}
.header-subtitle {
  font-size: 0.85rem;
  color: var(--text-muted);
  margin: 4px 0 0 0;
}

/* Master Workspace Distribution Split */
.pos-workspace-grid {
  display: grid;
  grid-template-columns: 7fr 5fr;
  gap: 28px;
  align-items: start;
}

@media (max-width: 1200px) {
  .pos-workspace-grid {
    grid-template-columns: 1fr;
  }
}

.selection-matrix-stage {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.form-card, .table-card {
  background-color: var(--bg-card);
  border: 1px solid var(--border-subtle);
  border-radius: 14px;
  padding: 24px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.25);
}

.matrix-group-wrapper {
  display: flex;
  flex-direction: column;
}

.matrix-subheader {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 18px;
  gap: 16px;
}
.matrix-subheader .card-title {
  margin: 0;
  flex-shrink: 0;
}
.matrix-search-bar {
  max-width: 280px;
  padding: 6px 12px;
  font-size: 0.8rem;
}

.card-title {
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--text-muted);
}

/* Squares Matrix Grid Blueprint */
.component-squares-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(130px, 1fr));
  gap: 12px;
  max-height: 250px;
  overflow-y: auto;
  padding-right: 4px;
}

.square-card {
  background-color: var(--bg-input);
  border: 1px solid var(--border-subtle);
  border-radius: 10px;
  overflow: hidden;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  transition: border-color 0.15s ease, transform 0.1s ease, box-shadow 0.15s;
}
.square-card:hover {
  border-color: #4b4b52;
  transform: translateY(-2px);
}
.square-card.selected {
  border-color: var(--color-accent);
  box-shadow: 0 0 0 2px rgba(16, 185, 129, 0.25);
  background-color: #232a26;
}

.square-image-wrapper {
  position: relative;
  width: 100%;
  height: 90px;
  background-color: #121214;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  border-bottom: 1px solid var(--border-subtle);
}
.square-image-wrapper img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.glass-bg {
  background-color: #1a1a22;
}
.vessel-placeholder-icon {
  font-size: 2rem;
}

.square-details {
  padding: 10px;
  display: flex;
  flex-direction: column;
  flex-grow: 1;
  justify-content: space-between;
  gap: 6px;
}
.square-title {
  margin: 0;
  font-size: 0.8rem;
  font-weight: 700;
  color: #ffffff;
  line-height: 1.2;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.square-split-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 4px;
}
.square-meta {
  font-size: 0.7rem;
  color: var(--text-muted);
}
.square-price-badge {
  font-size: 0.7rem;
  font-weight: 800;
  color: #34d399;
  font-family: monospace;
}

/* Staging Action Footer Layout Strip */
.distribution-action-strip {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 24px;
  padding: 16px 24px;
}
.quantity-inline-input {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
}
.quantity-inline-input label {
  font-size: 0.75rem;
  font-weight: 700;
  color: var(--text-muted);
  text-transform: uppercase;
}
.action-count-field {
  width: 80px;
  text-align: center;
}
.stage-form-btn {
  max-width: 320px;
}

/* Right Checkout Basket Queue Panel Layout */
.fluid-basket-layout {
  display: flex;
  flex-direction: column;
  min-height: 655px;
}
.basket-headline-wrapper {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}

.form-control {
  background-color: var(--bg-input);
  border: 1px solid var(--border-subtle);
  border-radius: 8px;
  padding: 10px 12px;
  font-size: 0.85rem;
  color: #ffffff;
  outline: none;
  box-sizing: border-box;
  transition: border-color 0.15s ease;
}
.form-control:focus {
  border-color: #52525b;
}

.btn {
  width: 100%;
  padding: 12px;
  border-radius: 8px;
  font-size: 0.85rem;
  font-weight: 600;
  border: none;
  cursor: pointer;
  transition: opacity 0.15s, transform 0.1s;
}
.btn:active {
  transform: scale(0.99);
}
.btn-primary {
  background-color: var(--color-interactive);
  color: #0f0f11;
}
.btn-primary:hover:not(:disabled) {
  opacity: 0.9;
}

.table-scroll-wrapper {
  overflow-x: auto;
}
.basket-table-growth {
  flex-grow: 1;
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
  letter-spacing: 0.05em;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--border-subtle);
}
.table-row {
  border-bottom: 1px solid #202025;
  transition: background-color 0.15s ease;
}
.table-row:hover {
  background-color: #1f1f24;
}
.table-row td {
  padding: 14px 0;
}
.text-right {
  text-align: right;
}

.positional-remove {
  position: relative !important;
  display: inline-flex !important;
}
.btn-clear-img {
  background-color: rgba(0, 0, 0, 0.75);
  color: var(--color-danger);
  border: none;
  width: 20px;
  height: 20px;
  font-size: 0.65rem;
  font-weight: 900;
  border-radius: 4px;
  cursor: pointer;
  align-items: center;
  justify-content: center;
}
.btn-clear-img:hover {
  background-color: var(--color-danger);
  color: white;
}

.text-highlight {
  color: #ffffff;
}
.text-muted {
  color: var(--text-muted);
}
.text-accent {
  color: #34d399;
}
.multiplier-badge {
  font-family: monospace;
  background-color: #27272a;
  color: #fbbf24;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 0.75rem;
}
.empty-table-state {
  text-align: center;
  color: var(--text-muted);
  padding: 40px 0 !important;
  font-style: italic;
}
.empty-grid-state {
  grid-column: 1 / -1;
  text-align: center;
  color: var(--text-muted);
  font-style: italic;
  font-size: 0.8rem;
  padding: 30px 0;
}

.checkout-action-footer {
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid var(--border-subtle);
}
.commit-checkout-btn {
  background-color: #10b981 !important;
  color: white !important;
}
.commit-checkout-btn:hover:not(:disabled) {
  background-color: #059669 !important;
}
.commit-checkout-btn:disabled {
  background-color: var(--bg-input) !important;
  color: var(--text-muted) !important;
  border: 1px solid var(--border-subtle);
  opacity: 0.4;
  cursor: not-allowed;
}

.toast-alert {
  position: fixed;
  bottom: 24px;
  right: 24px;
  background-color: #14532d;
  border: 1px solid #166534;
  color: #bbf7d0;
  padding: 12px 20px;
  font-size: 0.8rem;
  font-weight: 600;
  border-radius: 8px;
  box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  gap: 8px;
  z-index: 50;
}
.alert-icon {
  background-color: #16a34a;
  color: white;
  border-radius: 50%;
  width: 16px;
  height: 16px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 0.65rem;
}

/* Custom Scrollbar Styling for Matrix Cards View */
.component-squares-grid::-webkit-scrollbar {
  width: 6px;
}
.component-squares-grid::-webkit-scrollbar-track {
  background: var(--bg-card);
}
.component-squares-grid::-webkit-scrollbar-thumb {
  background: var(--border-subtle);
  border-radius: 10px;
}
.component-squares-grid::-webkit-scrollbar-thumb:hover {
  background: #4b4b52;
}

.fade-enter-active, .fade-leave-active {
  transition: opacity 0.25s ease, transform 0.25s ease;
}
.fade-enter-from, .fade-leave-to {
  opacity: 0;
  transform: translateY(10px);
}
</style>