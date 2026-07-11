<script setup>
import { ref, onMounted, onActivated, computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import ProductForm from './ProductForm.vue'

const { t } = useI18n()

const productsList = ref([])
const alertInfo = ref('')

const showForm = ref(false)
const selectedProduct = ref(null)
const isEditMode = ref(false)

// Filter & Search States
const searchQuery = ref('')
const selectedTierFilter = ref('all') // 'all', '1', '2', '3'

// 🔢 Pagination States
const currentPage = ref(1)
const itemsPerPage = ref(10) // Quantities shown per active page snapshot

const reloadData = async () => {
  const prodRes = await window.api.getProducts()
  if (prodRes?.success) productsList.value = prodRes.data
}

// 1. Master Filtering Pipeline Array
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

// 2. Pagination Math Engine
const totalPages = computed(() => {
  return Math.ceil(filteredProducts.value.length / itemsPerPage.value) || 1
})

// 3. Chunk Slicing Scriptor Pipeline
const paginatedProducts = computed(() => {
  const start = (currentPage.value - 1) * itemsPerPage.value
  const end = start + itemsPerPage.value
  return filteredProducts.value.slice(start, end)
})

// Reset pointer to page 1 whenever search queries or tier filter selections change
watch([searchQuery, selectedTierFilter], () => {
  currentPage.value = 1
})

const changePage = (page) => {
  if (page >= 1 && page <= totalPages.value) {
    currentPage.value = page
  }
}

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
  if (confirm(t('oils.deleteConfirm', { name }))) {
    const res = await window.api.deleteProduct?.(id)
    if (res?.success) {
      triggerToast(t('oils.deleteSuccess'))
      reloadData()
    }
  }
}

const triggerToast = (msg) => {
  alertInfo.value = msg
  setTimeout(() => { alertInfo.value = '' }, 3000)
}

onActivated(() => { reloadData() })
</script>

<template>
  <div class="catalog-container">
    <header class="catalog-header">
      <div>
        <h1 class="header-title">{{ t('oils.pageTitle') }}</h1>
        <p class="header-subtitle">{{ t('oils.pageSubtitle') }}</p>
      </div>
      <button type="button" class="btn btn-action-add" @click="handleOpenCreate">
        {{ t('oils.addNew') }}
      </button>
    </header>

    <transition name="fade">
      <div v-if="alertInfo" class="toast-alert">
        <span class="alert-icon">✓</span> {{ alertInfo }}
      </div>
    </transition>

    <div class="catalog-workspace">
      <div class="toolbar-card">
        <div class="search-box">
          <span class="search-icon">🔍</span>
          <input 
            v-model="searchQuery" 
            type="text" 
            class="form-control-search" 
            :placeholder="t('oils.searchPlaceholder')" 
          />
        </div>
        <div class="filter-box">
          <label for="filter-tier">{{ t('oils.tierLabel') }}</label>
          <select id="filter-tier" v-model="selectedTierFilter" class="form-select-filter">
            <option value="all">{{ t('oils.allTiers') }}</option>
            <option value="1">{{ t('oils.tier1') }}</option>
            <option value="2">{{ t('oils.tier2') }}</option>
            <option value="3">{{ t('oils.tier3') }}</option>
          </select>
        </div>
      </div>

      <section class="table-card">
        <h3 class="card-title">{{ t('oils.tableTitle') }}</h3>
        <div class="table-scroll-wrapper">
          <table class="data-table">
            <thead>
              <tr>
                <th>{{ t('oils.scent') }}</th>
                <th>{{ t('oils.cost') }}</th>
                <th>{{ t('oils.tier') }}</th>
                <th>{{ t('oils.volume') }}</th>
                <th class="text-right">{{ t('oils.actions') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="paginatedProducts.length === 0">
                <td colspan="6" class="empty-table-state">
                  {{ productsList.length === 0 ? t('oils.empty') : t('oils.noMatch') }}
                </td>
              </tr>
              <tr v-for="p in paginatedProducts" :key="p.id" class="table-row">
                <td class="font-bold text-highlight">💧 {{ p.name }}</td>
                <td>{{ p.costPerMl }} DA</td>
                <td>
                  <span class="multiplier-badge">×{{ p.priceMultiplier }}</span>
                </td>
                <td class="font-mono font-bold" :class="p.stockMl < 30 ? 'text-danger' : 'text-success'">
                  {{ p.stockMl ? p.stockMl.toFixed(1) : '0.0' }} ml
                </td>
                <td class="text-right actions-column">
                  <button type="button" class="action-btn edit" @click="handleOpenEdit(p)">{{ t('common.edit') }}</button>
                  <button type="button" class="action-btn delete" @click="handleDelete(p.id, p.name)">{{ t('common.delete') }}</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="pagination-footer">
          <span class="pagination-info">
            {{ t('dashboard.showing') }} <b>{{ (currentPage - 1) * itemsPerPage + 1 }}</b> {{ t('dashboard.to') }} 
            <b>{{ Math.min(currentPage * itemsPerPage, filteredProducts.length) }}</b> {{ t('dashboard.of') }} 
            <b>{{ filteredProducts.length }}</b> {{ t('dashboard.products').toLowerCase() }}
          </span>
          
          <div class="pagination-buttons">
            <button 
              class="btn-page" 
              :disabled="currentPage === 1" 
              @click="changePage(currentPage - 1)"
            >
              {{ t('dashboard.previous') }}
            </button>
            
            <span class="page-indicator">Page {{ currentPage }} of {{ totalPages }}</span>
            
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

.toolbar-card { background-color: var(--bg-card); border: 1px solid var(--border-subtle); border-radius: 12px; padding: 16px 20px; display: flex; gap: 24px; align-items: center; justify-content: space-between; }
.search-box { display: flex; align-items: center; gap: 10px; flex: 1; position: relative; }
.search-icon { color: var(--text-muted); font-size: 0.9rem; position: absolute; left: 12px; }
.form-control-search { width: 100%; background-color: var(--bg-input); border: 1px solid var(--border-subtle); border-radius: 8px; padding: 10px 12px 10px 36px; font-size: 0.85rem; color: #ffffff; outline: none; }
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
.data-table td, 
table tbody tr td {
  vertical-align: middle; /* Classic table alignment fix */
}

/* If you are wrapping elements inside your columns with an action div or span */
.cell-flex-align {
  display: flex;
  align-items: center;
  gap: 8px;
}
.table-row { border-bottom: 1px solid #202025; }
.table-row td { padding: 14px 0; vertical-align: middle; }

.actions-column { display: flex; gap: 10px; justify-content: flex-end; align-items: center; }
.action-btn { background: none; border: none; font-size: 0.75rem; font-weight: 700; cursor: pointer; padding: 4px 8px; border-radius: 4px; }
.action-btn.edit { color: #60a5fa; }
.action-btn.edit:hover { background-color: rgba(96, 165, 250, 0.1); }
.action-btn.delete { color: var(--color-danger); }
.action-btn.delete:hover { background-color: rgba(244, 63, 94, 0.1); }

.text-right { text-align: right; } .text-highlight { color: #ffffff; } .text-muted { color: var(--text-muted); } 
.text-success { color: var(--color-accent); }
.text-danger { 
  color: var(--color-danger); 
  background-color: var(--color-danger-dim); 
  border-radius: 4px;
}
.multiplier-badge { font-family: monospace; background-color: #27272a; color: #fbbf24; font-weight: 700; padding: 2px 6px; border-radius: 4px; }
.empty-table-state { text-align: center; color: var(--text-muted); padding: 40px 0 !important; font-style: italic; }

/* Added Pagination Style Matrix */
.pagination-footer { display: flex; justify-content: space-between; align-items: center; margin-top: 20px; padding-top: 16px; border-top: 1px solid var(--border-subtle); flex-wrap: wrap; gap: 12px; }
.pagination-info { font-size: 0.8rem; color: var(--text-muted); }
.pagination-info b { color: var(--text-primary); }
.pagination-buttons { display: flex; align-items: center; gap: 12px; }
.page-indicator { font-size: 0.8rem; color: var(--text-muted); min-width: 80px; text-align: center; }
.btn-page { background-color: var(--bg-input); border: 1px solid var(--border-subtle); color: var(--text-primary); border-radius: 6px; padding: 6px 12px; font-size: 0.8rem; font-weight: 600; cursor: pointer; transition: all 0.15s ease; }
.btn-page:hover:not(:disabled) { border-color: var(--color-accent); color: var(--color-accent); }
.btn-page:disabled { opacity: 0.4; cursor: not-allowed; }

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