<!-- src/renderer/src/components/ProductView.vue -->
<script setup>
import { ref, onMounted, computed } from 'vue'
import ProductForm from './ProductForm.vue'

const productsList = ref([])
const alertInfo = ref('')

const showForm = ref(false)
const selectedProduct = ref(null)
const isEditMode = ref(false)

// Filter & Search States
const searchQuery = ref('')
const selectedTierFilter = ref('all') // 'all', '1', '2', '3'

const reloadData = async () => {
  const prodRes = await window.api.getProducts()
  if (prodRes?.success) productsList.value = prodRes.data
}

// Computed filter list pipeline
const filteredProducts = computed(() => {
  return productsList.value.filter(p => {
    const matchesSearch = 
      p.name.toLowerCase().includes(searchQuery.value.toLowerCase()) ||
      (p.barcode && p.barcode.toLowerCase().includes(searchQuery.value.toLowerCase()))
      
    const matchesTier = 
      selectedTierFilter.value === 'all' || 
      p.priceMultiplier === Number(selectedTierFilter.value)

    return matchesSearch && matchesTier
  })
})

const handleOpenCreate = () => {
  isEditMode.value = false
  selectedProduct.value = { barcode: '', name: '', costPerMl: '', priceMultiplier: 1, stockMl: '' }
  showForm.value = true
}

const handleOpenEdit = (product) => {
  isEditMode.value = true
  selectedProduct.value = product
  showForm.value = true
}

const handleFormSaved = (msg) => {
  showForm.value = false
  triggerToast(msg)
  reloadData()
}

const handleDelete = async (id, name) => {
  if (confirm(`Are you sure you want to permanently delete "${name}" from the oil vault?`)) {
    const res = await window.api.deleteProduct?.(id)
    if (res?.success) {
      triggerToast('Oil concentrate blueprint removed.')
      reloadData()
    }
  }
}

const triggerToast = (msg) => {
  alertInfo.value = msg
  setTimeout(() => { alertInfo.value = '' }, 3000)
}

onMounted(() => { reloadData() })
</script>

<template>
  <div class="catalog-container">
    <header class="catalog-header">
      <div>
        <h1 class="header-title">🛢️ Oil Concentrates Vault</h1>
        <p class="header-subtitle">Manage raw compound fluids, pricing tiers, and barrel stock volumes</p>
      </div>
      <button type="button" class="btn btn-action-add" @click="handleOpenCreate">
        + Add New Oil
      </button>
    </header>

    <transition name="fade">
      <div v-if="alertInfo" class="toast-alert">
        <span class="alert-icon">✓</span> {{ alertInfo }}
      </div>
    </transition>

    <div class="catalog-workspace">
      <!-- Search & Filtering Controls Context Utilities -->
      <div class="toolbar-card">
        <div class="search-box">
          <span class="search-icon">🔍</span>
          <input 
            v-model="searchQuery" 
            type="text" 
            class="form-control-search" 
            placeholder="Search by scent name or barcode..." 
          />
        </div>
        <div class="filter-box">
          <label for="filter-tier">Pricing Tier:</label>
          <select id="filter-tier" v-model="selectedTierFilter" class="form-select-filter">
            <option value="all">All Tiers</option>
            <option value="1">×1 Standard</option>
            <option value="2">×2 Premium</option>
            <option value="3">×3 Luxury</option>
          </select>
        </div>
      </div>

      <section class="table-card">
        <h3 class="card-title">Active Concentrate Warehouse Registry</h3>
        <div class="table-scroll-wrapper">
          <table class="data-table">
            <thead>
              <tr>
                <th>Scent Concentrate</th>
                <th>Barcode</th>
                <th>Base Cost/ml</th>
                <th>Tier</th>
                <th>Volume Balance</th>
                <th class="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="filteredProducts.length === 0">
                <td colspan="6" class="empty-table-state">
                  {{ productsList.length === 0 ? 'No concentrate products found in vault database.' : 'No items match your search criteria.' }}
                </td>
              </tr>
              <tr v-for="p in filteredProducts" :key="p.id" class="table-row">
                <td class="font-bold text-highlight">💧 {{ p.name }}</td>
                <td class="font-mono text-muted">{{ p.barcode || '—' }}</td>
                <td>{{ p.costPerMl }} DA</td>
                <td>
                  <span class="multiplier-badge">×{{ p.priceMultiplier }}</span>
                </td>
                <td class="font-mono font-bold" :class="p.stockMl < 100 ? 'text-danger' : 'text-success'">
                  {{ p.stockMl ? p.stockMl.toFixed(1) : '0.0' }} ml
                </td>
                <td class="text-right actions-column">
                  <button type="button" class="action-btn edit" @click="handleOpenEdit(p)">Edit</button>
                  <button type="button" class="action-btn delete" @click="handleDelete(p.id, p.name)">Delete</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>

    <transition name="popup-fade">
      <ProductForm 
        v-if="showForm" 
        :product-data="selectedProduct"
        :is-editing="isEditMode"
        @saved="handleFormSaved"
        @cancel="showForm = false"
      />
    </transition>
  </div>
</template>

<style scoped>
.catalog-container {
  --bg-dark: #0f0f11; --bg-card: #18181c; --bg-input: #222227; --border-subtle: #2d2d34;
  --text-primary: #f4f4f7; --text-muted: #8e8e9b; --color-accent: #10b981;
  --color-danger: #f43f5e; --color-danger-dim: rgba(244, 63, 94, 0.1); --color-interactive: #e4e4e7;
  font-family: system-ui, sans-serif; background-color: var(--bg-dark); color: var(--text-primary);
  min-height: 100vh; padding: 32px 24px; box-sizing: border-box;
}
.catalog-header { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--border-subtle); padding-bottom: 20px; margin-bottom: 28px; }
.header-title { font-size: 1.6rem; font-weight: 700; letter-spacing: -0.02em; margin: 0; }
.header-subtitle { font-size: 0.85rem; color: var(--text-muted); margin: 4px 0 0 0; }
.catalog-workspace { display: flex; flex-direction: column; gap: 20px; }

/* Filter & Search Bar Utility Card Styles */
.toolbar-card {
  background-color: var(--bg-card);
  border: 1px solid var(--border-subtle);
  border-radius: 12px;
  padding: 16px 20px;
  display: flex;
  gap: 24px;
  align-items: center;
  justify-content: space-between;
}
.search-box { display: flex; align-items: center; gap: 10px; flex: 1; position: relative; }
.search-icon { color: var(--text-muted); font-size: 0.9rem; position: absolute; left: 12px; }
.form-control-search { width: 100%; background-color: var(--bg-input); border: 1px solid var(--border-subtle); border-radius: 8px; padding: 10px 12px 10px 36px; font-size: 0.85rem; color: #ffffff; outline: none; }
.form-control-search:focus { border-color: var(--text-muted); }
.filter-box { display: flex; align-items: center; gap: 10px; white-space: nowrap; }
.filter-box label { font-size: 0.8rem; font-weight: 600; color: var(--text-muted); }
.form-select-filter { background-color: var(--bg-input); border: 1px solid var(--border-subtle); border-radius: 8px; padding: 9px 24px 9px 12px; font-size: 0.85rem; color: #ffffff; outline: none; cursor: pointer; }

.table-card { background-color: var(--bg-card); border: 1px solid var(--border-subtle); border-radius: 14px; padding: 24px; box-shadow: 0 4px 20px rgba(0, 0, 0, 0.25); }
.card-title { margin: 0 0 22px 0; font-size: 0.75rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: var(--text-muted); }
.btn-action-add { background-color: #222227; border: 1px solid var(--border-subtle); color: var(--text-primary); padding: 10px 16px; border-radius: 8px; font-size: 0.85rem; font-weight: 600; cursor: pointer; transition: background-color 0.15s; }
.btn-action-add:hover { background-color: var(--border-subtle); }
.table-scroll-wrapper { overflow-x: auto; }
.data-table { width: 100%; border-collapse: collapse; font-size: 0.85rem; text-align: left; }
.data-table th { color: var(--text-muted); font-size: 0.7rem; text-transform: uppercase; font-weight: 700; padding-bottom: 12px; border-bottom: 1px solid var(--border-subtle); }
.table-row { border-bottom: 1px solid #202025; }
.table-row td { padding: 14px 0; vertical-align: middle; }

.actions-column { display: flex; gap: 10px; justify-content: flex-end; align-items: center; }
.action-btn { background: none; border: none; font-size: 0.75rem; font-weight: 700; cursor: pointer; padding: 4px 8px; border-radius: 4px; }
.action-btn.edit { color: #60a5fa; }
.action-btn.edit:hover { background-color: rgba(96, 165, 250, 0.1); }
.action-btn.delete { color: var(--color-danger); }
.action-btn.delete:hover { background-color: rgba(244, 63, 94, 0.1); }

.text-right { text-align: right; }
.text-highlight { color: #ffffff; }
.text-muted { color: var(--text-muted); }
.text-success { color: var(--color-accent); }
.text-danger { color: var(--color-danger); background-color: var(--color-danger-dim); padding: 4px 8px; border-radius: 6px; display: inline-block; }
.multiplier-badge { font-family: monospace; background-color: #27272a; color: #fbbf24; font-weight: 700; padding: 2px 6px; border-radius: 4px; }
.empty-table-state { text-align: center; color: var(--text-muted); padding: 40px 0 !important; font-style: italic; }
.toast-alert { position: fixed; bottom: 24px; right: 24px; background-color: #14532d; border: 1px solid #166534; color: #bbf7d0; padding: 12px 20px; font-size: 0.8rem; font-weight: 600; border-radius: 8px; display: flex; align-items: center; gap: 8px; z-index: 2000; }
.alert-icon { background-color: #16a34a; color: white; border-radius: 50%; width: 16px; height: 16px; display: inline-flex; align-items: center; justify-content: center; font-size: 0.65rem; }
.fade-enter-active, .fade-leave-active { transition: opacity 0.25s, transform 0.25s; }
.fade-enter-from, .fade-leave-to { opacity: 0; transform: translateY(10px); }
.popup-fade-enter-active, .popup-fade-leave-active { transition: opacity 0.2s ease; }
.popup-fade-enter-from, .popup-fade-leave-to { opacity: 0; }

@media (max-width: 640px) {
  .toolbar-card { flex-direction: column; align-items: stretch; gap: 12px; }
  .filter-box { justify-content: space-between; }
}
</style>