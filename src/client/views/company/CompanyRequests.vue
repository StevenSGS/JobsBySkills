<template>
  <div class="company-requests-view container">
    <div class="page-header">
      <h1>Mis ofertas</h1>
      <p>Publica nuevas ofertas y revisa los postulantes de cada una.</p>
    </div>

    <div class="toolbar">
      <BaseButton type="primary" @click="$router.push({ name: 'NewCompanyRequest' })">
        Publicar nueva oferta
      </BaseButton>
    </div>

    <LoadState :loading="loading" :error="error" loading-text="cargando tus ofertas..." retry @retry="load" />

    <BaseCard v-if="!loading && !error">
      <div v-if="jobs.length" class="requests-list">
        <div v-for="job in jobs" :key="job.job_id" class="request-item">
          <div class="request-details">
            <h3>
              <router-link :to="{ name: 'CompanyRequestDetails', params: { id: job.job_id } }">
                {{ job.title }}
              </router-link>
            </h3>
            <p class="request-meta">
              <span class="status-tag" :class="job.status">{{ statusLabel(job.status) }}</span>
              <span v-if="job.location"> · {{ job.location }}</span>
              <span> · {{ job.applications }} postulante{{ job.applications === 1 ? '' : 's' }}</span>
            </p>
            <p class="request-date">Publicada el {{ formatDate(job.posted_at) }}</p>
          </div>
          <div class="request-actions">
            <router-link :to="{ name: 'CompanyRequestDetails', params: { id: job.job_id } }">
              <BaseButton type="secondary">Gestionar</BaseButton>
            </router-link>
          </div>
        </div>
      </div>
      <p v-else class="empty-state">Aún no has publicado ninguna oferta.</p>
    </BaseCard>
  </div>
</template>

<script>
import BaseCard from '../../components/BaseCard.vue';
import BaseButton from '../../components/BaseButton.vue';
import LoadState from '../../components/LoadState.vue';
import client from '../../api/client';
import { statusLabel, formatDate } from '../../utils/format';

export default {
  name: 'CompanyRequestsView',
  components: {
    BaseCard,
    BaseButton,
    LoadState,
  },
  data() {
    return {
      jobs: [],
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
        const data = await client.get('/companies/me/jobs');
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
.company-requests-view {
  max-width: 900px;
  margin: 0 auto;
}

.toolbar {
  text-align: center;
  margin-bottom: 2rem;
}

.requests-list {
  display: flex;
  flex-direction: column;
}

.request-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  padding: 1rem 0;
  border-bottom: 1px solid var(--color-border);
}

.request-item:last-child {
  border-bottom: none;
}

.request-details h3 {
  font-size: 1.1rem;
  margin-bottom: 0.3rem;
}

.request-meta {
  font-size: 0.88rem;
  opacity: 0.85;
}

.request-date {
  font-size: 0.82rem;
  opacity: 0.65;
}
</style>
