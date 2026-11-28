<template>
  <div class="admin-home">
    <div class="page-header">
      <h1>Vista general</h1>
      <p>Datos de la instancia de demostración.</p>
    </div>

    <LoadState :loading="loading" :error="error" loading-text="cargando métricas..." retry @retry="load" />

    <div v-if="!loading && !error" class="stats-grid">
      <BaseCard class="stat-card">
        <span class="stat-label">Empleos</span>
        <span class="stat-number">{{ stats.jobs }}</span>
      </BaseCard>
      <BaseCard class="stat-card">
        <span class="stat-label">Empresas</span>
        <span class="stat-number">{{ stats.companies }}</span>
      </BaseCard>
      <BaseCard class="stat-card">
        <span class="stat-label">Habilidades</span>
        <span class="stat-number">{{ stats.skills }}</span>
      </BaseCard>
      <BaseCard class="stat-card">
        <span class="stat-label">Postulaciones</span>
        <span class="stat-number">{{ stats.applications }}</span>
      </BaseCard>
    </div>

    <BaseCard v-if="!loading && !error" class="session-card">
      <h2 class="section-heading">Tu sesión de visitante</h2>
      <p class="session-line">
        Postulaciones creadas en esta pestaña: <strong>{{ session.applications_created }}</strong>
      </p>
      <p class="session-id">{{ session.session }}</p>
      <p class="info-box">
        Cada visitante tiene un identificador opaco en <code>sessionStorage</code>. Las filas creadas quedan ligadas a
        él y no se mezclan con las de otra persona.
      </p>
    </BaseCard>

    <div v-if="!loading && !error" class="quick-links">
      <router-link :to="{ name: 'AdminUsers' }" class="quick-link">Empresas</router-link>
      <router-link :to="{ name: 'AdminJobs' }" class="quick-link">Empleos</router-link>
      <router-link :to="{ name: 'AdminContent' }" class="quick-link">Blog</router-link>
    </div>
  </div>
</template>

<script>
import BaseCard from '../../components/BaseCard.vue';
import LoadState from '../../components/LoadState.vue';
import client from '../../api/client';

export default {
  name: 'AdminHome',
  components: { BaseCard, LoadState },
  data() {
    return {
      stats: { jobs: 0, companies: 0, skills: 0, applications: 0 },
      session: { applications_created: 0, session: '' },
      loading: true,
      error: '',
    };
  },
  mounted() {
    this.load();
  },
  methods: {
    async load() {
      this.loading = true;
      this.error = '';
      try {
        const [stats, session] = await Promise.all([
          client.get('/admin/stats', { auth: false }),
          client.get('/admin/session', { auth: false }),
        ]);
        this.stats = stats;
        this.session = session;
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
.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 1rem;
  margin-bottom: 2rem;
}

.stat-card {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.stat-label {
  font-size: 0.82rem;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  opacity: 0.65;
}

.stat-number {
  font-size: 1.9rem;
  font-weight: 700;
}

.session-card {
  margin-bottom: 1.5rem;
}

.session-line {
  margin-bottom: 0.25rem;
}

.session-id {
  font-family: monospace;
  font-size: 0.78rem;
  opacity: 0.6;
  margin-bottom: 1rem;
  word-break: break-all;
}

.quick-links {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}

.quick-link {
  padding: 0.6rem 1rem;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  font-size: 0.9rem;
  background-color: var(--color-card-bg);
}
</style>
