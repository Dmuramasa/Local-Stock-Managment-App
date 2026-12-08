<script setup>
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { Eye, EyeOff, LockKeyhole, PackageOpen, UserRound } from 'lucide-vue-next'
import logoUrl from '../assets/logo.png'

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
      emit('login-success', response.user)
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
  <main class="login-page">
    <div class="login-glow login-glow-one"></div>
    <div class="login-glow login-glow-two"></div>

    <section class="login-card" aria-labelledby="login-title">
      <header class="login-header">
        <div class="brand-mark">
          <img :src="logoUrl" alt="" />
        </div>
        <div class="brand-copy">
          <span class="brand-kicker">Venezia Parfum</span>
          <h1 id="login-title">{{ t('login.title') }}</h1>
          <p>{{ t('login.subtitle') }}</p>
        </div>
      </header>

      <div v-if="errorMessage" class="login-error" role="alert">
        <span class="error-dot"></span>
        <span>{{ errorMessage }}</span>
      </div>

      <form class="login-form" @submit.prevent="onLoginClick">
        <div class="field-group">
          <label for="login-username">{{ t('login.username') }}</label>
          <div class="input-shell">
            <UserRound :size="18" :stroke-width="1.8" class="field-icon" />
            <input
              id="login-username"
              v-model="usernameInput"
              type="text"
              autocomplete="username"
              required
              :placeholder="t('login.usernamePlaceholder')"
              :disabled="isSubmitting"
            />
          </div>
        </div>

        <div class="field-group">
          <label for="login-password">{{ t('login.password') }}</label>
          <div class="input-shell">
            <LockKeyhole :size="18" :stroke-width="1.8" class="field-icon" />
            <input
              id="login-password"
              v-model="passwordInput"
              :type="showPassword ? 'text' : 'password'"
              autocomplete="current-password"
              required
              placeholder="••••••••"
              :disabled="isSubmitting"
            />
            <button
              type="button"
              class="password-toggle"
              :aria-label="showPassword ? t('login.hide') : t('login.show')"
              :title="showPassword ? t('login.hide') : t('login.show')"
              @click="showPassword = !showPassword"
            >
              <EyeOff v-if="showPassword" :size="17" :stroke-width="1.8" />
              <Eye v-else :size="17" :stroke-width="1.8" />
            </button>
          </div>
        </div>

        <button type="submit" class="login-submit" :disabled="isSubmitting">
          <PackageOpen v-if="!isSubmitting" :size="18" :stroke-width="1.8" />
          <span class="submit-spinner" v-else></span>
          <span>{{ isSubmitting ? t('login.submitting') : t('login.submit') }}</span>
        </button>
      </form>

      <footer class="login-footer">
        <span class="secure-dot"></span>
        {{ t('login.footer') }}
      </footer>
    </section>
  </main>
</template>

<style scoped>
.login-page {
  --login-bg: #111210;
  --login-card: rgba(28, 28, 26, 0.96);
  --login-border: #343431;
  --login-input: #242421;
  --login-text: #f7f7f3;
  --login-muted: #96988f;
  --login-accent: #d9b85c;
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: grid;
  place-items: center;
  overflow: hidden;
  font-family:
    system-ui,
    -apple-system,
    BlinkMacSystemFont,
    'Segoe UI',
    sans-serif;
  background:
    radial-gradient(circle at 18% 12%, rgba(217, 184, 92, 0.09), transparent 23rem),
    radial-gradient(circle at 82% 88%, rgba(116, 120, 103, 0.08), transparent 24rem),
    var(--login-bg);
  color: var(--login-text);
  user-select: none;
}

.login-glow {
  position: absolute;
  width: 280px;
  height: 280px;
  border: 1px solid rgba(217, 184, 92, 0.08);
  border-radius: 50%;
  pointer-events: none;
}

.login-glow-one {
  top: -170px;
  right: -100px;
  box-shadow: 0 0 80px rgba(217, 184, 92, 0.04);
}

.login-glow-two {
  bottom: -210px;
  left: -120px;
  width: 360px;
  height: 360px;
}

.login-card {
  position: relative;
  width: min(420px, calc(100vw - 40px));
  padding: 32px;
  border: 1px solid var(--login-border);
  border-radius: 18px;
  background: var(--login-card);
  box-shadow:
    0 24px 70px rgba(0, 0, 0, 0.42),
    0 1px 0 rgba(255, 255, 255, 0.025) inset;
  backdrop-filter: blur(18px);
}

.login-header {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 28px;
}

.brand-mark {
  width: 72px;
  height: 72px;
  flex: 0 0 72px;
  overflow: hidden;
  border: 1px solid var(--login-border);
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.03);
  box-shadow: 0 10px 24px rgba(0, 0, 0, 0.22);
}

.brand-mark img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.brand-copy {
  min-width: 0;
}

.brand-kicker {
  display: block;
  margin-bottom: 3px;
  color: var(--login-accent);
  font-size: 0.68rem;
  font-weight: 800;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.brand-copy h1 {
  margin: 0;
  color: var(--login-text);
  font-size: 1.35rem;
  line-height: 1.2;
  font-weight: 800;
  letter-spacing: -0.02em;
}

.brand-copy p {
  margin: 5px 0 0;
  color: var(--login-muted);
  font-size: 0.78rem;
  font-weight: 600;
}

.login-error {
  display: flex;
  align-items: center;
  gap: 9px;
  margin-bottom: 16px;
  padding: 10px 12px;
  border: 1px solid rgba(239, 68, 68, 0.32);
  border-radius: 9px;
  background: rgba(127, 29, 29, 0.18);
  color: #fecaca;
  font-size: 0.75rem;
  font-weight: 700;
}

.error-dot {
  width: 7px;
  height: 7px;
  flex: 0 0 7px;
  border-radius: 50%;
  background: #ef4444;
  box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.12);
}

.login-form {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.field-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.field-group label {
  color: var(--login-muted);
  font-size: 0.68rem;
  font-weight: 800;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.input-shell {
  position: relative;
  display: flex;
  align-items: center;
}

.field-icon {
  position: absolute;
  left: 14px;
  z-index: 1;
  color: #777a70;
  pointer-events: none;
}

.input-shell input {
  width: 100%;
  height: 48px;
  padding: 0 44px 0 43px;
  border: 1px solid var(--login-border);
  border-radius: 10px;
  outline: none;
  background: var(--login-input);
  color: var(--login-text);
  font: inherit;
  font-size: 0.84rem;
  font-weight: 700;
  transition:
    border-color 0.18s ease,
    box-shadow 0.18s ease,
    background-color 0.18s ease;
}

.input-shell input::placeholder {
  color: #65675f;
  font-weight: 500;
}

.input-shell input:focus {
  border-color: rgba(217, 184, 92, 0.72);
  background: var(--login-input);
  box-shadow: 0 0 0 3px rgba(217, 184, 92, 0.09);
}

.input-shell input:disabled {
  opacity: 0.55;
}

.password-toggle {
  position: absolute;
  right: 7px;
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--login-muted);
  cursor: pointer;
  transition:
    color 0.15s,
    background-color 0.15s;
}

.password-toggle:hover {
  color: var(--login-text);
  background: rgba(255, 255, 255, 0.05);
}

.login-submit {
  height: 48px;
  margin-top: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  border: 1px solid #e3cb88;
  border-radius: 10px;
  background: linear-gradient(135deg, #e2c978, #cba94e);
  color: #1b1b18;
  font: inherit;
  font-size: 0.82rem;
  font-weight: 850;
  cursor: pointer;
  box-shadow: 0 8px 22px rgba(203, 169, 78, 0.14);
  transition:
    transform 0.15s ease,
    filter 0.15s ease,
    box-shadow 0.15s ease;
}

.login-submit:hover:not(:disabled) {
  transform: translateY(-1px);
  filter: brightness(1.04);
  box-shadow: 0 11px 26px rgba(203, 169, 78, 0.22);
}

.login-submit:active:not(:disabled) {
  transform: translateY(0);
}

.login-submit:disabled {
  cursor: wait;
  opacity: 0.72;
}

.submit-spinner {
  width: 17px;
  height: 17px;
  border: 2px solid rgba(27, 27, 24, 0.28);
  border-top-color: #1b1b18;
  border-radius: 50%;
  animation: login-spin 0.7s linear infinite;
}

.login-footer {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin-top: 20px;
  color: var(--login-muted);
  font-size: 0.66rem;
  font-weight: 700;
  text-align: center;
}

.secure-dot {
  width: 6px;
  height: 6px;
  flex: 0 0 6px;
  border-radius: 50%;
  background: #34d399;
  box-shadow: 0 0 0 3px rgba(52, 211, 153, 0.08);
}

:global(html[data-theme='light']) .login-page {
  --login-bg: #eef1f4;
  --login-card: rgba(255, 255, 255, 0.96);
  --login-border: #d9e0e8;
  --login-input: #f4f6f8;
  --login-text: #1f2937;
  --login-muted: #64748b;
  background:
    radial-gradient(circle at 18% 12%, rgba(203, 169, 78, 0.12), transparent 23rem),
    radial-gradient(circle at 82% 88%, rgba(148, 163, 184, 0.12), transparent 24rem),
    var(--login-bg);
}

:global(html[data-theme='light']) .login-card {
  box-shadow:
    0 24px 60px rgba(51, 65, 85, 0.14),
    0 1px 0 rgba(255, 255, 255, 0.8) inset;
}

@keyframes login-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 520px) {
  .login-card {
    padding: 24px 20px;
  }

  .login-header {
    gap: 12px;
  }

  .brand-mark {
    width: 62px;
    height: 62px;
    flex-basis: 62px;
  }
}
</style>
