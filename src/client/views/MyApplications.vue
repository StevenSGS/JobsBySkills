<template>
  <div class="my-applications-view container">
    <div class="page-header">
      <h1>Mis postulaciones</h1>
      <p>Sigue el estado de cada oferta a la que te has postulado.</p>
    </div>

    <LoadState :loading="loading" :error="error" loading-text="cargando postulaciones..." retry @retry="load" />

    <BaseCard v-if="!loading && !error">
      <div v-if="applications.length" class="applications-list">
        <div v-for="app in applications" :key="app.application_id" class="application-item">
          <div class="app-details">
            <h3>
              <router-link :to="{ name: 'JobDetails', params: { id: app.job_id } }">{{ app.job_title }}</router-link>
            </h3>
            <p class="company-name">{{ app.company_name }}</p>
            <p v-if="app.location" class="app-location">{{ app.location }}</p>
            <p class="application-date">Postulado el {{ formatDate(app.applied_at) }}</p>
          </div>
          <div class="app-status">
            <span class="status-tag" :class="app.status">{{ statusLabel(app.status) }}</span>
          </div>
        </div>
      </div>
      <p v-else class="empty-state">Todavía no te has postulado a ninguna oferta.</p>

      <div class="explore-jobs-action">
        <router-link to="/jobs">
          <BaseButton type="primary">Buscar empleos</BaseButton>
        </router-link>
      </div>
    </BaseCard>
  </div>
</template>

<script>
import BaseCard from '../components/BaseCard.vue';
import BaseButton from '../components/BaseButton.vue';
import LoadState from '../components/LoadState.vue';
import client from '../api/client';
import { formatDate, statusLabel } from '../utils/format';

export default {
  name: 'MyApplicationsView',
  components: {
    BaseCard,
    BaseButton,
    LoadState,
  },
  data() {
    return {
      applications: [],
      loading: true,
      error: '',
    };
  },
  mounted() {
    this.load();
  },
  methods: {
    formatDate,
    statusLabel,
    async load() {
      this.loading = true;
      this.error = '';
      try {
        const data = await client.get('/applications/me');
        this.applications = data.applications || [];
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
.my-applications-view {
  max-width: 820px;
  margin-left: auto;
  margin-right: auto;
}

.applications-list {
  display: flex;
  flex-direction: column;
}

.application-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  padding: 1rem 0;
  border-bottom: 1px solid var(--color-border);
}

.application-item:last-child {
  border-bottom: none;
}

.app-details h3 {
  font-size: 1.1rem;
  margin-bottom: 0.2rem;
}

.app-details .company-name {
  font-weight: 500;
  opacity: 0.9;
}

.app-details .app-location,
.app-details .application-date {
  font-size: 0.85rem;
  opacity: 0.7;
}

.explore-jobs-action {
  text-align: center;
  margin-top: 2rem;
}
</style>
