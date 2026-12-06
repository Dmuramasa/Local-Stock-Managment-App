<script setup>
import { ref, onMounted, computed, toRaw, watch } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

const props = defineProps({
  productData: {
    type: Object,
    default: () => ({
      name: '',
      costPerMl: '',
      priceMultiplier: 1,
      stockMl: '',
      categories: []
    })
  },
  isEditing: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['saved', 'cancel'])

// 1. Initialize empty state safely to prevent setup crashes
const currentProduct = ref({
  id: null,
  name: '',
  costPerMl: '',
  priceMultiplier: 1,
  stockMl: '',
  categories: []
})

const selectedCategoryIds = ref([])

// 2. Watch props.productData to copy data when the modal actually receives it
//  This fixes the crash and allows the component to load
watch(
  () => props.productData,
  (newData) => {
    // Check if newData actually has keys to prevent over-writing with an empty parent object
    if (newData && Object.keys(newData).length > 0) {
      currentProduct.value = {
        id: newData.id || null,
        name: newData.name || '',
        costPerMl: newData.costPerMl !== undefined ? newData.costPerMl : '',
        priceMultiplier: newData.priceMultiplier || 1,
        stockMl: newData.stockMl !== undefined ? newData.stockMl : '',
        categories: newData.categories || []
      }
      selectedCategoryIds.value = newData.categories ? newData.categories.map((c) => c.id) : []
    }
  },
  { immediate: true, deep: true }
)

// --- Category Select & Search State ---
const categories = ref([])
const isDropdownOpen = ref(false)
const categorySearchQuery = ref('')

// Load categories on mount
onMounted(async () => {
  try {
    const res = await window.api.getCategories()
    if (res?.success) {
      categories.value = res.data
    }
  } catch (err) {
    console.error('Failed to load categories', err)
  }
})

// Filter categories based on search input
const filteredCategories = computed(() => {
  const query = categorySearchQuery.value.trim().toLowerCase()
  if (!query) return categories.value
  return categories.value.filter((cat) => cat.name.toLowerCase().includes(query))
})

// Compute selected Category objects to render visual tags in the trigger UI
const selectedCategoryObjects = computed(() => {
  return categories.value.filter((cat) => selectedCategoryIds.value.includes(cat.id))
})

// Toggle a category ID in or out of the selected list
const toggleCategory = (category) => {
  const index = selectedCategoryIds.value.indexOf(category.id)
  if (index === -1) {
    selectedCategoryIds.value.push(category.id)
  } else {
    selectedCategoryIds.value.splice(index, 1)
  }
}

// Remove tag helper clicked directly from the trigger
const removeCategory = (categoryId) => {
  selectedCategoryIds.value = selectedCategoryIds.value.filter((id) => id !== categoryId)
}

// Close dropdown when clicking outside
const closeDropdown = () => {
  isDropdownOpen.value = false
}

// Handle Form Submission safely
const handleSubmit = async () => {
  const product = currentProduct.value

  // Strict check ensuring 0 is treated as a valid value, only catching empty fields
  if (!product?.name?.trim() || product?.costPerMl === '' || product?.stockMl === '') {
    return alert(t('oils.formAlert'))
  }

  try {
    const dataToSend = {
      name: String(product.name).trim(),
      costPerMl: Number(product.costPerMl),
      priceMultiplier: Number(product.priceMultiplier || 1),
      stockMl: Number(product.stockMl),
      categoryIds: toRaw(selectedCategoryIds.value)
    }

    let res
    if (props.isEditing) {
      const productId = Number(product.id)
      if (!productId) {
        alert('Error: Product ID is missing for editing.')
        return
      }

      //  Explicitly wrap both id and data so the backend can destructure it without errors
      res = await window.api.updateProduct?.({
        id: productId,
        ...dataToSend
      })
    } else {
      res = await window.api.createProduct(dataToSend)
    }

    // Safe response extraction to prevent reading '.success' of undefined
    if (res && res.success) {
      emit('saved', props.isEditing ? t('oils.formSubmitEdit') : t('oils.formSubmitCreate'))
    } else {
      alert(`Save Failed: ${res?.error || 'Unknown database error'}`)
    }
  } catch (error) {
    console.error('IPC Communication Crash:', error)
    alert(`System Error: ${error.message}`)
  }
}
</script>

<template>
  <div class="popup-backdrop" @click.self="emit('cancel')">
    <section class="form-card popup-window">
      <div class="form-header">
        <h3 class="card-title">
          {{ isEditing ? t('oils.formTitleEdit') : t('oils.formTitleCreate') }}
        </h3>
        <button type="button" class="btn-close" @click="emit('cancel')">✕</button>
      </div>

      <form @submit.prevent="handleSubmit" class="form-layout">
        <div class="input-group">
          <label for="p-name">{{ t('oils.formName') }}</label>
          <input
            id="p-name"
            v-model="currentProduct.name"
            type="text"
            class="form-control"
            placeholder="e.g., Bleu de Chanel Oil"
          />
        </div>

        <div class="input-group search-select-container">
          <label>Categories</label>
          <!-- Fixed v-click-outside scope by moving it explicitly to the select container element -->
          <div class="custom-select-wrapper" v-click-outside="closeDropdown">
            <div
              class="custom-select-trigger multi-trigger"
              :class="{ 'dropdown-active': isDropdownOpen }"
              @click="isDropdownOpen = !isDropdownOpen"
            >
              <div v-if="selectedCategoryObjects.length > 0" class="tags-container">
                <span
                  v-for="cat in selectedCategoryObjects"
                  :key="cat.id"
                  class="category-tag"
                  :style="{ borderLeftColor: cat.color }"
                >
                  {{ cat.name }}
                  <span class="remove-tag-x" @click.stop="removeCategory(cat.id)">✕</span>
                </span>
              </div>
              <span v-else class="placeholder-text">Select categories...</span>

              <span class="chevron">{{ isDropdownOpen ? '▲' : '▼' }}</span>
            </div>

            <transition name="dropdown-fade">
              <div v-if="isDropdownOpen" class="dropdown-menu-container">
                <div class="dropdown-search-wrapper">
                  <!-- Added .prevent to Enter key down behavior to safeguard against premature submissions -->
                  <input
                    v-model="categorySearchQuery"
                    type="text"
                    class="dropdown-search-input"
                    placeholder="Search categories..."
                    @click.stop
                    @keydown.enter.prevent
                  />
                </div>

                <ul class="dropdown-options-list">
                  <li
                    v-for="cat in filteredCategories"
                    :key="cat.id"
                    class="dropdown-option"
                    :class="{ 'option-selected': selectedCategoryIds.includes(cat.id) }"
                    @click.stop="toggleCategory(cat)"
                  >
                    <span class="color-dot" :style="{ backgroundColor: cat.color }"></span>
                    <span class="option-name">{{ cat.name }}</span>
                    <span class="checkbox-indicator">
                      {{ selectedCategoryIds.includes(cat.id) ? '✓' : '' }}
                    </span>
                  </li>
                  <li v-if="filteredCategories.length === 0" class="no-options">
                    No categories found
                  </li>
                </ul>
              </div>
            </transition>
          </div>
        </div>

        <div class="input-row">
          <div class="input-group">
            <label for="p-cost">{{ t('oils.formCost') }}</label>
            <input
              id="p-cost"
              v-model.number="currentProduct.costPerMl"
              type="number"
              step="0.01"
              class="form-control"
              placeholder="12.00"
            />
          </div>
          <div class="input-group">
            <label for="p-stock">{{ t('oils.formStock') }}</label>
            <input
              id="p-stock"
              v-model.number="currentProduct.stockMl"
              type="number"
              step="0.1"
              class="form-control"
              placeholder="1000"
            />
          </div>
        </div>

        <div class="input-group">
          <label for="p-tier">Pricing Multiplier Tier</label>
          <select id="p-tier" v-model.number="currentProduct.priceMultiplier" class="form-select">
            <option :value="1">{{ t('oils.formTier1') }}</option>
            <option :value="2">{{ t('oils.formTier2') }}</option>
            <option :value="3">{{ t('oils.formTier3') }}</option>
          </select>
        </div>

        <button type="submit" class="btn btn-primary">
          {{ isEditing ? t('oils.formSubmitEdit') : t('oils.formSubmitCreate') }}
        </button>
      </form>
    </section>
  </div>
</template>

<script>
export default {
  directives: {
    clickOutside: {
      mounted(el, binding) {
        el.clickOutsideEvent = (event) => {
          if (!(el === event.target || el.contains(event.target))) {
            binding.value()
          }
        }
        document.body.addEventListener('click', el.clickOutsideEvent)
      },
      unmounted(el) {
        document.body.removeEventListener('click', el.clickOutsideEvent)
      }
    }
  }
}
</script>

<style scoped>
.popup-backdrop {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  background-color: rgba(7, 7, 9, 0.7);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}
.popup-window {
  width: 440px;
  max-width: 92vw;
  animation: popupScaleUp 0.18s cubic-bezier(0.16, 1, 0.3, 1);
}
.form-card {
  background-color: #18181c;
  border: 1px solid #2d2d34;
  border-radius: 14px;
  padding: 24px;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
}
.form-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 22px;
}
.card-title {
  margin: 0;
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: #8e8e9b;
}
.btn-close {
  background: none;
  border: none;
  color: #8e8e9b;
  font-size: 1.1rem;
  cursor: pointer;
  padding: 4px;
}
.btn-close:hover {
  color: #f43f5e;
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
  color: #8e8e9b;
}
.form-control,
.form-select {
  width: 100%;
  background-color: #222227;
  border: 1px solid #2d2d34;
  border-radius: 8px;
  padding: 10px 12px;
  font-size: 0.85rem;
  color: #ffffff;
  outline: none;
  box-sizing: border-box;
}
.btn {
  width: 100%;
  padding: 12px;
  border-radius: 8px;
  font-size: 0.85rem;
  font-weight: 600;
  border: none;
  cursor: pointer;
}
.btn-primary {
  background-color: #e4e4e7;
  color: #0f0f11;
}

/* 🌟 DYNAMIC MULTI-SELECT DROPDOWN STYLES */
.search-select-container {
  position: relative;
}
.custom-select-wrapper {
  position: relative;
  width: 100%;
}
.custom-select-trigger {
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
  background-color: #222227;
  border: 1px solid #2d2d34;
  border-radius: 8px;
  padding: 8px 12px;
  font-size: 0.85rem;
  color: #ffffff;
  cursor: pointer;
  box-sizing: border-box;
  transition: border-color 0.15s ease;
  min-height: 40px;
}
.custom-select-trigger:hover {
  border-color: #3b82f6;
}
.dropdown-active {
  border-color: #3b82f6;
}
.placeholder-text {
  color: #52525b;
}
.chevron {
  font-size: 0.65rem;
  color: #71717a;
  margin-left: 10px;
}

/* Badges (Tags) */
.tags-container {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  max-width: 90%;
}
.category-tag {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background-color: #2e2e38;
  border-left: 3px solid #3b82f6;
  border-radius: 4px;
  padding: 2px 8px;
  font-size: 0.75rem;
  color: #ffffff;
}
.remove-tag-x {
  cursor: pointer;
  font-size: 0.7rem;
  color: #a1a1aa;
}
.remove-tag-x:hover {
  color: #ef4444;
}

/* Dropdown Menu Popup Overlay */
.dropdown-menu-container {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  width: 100%;
  background-color: #1e1e24;
  border: 1px solid #2d2d34;
  border-radius: 8px;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.4);
  z-index: 100;
  overflow: hidden;
  box-sizing: border-box;
}
.dropdown-search-wrapper {
  padding: 8px;
  border-bottom: 1px solid #2d2d34;
}
.dropdown-search-input {
  width: 100%;
  background-color: #131316;
  border: 1px solid #2d2d34;
  border-radius: 6px;
  padding: 8px 10px;
  color: #ffffff;
  font-size: 0.8rem;
  outline: none;
  box-sizing: border-box;
}
.dropdown-search-input:focus {
  border-color: #3b82f6;
}
.dropdown-options-list {
  list-style: none;
  padding: 0;
  margin: 0;
  max-height: 180px;
  overflow-y: auto;
}
.dropdown-option {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  font-size: 0.85rem;
  cursor: pointer;
  color: #d4d4d8;
  transition: background-color 0.15s;
}
.dropdown-option:hover {
  background-color: #27272a;
  color: #ffffff;
}
.option-selected {
  background-color: #1c1c24;
  color: #3b82f6;
}
.option-name {
  flex: 1;
}
.color-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex-shrink: 0;
}
.checkbox-indicator {
  font-size: 0.8rem;
  color: #3b82f6;
  font-weight: bold;
  min-width: 14px;
  text-align: center;
}
.no-options {
  padding: 12px;
  text-align: center;
  color: #71717a;
  font-size: 0.8rem;
}

/* Transitions */
.dropdown-fade-enter-active,
.dropdown-fade-leave-active {
  transition:
    opacity 0.15s ease,
    transform 0.15s ease;
}
.dropdown-fade-enter-from,
.dropdown-fade-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

@keyframes popupScaleUp {
  from {
    opacity: 0;
    transform: scale(0.96) translateY(6px);
  }
  to {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
}
</style>
