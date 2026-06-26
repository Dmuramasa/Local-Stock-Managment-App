<script setup>
import { ref, onMounted } from 'vue'

const activeSubTab = ref('products') // 'products' or 'bottles'

// Form Submission States
const newProduct = ref({ barcode: '', name: '', costPerMl: '', priceMultiplier: 1, stockMl: '' })
const newBottle = ref({ name: '', capacityMl: '', bottleCost: '', baseRetailPrice: '', imagePath: '' })

// Reactive Image Preview States
const localImagePreviewUrl = ref('')

// Live Reactive Table Arrays
const productsList = ref([])
const bottlesList = ref([])
const alertInfo = ref('')

const reloadCatalogData = async () => {
  const prodRes = await window.api.getProducts()
  if (prodRes?.success) productsList.value = prodRes.data

  const botRes = await window.api.getBottles()
  if (botRes?.success) bottlesList.value = botRes.data
}

// Trigger Native Electron File Dialog to select file asset path
const triggerFilePicker = async () => {
  try {
    // 1. Request native file selector via contextBridge API
    const fileResult = await window.api.openImageDialog()
    
    // Fallback path handling if array or single object is delivered
    if (fileResult && fileResult.success && fileResult.filePath) {
      newBottle.value.imagePath = fileResult.filePath
      
      // If a Web API Blob or browser file alternative is needed, hook it here.
      // If your API returns a local system file path, render placeholder or local file protocol url:
      localImagePreviewUrl.value = fileResult.previewUrl || `file://${fileResult.filePath}`
    } else if (typeof fileResult === 'string') {
      // Direct string response fallback
      newBottle.value.imagePath = fileResult
      localImagePreviewUrl.value = `file://${fileResult}`
    }
  } catch (error) {
    console.error('Failed to resolve native desktop file path context:', error)
  }
}

// Clear currently selected image context reference
const removeSelectedImage = () => {
  newBottle.value.imagePath = ''
  localImagePreviewUrl.value = ''
}

const handleAddProduct = async () => {
  if (!newProduct.value.barcode || !newProduct.value.name || !newProduct.value.costPerMl || !newProduct.value.stockMl) {
    return alert('Please fill in all product form fields.')
  }
  const res = await window.api.createProduct({ ...newProduct.value })
  if (res.success) {
    triggerToast('Perfume oil registered successfully.')
    newProduct.value = { barcode: '', name: '', costPerMl: '', priceMultiplier: 1, stockMl: '' }
    reloadCatalogData()
  }
}

const handleAddBottle = async () => {
  if (!newBottle.value.name || !newBottle.value.capacityMl || !newBottle.value.bottleCost || !newBottle.value.baseRetailPrice) {
    return alert('Please fill out all bottle structural fields.')
  }
  
  // Create structured payload enforcing the hardcoded 30% oil concentration rule safely
  const completePayload = {
    name: newBottle.value.name,
    capacityMl: Number(newBottle.value.capacityMl),
    bottleCost: Number(newBottle.value.bottleCost),
    baseRetailPrice: Number(newBottle.value.baseRetailPrice),
    imagePath: newBottle.value.imagePath,
    oilPercentage: 30 // Enforced hardcoded ratio requirement
  }

  const res = await window.api.createBottle(completePayload)
  if (res.success) {
    triggerToast('Glassware specifications saved.')
    newBottle.value = { name: '', capacityMl: '', bottleCost: '', baseRetailPrice: '', imagePath: '' }
    removeSelectedImage()
    reloadCatalogData()
  }
}

const triggerToast = (msg) => {
  alertInfo.value = msg
  setTimeout(() => { alertInfo.value = '' }, 3000)
}

onMounted(() => { reloadCatalogData() })
</script>

<template>
  <div class="catalog-container">
    
    <header class="catalog-header">
      <div>
        <h1 class="header-title">Vault Inventory Catalog</h1>
        <p class="header-subtitle">Manage concentrate fluids, pricing multipliers, and glassware profiles</p>
      </div>

      <div class="tab-switch">
        <button 
          @click="activeSubTab = 'products'"
          :class="['tab-btn', activeSubTab === 'products' ? 'active' : '']"
        >
          💧 Oils & Concentrates
        </button>
        <button 
          @click="activeSubTab = 'bottles'"
          :class="['tab-btn', activeSubTab === 'bottles' ? 'active' : '']"
        >
          🍾 Glassware Sizes
        </button>
      </div>
    </header>

    <transition name="fade">
      <div v-if="alertInfo" class="toast-alert">
        <span class="alert-icon">✓</span> {{ alertInfo }}
      </div>
    </transition>

    <div class="catalog-workspace">
      
      <section class="form-card">
        <h3 class="card-title">
          Add New {{ activeSubTab === 'products' ? 'Oil Concentrate' : 'Glass Container' }}
        </h3>
        
        <form v-if="activeSubTab === 'products'" @submit.prevent="handleAddProduct" class="form-layout">
          <div class="input-group">
            <label for="p-barcode">Barcode Identifier</label>
            <input id="p-barcode" v-model="newProduct.barcode" type="text" class="form-control" placeholder="e.g., 613000..." />
          </div>

          <div class="input-group">
            <label for="p-name">Concentrate Name</label>
            <input id="p-name" v-model="newProduct.name" type="text" class="form-control" placeholder="e.g., Bleu de Chanel Oil" />
          </div>

          <div class="input-row">
            <div class="input-group">
              <label for="p-cost">Cost / ml (DA)</label>
              <input id="p-cost" v-model.number="newProduct.costPerMl" type="number" step="0.01" class="form-control" placeholder="12.00" />
            </div>
            <div class="input-group">
              <label for="p-stock">Initial Stock (ml)</label>
              <input id="p-stock" v-model.number="newProduct.stockMl" type="number" step="0.1" class="form-control" placeholder="1000" />
            </div>
          </div>

          <div class="input-group">
            <label for="p-tier">Pricing Multiplier Tier</label>
            <select id="p-tier" v-model.number="newProduct.priceMultiplier" class="form-select">
              <option :value="1">×1 Standard Option</option>
              <option :value="2">×2 Premium Choice</option>
              <option :value="3">×3 Luxury Tier</option>
            </select>
          </div>

          <button type="submit" class="btn btn-primary">Save Concentrate Entry</button>
        </form>

        <form v-else @submit.prevent="handleAddBottle" class="form-layout">
          <div class="input-group">
            <label for="b-name">Glass Variant Name</label>
            <input id="b-name" v-model="newBottle.name" type="text" class="form-control" placeholder="e.g., Imperial Crystal Flask" />
          </div>

          <div class="input-row">
            <div class="input-group">
              <label for="b-capacity">Capacity (ml)</label>
              <input id="b-capacity" v-model.number="newBottle.capacityMl" type="number" class="form-control" placeholder="50" />
            </div>
            <div class="input-group">
              <label>Ratio Standard</label>
              <div class="static-badge-input">30% Concentration Enforced</div>
            </div>
          </div>

          <div class="input-row">
            <div class="input-group">
              <label for="b-cost">Empty Glass Cost (DA)</label>
              <input id="b-cost" v-model.number="newBottle.bottleCost" type="number" class="form-control" placeholder="150" />
            </div>
            <div class="input-group">
              <label for="b-retail">Base Retail Price (DA)</label>
              <input id="b-retail" v-model.number="newBottle.baseRetailPrice" type="number" class="form-control" placeholder="450" />
            </div>
          </div>

          <div class="input-group">
            <label>Product Catalog Reference Image</label>
            <div v-if="!newBottle.imagePath" class="image-upload-dropzone" @click="triggerFilePicker">
              <span class="upload-icon">📷</span>
              <span class="upload-text">Select Image from Desktop Folder</span>
              <span class="upload-subtext">Resolves system filepath reference location</span>
            </div>
            
            <div v-else class="preview-panel-container">
              <div class="preview-image-frame">
                <img :src="localImagePreviewUrl" alt="Selected Bottle Preview" />
                <button type="button" class="btn-clear-img" @click="removeSelectedImage" title="Remove image path">✕</button>
              </div>
              <div class="preview-meta-details">
                <p class="file-status-label">✓ Absolute Path Mapping Active</p>
                <code class="file-path-display">{{ newBottle.imagePath }}</code>
              </div>
            </div>
          </div>

          <button type="submit" class="btn btn-primary">Commit Bottle Blueprint</button>
        </form>
      </section>

      <section class="table-card">
        <h3 class="card-title">Active Warehouse System Registry</h3>
        
        <div class="table-scroll-wrapper">
          <table v-if="activeSubTab === 'products'" class="data-table">
            <thead>
              <tr>
                <th>Scent Concentrate</th>
                <th>Barcode</th>
                <th>Base Cost/ml</th>
                <th>Tier</th>
                <th class="text-right">Volume Balance</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="productsList.length === 0">
                <td colspan="5" class="empty-table-state">No concentrate products found in vault database.</td>
              </tr>
              <tr v-for="p in productsList" :key="p.id" class="table-row">
                <td class="font-bold text-highlight">{{ p.name }}</td>
                <td class="font-mono text-muted">{{ p.barcode || '—' }}</td>
                <td>{{ p.costPerMl }} DA</td>
                <td>
                  <span class="multiplier-badge">×{{ p.priceMultiplier }}</span>
                </td>
                <td class="font-mono font-bold text-right" :class="p.stockMl < 100 ? 'text-danger' : 'text-success'">
                  {{ p.stockMl ? p.stockMl.toFixed(1) : '0.0' }} ml
                </td>
              </tr>
            </tbody>
          </table>

          <table v-else class="data-table">
            <thead>
              <tr>
                <th>Glassware Description Name</th>
                <th>Capacity</th>
                <th>Standard Blend</th>
                <th>Unit Expense</th>
                <th class="text-right">Base Retail</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="bottlesList.length === 0">
                <td colspan="5" class="empty-table-state">No glass bottle specifications found.</td>
              </tr>
              <tr v-for="b in bottlesList" :key="b.id" class="table-row">
                <td class="font-bold text-highlight flex items-center gap-3">
                  <div class="table-thumb-preview" v-if="b.imagePath">
                    <img :src="`file://${b.imagePath}`" onerror="this.style.display='none'" />
                  </div>
                  <span>🍾 {{ b.name }}</span>
                </td>
                <td class="font-mono">{{ b.capacityMl }} ml</td>
                <td class="text-muted">30% ratio</td>
                <td>{{ b.bottleCost }} DA</td>
                <td class="font-mono font-bold text-accent text-right">{{ b.baseRetailPrice }} DA</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

    </div>
  </div>
</template>

<style scoped>
.catalog-container {
  --bg-dark: #0f0f11;
  --bg-card: #18181c;
  --bg-input: #222227;
  --border-subtle: #2d2d34;
  --text-primary: #f4f4f7;
  --text-muted: #8e8e9b;
  
  --color-accent: #10b981;    /* Emerald Accent */
  --color-accent-dim: rgba(16, 185, 129, 0.15);
  --color-danger: #f43f5e;    /* Rose/Red Warning */
  --color-danger-dim: rgba(244, 63, 94, 0.1);
  --color-interactive: #e4e4e7;
  
  font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  background-color: var(--bg-dark);
  color: var(--text-primary);
  min-height: 100vh;
  padding: 32px 24px;
  box-sizing: border-box;
}

.catalog-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 20px;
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

.tab-switch {
  background: var(--bg-card);
  border: 1px solid var(--border-subtle);
  padding: 4px;
  border-radius: 10px;
  display: flex;
}
.tab-btn {
  background: transparent;
  border: none;
  color: var(--text-muted);
  font-size: 0.8rem;
  font-weight: 600;
  padding: 8px 16px;
  border-radius: 7px;
  cursor: pointer;
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}
.tab-btn:hover {
  color: var(--text-primary);
}
.tab-btn.active {
  background: var(--bg-input);
  color: #ffffff;
  box-shadow: 0 2px 4px rgba(0,0,0,0.4);
}

.catalog-workspace {
  display: grid;
  grid-template-columns: 4fr 8fr;
  gap: 28px;
  align-items: start;
}

@media (max-width: 1024px) {
  .catalog-workspace {
    grid-template-columns: 1fr;
  }
}

.form-card, .table-card {
  background-color: var(--bg-card);
  border: 1px solid var(--border-subtle);
  border-radius: 14px;
  padding: 24px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.25);
}
.card-title {
  margin-top: 0;
  margin-bottom: 22px;
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--text-muted);
}

.form-layout {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.input-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.input-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.input-group label {
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--text-muted);
}
.form-control, .form-select {
  width: 100%;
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
.form-control:focus, .form-select:focus {
  border-color: #52525b;
}

/* Enforced Static Input Badge styling replacement */
.static-badge-input {
  background-color: rgba(99, 102, 241, 0.05);
  border: 1px dashed rgba(99, 102, 241, 0.25);
  color: #818cf8;
  font-size: 0.75rem;
  font-weight: 700;
  border-radius: 8px;
  padding: 11px 12px;
  box-sizing: border-box;
  text-align: center;
}

/* Image Upload Element Modules Layout blocks */
.image-upload-dropzone {
  background-color: var(--bg-input);
  border: 1px dashed var(--border-subtle);
  border-radius: 8px;
  padding: 20px 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}
.image-upload-dropzone:hover {
  border-color: #52525b;
  background-color: #27272c;
}
.upload-icon {
  font-size: 1.3rem;
}
.upload-text {
  font-size: 0.75rem;
  font-weight: 700;
  color: var(--text-primary);
}
.upload-subtext {
  font-size: 0.65rem;
  color: var(--text-muted);
}

.preview-panel-container {
  background-color: var(--bg-input);
  border: 1px solid var(--border-subtle);
  border-radius: 8px;
  padding: 10px;
  display: flex;
  gap: 12px;
  align-items: center;
}
.preview-image-frame {
  position: relative;
  width: 54px;
  height: 54px;
  background-color: #121214;
  border-radius: 6px;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.05);
  flex-shrink: 0;
}
.preview-image-frame img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.btn-clear-img {
  position: absolute;
  top: 2px;
  right: 2px;
  background-color: rgba(0, 0, 0, 0.75);
  color: var(--color-danger);
  border: none;
  width: 16px;
  height: 16px;
  font-size: 0.6rem;
  font-weight: 900;
  border-radius: 4px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}
.btn-clear-img:hover {
  background-color: var(--color-danger);
  color: white;
}
.preview-meta-details {
  overflow: hidden;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.file-status-label {
  margin: 0;
  font-size: 0.65rem;
  font-weight: 700;
  color: var(--color-accent);
}
.file-path-display {
  font-family: monospace;
  font-size: 0.65rem;
  color: var(--text-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
  overflow: hidden;
  display: block;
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
.btn-primary:hover {
  opacity: 0.9;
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

.table-thumb-preview {
  width: 24px;
  height: 24px;
  background-color: var(--bg-input);
  border: 1px solid var(--border-subtle);
  border-radius: 4px;
  overflow: hidden;
  display: inline-block;
  vertical-align: middle;
}
.table-thumb-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.text-highlight {
  color: #ffffff;
}
.text-muted {
  color: var(--text-muted);
}
.text-success {
  color: var(--color-accent);
}
.text-danger {
  color: var(--color-danger);
  background-color: var(--color-danger-dim);
  padding: 2px 6px;
  border-radius: 4px;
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
}
.empty-table-state {
  text-align: center;
  color: var(--text-muted);
  padding: 40px 0 !important;
  font-style: italic;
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

.fade-enter-active, .fade-leave-active {
  transition: opacity 0.25s ease, transform 0.25s ease;
}
.fade-enter-from, .fade-leave-to {
  opacity: 0;
  transform: translateY(10px);
}
</style>