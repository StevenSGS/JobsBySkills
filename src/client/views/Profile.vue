<template>
  <div class="profile-view container">
    <LoadState :loading="loading" :error="error" loading-text="cargando tu perfil..." retry @retry="load" />

    <BaseCard v-if="!loading && user" class="profile-card">
      <div class="page-header profile-header">
        <div>
          <h1>{{ fullName(user) }}</h1>
          <p v-if="user.headline">{{ user.headline }}</p>
        </div>
        <router-link to="/profile/edit">
          <BaseButton type="secondary">Editar perfil</BaseButton>
        </router-link>
      </div>

      <section class="profile-section">
        <h2 class="section-heading">Datos</h2>
        <p><strong>Correo:</strong> {{ user.email }}</p>
        <p v-if="user.bio"><strong>Sobre mí:</strong> {{ user.bio }}</p>
        <p v-else class="info-box">Aún no has escrito una presentación.</p>
      </section>

      <section class="profile-section">
        <h2 class="section-heading">Mis habilidades</h2>
        <div v-if="skills.length" class="skill-tags">
          <span v-for="skill in skills" :key="skill.skill_id" class="skill-tag">
            {{ skill.name }} <small>{{ skill.level }}/5</small>
          </span>
        </div>
        <p v-else class="info-box">
          Aún no has añadido habilidades. Sin ellas el análisis de encaje no puede puntuar nada.
          <router-link to="/profile/edit">Añádelas aquí</router-link>.
        </p>
      </section>

      <section class="profile-section">
        <div class="section-head">
          <h2 class="section-heading">Mis postulaciones</h2>
          <router-link to="/my-applications" class="see-all">ver todas</router-link>
        </div>
        <div v-if="applications.length" class="applications-list">
          <div v-for="app in applications.slice(0, 5)" :key="app.application_id" class="application-row">
            <div>
              <router-link :to="{ name: 'JobDetails', params: { id: app.job_id } }">
                <strong>{{ app.job_title }}</strong>
              </router-link>
              <p class="row-meta">{{ app.company_name }} · {{ formatDate(app.applied_at) }}</p>
            </div>
            <span class="status-tag" :class="app.status">{{ statusLabel(app.status) }}</span>
          </div>
        </div>
        <p v-else class="empty-state">Todavía no te has postulado a ninguna oferta.</p>
      </section>
    </BaseCard>
  </div>
</template>

<script>
import BaseCard from '../components/BaseCard.vue';
import BaseButton from '../components/BaseButton.vue';
import LoadState from '../components/LoadState.vue';
import client from '../api/client';
import { fullName, formatDate, statusLabel } from '../utils/format';

export default {
  name: 'ProfileView',
  components: {
    BaseCard,
    BaseButton,
    LoadState,
  },
  data() {
    return {
      user: null,
      skills: [],
      applications: [],
      loading: true,
      error: '',
    };
  },
  mounted() {
    this.load();
  },
  methods: {
    fullName,
    formatDate,
    statusLabel,
    async load() {
      this.loading = true;
      this.error = '';
      try {
        const [profile, apps] = await Promise.all([
          client.get('/users/me/profile'),
          client.get('/applications/me'),
        ]);
        this.user = profile.user;
        this.skills = profile.skills || [];
        this.applications = apps.applications || [];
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
.profile-view {
  max-width: 820px;
  margin-left: auto;
  margin-right: auto;
}

.profile-card {
  padding: 2rem;
}

.profile-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  text-align: left;
  border-bottom: 1px solid var(--color-border);
  padding-bottom: 1.25rem;
  margin-bottom: 1.5rem;
}

.profile-header h1 {
  font-size: 1.75rem;
  margin-bottom: 0.2rem;
}

.profile-header p {
  opacity: 0.8;
}

.profile-section {
  margin-bottom: 2rem;
}

.section-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}

.see-all {
  font-size: 0.85rem;
}

.skill-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.skill-tag {
  background-color: var(--color-border);
  color: var(--color-text);
  padding: 0.3rem 0.75rem;
  border-radius: 5px;
  font-size: 0.88rem;
}

.skill-tag small {
  opacity: 0.65;
}

.applications-list {
  display: flex;
  flex-direction: column;
}

.application-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  padding: 0.75rem 0;
  border-bottom: 1px solid var(--color-border);
}

.application-row:last-child {
  border-bottom: none;
}

.row-meta {
  font-size: 0.85rem;
  opacity: 0.7;
}
</style>
