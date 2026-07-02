<!-- src/renderer/src/components/ProductForm.vue -->
<script setup>
import { ref } from 'vue'

const props = defineProps({
  productData: {
    type: Object,
    default: () => ({ barcode: '', name: '', costPerMl: '', priceMultiplier: 1, stockMl: '' })
  },
  isEditing: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['saved', 'cancel'])

const currentProduct = ref({ ...props.productData })

const handleSubmit = async () => {
  if (!currentProduct.value.barcode || !currentProduct.value.name || !currentProduct.value.costPerMl || !currentProduct.value.stockMl) {
    return alert('Please fill in all product form fields.')
  }

  const payload = {
    barcode: currentProduct.value.barcode,
    name: currentProduct.value.name,
    costPerMl: Number(currentProduct.value.costPerMl),
    priceMultiplier: Number(currentProduct.value.priceMultiplier),
    stockMl: Number(currentProduct.value.stockMl)
  }
  
  let res
  if (props.isEditing) {
    res = await window.api.updateProduct?.({ id: currentProduct.value.id, ...payload })
  } else {
    res = await window.api.createProduct(payload)
  }

  if (res?.success) {
    emit('saved', props.isEditing ? 'Oil specifications modified.' : 'Perfume oil registered successfully.')
  }
}
</script>

<template>
  <div class="popup-backdrop" @click.self="emit('cancel')">
    <section class="form-card popup-window">
      <div class="form-header">
        <h3 class="card-title">{{ isEditing ? 'Modify Oil Properties' : 'Add New Oil Concentrate' }}</h3>
        <button type="button" class="btn-close" @click="emit('cancel')">✕</button>
      </div>
      
      <form @submit.prevent="handleSubmit" class="form-layout">
        <div class="input-group">
          <label for="p-barcode">Barcode Identifier</label>
          <input id="p-barcode" v-model="currentProduct.barcode" type="text" class="form-control" placeholder="e.g., 613000..." />
        </div>

        <div class="input-group">
          <label for="p-name">Concentrate Name</label>
          <input id="p-name" v-model="currentProduct.name" type="text" class="form-control" placeholder="e.g., Bleu de Chanel Oil" />
        </div>

        <div class="input-row">
          <div class="input-group">
            <label for="p-cost">Cost / ml (DA)</label>
            <input id="p-cost" v-model.number="currentProduct.costPerMl" type="number" step="0.01" class="form-control" placeholder="12.00" />
          </div>
          <div class="input-group">
            <label for="p-stock">Stock Capacity (ml)</label>
            <input id="p-stock" v-model.number="currentProduct.stockMl" type="number" step="0.1" class="form-control" placeholder="1000" />
          </div>
        </div>

        <div class="input-group">
          <label for="p-tier">Pricing Multiplier Tier</label>
          <select id="p-tier" v-model.number="currentProduct.priceMultiplier" class="form-select">
            <option :value="1">×1 Standard Option</option>
            <option :value="2">×2 Premium Choice</option>
            <option :value="3">×3 Luxury Tier</option>
          </select>
        </div>

        <button type="submit" class="btn btn-primary">
          {{ isEditing ? 'Apply Changes' : 'Save Concentrate Entry' }}
        </button>
      </form>
    </section>
  </div>
</template>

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
.popup-window { width: 440px; max-width: 92vw; animation: popupScaleUp 0.18s cubic-bezier(0.16, 1, 0.3, 1); }
.form-card { background-color: #18181c; border: 1px solid #2d2d34; border-radius: 14px; padding: 24px; box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5); }
.form-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 22px; }
.card-title { margin: 0; font-size: 0.75rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #8e8e9b; }
.btn-close { background: none; border: none; color: #8e8e9b; font-size: 1.1rem; cursor: pointer; padding: 4px; }
.btn-close:hover { color: #f43f5e; }
.form-layout { display: flex; flex-direction: column; gap: 16px; }
.input-row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.input-group { display: flex; flex-direction: column; gap: 6px; }
.input-group label { font-size: 0.75rem; font-weight: 600; color: #8e8e9b; }
.form-control, .form-select { width: 100%; background-color: #222227; border: 1px solid #2d2d34; border-radius: 8px; padding: 10px 12px; font-size: 0.85rem; color: #ffffff; outline: none; box-sizing: border-box; }
.btn { width: 100%; padding: 12px; border-radius: 8px; font-size: 0.85rem; font-weight: 600; border: none; cursor: pointer; }
.btn-primary { background-color: #e4e4e7; color: #0f0f11; }
@keyframes popupScaleUp {
  from { opacity: 0; transform: scale(0.96) translateY(6px); }
  to { opacity: 1; transform: scale(1) translateY(0); }
}
</style>