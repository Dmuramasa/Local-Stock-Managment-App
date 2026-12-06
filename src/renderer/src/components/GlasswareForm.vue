<!-- src/renderer/src/components/GlasswareForm.vue -->
<script setup>
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

const props = defineProps({
  bottleData: {
    type: Object,
    default: () => ({
      id: null,
      name: '',
      capacityMl: '',
      bottleCost: '',
      baseRetailPrice: '',
      stock: '',
      imagePath: ''
    })
  },
  isEditing: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['saved', 'cancel'])

// 1. Initialize local reactive state safely
const currentBottle = ref({
  name: '',
  capacityMl: '',
  bottleCost: '',
  baseRetailPrice: '',
  stock: '',
  imagePath: ''
})
const localImagePreviewUrl = ref('')

// 2. 🌟 Watch props.bottleData to hydrate the form when editing toggles!
watch(
  () => props.bottleData,
  (newData) => {
    if (newData) {
      currentBottle.value = { ...newData }
      localImagePreviewUrl.value = newData.imagePath ? `file://${newData.imagePath}` : ''
    }
  },
  { immediate: true, deep: true }
)

const triggerFilePicker = async () => {
  try {
    const fileResult = await window.api.openImageDialog()
    if (fileResult && fileResult.success && fileResult.filePath) {
      currentBottle.value.imagePath = fileResult.filePath
      localImagePreviewUrl.value = fileResult.previewUrl || `file://${fileResult.filePath}`
    } else if (typeof fileResult === 'string') {
      currentBottle.value.imagePath = fileResult
      localImagePreviewUrl.value = `file://${fileResult}`
    }
  } catch (error) {
    console.error('Failed to resolve native desktop file path context:', error)
  }
}

const removeSelectedImage = () => {
  currentBottle.value.imagePath = ''
  localImagePreviewUrl.value = ''
}

const handleSubmit = async () => {
  const bottle = currentBottle.value

  if (!bottle.name || !bottle.capacityMl || !bottle.bottleCost || !bottle.baseRetailPrice) {
    return alert(t('glassware.formAlert'))
  }

  const completePayload = {
    name: String(bottle.name).trim(),
    capacityMl: Number(bottle.capacityMl),
    bottleCost: Number(bottle.bottleCost),
    baseRetailPrice: Number(bottle.baseRetailPrice),
    stock: Number(bottle.stock || 0),
    imagePath: bottle.imagePath || '',
    oilPercentage: 35
  }

  try {
    let res
    if (props.isEditing) {
      const bottleId = Number(bottle.id)
      if (!bottleId) {
        alert('Error: Bottle ID is missing for editing.')
        return
      }
      // 🟢 FIX: Send ID and payload parameters separately to match backend IPC signatures
      res = await window.api.updateBottle?.(bottleId, completePayload)
    } else {
      res = await window.api.createBottle(completePayload)
    }

    if (res?.success) {
      emit(
        'saved',
        props.isEditing ? t('glassware.formSubmitEdit') : t('glassware.formSubmitCreate')
      )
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
  <div class="popup-backdrop" @mousedown.self="emit('cancel')">
    <section class="form-card popup-window" @mousedown.stop>
      <div class="form-header">
        <h3 class="card-title">
          {{ isEditing ? t('glassware.formTitleEdit') : t('glassware.formTitleCreate') }}
        </h3>
        <button type="button" class="btn-close" @click="emit('cancel')">✕</button>
      </div>

      <form @submit.prevent="handleSubmit" class="form-layout">
        <div class="input-group">
          <label for="b-name">{{ t('glassware.formName') }}</label>
          <input
            id="b-name"
            v-model="currentBottle.name"
            type="text"
            class="form-control"
            placeholder="e.g., Imperial Crystal Flask"
          />
        </div>

        <div class="input-row">
          <div class="input-group">
            <label for="b-capacity">{{ t('glassware.formCapacity') }}</label>
            <input
              id="b-capacity"
              v-model.number="currentBottle.capacityMl"
              type="number"
              class="form-control"
              placeholder="50"
            />
          </div>
          <div class="input-group">
            <label>{{ t('glassware.formRatio') }}</label>
            <div class="static-badge-input">{{ t('glassware.formRatioValue') }}</div>
          </div>
        </div>

        <div class="input-row">
          <div class="input-group">
            <label for="b-cost">{{ t('glassware.formCost') }}</label>
            <input
              id="b-cost"
              v-model.number="currentBottle.bottleCost"
              type="number"
              class="form-control"
              placeholder="150"
            />
          </div>
          <div class="input-group">
            <label for="b-retail">{{ t('glassware.formRetail') }}</label>
            <input
              id="b-retail"
              v-model.number="currentBottle.baseRetailPrice"
              type="number"
              class="form-control"
              placeholder="450"
            />
          </div>
        </div>

        <div class="input-group">
          <label for="b-stock">{{ t('glassware.formStock') }}</label>
          <input
            id="b-stock"
            v-model.number="currentBottle.stock"
            type="number"
            min="0"
            class="form-control"
            placeholder="0"
          />
        </div>

        <div class="input-group">
          <label>Product Catalog Reference Image</label>
          <div
            v-if="!currentBottle.imagePath"
            class="image-upload-dropzone"
            @click="triggerFilePicker"
          >
            <span class="upload-icon">📷</span>
            <span class="upload-text">{{ t('glassware.formImagePlaceholder') }}</span>
          </div>

          <div v-else class="preview-panel-container">
            <div class="preview-image-frame">
              <img :src="localImagePreviewUrl" alt="Selected Bottle Preview" />
              <button type="button" class="btn-clear-img" @click="removeSelectedImage">✕</button>
            </div>
            <div class="preview-meta-details">
              <p class="file-status-label">{{ t('glassware.formImageActive') }}</p>
              <code class="file-path-display">{{ currentBottle.imagePath }}</code>
            </div>
          </div>
        </div>

        <button type="submit" class="btn btn-primary">
          {{ isEditing ? t('glassware.formSubmitEdit') : t('glassware.formSubmitCreate') }}
        </button>
      </form>
    </section>
  </div>
</template>

<style scoped>
/* Modal overlay layout logic to dim background screen */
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
  width: 460px;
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
  transition: color 0.15s;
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
.form-control {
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
.static-badge-input {
  background-color: rgba(99, 102, 241, 0.05);
  border: 1px dashed rgba(99, 102, 241, 0.25);
  color: #818cf8;
  font-size: 0.75rem;
  font-weight: 700;
  border-radius: 8px;
  padding: 11px 12px;
  text-align: center;
  box-sizing: border-box;
}

.image-upload-dropzone {
  background-color: #222227;
  border: 1px dashed #2d2d34;
  border-radius: 8px;
  padding: 20px 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  cursor: pointer;
}
.upload-icon {
  font-size: 1.3rem;
}
.upload-text {
  font-size: 0.75rem;
  font-weight: 700;
  color: #f4f4f7;
}

.preview-panel-container {
  background-color: #222227;
  border: 1px solid #2d2d34;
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
  color: #f43f5e;
  border: none;
  width: 16px;
  height: 16px;
  font-size: 0.6rem;
  font-weight: 900;
  border-radius: 4px;
  cursor: pointer;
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
  color: #10b981;
}
.file-path-display {
  font-family: monospace;
  font-size: 0.65rem;
  color: #8e8e9b;
  white-space: nowrap;
  text-overflow: ellipsis;
  overflow: hidden;
  display: block;
}

.btn-primary {
  width: 100%;
  padding: 12px;
  border-radius: 8px;
  font-size: 0.85rem;
  font-weight: 600;
  border: none;
  cursor: pointer;
  background-color: #e4e4e7;
  color: #0f0f11;
  margin-top: 4px;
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
