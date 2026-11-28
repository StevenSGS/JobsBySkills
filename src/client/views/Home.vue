<template>
  <div class="home-view">
    <header class="hero-section">
      <div class="container">
        <h1>Conecta tu talento con el futuro</h1>
        <p>La plataforma que te empareja con el trabajo de tus sueños a partir de tus habilidades.</p>
        <router-link to="/jobs">
          <BaseButton type="primary">Explorar Empleos</BaseButton>
        </router-link>
      </div>
    </header>

    <section class="featured-jobs-section container">
      <h2 class="section-heading">Empleos destacados</h2>
      <LoadState :loading="loading" :error="error" loading-text="cargando empleos..." retry @retry="load" />
      <div v-if="!loading && !error" class="job-list">
        <JobCard v-for="job in featuredJobs" :key="job.job_id" :job="job" />
      </div>
      <p v-if="!loading && !error && !featuredJobs.length" class="empty-state">
        Todavía no hay ofertas publicadas.
      </p>
    </section>

    <section class="browse-by-skill-section container">
      <h2 class="section-heading">Explorar por habilidad</h2>
      <div class="skill-tags">
        <router-link
          v-for="skill in popularSkills"
          :key="skill.skill_id"
          :to="{ name: 'Jobs', query: { skill: skill.name } }"
          class="skill-tag"
        >
          {{ skill.name }}
        </router-link>
      </div>
    </section>

    <section class="why-us-section">
      <div class="container">
        <h2>¿Por qué JobsBySkills?</h2>
        <div class="features-grid">
          <div class="feature-item">
            <h3>Emparejamiento por habilidades</h3>
            <p>El perfil se compara con lo que la oferta pide de verdad, no con el título del puesto.</p>
          </div>
          <div class="feature-item">
            <h3>Perfil profesional</h3>
            <p>Declara tus habilidades y su nivel; el análisis explica qué encaja y qué falta.</p>
          </div>
          <div class="feature-item">
            <h3>Empresas reales</h3>
            <p>Ofertas con requisitos concretos, modalidad y rango salarial a la vista.</p>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<script>
import BaseButton from '../components/BaseButton.vue';
import JobCard from '../components/JobCard.vue';
import LoadState from '../components/LoadState.vue';
import client from '../api/client';

export default {
  name: 'HomeView',
  components: {
    BaseButton,
    JobCard,
    LoadState,
  },
  data() {
    return {
      featuredJobs: [],
      popularSkills: [],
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
        const [jobs, skills] = await Promise.all([
          client.get('/jobs'),
          client.get('/skills'),
        ]);
        this.featuredJobs = (jobs?.jobs || []).slice(0, 6);
        this.popularSkills = (skills?.skills || []).slice(0, 12);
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
.home-view {
  width: 100%;
}

.hero-section {
  text-align: center;
  padding: 4rem 0;
  background-color: var(--color-card-bg);
}

.hero-section h1 {
  font-size: 2.75rem;
  font-weight: 700;
  margin-bottom: 1rem;
}

.hero-section p {
  font-size: 1.15rem;
  color: var(--color-text);
  margin-bottom: 2rem;
  max-width: 620px;
  margin-left: auto;
  margin-right: auto;
  opacity: 0.85;
}

section {
  padding: 3.5rem 0;
}

section h2 {
  text-align: center;
  font-size: 2rem;
  margin-bottom: 2rem;
}

.job-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 1.5rem;
}

.browse-by-skill-section .skill-tags {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.75rem;
}

.browse-by-skill-section .skill-tag {
  background-color: var(--color-primary);
  color: #fff;
  padding: 0.45rem 1rem;
  border-radius: 20px;
  font-weight: 500;
  font-size: 0.9rem;
  transition: transform 0.2s ease;
}

.browse-by-skill-section .skill-tag:hover {
  transform: scale(1.05);
  color: #fff;
}

.why-us-section {
  background-color: var(--color-card-bg);
}

.features-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 2rem;
  text-align: center;
}

.feature-item h3 {
  font-size: 1.25rem;
  margin-bottom: 0.5rem;
}

.feature-item p {
  opacity: 0.85;
}
</style>
