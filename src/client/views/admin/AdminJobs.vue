<template>
  <div class="admin-users-view">
    <div class="header-actions">
      <h2 class="section-heading">Empleos publicados</h2>
      <label class="status-filter">
        <input type="checkbox" v-model="includeAll" @change="load" />
        incluir cerradas y borradores
      </label>
    </div>

    <LoadState :loading="loading" :error="error" loading-text="cargando empleos..." retry @retry="load" />

    <table v-if="!loading && !error" class="data-table">
      <thead>
        <tr>
          <th>ID</th>
          <th>Título</th>
          <th>Empresa</th>
          <th>Ubicación</th>
          <th>Estado</th>
          <th>Publicado</th>
          <th>Habilidades</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="job in jobs" :key="job.job_id">
          <td>{{ job.job_id }}</td>
          <td>
            <router-link :to="{ name: 'JobDetails', params: { id: job.job_id } }">{{ job.title }}</router-link>
          </td>
          <td>{{ job.company_name }}</td>
          <td>{{ job.location || '—' }}</td>
          <td><span class="status-tag" :class="job.status">{{ statusLabel(job.status) }}</span></td>
          <td>{{ formatDate(job.posted_at) }}</td>
          <td class="skills-cell">{{ (job.skills || []).join(', ') || '—' }}</td>
        </tr>
      </tbody>
    </table>

    <p v-if="!loading && !error && !jobs.length" class="empty-state">No hay empleos que mostrar.</p>
  </div>
</template>

<script>
import LoadState from '../../components/LoadState.vue';
import client from '../../api/client';
import { statusLabel, formatDate } from '../../utils/format';

export default {
  name: 'AdminJobs',
  components: { LoadState },
  data() {
    return {
      jobs: [],
      includeAll: true,
      loading: true,
      error: '',
    };
  },
  mounted() {
    this.load();
  },
  methods: {
    statusLabel,
    formatDate,
    async load() {
      this.loading = true;
      this.error = '';
      try {
        const data = await client.get(`/jobs${this.includeAll ? '?status=all' : ''}`, { auth: false });
        this.jobs = data.jobs || [];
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

.header-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  flex-wrap: wrap;
  margin-bottom: 1.25rem;
}

.status-filter {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.85rem;
  opacity: 0.85;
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
  font-size: 0.88rem;
}

.data-table th {
  font-weight: 600;
  background-color: var(--color-background);
}

.skills-cell {
  font-size: 0.8rem;
  opacity: 0.75;
  max-width: 220px;
}
</style>
