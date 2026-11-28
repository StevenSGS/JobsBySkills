<template>
  <div class="job-details-view container">
    <LoadState :loading="loading" :error="error" loading-text="cargando la oferta..." retry @retry="load" />

    <BaseCard v-if="!loading && job">
      <div class="job-header">
        <h1>{{ job.title }}</h1>
        <router-link :to="{ name: 'CompanyProfile', params: { id: job.company_id } }" class="company-link">
          {{ job.company_name }}
        </router-link>
        <p class="job-meta">
          <span v-if="job.location">{{ job.location }}</span>
          <span v-if="job.modality"> · {{ modalityLabel(job.modality) }}</span>
          <span v-if="job.seniority"> · {{ seniorityLabel(job.seniority) }}</span>
        </p>
        <p v-if="salary" class="job-salary">{{ salary }}</p>
        <span class="status-tag" :class="job.status">{{ statusLabel(job.status) }}</span>
      </div>

      <div class="job-description">
        <h3 class="section-heading">Descripción del puesto</h3>
        <p>{{ job.description || 'La empresa no añadió descripción.' }}</p>
      </div>

      <div v-if="job.requirements?.length" class="job-requirements">
        <h3 class="section-heading">Requisitos</h3>
        <ul>
          <li v-for="req in job.requirements" :key="req.requirement_id">{{ req.requirement }}</li>
        </ul>
      </div>

      <div class="job-skills-required">
        <h3 class="section-heading">Habilidades requeridas</h3>
        <div v-if="job.skills?.length" class="skill-tags">
          <span v-for="skill in job.skills" :key="skill.skill_id" class="skill-tag">
            {{ skill.name }}
          </span>
        </div>
        <p v-else class="empty-state">Esta oferta no declaró habilidades.</p>
      </div>

      <div class="job-actions">
        <BaseButton v-if="canApply" type="primary" :disabled="applying" @click="applyForJob">
          {{ applying ? 'enviando...' : 'Postularme' }}
        </BaseButton>
        <router-link v-else-if="!isUser" :to="{ name: 'Login', query: { next: $route.fullPath } }">
          <BaseButton type="primary">Inicia sesión para postularte</BaseButton>
        </router-link>
        <BaseButton v-if="isUser" type="secondary" :disabled="fitLoading" @click="runFit">
          {{ fitLoading ? 'analizando...' : '¿Encajo?' }}
        </BaseButton>
      </div>
      <p v-if="isUser && job && job.status !== 'open'" class="apply-message is-info">
        Esta oferta ya no acepta postulaciones.
      </p>
      <p v-else-if="isUser && applied && !applyMessage" class="apply-message is-info">
        Ya te postulaste a esta oferta.
      </p>
      <p v-if="applyMessage" class="apply-message" :class="applyError ? 'is-error' : 'is-ok'">
        {{ applyMessage }}
      </p>
    </BaseCard>

    <BaseCard v-if="fit || fitLoading || fitError" class="ai-card">
      <div class="ai-card-head">
        <h3 class="section-heading">Análisis de encaje</h3>
        <span v-if="fit" class="ai-source" :title="fit.source === 'model' ? 'Explicación redactada por el modelo' : 'Explicación generada localmente'">
          {{ fit.source === 'model' ? 'explicación del modelo' : 'análisis local' }}
        </span>
      </div>

      <LoadState :loading="fitLoading" :error="fitError" loading-text="comparando tu perfil con la oferta..." />

      <template v-if="fit && !fitLoading">
        <div class="score-row">
          <!-- A null score means there was nothing to compare, not a bad match.
               Showing "0/100" there would be a verdict the data does not support. -->
          <div v-if="fit.score !== null" class="score-ring" :class="scoreClass">
            {{ fit.score }}<span>/100</span>
          </div>
          <p class="narrative">{{ fit.narrative }}</p>
        </div>

        <div v-if="fit.score !== null" class="fit-columns">
          <div>
            <h4>Coinciden</h4>
            <ul v-if="fit.matched?.length" class="fit-list matched">
              <li v-for="item in fit.matched" :key="item.name">
                {{ item.name }} <small>nivel {{ item.level }}/5</small>
              </li>
            </ul>
            <p v-else class="empty-state">Ninguna habilidad coincide todavía.</p>
          </div>
          <div>
            <h4>Faltan</h4>
            <ul v-if="fit.missing?.length" class="fit-list missing">
              <li v-for="item in fit.missing" :key="item">{{ item }}</li>
            </ul>
            <p v-else class="empty-state">No falta ninguna habilidad pedida.</p>
          </div>
        </div>

        <div v-if="fit.suggestions?.length" class="fit-suggestions">
          <h4>Sugerencias</h4>
          <ul>
            <li v-for="tip in fit.suggestions" :key="tip.skill">{{ tip.hint }}</li>
          </ul>
        </div>

        <p v-if="!hasAiKey" class="info-box ai-note">
          Sin clave de IA el análisis se calcula por habilidades. Con clave se añade la explicación redactada.
        </p>

        <div v-if="hasAiKey" class="improve-block">
          <BaseButton type="secondary" :disabled="improveLoading" @click="runImprove">
            {{ improveLoading ? 'generando plan...' : 'Cómo mejorar mi perfil para esta oferta' }}
          </BaseButton>
          <p v-if="improveError" class="improve-error">{{ improveError }}</p>
          <div v-if="improvePlan" class="improve-plan">
            <p class="plan-text">{{ improvePlan }}</p>
          </div>
        </div>
      </template>
    </BaseCard>
  </div>
</template>

<script>
import BaseCard from '../components/BaseCard.vue';
import BaseButton from '../components/BaseButton.vue';
import LoadState from '../components/LoadState.vue';
import client from '../api/client';
import authStore from '../store/authStore';
import aiStore from '../store/aiStore';
import { statusLabel, modalityLabel, seniorityLabel, formatSalary } from '../utils/format';

export default {
  name: 'JobDetailsView',
  components: {
    BaseCard,
    BaseButton,
    LoadState,
  },
  data() {
    return {
      job: null,
      loading: true,
      error: '',
      applying: false,
      applyMessage: '',
      applyError: false,
      applied: false,
      fit: null,
      fitLoading: false,
      fitError: '',
      improvePlan: '',
      improveLoading: false,
      improveError: '',
    };
  },
  computed: {
    isUser() {
      return authStore.state.userType === 'user' && authStore.state.isAuthenticated;
    },
    canApply() {
      return this.isUser && this.job && this.job.status === 'open' && !this.applied;
    },
    hasAiKey() {
      return aiStore.methods.hasKey();
    },
    salary() {
      if (!this.job) return '';
      return formatSalary(this.job.salary_min, this.job.salary_max, this.job.currency);
    },
    scoreClass() {
      if (!this.fit || this.fit.score === null) return '';
      if (this.fit.score >= 70) return 'high';
      if (this.fit.score >= 40) return 'mid';
      return 'low';
    },
  },
  mounted() {
    this.load();
  },
  methods: {
    statusLabel,
    modalityLabel,
    seniorityLabel,
    async load() {
      this.loading = true;
      this.error = '';
      try {
        const data = await client.get(`/jobs/${this.$route.params.id}`, { auth: false });
        this.job = data.job;
        if (this.isUser) await this.loadApplied();
      } catch (err) {
        this.error = err.message;
      } finally {
        this.loading = false;
      }
    },
    async loadApplied() {
      try {
        const data = await client.get('/applications/me');
        this.applied = (data?.applications || [])
          .some((app) => Number(app.job_id) === Number(this.job.job_id));
      } catch {
        // Knowing whether you already applied is a nicety; failing to check it
        // must not break the page. The server still rejects a duplicate.
        this.applied = false;
      }
    },
    async applyForJob() {
      if (this.applying) return;
      this.applying = true;
      this.applyMessage = '';
      this.applyError = false;
      try {
        await client.post('/applications', { jobId: this.job.job_id });
        this.applied = true;
        this.applyMessage = 'Postulación enviada. Puedes seguirla en «Mis postulaciones».';
      } catch (err) {
        this.applyError = true;
        this.applyMessage = err.message;
        // A rejected duplicate is still a known state: stop offering the button.
        if (err.code === 'already_applied') this.applied = true;
      } finally {
        this.applying = false;
      }
    },
    async runFit() {
      if (this.fitLoading) return;
      this.fitLoading = true;
      this.fitError = '';
      this.improvePlan = '';
      this.improveError = '';
      try {
        this.fit = await client.get(`/ai/fit/${this.job.job_id}`);
      } catch (err) {
        this.fitError = err.message;
      } finally {
        this.fitLoading = false;
      }
    },
    async runImprove() {
      if (this.improveLoading) return;
      this.improveLoading = true;
      this.improveError = '';
      try {
        const data = await client.get(`/ai/improve/${this.job.job_id}`);
        this.improvePlan = data?.plan || '';
      } catch (err) {
        this.improveError = err.code === 'missing_key'
          ? 'Añade tu clave de IA en el panel «IA» del menú superior.'
          : err.message;
      } finally {
        this.improveLoading = false;
      }
    },
  },
};
</script>

<style scoped>
.job-details-view {
  max-width: 900px;
  margin-left: auto;
  margin-right: auto;
}

.job-header {
  margin-bottom: 2rem;
  text-align: center;
}

.job-header h1 {
  font-size: 2.1rem;
  margin-bottom: 0.4rem;
  color: var(--color-text);
}

.job-header .company-link {
  font-size: 1.1rem;
  font-weight: 500;
  color: var(--color-primary);
  display: block;
  margin-bottom: 0.35rem;
}

.job-meta {
  font-size: 0.95rem;
  opacity: 0.8;
}

.job-salary {
  font-weight: 600;
  margin: 0.35rem 0;
}

.job-description,
.job-requirements,
.job-skills-required {
  margin-bottom: 1.75rem;
}

.job-description p {
  line-height: 1.75;
}

.job-requirements ul {
  padding-left: 1.2rem;
}

.job-requirements li {
  margin-bottom: 0.4rem;
}

.skill-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.skill-tag {
  background-color: var(--color-border);
  color: var(--color-text);
  padding: 0.25rem 0.7rem;
  border-radius: 5px;
  font-size: 0.85rem;
}

.job-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  justify-content: center;
  margin-top: 2rem;
}

.apply-message {
  text-align: center;
  margin-top: 1rem;
  font-size: 0.9rem;
}

.apply-message.is-ok { color: #1e7e34; }
.apply-message.is-error { color: var(--color-error-text); }
.apply-message.is-info { color: var(--color-text); opacity: 0.75; }

.ai-card {
  margin-top: 1.5rem;
}

.ai-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.ai-source {
  font-size: 0.72rem;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  padding: 0.2rem 0.5rem;
  border-radius: 999px;
  background-color: var(--color-border);
  opacity: 0.85;
}

.score-row {
  display: flex;
  gap: 1.5rem;
  align-items: center;
  margin-bottom: 1.5rem;
}

.score-ring {
  flex-shrink: 0;
  width: 84px;
  height: 84px;
  border-radius: 50%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  font-size: 1.5rem;
  font-weight: 700;
  border: 4px solid var(--color-border);
}

.score-ring span {
  font-size: 0.7rem;
  font-weight: 500;
  opacity: 0.7;
}

.score-ring.high { border-color: #28a745; color: #1e7e34; }
.score-ring.mid { border-color: #f0ad4e; color: #8a6100; }
.score-ring.low { border-color: #dc3545; color: #a71d2a; }

.narrative {
  line-height: 1.6;
}

.fit-columns {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 1.5rem;
}

.fit-columns h4,
.fit-suggestions h4 {
  font-size: 1rem;
  margin-bottom: 0.5rem;
}

.fit-list {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.fit-list li small {
  opacity: 0.65;
}

.fit-list.matched li::before { content: '✓ '; color: #28a745; }
.fit-list.missing li::before { content: '· '; color: #dc3545; }

.fit-suggestions {
  margin-top: 1.5rem;
}

.fit-suggestions ul {
  padding-left: 1.2rem;
}

.ai-note {
  margin-top: 1.25rem;
}

.improve-block {
  margin-top: 1.5rem;
  padding-top: 1.25rem;
  border-top: 1px solid var(--color-border);
}

.improve-error {
  color: var(--color-error-text);
  font-size: 0.88rem;
  margin-top: 0.6rem;
}

.improve-plan {
  margin-top: 1rem;
  padding: 1rem;
  border-radius: 8px;
  background-color: var(--color-background);
  border: 1px solid var(--color-border);
}

.plan-text {
  white-space: pre-wrap;
  line-height: 1.65;
}
</style>
