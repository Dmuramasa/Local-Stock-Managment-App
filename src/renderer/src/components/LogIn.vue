<script setup>
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
const emit = defineEmits(['login-success'])

const usernameInput = ref('')
const passwordInput = ref('')
const errorMessage = ref('')
const isSubmitting = ref(false)
const showPassword = ref(false)

const onLoginClick = async () => {
  if (!usernameInput.value || !passwordInput.value) {
    errorMessage.value = t('login.missingCredentials')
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
      emit('login-success')
    } else {
      errorMessage.value = response.message || t('login.invalidCredentials')
    }
  } catch (err) {
    errorMessage.value = t('login.timeout')
  } finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <div
    class="fixed inset-0 w-screen h-screen flex items-center justify-center bg-[#1a1a19] font-sans antialiased select-none z-50"
  >
    <div class="w-[360px] block px-4">
      <div class="text-center mb-6">
        <div
          class="inline-block px-3 py-2 rounded-lg bg-[#21211f] border border-[#2e2e2b] text-xl mb-2"
        >
          📦
        </div>
        <h1 class="text-lg font-bold text-white tracking-wide block">{{ t('login.title') }}</h1>
        <p class="text-slate-400 text-[11px] block mt-0.5">{{ t('login.subtitle') }}</p>
      </div>

      <div class="bg-[#21211f] rounded-xl p-6 shadow-xl border border-[#2e2e2b] block">
        <div
          v-if="errorMessage"
          class="mb-4 p-2.5 rounded bg-[#532727] border border-[#7c3434] text-red-200 text-xs font-medium block text-left"
        >
          ⚠️ {{ errorMessage }}
        </div>

        <form @submit.prevent="onLoginClick" class="block space-y-4 text-left">
          <div class="block">
            <label
              class="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5"
              >{{ t('login.username') }}</label
            >
            <div class="relative w-full block">
              <input
                v-model="usernameInput"
                type="text"
                required
                :placeholder="t('login.usernamePlaceholder')"
                :disabled="isSubmitting"
                class="w-full px-3 py-2 bg-[#2a2a27] border border-[#383834] rounded-lg text-white text-xs placeholder:text-slate-600 focus:outline-none focus:border-[#4d4d47] transition-colors disabled:opacity-50 block"
              />
            </div>
          </div>

          <div class="block">
            <label
              class="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5"
              >{{ t('login.password') }}</label
            >
            <div class="relative w-full block">
              <input
                v-model="passwordInput"
                :type="showPassword ? 'text' : 'password'"
                required
                placeholder="••••••••"
                :disabled="isSubmitting"
                class="w-full pl-3 pr-10 py-2 bg-[#2a2a27] border border-[#383834] rounded-lg text-white text-xs placeholder:text-slate-600 focus:outline-none focus:border-[#4d4d47] transition-colors disabled:opacity-50 tracking-wider block"
              />

              <button
                type="button"
                @click="showPassword = !showPassword"
                class="absolute inset-y-0 right-0 flex items-center pr-3 text-[10px] uppercase font-bold tracking-wider text-slate-500 hover:text-slate-300 transition-colors"
              >
                {{ showPassword ? t('login.hide') : t('login.show') }}
              </button>
            </div>
          </div>

          <div class="pt-2 block">
            <button
              type="submit"
              :disabled="isSubmitting"
              class="w-full py-2.5 px-4 bg-[#fcfcf9] hover:bg-[#eaeae5] text-[#1a1a19] font-semibold rounded-lg text-xs transition-colors disabled:opacity-50 flex items-center justify-center gap-2 shadow-sm cursor-pointer"
            >
              <span>{{ isSubmitting ? t('login.submitting') : t('login.submit') }}</span>
            </button>
          </div>
        </form>
      </div>

      <p class="text-center text-[10px] text-slate-500 mt-4 tracking-wide block">
        {{ t('login.footer') }}
      </p>
    </div>
  </div>
</template>
