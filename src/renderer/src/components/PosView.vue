<!-- src/renderer/src/components/PosView.vue -->
<script setup>
import { ref, onMounted } from 'vue'

// Data loaded from your database
const products = ref([])
const bottles = ref([])

// What the user has currently selected in the dropdowns
const selectedProductId = ref('')
const selectedBottleId = ref('')
const quantity = ref(1)

// The current shopping basket (local list)
const cart = ref([])

// 1. Get the items from the database when the page opens
onMounted(async () => {
  // Use the clean, explicit method names from your storeAPI object!
  const prodRes = await window.api.getProducts()
  if (prodRes?.success) products.value = prodRes.data

  const botRes = await window.api.getBottles()
  if (botRes?.success) bottles.value = botRes.data
})

// 2. Add the selected mix to your temporary basket list
const addItemToBasket = () => {
  if (!selectedProductId.value || !selectedBottleId.value) {
    alert('Please pick both an oil and a bottle size first!')
    return
  }

  // Find the full item details from our lists to display their names
  const prod = products.value.find(p => p.id === Number(selectedProductId.value))
  const bot = bottles.value.find(b => b.id === Number(selectedBottleId.value))

  cart.value.push({
    productId: prod.id,
    bottleId: bot.id,
    quantitySold: quantity.value,
    // Just for displaying text on screen:
    name: prod.name,
    size: bot.capacityMl
  })
}

// 3. Send the entire basket to the backend database to save the sale
// 3. Send the entire basket to the backend database to save the sale
const checkout = async () => {
  if (cart.value.length === 0) {
    alert('Your basket is empty!')
    return
  }

  // 1. Clean the cart array so it only sends what Prisma expects
  const cleanPayload = cart.value.map(item => ({
    productId: item.productId,
    bottleId: item.bottleId,
    quantitySold: item.quantitySold
  }))

  // 2. Use the exact function name from your storeAPI object!
  const response = await window.api.logSale(cleanPayload)

  // 3. Handle the response safely
  if (response && response.success) {
    alert('Sale saved successfully!')
    cart.value = [] // Clear the basket
  } else {
    // Show the actual error message coming from your backend backend logic
    const errorReason = response?.error || 'Could not connect to backend'
    alert('Error saving sale: ' + errorReason)
  }
}
</script>

<template>
  <div style="padding: 20px; color: white;">
    <h2>🛒 Cashier Desk (POS)</h2>
    <hr style="border-color: #333;" />

    <!-- SELECTION AREA -->
    <div style="margin: 20px 0; display: flex; gap: 20px;">
      <div>
        <label>1. Choose Perfume Oil: </label>
        <select v-model="selectedProductId">
          <option value="">-- Select Oil --</option>
          <option v-for="p in products" :key="p.id" :value="p.id">
            {{ p.name }} (Stock: {{ p.stockMl }}ml)
          </option>
        </select>
      </div>

      <div>
        <label>2. Choose Bottle Size: </label>
        <select v-model="selectedBottleId">
          <option value="">-- Select Bottle --</option>
          <option v-for="b in bottles" :key="b.id" :value="b.id">
            {{ b.name }} ({{ b.capacityMl }}ml)
          </option>
        </select>
      </div>

      <div>
        <label>Quantity: </label>
        <input type="number" v-model.number="quantity" min="1" style="width: 50px;" />
      </div>

      <button @click="addItemToBasket">Add to Basket</button>
    </div>

    <!-- BASKET AREA -->
    <div style="background: #222; padding: 15px; border-radius: 5px; margin-top: 20px;">
      <h3>Current Customer Basket</h3>
      
      <p v-if="cart.length === 0">No items in basket yet.</p>
      
      <ul v-else>
        <li v-for="(item, index) in cart" :key="index" style="margin-bottom: 10px;">
          <b>{{ item.name }}</b> mixed in a <b>{{ item.size }}ml</b> bottle x {{ item.quantitySold }}
          <button @click="cart.splice(index, 1)" style="margin-left: 10px; color: red;">Remove</button>
        </li>
      </ul>

      <button @click="checkout" style="margin-top: 15px; padding: 10px; font-weight: bold;">
        💵 Complete Sale (Checkout)
      </button>
    </div>
  </div>
</template>