<template>
  <nav class="navbar">
    <div class="container navbar-container">
      <div class="navbar-left">
        <router-link to="/" class="navbar-brand">JobsBySkills</router-link>
        <nav class="nav-links">
          <template v-if="userType === 'admin'">
            <router-link :to="{ name: 'AdminHome' }" class="nav-link">Dashboard</router-link>
            <router-link :to="{ name: 'AdminUsers' }" class="nav-link">Usuarios</router-link>
            <router-link :to="{ name: 'AdminJobs' }" class="nav-link">Empleos</router-link>
            <router-link :to="{ name: 'AdminContent' }" class="nav-link">Contenido</router-link>
          </template>

          <template v-else-if="userType === 'company'">
            <router-link to="/company/requests" class="nav-link">Mis ofertas</router-link>
            <router-link to="/companies" class="nav-link">Empresas</router-link>
            <router-link to="/blog" class="nav-link">Blog</router-link>
            <router-link to="/about" class="nav-link">Acerca de</router-link>
          </template>

          <template v-else-if="userType === 'user'">
            <router-link to="/jobs" class="nav-link">Empleos</router-link>
            <router-link to="/my-applications" class="nav-link">Mis postulaciones</router-link>
            <router-link to="/companies" class="nav-link">Empresas</router-link>
            <router-link to="/blog" class="nav-link">Blog</router-link>
          </template>

          <template v-else>
            <router-link to="/jobs" class="nav-link">Empleos</router-link>
            <router-link to="/companies" class="nav-link">Para Empresas</router-link>
            <router-link to="/clients" class="nav-link">Para Clientes</router-link>
            <router-link to="/blog" class="nav-link">Blog</router-link>
            <router-link to="/about" class="nav-link">Acerca de</router-link>
          </template>
        </nav>
      </div>

      <div class="navbar-center">
        <form class="search-bar-nav" @submit.prevent="searchJobs">
          <input v-model="query" type="search" placeholder="Buscar empleos..." aria-label="Buscar empleos" />
          <BaseButton type="primary" native-type="submit">Buscar</BaseButton>
        </form>
      </div>

      <div class="navbar-right">
        <AiKeyPanel />

        <button @click="toggleTheme" class="theme-switcher" aria-label="Cambiar tema">
          <img v-if="isDarkMode" src="/icons/sun.svg" alt="" />
          <img v-else src="/icons/moon.svg" alt="" />
        </button>

        <template v-if="isLoggedIn">
          <router-link :to="accountLink" class="account-link" v-if="userType !== 'admin'">
            <img src="/icons/account.svg" alt="Cuenta" class="account-icon" />
            <span>{{ accountName }}</span>
          </router-link>
          <div class="account-display" v-else>
            <img src="/icons/account.svg" alt="Admin" class="account-icon" />
            <span>{{ accountName }}</span>
          </div>
          <BaseButton type="secondary" @click="handleLogout">Cerrar Sesión</BaseButton>
        </template>
        <template v-else>
          <router-link to="/login">
            <BaseButton type="secondary">Iniciar Sesión</BaseButton>
          </router-link>
          <router-link to="/signup">
            <BaseButton type="primary">Registrarse</BaseButton>
          </router-link>
        </template>
      </div>
    </div>
  </nav>
</template>

<script>
import BaseButton from './BaseButton.vue';
import AiKeyPanel from './AiKeyPanel.vue';
import authStore from '../store/authStore';

export default {
  name: 'Navbar',
  components: {
    BaseButton,
    AiKeyPanel,
  },
  data() {
    return {
      isDarkMode: false,
      query: '',
    };
  },
  computed: {
    userType() {
      return authStore.state.userType;
    },
    isLoggedIn() {
      return authStore.state.isAuthenticated;
    },
    accountName() {
      if (this.userType === 'admin') return 'Administrador';
      const data = authStore.state.userData;
      if (!data) return 'Usuario';
      if (this.userType === 'company') return data.name || 'Empresa';
      const name = `${data.first_name ?? data.firstName ?? ''} ${data.last_name ?? data.lastName ?? ''}`.trim();
      return name || data.name || data.email || 'Usuario';
    },
    accountLink() {
      if (this.userType === 'company') {
        return `/company/profile/${authStore.state.userData?.company_id || authStore.state.userData?.id}`;
      }
      return '/profile';
    },
  },
  mounted() {
    this.isDarkMode = localStorage.getItem('theme') === 'dark';
    document.documentElement.classList.toggle('dark-theme', this.isDarkMode);
  },
  methods: {
    searchJobs() {
      this.$router.push({ name: 'Jobs', query: this.query ? { q: this.query } : {} });
    },
    toggleTheme() {
      this.isDarkMode = !this.isDarkMode;
      document.documentElement.classList.toggle('dark-theme', this.isDarkMode);
      localStorage.setItem('theme', this.isDarkMode ? 'dark' : 'light');
    },
    handleLogout() {
      authStore.methods.clearSession();
      this.$router.push('/');
    },
  },
};
</script>

<style scoped>
.navbar {
  background-color: var(--color-card-bg);
  border-bottom: 1px solid var(--color-border);
  padding: 1rem 0;
  box-shadow: 0 2px 4px var(--color-card-shadow);
  position: relative;
  z-index: 20;
}

.navbar-container {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
}

.navbar-left,
.navbar-right {
  display: flex;
  align-items: center;
  gap: 1.25rem;
  flex-shrink: 1;
}

.navbar-right {
  min-width: fit-content;
}

.navbar-center {
  flex-grow: 1;
  flex-shrink: 1;
  display: flex;
  justify-content: center;
  padding: 0 1.5rem;
}

.navbar-brand {
  font-weight: bold;
  font-size: 1.5rem;
  color: var(--color-text);
  text-decoration: none;
  white-space: nowrap;
  flex-shrink: 0;
}

.nav-links {
  display: flex;
  gap: 1.25rem;
  align-items: center;
  flex-shrink: 1;
}

.nav-link {
  font-weight: 500;
  font-size: 0.92rem;
  color: var(--color-text);
  text-decoration: none;
  transition: color 0.2s;
  white-space: nowrap;
  flex-shrink: 0;
}

.nav-link:hover,
.nav-link.router-link-active {
  color: var(--color-primary);
}

.search-bar-nav {
  display: flex;
  width: 100%;
  max-width: 400px;
  min-width: 220px;
}

.search-bar-nav input {
  width: 100%;
  padding: 0.5rem 1rem;
  border: 1px solid var(--color-border);
  border-right: none;
  border-radius: 8px 0 0 8px;
  font-size: 0.9rem;
  background-color: var(--color-background);
  color: var(--color-text);
}

.search-bar-nav :deep(.button) {
  border-radius: 0 8px 8px 0;
  padding: 0.5rem 1rem;
}

.theme-switcher {
  background: none;
  border: none;
  cursor: pointer;
  width: 22px;
  height: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  flex-shrink: 0;
}

.theme-switcher img {
  width: 100%;
  height: 100%;
  filter: invert(var(--color-text-filter-value, 0));
}

.account-link,
.account-display {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  color: var(--color-text);
  text-decoration: none;
  font-weight: 500;
  font-size: 0.9rem;
  white-space: nowrap;
  flex-shrink: 0;
}

.account-link:hover {
  color: var(--color-primary);
}

.account-icon {
  width: 22px;
  height: 22px;
  filter: invert(var(--color-text-filter-value, 0));
  flex-shrink: 0;
}
</style>
