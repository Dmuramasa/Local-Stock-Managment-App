<script setup>
import { ref, onActivated, computed, toRaw } from 'vue'
import { useI18n } from 'vue-i18n'
import { Search } from 'lucide-vue-next'

const { t } = useI18n()

// Data state
const categories = ref([])
const searchQuery = ref('')

// Form state for creating/editing
const showForm = ref(false)
const editingId = ref(null)
const formData = ref({
  name: '',
  color: '#3b82f6'
})

// Alert state
const alertInfo = ref('')
const alertType = ref('success') // 'success' | 'error'

const predefinedColors = [
  { name: 'Blue', hex: '#3b82f6' },
  { name: 'Green', hex: '#10b981' },
  { name: 'Purple', hex: '#a855f7' },
  { name: 'Pink', hex: '#ec4899' },
  { name: 'Orange', hex: '#f97316' },
  { name: 'Red', hex: '#ef4444' },
  { name: 'Yellow', hex: '#eab308' },
  { name: 'Teal', hex: '#14b8a6' }
]

onActivated(async () => {
  await fetchCategories()
})

const fetchCategories = async () => {
  const result = await window.api.getCategories()
  if (result?.success) {
    categories.value = result.data
  } else {
    triggerAlert(t('categories.loadError'), 'error')
  }
}

const filteredCategories = computed(() => {
  if (!searchQuery.value) return categories.value
  return categories.value.filter((cat) =>
    cat.name.toLowerCase().includes(searchQuery.value.toLowerCase())
  )
})

const openForm = (category = null) => {
  if (category) {
    editingId.value = category.id
    formData.value = { ...category }
  } else {
    editingId.value = null
    formData.value = { name: '', color: '#3b82f6' }
  }
  showForm.value = true
}

const closeForm = () => {
  showForm.value = false
  editingId.value = null
  formData.value = { name: '', color: '#3b82f6' }
}

const saveCategory = async () => {
  if (!formData.value.name.trim()) {
    triggerAlert(t('categories.nameRequired'), 'error')
    return
  }

  try {
    let result
    const cleanData = toRaw(formData.value)

    if (editingId.value) {
      result = await window.api.updateCategory(editingId.value, cleanData)
    } else {
      result = await window.api.createCategory(cleanData)
    }

    if (result?.success) {
      triggerAlert(
        editingId.value ? t('categories.updateSuccess') : t('categories.createSuccess'),
        'success'
      )
      await fetchCategories()
      closeForm()
    } else {
      triggerAlert(result?.error || t('categories.saveFailed'), 'error')
    }
  } catch (error) {
    triggerAlert(error.message, 'error')
  }
}

const deleteCategory = async (id) => {
  if (!confirm(t('categories.confirmDelete'))) return

  try {
    const result = await window.api.deleteCategory(id)
    if (result?.success) {
      triggerAlert(t('categories.deleteSuccess'), 'success')
      await fetchCategories()
    } else {
      triggerAlert(result?.error || t('categories.deleteFailed'), 'error')
    }
  } catch (error) {
    triggerAlert(error.message, 'error')
  }
}

const triggerAlert = (msg, type = 'success') => {
  alertInfo.value = msg
  alertType.value = type
  setTimeout(() => {
    alertInfo.value = ''
  }, 3000)
}
</script>

<template>
  <div class="management-container">
    <header class="management-header">
      <div>
        <h1 class="management-title">{{ t('categories.title') }}</h1>
        <p class="management-subtitle">{{ t('categories.subtitle') }}</p>
      </div>
    </header>

    <transition name="fade">
      <div v-if="alertInfo" :class="['toast-notification', `alert-${alertType}`]">
        <span class="toast-check">{{ alertType === 'success' ? '✓' : '✕' }}</span> {{ alertInfo }}
      </div>
    </transition>

    <div class="utility-action-bar">
      <div class="search-input-wrapper">
        <Search :size="14" class="search-lens" aria-hidden="true" />
        <input
          v-model="searchQuery"
          type="text"
          class="search-field"
          :placeholder="t('categories.search')"
        />
      </div>
      <button @click="openForm()" class="primary-action-btn">
        ＋ {{ t('categories.addNew') }}
      </button>
    </div>

    <div class="scrollable-grid-area">
      <div class="items-square-grid">
        <div
          v-for="category in filteredCategories"
          :key="category.id"
          class="compact-item-card category-card"
          :style="{ borderLeft: `3px solid ${category.color}` }"
        >
          <div class="square-card-inner">
            <div class="card-text-details">
              <div class="category-meta-header">
                <span
                  class="mini-category-badge"
                  :style="{
                    color: category.color,
                    borderColor: category.color,
                    backgroundColor: category.color + '15'
                  }"
                >
                  TAG ID: #{{ category.id }}
                </span>
              </div>
              <p class="square-title">{{ category.name }}</p>
            </div>

            <div class="card-actions-row">
              <button @click="openForm(category)" class="btn-action btn-edit">
                {{ t('categories.edit') }}
              </button>
              <button @click="deleteCategory(category.id)" class="btn-action btn-delete">
                {{ t('categories.delete') }}
              </button>
            </div>
          </div>
        </div>

        <div v-if="filteredCategories.length === 0" class="empty-state-cell">
          <p>{{ t('categories.noCategories') }}</p>
        </div>
      </div>
    </div>

    <transition name="fade">
      <div v-if="showForm" class="modal-overlay" @click="closeForm">
        <div class="modal-card" @click.stop>
          <div class="modal-header">
            <h2>{{ editingId ? t('categories.editCategory') : t('categories.newCategory') }}</h2>
            <button @click="closeForm" class="btn-close">✕</button>
          </div>

          <div class="modal-body">
            <div class="form-group">
              <label class="field-label">{{ t('categories.name') }}</label>
              <input
                v-model="formData.name"
                type="text"
                class="form-control-input"
                :placeholder="t('categories.namePlaceholder')"
              />
            </div>

            <div class="form-group">
              <label class="field-label">{{ t('categories.color') }}</label>
              <div class="color-picker-grid">
                <button
                  v-for="colorOption in predefinedColors"
                  :key="colorOption.hex"
                  type="button"
                  :class="[
                    'color-option',
                    { 'color-selected': formData.color === colorOption.hex }
                  ]"
                  :style="{ backgroundColor: colorOption.hex }"
                  @click="formData.color = colorOption.hex"
                  :title="colorOption.name"
                >
                  <span v-if="formData.color === colorOption.hex" class="check-mark">✓</span>
                </button>
              </div>

              <div class="custom-color-subgroup">
                <label class="field-label-sub">{{ t('categories.customColor') }}</label>
                <div class="hex-input-wrapper">
                  <div
                    class="color-preview-swatch"
                    :style="{ backgroundColor: formData.color }"
                  ></div>
                  <input
                    v-model="formData.color"
                    type="text"
                    class="form-control-input hex-field"
                    placeholder="#000000"
                  />
                </div>
              </div>
            </div>
          </div>

          <div class="modal-footer">
            <button @click="closeForm" class="btn-secondary-action">
              {{ t('categories.cancel') }}
            </button>
            <button @click="saveCategory" class="btn-primary-action">
              {{ t('categories.save') }}
            </button>
          </div>
        </div>
      </div>
    </transition>
  </div>
</template>

<style scoped>
/* Page Layout Framework Structure */
.management-container {
  min-height: 100vh;
  background-color: #0f0f11;
  color: #f4f4f7;
  padding: 20px;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
}

.management-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1px solid #2d2d34;
  padding-bottom: 16px;
  margin-bottom: 16px;
}

.management-title {
  font-size: 24px;
  font-weight: 800;
  margin: 0;
  color: #ffffff;
}

.management-subtitle {
  font-size: 12px;
  color: #8e8e9b;
  margin: 4px 0 0 0;
}

/* Utility Action Strip */
.utility-action-bar {
  background-color: #18181c;
  border: 1px solid #2d2d34;
  border-radius: 12px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  margin-bottom: 16px;
  gap: 16px;
}

.search-input-wrapper {
  position: relative;
  flex: 1;
  max-width: 360px;
}

.search-lens {
  position: absolute;
  left: 12px;
  top: 50%;
  transform: translateY(-50%);
  color: #8e8e9b;
}

.search-field {
  width: 100%;
  background-color: #222227;
  border: 1px solid #2d2d34;
  border-radius: 6px;
  padding: 8px 12px 8px 32px;
  font-size: 13px;
  color: #ffffff;
  outline: none;
  box-sizing: border-box;
}

.search-field::placeholder {
  color: #4b4b52;
}

.primary-action-btn {
  font-size: 11px;
  font-weight: 700;
  padding: 8px 16px;
  border-radius: 6px;
  cursor: pointer;
  border: none;
  background-color: #10b981;
  color: #052e16;
  transition: all 0.15s ease;
  white-space: nowrap;
}

.primary-action-btn:hover {
  background-color: #059669;
}

/* Scroll Area Grid Layout */
.scrollable-grid-area {
  flex: 1;
  overflow-y: auto;
}

.items-square-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 12px;
}

/* Compact Resources Cards Style */
.compact-item-card {
  background-color: #1c1c22;
  border: 1px solid #2d2d34;
  border-radius: 8px;
  position: relative;
  transition: all 0.15s ease;
}

.compact-item-card:hover {
  border-color: #4b4b52;
}

.square-card-inner {
  padding: 12px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-height: 105px;
  box-sizing: border-box;
}

.category-meta-header {
  margin-bottom: 6px;
}

.mini-category-badge {
  font-size: 9px;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 4px;
  border: 1px solid;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  display: inline-block;
}

.square-title {
  font-size: 14px;
  font-weight: 700;
  margin: 0;
  color: #ffffff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Card Control Triggers */
.card-actions-row {
  display: flex;
  gap: 6px;
  margin-top: 12px;
}

.btn-action {
  flex: 1;
  padding: 6px 10px;
  font-size: 11px;
  font-weight: 600;
  border: 1px solid #2d2d34;
  background-color: #222227;
  color: #8e8e9b;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-edit:hover {
  background-color: #3b82f6;
  border-color: #3b82f6;
  color: #ffffff;
}

.btn-delete:hover {
  background-color: #ef4444;
  border-color: #ef4444;
  color: #ffffff;
}

.empty-state-cell {
  grid-column: 1 / -1;
  text-align: center;
  padding: 60px 20px;
  color: #8e8e9b;
  font-style: italic;
  font-size: 13px;
}

/* Form Fields & Modals Controls */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.75);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal-card {
  background-color: #18181c;
  border: 1px solid #2d2d34;
  border-radius: 12px;
  max-width: 420px;
  width: 90%;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.6);
  overflow: hidden;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px;
  border-bottom: 1px solid #2d2d34;
}

.modal-header h2 {
  font-size: 15px;
  font-weight: 700;
  margin: 0;
  color: #ffffff;
}

.btn-close {
  background: none;
  border: none;
  color: #8e8e9b;
  font-size: 18px;
  cursor: pointer;
}

.btn-close:hover {
  color: #ffffff;
}

.modal-body {
  padding: 16px;
}

.form-group {
  margin-bottom: 16px;
}

.field-label {
  display: block;
  font-size: 10px;
  font-weight: 700;
  margin-bottom: 6px;
  color: #8e8e9b;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.form-control-input {
  background-color: #222227;
  border: 1px solid #2d2d34;
  border-radius: 6px;
  padding: 8px 12px;
  color: #ffffff;
  font-size: 13px;
  width: 100%;
  box-sizing: border-box;
  outline: none;
}

.form-control-input:focus {
  border-color: #3b82f6;
}

/* Custom Grid Color Modules */
.color-picker-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
  margin-bottom: 14px;
}

.color-option {
  width: 100%;
  aspect-ratio: 1.6;
  border-radius: 4px;
  border: 2px solid transparent;
  cursor: pointer;
  transition: transform 0.1s ease;
  display: flex;
  align-items: center;
  justify-content: center;
}

.color-option:hover {
  transform: scale(1.02);
}

.color-selected {
  border-color: #ffffff !important;
}

.check-mark {
  color: #ffffff;
  font-weight: 900;
  font-size: 11px;
}

.custom-color-subgroup {
  border-top: 1px dashed #2d2d34;
  padding-top: 12px;
  margin-top: 12px;
}

.field-label-sub {
  display: block;
  font-size: 9px;
  font-weight: 700;
  margin-bottom: 6px;
  color: #64748b;
  text-transform: uppercase;
}

.hex-input-wrapper {
  display: flex;
  gap: 8px;
  align-items: center;
}

.color-preview-swatch {
  width: 32px;
  height: 32px;
  border-radius: 6px;
  border: 1px solid #2d2d34;
  flex-shrink: 0;
}

.hex-field {
  font-family: monospace;
  text-transform: uppercase;
}

/* Footer Control Strips */
.modal-footer {
  display: flex;
  gap: 8px;
  padding: 14px 16px;
  border-top: 1px solid #2d2d34;
  justify-content: flex-end;
  background-color: #141417;
}

.btn-secondary-action {
  background-color: #222227;
  border: 1px solid #2d2d34;
  color: #f4f4f7;
  font-size: 11px;
  font-weight: 700;
  padding: 8px 16px;
  border-radius: 6px;
  cursor: pointer;
}

.btn-secondary-action:hover {
  background-color: #2d2d34;
}

.btn-primary-action {
  background-color: #10b981;
  color: #052e16;
  font-size: 11px;
  font-weight: 700;
  padding: 8px 16px;
  border-radius: 6px;
  border: none;
  cursor: pointer;
}

.btn-primary-action:hover {
  background-color: #059669;
}

/* Toast System Layout Alert overlays */
.toast-notification {
  position: fixed;
  bottom: 24px;
  right: 24px;
  padding: 12px 20px;
  font-size: 11px;
  font-weight: 600;
  border-radius: 8px;
  display: flex;
  align-items: center;
  gap: 8px;
  z-index: 2000;
  box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.5);
}

.alert-success {
  background-color: #14532d;
  border: 1px solid #166534;
  color: #bbf7d0;
}

.alert-error {
  background-color: #7f1d1d;
  border: 1px solid #991b1b;
  color: #fecaca;
}

.toast-check {
  border-radius: 50%;
  width: 16px;
  height: 16px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  color: #ffffff;
}

.alert-success .toast-check {
  background-color: #16a34a;
}

.alert-error .toast-check {
  background-color: #dc2626;
}

/* CSS Animations transitions definitions */
.fade-enter-active,
.fade-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
  transform: translateY(8px);
}
</style>
