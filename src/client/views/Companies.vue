<template>
  <div class="companies-view">
    <header class="hero-section">
      <div class="container">
        <h1>Atrae al mejor talento</h1>
        <p>Publica ofertas y conéctate con profesionales cuyas habilidades coinciden con lo que buscas.</p>
        <router-link to="/company/signup">
          <BaseButton type="primary">Publicar una oferta</BaseButton>
        </router-link>
      </div>
    </header>

    <section class="directory-section container">
      <h2 class="section-heading">Empresas en la plataforma</h2>
      <LoadState :loading="loading" :error="error" loading-text="cargando empresas..." retry @retry="load" />
      <div v-if="!loading && !error" class="companies-grid">
        <router-link
          v-for="company in companies"
          :key="company.company_id"
          :to="{ name: 'CompanyProfile', params: { id: company.company_id } }"
          class="company-item"
        >
          <h3>{{ company.name }}</h3>
          <p class="company-meta">
            <span v-if="company.industry">{{ company.industry }}</span>
            <span v-if="company.location"> · {{ company.location }}</span>
          </p>
          <p v-if="company.company_size" class="company-size">{{ company.company_size }} empleados</p>
        </router-link>
      </div>
      <p v-if="!loading && !error && !companies.length" class="empty-state">No hay empresas registradas.</p>
    </section>

    <section class="how-it-works-section container">
      <h2 class="section-heading">¿Cómo funciona?</h2>
      <div class="steps-grid">
        <BaseCard class="step-item">
          <h3>1. Publica tu oferta</h3>
          <p>Describe el puesto y marca las habilidades clave con su peso.</p>
        </BaseCard>
        <BaseCard class="step-item">
          <h3>2. Recibe candidatos puntuados</h3>
          <p>El ranking se calcula comparando las habilidades de cada postulante con las pedidas.</p>
        </BaseCard>
        <BaseCard class="step-item">
          <h3>3. Contrata</h3>
          <p>Revisa coincidencias y carencias por candidato antes de decidir.</p>
        </BaseCard>
      </div>
    </section>
  </div>
</template>

<script>
import BaseButton from '../components/BaseButton.vue';
import BaseCard from '../components/BaseCard.vue';
import LoadState from '../components/LoadState.vue';
import client from '../api/client';

export default {
  name: 'CompaniesView',
  components: {
    BaseButton,
    BaseCard,
    LoadState,
  },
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
.companies-view {
  width: 100%;
}

.hero-section {
  text-align: center;
  padding: 3.5rem 0;
  background-color: var(--color-card-bg);
}

.hero-section h1 {
  font-size: 2.5rem;
  font-weight: 700;
  margin-bottom: 1rem;
}

.hero-section p {
  font-size: 1.1rem;
  margin-bottom: 2rem;
  max-width: 600px;
  margin-left: auto;
  margin-right: auto;
  opacity: 0.85;
}

section {
  padding: 3rem 0;
}

section h2 {
  text-align: center;
  margin-bottom: 2rem;
}

.companies-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 1.25rem;
}

.company-item {
  display: block;
  padding: 1.25rem;
  border-radius: 10px;
  border: 1px solid var(--color-border);
  background-color: var(--color-card-bg);
  color: var(--color-text);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.company-item:hover {
  transform: translateY(-3px);
  box-shadow: 0 6px 16px var(--color-card-shadow);
  color: var(--color-text);
}

.company-item h3 {
  font-size: 1.1rem;
  margin-bottom: 0.3rem;
  color: var(--color-primary);
}

.company-meta,
.company-size {
  font-size: 0.85rem;
  opacity: 0.75;
}

.steps-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 1.5rem;
}

.step-item {
  text-align: center;
}

.step-item h3 {
  font-size: 1.2rem;
  margin-bottom: 0.75rem;
}
</style>
