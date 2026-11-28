<template>
  <div class="admin-dashboard container">
    <aside class="admin-sidebar">
      <h3>Panel</h3>
      <ul class="admin-nav">
        <li><router-link :to="{ name: 'AdminHome' }">Resumen</router-link></li>
        <li><router-link :to="{ name: 'AdminUsers' }">Empresas</router-link></li>
        <li><router-link :to="{ name: 'AdminJobs' }">Empleos</router-link></li>
        <li><router-link :to="{ name: 'AdminContent' }">Blog y reseñas</router-link></li>
      </ul>
    </aside>

    <div class="admin-content">
      <router-view :key="$route.fullPath"></router-view>
    </div>
  </div>
</template>

<script>
export default {
  name: 'AdminDashboard',
};
</script>

<style scoped>
.admin-dashboard {
  display: flex;
  gap: 1.75rem;
  padding-top: 1rem;
  min-height: 80vh;
  align-items: flex-start;
}

.admin-sidebar {
  width: 220px;
  flex-shrink: 0;
  background-color: var(--color-card-bg);
  padding: 1.25rem;
  border-radius: 8px;
  border: 1px solid var(--color-border);
}

.admin-sidebar h3 {
  margin-bottom: 1rem;
  color: var(--color-primary);
  border-bottom: 1px solid var(--color-border);
  padding-bottom: 0.5rem;
  font-size: 1rem;
}

.admin-nav {
  list-style: none;
}

.admin-nav li {
  margin-bottom: 0.35rem;
}

.admin-nav a {
  display: block;
  padding: 0.6rem 0.85rem;
  text-decoration: none;
  color: var(--color-text);
  border-radius: 6px;
  font-size: 0.9rem;
}

.admin-nav a:hover {
  background-color: var(--color-background);
}

.admin-nav a.router-link-exact-active {
  background-color: var(--color-primary);
  color: #fff;
}

.admin-content {
  flex-grow: 1;
  min-width: 0;
}

@media (max-width: 780px) {
  .admin-dashboard {
    flex-direction: column;
  }

  .admin-sidebar {
    width: 100%;
  }
}
</style>
