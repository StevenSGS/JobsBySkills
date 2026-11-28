<template>
  <div class="admin-users-view">
    <h2 class="section-heading">Empresas registradas</h2>

    <LoadState :loading="loading" :error="error" loading-text="cargando empresas..." retry @retry="load" />

    <table v-if="!loading && !error" class="data-table">
      <thead>
        <tr>
          <th>ID</th>
          <th>Empresa</th>
          <th>Ubicación</th>
          <th>Sector</th>
          <th>Tamaño</th>
          <th>Sitio</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="company in companies" :key="company.company_id">
          <td>{{ company.company_id }}</td>
          <td>
            <router-link :to="{ name: 'CompanyProfile', params: { id: company.company_id } }">
              {{ company.name }}
            </router-link>
          </td>
          <td>{{ company.location || '—' }}</td>
          <td>{{ company.industry || '—' }}</td>
          <td>{{ company.company_size || '—' }}</td>
          <td>
            <a v-if="safeWebsite(company.website)" :href="safeWebsite(company.website)" target="_blank" rel="noopener noreferrer">abrir</a>
            <span v-else>—</span>
          </td>
        </tr>
      </tbody>
    </table>

    <p class="info-box admin-note">
      La API de administración es de solo lectura y no expone un listado de personas: solo métricas, reseñas y la
      sesión actual. Las empresas se leen del catálogo público.
    </p>
  </div>
</template>

<script>
import LoadState from '../../components/LoadState.vue';
import client from '../../api/client';
import { safeWebsite } from '../../utils/format';

export default {
  name: 'AdminUsers',
  components: { LoadState },
  data() {
    return {
      companies: [],
      loading: true,
      error: '',
    };
  },
  mounted() {
    this.load();
  },
  methods: {
    safeWebsite,
    async load() {
      this.loading = true;
      this.error = '';
      try {
        const data = await client.get('/companies', { auth: false });
        this.companies = data.companies || [];
      } catch (err) {
        this.error = err.message;
      } finally {
        this.loading = false;
      }
    },
  },
};
</script>

<style scoped>
.admin-users-view {
  background-color: var(--color-card-bg);
  padding: 1.5rem;
  border-radius: 8px;
  border: 1px solid var(--color-border);
}

.data-table {
  width: 100%;
  border-collapse: collapse;
}

.data-table th,
.data-table td {
  padding: 0.8rem;
  text-align: left;
  border-bottom: 1px solid var(--color-border);
  font-size: 0.9rem;
}

.data-table th {
  font-weight: 600;
  background-color: var(--color-background);
}

.admin-note {
  margin-top: 1.5rem;
}
</style>
