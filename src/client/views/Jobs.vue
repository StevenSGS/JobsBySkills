<template>
  <div class="jobs-view container">
    <div class="page-header">
      <h1>Explora ofertas de empleo</h1>
      <p>Filtra por texto, habilidad o modalidad. La búsqueda corre contra el servidor.</p>
    </div>

    <form class="filters" @submit.prevent="search">
      <input
        v-model="q"
        class="text-field"
        type="search"
        placeholder="Buscar por título o descripción..."
        aria-label="Buscar por título o descripción"
      />
      <select v-model="modality" class="text-field" aria-label="Modalidad">
        <option value="">Cualquier modalidad</option>
        <option value="remote">Remoto</option>
        <option value="hybrid">Híbrido</option>
        <option value="onsite">Presencial</option>
      </select>
      <BaseButton type="primary" native-type="submit" :disabled="loading">Buscar</BaseButton>
    </form>

    <div v-if="activeSkill" class="active-filter">
      Habilidad: <strong>{{ activeSkill }}</strong>
      <button type="button" class="clear-filter" @click="clearSkill">quitar</button>
    </div>

    <LoadState :loading="loading" :error="error" loading-text="cargando ofertas..." retry @retry="search" />

    <div v-if="!loading && !error" class="job-list">
      <JobCard v-for="job in jobs" :key="job.job_id" :job="job" />
    </div>
    <p v-if="!loading && !error && !jobs.length" class="empty-state">
      No hay ofertas que coincidan con la búsqueda.
    </p>
  </div>
</template>

<script>
import JobCard from '../components/JobCard.vue';
import BaseButton from '../components/BaseButton.vue';
import LoadState from '../components/LoadState.vue';
import client from '../api/client';

export default {
  name: 'JobsView',
  components: {
    JobCard,
    BaseButton,
    LoadState,
  },
  data() {
    return {
      q: '',
      modality: '',
      activeSkill: '',
      jobs: [],
      loading: true,
      error: '',
    };
  },
  mounted() {
    this.q = this.$route.query.q || '';
    this.modality = this.$route.query.modality || '';
    this.activeSkill = this.$route.query.skill || '';
    this.search();
  },
  watch: {
    '$route.query'() {
      this.q = this.$route.query.q || '';
      this.modality = this.$route.query.modality || '';
      this.activeSkill = this.$route.query.skill || '';
      this.search();
    },
  },
  methods: {
    async search() {
      this.loading = true;
      this.error = '';
      try {
        const params = new URLSearchParams();
        if (this.q) params.set('q', this.q);
        if (this.modality) params.set('modality', this.modality);
        if (this.activeSkill) params.set('skill', this.activeSkill);
        const query = params.toString();
        const data = await client.get(`/jobs${query ? `?${query}` : ''}`);
        this.jobs = data?.jobs || [];
      } catch (err) {
        this.error = err.message;
      } finally {
        this.loading = false;
      }
    },
    clearSkill() {
      this.activeSkill = '';
      this.$router.replace({ name: 'Jobs', query: { ...this.$route.query, skill: undefined } });
    },
  },
};
</script>

<style scoped>
.jobs-view {
  padding-top: 1rem;
}

.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin: 0 auto 1.5rem;
  max-width: 840px;
}

.filters .text-field {
  flex: 1 1 200px;
}

.active-filter {
  max-width: 840px;
  margin: 0 auto 1.25rem;
  font-size: 0.9rem;
}

.clear-filter {
  background: none;
  border: none;
  color: var(--color-primary);
  cursor: pointer;
  font-size: 0.9rem;
  padding: 0;
  margin-left: 0.35rem;
  text-decoration: underline;
}

.job-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 1.5rem;
}
</style>
