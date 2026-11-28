<template>
  <div class="company-request-details-view container">
    <LoadState :loading="loading" :error="loadError" loading-text="cargando la oferta..." retry @retry="load" />

    <BaseCard v-if="!loading && !loadError">
      <div class="request-header">
        <h1>{{ isNew ? 'Nueva oferta' : form.title }}</h1>
        <p v-if="!isNew" class="request-meta">
          <span class="status-tag" :class="form.status">{{ statusLabel(form.status) }}</span>
        </p>
      </div>

      <div v-if="saveMessage" class="error-box" :class="{ ok: !saveError }">{{ saveMessage }}</div>

      <div v-if="!isNew" class="info-box readonly-note">
        La API no expone edición de contenido: una oferta publicada solo cambia de estado.
      </div>

      <div v-if="!isNew" class="readonly-summary">
        <p v-if="form.description">{{ form.description }}</p>
        <p class="summary-meta">
          <span v-if="form.location">{{ form.location }}</span>
          <span v-if="form.modality"> · {{ modalityLabel(form.modality) }}</span>
          <span v-if="form.seniority"> · {{ seniorityLabel(form.seniority) }}</span>
        </p>
        <p v-if="salary" class="summary-salary">{{ salary }}</p>
        <div v-if="form.skillIds.length" class="skills-readonly">
          <span v-for="skill in selectedSkillNames" :key="skill" class="skill-chip selected">{{ skill }}</span>
        </div>
        <div v-if="requirementsInput" class="requirements-readonly">
          <h3 class="section-heading">Requisitos</h3>
          <ul>
            <li v-for="line in requirementsInput.split('\n')" :key="line">{{ line }}</li>
          </ul>
        </div>
        <div class="status-control">
          <label class="field-label" for="status">Estado de la oferta</label>
          <select id="status" v-model="form.status" class="text-field" @change="changeStatus">
            <option value="open">Abierta</option>
            <option value="closed">Cerrada</option>
            <option value="draft">Borrador</option>
          </select>
        </div>
      </div>

      <form v-if="isNew" @submit.prevent="save" class="form-stack">
        <InputField id="title" label="Título de la oferta" type="text" v-model="form.title" required />

        <div>
          <label class="field-label" for="description">Descripción</label>
          <textarea id="description" v-model="form.description" class="text-field" rows="7"></textarea>
        </div>

        <div class="grid-3">
          <InputField id="location" label="Ubicación" type="text" v-model="form.location" />
          <div>
            <label class="field-label" for="modality">Modalidad</label>
            <select id="modality" v-model="form.modality" class="text-field">
              <option value="">Sin definir</option>
              <option value="remote">Remoto</option>
              <option value="hybrid">Híbrido</option>
              <option value="onsite">Presencial</option>
            </select>
          </div>
          <div>
            <label class="field-label" for="seniority">Seniority</label>
            <select id="seniority" v-model="form.seniority" class="text-field">
              <option value="">Sin definir</option>
              <option value="junior">Junior</option>
              <option value="mid">Intermedio</option>
              <option value="senior">Senior</option>
            </select>
          </div>
        </div>

        <div class="grid-3">
          <InputField id="salaryMin" label="Salario mínimo" type="number" v-model="form.salaryMin" />
          <InputField id="salaryMax" label="Salario máximo" type="number" v-model="form.salaryMax" />
        </div>

        <div>
          <label class="field-label">Habilidades requeridas</label>
          <div class="skills-selection">
            <button
              v-for="skill in allSkills"
              :key="skill.skill_id"
              type="button"
              :class="['skill-chip', { selected: form.skillIds.includes(skill.skill_id) }]"
              @click="toggleSkill(skill.skill_id)"
            >
              {{ skill.name }}
            </button>
          </div>
          <p class="hint">El orden de las habilidades no importa; el análisis usa el peso que el servidor asigna.</p>
        </div>

        <div>
          <label class="field-label" for="requirements">Requisitos (uno por línea)</label>
          <textarea id="requirements" v-model="requirementsInput" class="text-field" rows="4"
            placeholder="Tres años de experiencia con Vue"></textarea>
        </div>

        <div class="form-actions">
          <BaseButton type="primary" native-type="submit" :disabled="saving">{{ saving ? 'guardando...' : 'Publicar oferta' }}</BaseButton>
          <BaseButton type="secondary" @click="$router.push('/company/requests')">Cancelar</BaseButton>
        </div>
      </form>

      <section v-if="!isNew" class="applicants-section">
        <div class="applicants-header">
          <h2 class="section-heading">Postulantes ({{ applicants.length }})</h2>
          <BaseButton type="secondary" :disabled="rankLoading" @click="rankCandidates">
            {{ rankLoading ? 'puntuando...' : 'Ranking por habilidades' }}
          </BaseButton>
        </div>

        <p v-if="rankError" class="error-box">{{ rankError }}</p>

        <div v-if="ranking.length" class="ranking-list">
          <p class="ranking-note">Ordenado por encaje con las habilidades pedidas.</p>
          <div v-for="(candidate, index) in ranking" :key="candidate.application_id" class="candidate-card">
            <div class="rank-badge">{{ index + 1 }}</div>
            <div class="candidate-body">
              <div class="candidate-top">
                <div>
                  <h4>{{ candidate.name }}</h4>
                  <p v-if="candidate.headline" class="candidate-headline">{{ candidate.headline }}</p>
                </div>
                <span class="status-tag" :class="candidate.status">{{ statusLabel(candidate.status) }}</span>
              </div>
              <div v-if="candidate.score !== null" class="score-bar">
                <div class="score-fill" :class="scoreBucket(candidate.score)" :style="{ width: `${candidate.score}%` }"></div>
                <span class="score-label">{{ candidate.score }}/100</span>
              </div>
              <!-- A null score means the offer lists no skills, so there is nothing
                   to compare. Showing "null/100" with an empty bar would read as a
                   failed candidate instead of a missing requirement. -->
              <p v-else class="score-unavailable">La oferta no declara habilidades, así que no hay puntuación que comparar.</p>
              <p class="candidate-skills">
                <span class="matched-label">Coinciden:</span>
                {{ candidate.matched.length ? candidate.matched.join(', ') : 'ninguna' }}
              </p>
              <p v-if="candidate.missing.length" class="candidate-skills missing">
                <span class="missing-label">Faltan:</span> {{ candidate.missing.join(', ') }}
              </p>
            </div>
          </div>
        </div>

        <div v-if="applicants.length" class="applicants-list">
          <div v-for="app in applicants" :key="app.application_id" class="applicant-card">
            <div class="applicant-info">
              <h4>{{ app.first_name }} {{ app.last_name }}</h4>
              <p v-if="app.headline" class="applicant-headline">{{ app.headline }}</p>
              <p class="applicant-email">{{ app.email }}</p>
              <p class="applicant-date">Postulado el {{ formatDate(app.applied_at) }}</p>
              <p v-if="app.cover_note" class="applicant-note">«{{ app.cover_note }}»</p>
            </div>
            <div class="applicant-status">
              <select
                class="text-field status-select"
                :value="app.status"
                @change="updateStatus(app, $event.target.value)"
                :aria-label="`Estado de ${app.first_name}`"
              >
                <option value="reviewing">En revisión</option>
                <option value="interview">Entrevista</option>
                <option value="accepted">Aceptada</option>
                <option value="rejected">Rechazada</option>
              </select>
            </div>
          </div>
        </div>
        <p v-else class="empty-state">Todavía no hay postulantes para esta oferta.</p>
      </section>

      <div class="back-to-requests">
        <router-link to="/company/requests">
          <BaseButton type="text">&larr; Volver a mis ofertas</BaseButton>
        </router-link>
      </div>
    </BaseCard>
  </div>
</template>

<script>
import BaseCard from '../../components/BaseCard.vue';
import BaseButton from '../../components/BaseButton.vue';
import InputField from '../../components/InputField.vue';
import LoadState from '../../components/LoadState.vue';
import client from '../../api/client';
import { statusLabel, formatDate, modalityLabel, seniorityLabel, formatSalary } from '../../utils/format';

const emptyForm = () => ({
  title: '',
  description: '',
  location: '',
  modality: '',
  seniority: '',
  salaryMin: '',
  salaryMax: '',
  status: 'open',
  skillIds: [],
});

export default {
  name: 'CompanyRequestDetailsView',
  components: {
    BaseCard,
    BaseButton,
    InputField,
    LoadState,
  },
  data() {
    return {
      form: emptyForm(),
      requirementsInput: '',
      allSkills: [],
      applicants: [],
      ranking: [],
      loading: true,
      loadError: '',
      saving: false,
      saveMessage: '',
      saveError: false,
      rankLoading: false,
      rankError: '',
    };
  },
  computed: {
    isNew() {
      return this.$route.name === 'NewCompanyRequest';
    },
    salary() {
      return formatSalary(this.form.salaryMin, this.form.salaryMax);
    },
    selectedSkillNames() {
      return this.allSkills
        .filter((skill) => this.form.skillIds.includes(skill.skill_id))
        .map((skill) => skill.name);
    },
  },
  mounted() {
    this.load();
  },
  watch: {
    '$route.fullPath'() {
      if (this.$route.name === 'NewCompanyRequest' || this.$route.name === 'CompanyRequestDetails') {
        this.form = emptyForm();
        this.requirementsInput = '';
        this.applicants = [];
        this.ranking = [];
        this.saveMessage = '';
        this.rankError = '';
        this.load();
      }
    },
  },
  methods: {
    statusLabel,
    formatDate,
    modalityLabel,
    seniorityLabel,
    scoreBucket(score) {
      if (score >= 70) return 'high';
      if (score >= 40) return 'mid';
      return 'low';
    },
    async load() {
      this.loading = true;
      this.loadError = '';
      try {
        const skills = await client.get('/skills', { auth: false });
        this.allSkills = skills.skills || [];

        if (!this.isNew) {
          const data = await client.get(`/jobs/${this.$route.params.id}`, { auth: false });
          const job = data.job;
          this.form = {
            title: job.title || '',
            description: job.description || '',
            location: job.location || '',
            modality: job.modality || '',
            seniority: job.seniority || '',
            salaryMin: job.salary_min ?? '',
            salaryMax: job.salary_max ?? '',
            status: job.status || 'open',
            skillIds: (job.skills || []).map((skill) => skill.skill_id),
          };
          this.requirementsInput = (job.requirements || []).map((req) => req.requirement).join('\n');
          await this.loadApplicants();
        }
      } catch (err) {
        this.loadError = err.message;
      } finally {
        this.loading = false;
      }
    },
    async loadApplicants() {
      const data = await client.get('/applications/company');
      this.applicants = (data.applications || []).filter(
        (app) => Number(app.job_id) === Number(this.$route.params.id),
      );
    },
    toggleSkill(skillId) {
      if (this.form.skillIds.includes(skillId)) {
        this.form.skillIds = this.form.skillIds.filter((id) => id !== skillId);
      } else {
        this.form.skillIds = [...this.form.skillIds, skillId];
      }
    },
    async save() {
      if (this.saving) return;
      this.saving = true;
      this.saveMessage = '';
      try {
        const payload = {
          title: this.form.title,
          description: this.form.description || null,
          location: this.form.location || null,
          modality: this.form.modality || null,
          seniority: this.form.seniority || null,
          salaryMin: this.form.salaryMin === '' ? null : Number(this.form.salaryMin),
          salaryMax: this.form.salaryMax === '' ? null : Number(this.form.salaryMax),
          skillIds: this.form.skillIds,
          requirements: this.requirementsInput.split('\n').map((line) => line.trim()).filter(Boolean),
        };

        const data = await client.post('/jobs', payload);
        this.$router.push({ name: 'CompanyRequestDetails', params: { id: data.jobId } });
      } catch (err) {
        this.saveError = true;
        this.saveMessage = err.message;
      } finally {
        this.saving = false;
      }
    },
    async changeStatus() {
      try {
        await client.patch(`/jobs/${this.$route.params.id}/status`, { status: this.form.status });
        this.saveError = false;
        this.saveMessage = `Estado actualizado a ${statusLabel(this.form.status)}.`;
      } catch (err) {
        this.saveError = true;
        this.saveMessage = err.message;
      }
    },
    async updateStatus(app, status) {
      if (status === app.status) return;
      const previous = app.status;
      app.status = status;
      try {
        await client.patch(`/applications/${app.application_id}/status`, { status });
      } catch (err) {
        app.status = previous;
        this.rankError = err.message;
      }
    },
    async rankCandidates() {
      if (this.rankLoading) return;
      this.rankLoading = true;
      this.rankError = '';
      try {
        const data = await client.get(`/ai/candidates/${this.$route.params.id}`);
        this.ranking = data.candidates || [];
      } catch (err) {
        this.rankError = err.message;
      } finally {
        this.rankLoading = false;
      }
    },
  },
};
</script>

<style scoped>
.company-request-details-view {
  max-width: 900px;
  margin: 0 auto;
}

.request-header {
  text-align: center;
  margin-bottom: 2rem;
  padding-bottom: 1.25rem;
  border-bottom: 1px solid var(--color-border);
}

.request-header h1 {
  font-size: 1.9rem;
  margin-bottom: 0.4rem;
}

.grid-3 {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 1rem;
}

.skills-selection {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  padding: 1rem;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  background-color: var(--color-background);
  max-height: 220px;
  overflow-y: auto;
}

.skill-chip {
  padding: 0.4rem 0.85rem;
  border-radius: 20px;
  background-color: var(--color-card-bg);
  border: 1px solid var(--color-border);
  color: var(--color-text);
  cursor: pointer;
  font-size: 0.85rem;
  transition: all 0.15s ease;
}

.skill-chip:hover {
  border-color: var(--color-primary);
}

.skill-chip.selected {
  background-color: var(--color-primary);
  border-color: var(--color-primary);
  color: #fff;
}

.hint {
  font-size: 0.78rem;
  opacity: 0.65;
  margin-top: 0.4rem;
}

.form-actions {
  display: flex;
  gap: 0.75rem;
  justify-content: center;
  margin-top: 1rem;
}

.applicants-section {
  margin-top: 2.5rem;
  padding-top: 1.5rem;
  border-top: 2px solid var(--color-border);
}

.applicants-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  flex-wrap: wrap;
  margin-bottom: 1rem;
}

.ranking-note {
  font-size: 0.82rem;
  opacity: 0.7;
  margin-bottom: 0.75rem;
}

.ranking-list {
  margin-bottom: 2rem;
}

.candidate-card {
  display: flex;
  gap: 0.9rem;
  padding: 1rem;
  border: 1px solid var(--color-border);
  border-radius: 10px;
  background-color: var(--color-background);
  margin-bottom: 0.75rem;
}

.rank-badge {
  flex-shrink: 0;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background-color: var(--color-primary);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 0.85rem;
}

.candidate-body {
  flex: 1;
}

.candidate-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.75rem;
}

.candidate-top h4 {
  font-size: 1rem;
}

.candidate-headline {
  font-size: 0.82rem;
  opacity: 0.7;
}

.score-bar {
  position: relative;
  height: 10px;
  border-radius: 999px;
  background-color: var(--color-border);
  margin: 0.6rem 0 0.4rem;
  overflow: hidden;
}

.score-fill {
  height: 100%;
  border-radius: 999px;
}

.score-fill.high { background-color: #28a745; }
.score-fill.mid { background-color: #f0ad4e; }
.score-fill.low { background-color: #dc3545; }

.score-label {
  position: absolute;
  right: 0.5rem;
  top: -1.35rem;
  font-size: 0.75rem;
  font-weight: 600;
  opacity: 0.8;
}

.score-unavailable {
  font-size: 0.82rem;
  font-style: italic;
  opacity: 0.75;
  margin: 0.4rem 0;
}

.candidate-skills {
  font-size: 0.82rem;
  opacity: 0.85;
}

.matched-label { color: #1e7e34; font-weight: 600; }
.missing-label { color: #a71d2a; font-weight: 600; }

.applicants-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.applicant-card {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  padding: 1rem;
  border: 1px solid var(--color-border);
  border-radius: 10px;
  background-color: var(--color-card-bg);
}

.applicant-info h4 {
  font-size: 1rem;
  margin-bottom: 0.15rem;
}

.applicant-headline,
.applicant-email,
.applicant-date {
  font-size: 0.82rem;
  opacity: 0.72;
}

.applicant-note {
  font-size: 0.85rem;
  font-style: italic;
  opacity: 0.85;
  margin-top: 0.35rem;
}

.applicant-status {
  min-width: 150px;
}

.status-select {
  font-size: 0.85rem;
  padding: 0.45rem 0.6rem;
}

.back-to-requests {
  margin-top: 2rem;
  text-align: center;
}

.readonly-summary {
  padding: 1.25rem;
  border: 1px solid var(--color-border);
  border-radius: 10px;
  background-color: var(--color-background);
  margin-bottom: 1.5rem;
  line-height: 1.65;
}

.summary-meta,
.summary-salary {
  font-size: 0.88rem;
  opacity: 0.8;
  margin-top: 0.35rem;
}

.skills-readonly {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin-top: 0.75rem;
}

.requirements-readonly {
  margin-top: 1rem;
}

.requirements-readonly ul {
  padding-left: 1.2rem;
  font-size: 0.9rem;
}

.status-control {
  margin-top: 1.25rem;
  max-width: 240px;
}

.readonly-note {
  margin-bottom: 1rem;
}

.error-box.ok {
  background-color: rgba(40, 167, 69, 0.12);
  border-color: rgba(40, 167, 69, 0.4);
  border-left-color: #28a745;
  color: #1e7e34;
}
</style>
