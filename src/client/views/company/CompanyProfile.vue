<template>
  <div class="company-profile-view container">
    <LoadState :loading="loading" :error="error" loading-text="cargando el perfil de la empresa..." retry @retry="load" />

    <BaseCard v-if="!loading && company">
      <div class="company-header">
        <div>
          <h1>{{ company.name }}</h1>
          <p class="company-location">{{ company.location }}</p>
          <div class="company-tags">
            <span v-if="company.industry" class="tag">{{ company.industry }}</span>
            <span v-if="company.company_size" class="tag">{{ company.company_size }} empleados</span>
            <span v-if="company.founded" class="tag">Fundada en {{ company.founded }}</span>
          </div>
          <div class="company-actions">
            <a v-if="safeWebsite(company.website)" :href="safeWebsite(company.website)" target="_blank" rel="noopener noreferrer">
              <BaseButton type="secondary">Sitio web</BaseButton>
            </a>
            <template v-if="isOwner">
              <router-link to="/company/edit">
                <BaseButton type="secondary">Editar perfil</BaseButton>
              </router-link>
              <router-link to="/company/request/new">
                <BaseButton type="primary">Publicar oferta</BaseButton>
              </router-link>
            </template>
          </div>
        </div>
      </div>

      <div class="company-description">
        <h2 class="section-heading">Sobre nosotros</h2>
        <p>{{ company.description || 'La empresa no añadió descripción.' }}</p>
      </div>

      <div v-if="values.length" class="company-values">
        <h2 class="section-heading">Nuestros valores</h2>
        <ul>
          <li v-for="value in values" :key="value.value_id">{{ value.value_text }}</li>
        </ul>
      </div>

      <div class="company-jobs-section">
        <h2 class="section-heading">Ofertas en {{ company.name }}</h2>
        <div v-if="jobs.length" class="job-list">
          <JobCard
            v-for="job in jobs"
            :key="job.job_id"
            :job="job"
            :custom-link="isOwner ? `/company/request/${job.job_id}` : `/job/${job.job_id}`"
          />
        </div>
        <p v-else class="empty-state">Esta empresa aún no tiene ofertas publicadas.</p>
      </div>
    </BaseCard>
  </div>
</template>

<script>
import BaseCard from '../../components/BaseCard.vue';
import BaseButton from '../../components/BaseButton.vue';
import JobCard from '../../components/JobCard.vue';
import LoadState from '../../components/LoadState.vue';
import client from '../../api/client';
import authStore from '../../store/authStore';
import { safeWebsite } from '../../utils/format';

export default {
  name: 'CompanyProfileView',
  components: {
    BaseCard,
    BaseButton,
    JobCard,
    LoadState,
  },
  data() {
    return {
      company: null,
      values: [],
      jobs: [],
      loading: true,
      error: '',
    };
  },
  computed: {
    isOwner() {
      const data = authStore.state.userData;
      if (!this.company || !data || authStore.state.userType !== 'company') return false;
      return Number(data.id) === Number(this.company.company_id);
    },
  },
  mounted() {
    this.load();
  },
  watch: {
    '$route.params.id'() {
      this.load();
    },
  },
  methods: {
    safeWebsite,
    async load() {
      this.loading = true;
      this.error = '';
      try {
        const id = this.$route.params.id;
        const data = await client.get(`/companies/${id}`, { auth: false });
        this.company = data.company;
        this.values = data.values || [];

        const all = await client.get('/jobs?status=all', { auth: false });
        this.jobs = (all.jobs || []).filter((job) => Number(job.company_id) === Number(this.company.company_id));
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
.company-profile-view {
  max-width: 900px;
  margin: 0 auto;
}

.company-header h1 {
  font-size: 2rem;
  margin-bottom: 0.25rem;
}

.company-location {
  opacity: 0.8;
  margin-bottom: 0.5rem;
}

.company-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-bottom: 1rem;
}

.tag {
  background-color: var(--color-border);
  padding: 0.2rem 0.7rem;
  border-radius: 999px;
  font-size: 0.78rem;
}

.company-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.company-description,
.company-values,
.company-jobs-section {
  margin-top: 2rem;
}

.company-description p {
  line-height: 1.7;
}

.company-values ul {
  padding-left: 1.2rem;
}

.company-values li {
  margin-bottom: 0.3rem;
}

.job-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 1.25rem;
}
</style>
