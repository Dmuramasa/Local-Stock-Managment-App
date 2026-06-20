<script setup>
import { ref } from 'vue'

// Define the custom events this component can send out to the parent
const emit = defineEmits(['login-success'])

// Component-scoped state variables
const usernameInput = ref('')
const passwordInput = ref('')
const errorMessage = ref('')
const isSubmitting = ref(false)

const onLoginClick = async () => {
  if (!usernameInput.value || !passwordInput.value) {
    errorMessage.value = 'Please enter both your username and password.'
    return
  }

  errorMessage.value = ''
  isSubmitting.value = true

  try {
    const response = await window.api.login({
      username: usernameInput.value,
      password: passwordInput.value
    })

    if (response.success) {
      // Notify the parent component (App.vue) that login succeeded
      emit('login-success')
    } else {
      errorMessage.value = response.message
    }
  } catch (err) {
    errorMessage.value = 'Authentication bridge timed out.'
  } finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <div class="h-screen w-full flex items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-900 relative overflow-hidden">
    <!-- Decorative gradient orbs -->
    <div class="absolute top-20 -right-40 w-80 h-80 bg-emerald-500 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-pulse"></div>
    <div class="absolute -bottom-40 -left-40 w-80 h-80 bg-slate-500 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-pulse" style="animation-delay: 2s;"></div>

    <div class="w-full max-w-md px-6 relative z-10">
      <!-- Header -->
      <div class="text-center mb-10">
        <div class="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-400 to-emerald-600 mb-6 shadow-lg">
          <span class="text-3xl">📦</span>
        </div>
        <h1 class="text-4xl font-bold text-white mb-2 tracking-tight">Store Tracker</h1>
        <p class="text-emerald-100 text-sm">Inventory Management System</p>
      </div>

      <!-- Main Card -->
      <div class="bg-white/10 backdrop-blur-xl rounded-2xl p-8 shadow-2xl border border-white/20">
        <!-- Error Message -->
        <transition
          enter-active-class="transition ease-out duration-300"
          enter-from-class="opacity-0 translate-y-2"
          enter-to-class="opacity-100 translate-y-0"
          leave-active-class="transition ease-in duration-200"
          leave-from-class="opacity-100 translate-y-0"
          leave-to-class="opacity-0 translate-y-2"
        >
          <div v-if="errorMessage" class="mb-6 p-4 text-sm text-red-300 bg-red-500/20 rounded-xl border border-red-500/50 backdrop-blur-sm">
            <div class="flex items-start">
              <span class="mr-3 text-lg">⚠️</span>
              <div>
                <strong class="block mb-1">Access Denied</strong>
                {{ errorMessage }}
              </div>
            </div>
          </div>
        </transition>

        <!-- Form -->
        <form @submit.prevent="onLoginClick" class="space-y-5">
          <!-- Username Field -->
          <div>
            <label class="block text-sm font-semibold text-white mb-2">Username</label>
            <input 
              v-model="usernameInput" 
              type="text" 
              required 
              placeholder="Enter your username"
              :disabled="isSubmitting"
              class="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-lg text-white placeholder:text-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-transparent transition-all disabled:opacity-50 disabled:cursor-not-allowed hover:bg-white/15"
              autocomplete="username"
            />
          </div>

          <!-- Password Field -->
          <div>
            <label class="block text-sm font-semibold text-white mb-2">Password</label>
            <input 
              v-model="passwordInput" 
              type="password" 
              required 
              placeholder="Enter your password"
              :disabled="isSubmitting"
              class="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-lg text-white placeholder:text-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-transparent transition-all disabled:opacity-50 disabled:cursor-not-allowed hover:bg-white/15"
              autocomplete="current-password"
            />
          </div>

          <!-- Submit Button -->
          <button 
            type="submit" 
            :disabled="isSubmitting"
            class="w-full mt-8 py-3 px-4 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white font-semibold rounded-lg shadow-lg hover:shadow-emerald-500/50 focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:ring-offset-2 focus:ring-offset-slate-900 transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none transform hover:scale-105 active:scale-95 disabled:scale-100"
          >
            <span v-if="isSubmitting" class="inline-flex items-center">
              <span class="animate-spin mr-2">⏳</span>
              Verifying...
            </span>
            <span v-else>Unlock Application</span>
          </button>
        </form>

        <!-- Footer Note -->
        <p class="text-center text-xs text-slate-300 mt-6">
          Secure authentication required to access database
        </p>
      </div>
    </div>
  </div>
</template>