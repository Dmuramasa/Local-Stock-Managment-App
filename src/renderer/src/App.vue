<script setup>
import { ref, onMounted, onUnmounted } from 'vue';
import { useI18n } from 'vue-i18n';

import PosView from './components/PosView.vue';
import DashboardView from './components/DashboardView.vue';
import OilsView from './components/OilsView.vue';
import GlasswareView from './components/GlasswareView.vue';
import CategoryView from './components/CategoriesView.vue';
import NotificationsView from './components/NotificationsView.vue';
import SettingsView from './components/SettingsView.vue';
import LogIn from './components/LogIn.vue';

import {
  ShoppingCart,
  LayoutDashboard,
  Droplets,
  FlaskConical,
  Tags,
  Bell,
  Settings,
  Globe,
  ChevronDown,
  Check,
  Sun,
  Moon,
  LogOut,
} from 'lucide-vue-next';

const { t, locale } = useI18n();

const THEME_STORAGE_KEY = 'app-theme';
const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
const theme = ref(
  savedTheme === 'light' || savedTheme === 'dark'
    ? savedTheme
    : systemTheme.matches
      ? 'dark'
      : 'light'
);

const applyTheme = (nextTheme) => {
  theme.value = nextTheme;
  document.documentElement.dataset.theme = nextTheme;
  document.documentElement.style.colorScheme = nextTheme;
  window.dispatchEvent(new Event('app-theme-changed'));
};

applyTheme(theme.value);

const currentView = ref('pos');
const hasUnreadNotifications = ref(false);
const isLangDropdownOpen = ref(false);
const AUTH_SESSION_KEY = 'app-auth-session';
const storedSession = sessionStorage.getItem(AUTH_SESSION_KEY);
const currentUser = ref(
  storedSession
    ? (() => {
        try {
          return JSON.parse(storedSession);
        } catch {
          sessionStorage.removeItem(AUTH_SESSION_KEY);
          return null;
        }
      })()
    : null
);

let pollingInterval = null;

const views = {
  pos: PosView,
  oils: OilsView,
  glassware: GlasswareView,
  dashboard: DashboardView,
  categories: CategoryView,
  notifications: NotificationsView,
  settings: SettingsView,
};

const openNotifications = () => {
  currentView.value = 'notifications';
  hasUnreadNotifications.value = false;
};

const switchLanguage = (lang) => {
  locale.value = lang;
  isLangDropdownOpen.value = false;
};

const toggleTheme = () => {
  const nextTheme = theme.value === 'dark' ? 'light' : 'dark';
  localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
  applyTheme(nextTheme);
};

const toggleLangDropdown = () => {
  isLangDropdownOpen.value = !isLangDropdownOpen.value;
};

const closeDropdownOnOuterClick = (e) => {
  if (!e.target.closest('.language-switcher-dropdown')) {
    isLangDropdownOpen.value = false;
  }
};

const handleLoginSuccess = (user) => {
  currentUser.value = user;
  sessionStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(user));
  currentView.value = 'pos';
  checkNotifications();
};

const handleLogout = () => {
  currentUser.value = null;
  sessionStorage.removeItem(AUTH_SESSION_KEY);
  isLangDropdownOpen.value = false;
  if (pollingInterval) {
    clearInterval(pollingInterval);
    pollingInterval = null;
  }
};

const checkNotifications = async () => {
  try {
    const response = await window.api.getNotifications(false);

    if (response.success) {
      hasUnreadNotifications.value = response.data.length > 0;
    }
  } catch (error) {
    console.error('Error fetching notification status badge:', error);
  }
};

onMounted(() => {
  if (currentUser.value) {
    checkNotifications();
    pollingInterval = setInterval(checkNotifications, 10000);
  }

  window.addEventListener('click', closeDropdownOnOuterClick);
  systemTheme.addEventListener('change', handleSystemThemeChange);
});

const handleSystemThemeChange = (event) => {
  if (!localStorage.getItem(THEME_STORAGE_KEY)) {
    applyTheme(event.matches ? 'dark' : 'light');
  }
};

onUnmounted(() => {
  window.removeEventListener('click', closeDropdownOnOuterClick);
  systemTheme.removeEventListener('change', handleSystemThemeChange);

  if (pollingInterval) {
    clearInterval(pollingInterval);
  }
});
</script>

<template>
  <LogIn v-if="!currentUser" @login-success="handleLoginSuccess" />

  <div
    v-else
    class="app-layout"
    :class="{ 'pos-screen-layout': currentView === 'pos' }"
  >
    <aside class="sidebar">
      <div class="sidebar-top">
        <div class="brand-container">
          <div class="brand-logo-wrapper">
            <img
              src="./assets/logo.png"
              alt="Venezia Parfum Logo"
              class="brand-logo-img"
            />
          </div>

          <div class="brand-text-block">
            <h2 class="brand-title">Venezia Parfum</h2>
            <span class="brand-version">
              {{ t('sidebar.version') }}
            </span>
          </div>
        </div>

        <nav class="nav-stack">
          <button
            type="button"
            :class="['nav-link', currentView === 'pos' ? 'active' : '']"
            @click="currentView = 'pos'"
          >
            <ShoppingCart :size="19" :stroke-width="1.8" class="nav-icon" />
            <span class="nav-text">{{ t('sidebar.pos') }}</span>
          </button>

          <button
            type="button"
            :class="['nav-link', currentView === 'dashboard' ? 'active' : '']"
            @click="currentView = 'dashboard'"
          >
            <LayoutDashboard :size="19" :stroke-width="1.8" class="nav-icon" />
            <span class="nav-text">{{ t('sidebar.dashboard') }}</span>
          </button>

          <button
            type="button"
            :class="['nav-link', currentView === 'oils' ? 'active' : '']"
            @click="currentView = 'oils'"
          >
            <Droplets :size="19" :stroke-width="1.8" class="nav-icon" />
            <span class="nav-text">{{ t('sidebar.oils') }}</span>
          </button>

          <button
            type="button"
            :class="['nav-link', currentView === 'glassware' ? 'active' : '']"
            @click="currentView = 'glassware'"
          >
            <FlaskConical :size="19" :stroke-width="1.8" class="nav-icon" />
            <span class="nav-text">{{ t('sidebar.glassware') }}</span>
          </button>

          <button
            type="button"
            :class="['nav-link', currentView === 'categories' ? 'active' : '']"
            @click="currentView = 'categories'"
          >
            <Tags :size="19" :stroke-width="1.8" class="nav-icon" />
            <span class="nav-text">{{ t('sidebar.categories') }}</span>
          </button>
        </nav>
      </div>

      <footer class="sidebar-footer">
        <!-- Language Switcher -->
        <div class="language-switcher-dropdown">
          <span class="language-label">
            {{ t('sidebar.language') }}
          </span>

          <div class="dropdown-container">
            <button
              type="button"
              class="dropdown-trigger"
              @click.stop="toggleLangDropdown"
            >
              <span class="lang-text-active">
                <Globe :size="16" :stroke-width="1.8" />
                {{
                  locale === 'en'
                    ? 'English'
                    : locale === 'fr'
                      ? 'Français'
                      : 'العربية'
                }}
              </span>

              <ChevronDown
                :size="16"
                :stroke-width="1.8"
                class="arrow-indicator"
                :class="{ rotated: isLangDropdownOpen }"
              />
            </button>

            <transition name="dropdown-slide">
              <div v-if="isLangDropdownOpen" class="dropdown-menu-list">
                <button
                  type="button"
                  :class="['dropdown-item', locale === 'en' ? 'active' : '']"
                  @click="switchLanguage('en')"
                >
                  <span>English</span>
                  <Check v-if="locale === 'en'" :size="15" />
                </button>

                <button
                  type="button"
                  :class="['dropdown-item', locale === 'fr' ? 'active' : '']"
                  @click="switchLanguage('fr')"
                >
                  <span>Français</span>
                  <Check v-if="locale === 'fr'" :size="15" />
                </button>

                <button
                  type="button"
                  :class="['dropdown-item', locale === 'ar' ? 'active' : '']"
                  @click="switchLanguage('ar')"
                >
                  <span>العربية</span>
                  <Check v-if="locale === 'ar'" :size="15" />
                </button>
              </div>
            </transition>
          </div>
        </div>

        <button
          type="button"
          class="theme-toggle"
          :aria-label="
            theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
          "
          :title="
            theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
          "
          @click="toggleTheme"
        >
          <Sun v-if="theme === 'dark'" :size="17" :stroke-width="1.8" />
          <Moon v-else :size="17" :stroke-width="1.8" />
          <span>{{ theme === 'dark' ? 'Light theme' : 'Dark theme' }}</span>
        </button>

        <!-- Footer Navigation -->
        <div class="footer-nav-wrapper">
          <button
            type="button"
            :class="['nav-link', currentView === 'settings' ? 'active' : '']"
            @click="currentView = 'settings'"
          >
            <Settings :size="19" :stroke-width="1.8" class="nav-icon" />
            <span class="nav-text">Settings</span>
          </button>

          <button
            type="button"
            :class="[
              'nav-link',
              'notification-nav-item',
              currentView === 'notifications' ? 'active' : '',
            ]"
            @click="openNotifications"
          >
            <Bell :size="19" :stroke-width="1.8" class="nav-icon" />
            <span class="nav-text">Notifications</span>
            <span v-if="hasUnreadNotifications" class="red-alert-dot"></span>
          </button>
        </div>

        <hr class="footer-divider" />

        <!-- User Profile -->
        <div class="user-profile-row">
          <div class="avatar">{{ currentUser?.username?.charAt(0).toUpperCase() || 'A' }}</div>

          <div class="profile-info">
            <p class="profile-name">
              {{ currentUser?.username || t('sidebar.admin') }}
            </p>

            <span class="profile-role">
              Administrator
            </span>
          </div>

          <button
            type="button"
            class="logout-button"
            title="Log out"
            aria-label="Log out"
            @click="handleLogout"
          >
            <LogOut :size="17" :stroke-width="1.8" />
          </button>
        </div>
      </footer>
    </aside>

    <main class="viewport">
      <KeepAlive>
        <component :is="views[currentView] || PosView" />
      </KeepAlive>
    </main>
  </div>
</template>

<style scoped>
.app-layout {
  --bg-sidebar: #1c1c1a;
  --bg-viewport: #121214;
  --bg-item-active: #2a2a27;
  --bg-item-hover: #21211f;
  --border-color: #2b2b28;
  --text-white: #ffffff;
  --text-light: #f3f4f6;
  --text-muted: #64748b;
  --radius-md: 8px;

  display: flex;
  min-height: 100vh;
  width: 100%;
  background-color: var(--bg-viewport);
  color: var(--text-light);
  font-family:
    system-ui,
    -apple-system,
    BlinkMacSystemFont,
    'Segoe UI',
    Roboto,
    sans-serif;
  overflow: visible;
}

.sidebar {
  position: sticky;
  top: 0;
  width: 260px;
  height: 100vh;
  align-self: flex-start;
  background-color: var(--bg-sidebar);
  border-right: 1px solid var(--border-color);
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  padding: 24px 16px;
  user-select: none;
  box-sizing: border-box;
  flex-shrink: 0;
  overflow: hidden;
}

.sidebar-top {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 28px;
  overflow-y: auto;
  scrollbar-width: none;
}

.sidebar-top::-webkit-scrollbar {
  display: none;
}

.brand-container {
  padding: 4px 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 12px;
}

.brand-logo-wrapper {
  width: 100%;
  max-width: 110px;
  display: flex;
  justify-content: center;
  align-items: center;
  overflow: hidden;
  border-radius: 12px;
  border: 1px solid var(--border-color);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.25);
  background-color: rgba(255, 255, 255, 0.03);
}

.brand-logo-img {
  width: 100%;
  height: auto;
  object-fit: contain;
  border-radius: 12px;
}

.brand-text-block {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
}

.brand-title {
  margin: 0;
  font-size: 0.9rem;
  font-weight: 800;
  letter-spacing: 0.06em;
  color: var(--text-white);
  text-transform: uppercase;
}

.brand-version {
  font-size: 0.65rem;
  font-weight: 700;
  color: var(--text-muted);
  letter-spacing: 0.05em;
  display: inline-block;
}

.nav-stack {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.nav-link {
  position: relative;
  width: 100%;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  border-radius: var(--radius-md);
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.01em;
  color: #94a3b8;
  background: transparent;
  border: none;
  text-align: left;
  cursor: pointer;
  transition: all 0.15s ease;
}

.nav-link:hover {
  color: var(--text-light);
  background-color: var(--bg-item-hover);
}

.nav-link.active {
  background-color: var(--bg-item-active);
  color: var(--text-white);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

.nav-icon {
  flex-shrink: 0;
}

.nav-text {
  margin-top: 1px;
}

.sidebar-footer {
  flex: 0 0 auto;
  border-top: 1px solid var(--border-color);
  padding-top: 20px;
  margin-top: 16px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.footer-nav-wrapper {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
}

.footer-divider {
  border: 0;
  height: 1px;
  background-color: var(--border-color);
  margin: 4px 0;
  width: 100%;
}

.user-profile-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-left: 4px;
}

.logout-button {
  width: 32px;
  height: 32px;
  margin-left: auto;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border: 1px solid var(--border-color);
  border-radius: 6px;
  background: var(--bg-item-hover);
  color: var(--text-muted);
  cursor: pointer;
  transition:
    color 0.15s,
    background-color 0.15s,
    border-color 0.15s;
}

.logout-button:hover {
  color: #ef4444;
  background: var(--bg-item-active);
  border-color: #ef4444;
}

.language-switcher-dropdown {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 0 4px;
}

.language-label {
  font-size: 0.7rem;
  font-weight: 700;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.theme-toggle {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 12px;
  border: 1px solid var(--border-color);
  border-radius: 6px;
  background-color: var(--bg-item-hover);
  color: var(--text-light);
  font-size: 0.75rem;
  font-weight: 700;
  cursor: pointer;
  transition:
    background-color 0.15s,
    border-color 0.15s;
}

.theme-toggle:hover {
  background-color: var(--bg-item-active);
  border-color: #3d3d39;
}

.dropdown-container {
  position: relative;
  width: 100%;
}

.dropdown-trigger {
  width: 100%;
  background-color: var(--bg-item-hover);
  border: 1px solid var(--border-color);
  color: var(--text-light);
  border-radius: 6px;
  padding: 8px 12px;
  font-size: 0.75rem;
  font-weight: 700;
  cursor: pointer;
  display: flex;
  justify-content: space-between;
  align-items: center;
  transition: background-color 0.15s;
}

.lang-text-active {
  display: flex;
  align-items: center;
  gap: 8px;
}

.dropdown-trigger:hover {
  background-color: var(--bg-item-active);
  border-color: #3d3d39;
}

.arrow-indicator {
  color: var(--text-muted);
  transition: transform 0.2s ease;
}

.arrow-indicator.rotated {
  transform: rotate(180deg);
}

.dropdown-menu-list {
  position: absolute;
  bottom: calc(100% + 6px);
  left: 0;
  right: 0;
  background-color: #18181c;
  border: 1px solid var(--border-color);
  border-radius: 6px;
  padding: 4px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  z-index: 1000;
  box-shadow: 0 -4px 16px rgba(0, 0, 0, 0.4);
}

.dropdown-item {
  background: transparent;
  border: none;
  border-radius: 4px;
  color: #94a3b8;
  padding: 8px 10px;
  font-size: 0.75rem;
  font-weight: 700;
  text-align: left;
  cursor: pointer;
  transition: all 0.15s ease;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.dropdown-item:hover {
  background-color: var(--bg-item-hover);
  color: var(--text-white);
}

.dropdown-item.active {
  background-color: var(--bg-item-active);
  color: #34d399;
}

.notification-nav-item {
  display: flex;
  justify-content: flex-start;
  align-items: center;
}

.red-alert-dot {
  position: absolute;
  right: 14px;
  top: calc(50% - 4px);
  width: 8px;
  height: 8px;
  background-color: #ef4444;
  border-radius: 50%;
  box-shadow: 0 0 0 2px var(--bg-sidebar);
}

.nav-link.active .red-alert-dot {
  box-shadow: 0 0 0 2px var(--bg-item-active);
}

.avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background-color: var(--bg-item-active);
  border: 1px solid #3d3d39;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--text-white);
}

.profile-info {
  display: flex;
  flex-direction: column;
}

.profile-name {
  margin: 0;
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--text-white);
}

.profile-role {
  font-size: 0.65rem;
  color: var(--text-muted);
  font-weight: 600;
}

.viewport {
  flex: 1 1 0%;
  min-width: 0;
  overflow: visible;
  height: auto;
  width: auto;
  background-color: var(--bg-viewport);
}

.app-layout.pos-screen-layout {
  height: 100vh;
  min-height: 0;
  overflow: hidden;
}

.app-layout.pos-screen-layout .sidebar {
  height: 100vh;
  overflow: hidden;
}

.app-layout.pos-screen-layout .viewport {
  height: 100vh;
  min-height: 0;
  overflow: hidden;
}

@media (max-width: 1100px) {
  .app-layout.pos-screen-layout {
    height: auto;
    min-height: 100vh;
    overflow: visible;
  }

  .app-layout.pos-screen-layout .sidebar,
  .app-layout.pos-screen-layout .viewport {
    height: auto;
  }

  .app-layout.pos-screen-layout .viewport {
    min-height: 100vh;
    overflow: visible;
  }
}

.dropdown-slide-enter-active,
.dropdown-slide-leave-active {
  transition:
    opacity 0.15s ease,
    transform 0.15s ease;
}

.dropdown-slide-enter-from,
.dropdown-slide-leave-to {
  opacity: 0;
  transform: translateY(4px);
}
</style>
