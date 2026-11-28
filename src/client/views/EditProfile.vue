<template>
  <div class="edit-profile-view container">
    <LoadState :loading="loading" :error="error" loading-text="cargando tu perfil..." retry @retry="load" />

    <BaseCard v-if="!loading && !error" class="edit-profile-card">
      <h1 class="page-title">Editar perfil</h1>

      <div v-if="saveMessage" class="error-box" :class="{ ok: !saveError }">{{ saveMessage }}</div>

      <form @submit.prevent="saveProfile" class="form-stack profile-form">
        <h2 class="section-heading">Datos personales</h2>
        <InputField id="firstName" label="Nombre" type="text" v-model="form.firstName" required />
        <InputField id="lastName" label="Apellidos" type="text" v-model="form.lastName" required />
        <InputField id="headline" label="Titular profesional" type="text" v-model="form.headline"
          placeholder="Frontend engineer, design systems" />
        <div>
          <label class="field-label" for="bio">Presentación</label>
          <textarea id="bio" v-model="form.bio" class="text-field" rows="4"
            placeholder="Una o dos frases sobre lo que haces."></textarea>
        </div>
        <div class="form-actions">
          <BaseButton type="primary" native-type="submit" :disabled="saving">{{ saving ? 'guardando...' : 'Guardar datos' }}</BaseButton>
        </div>
      </form>

      <section class="skills-section">
        <h2 class="section-heading">Habilidades</h2>
        <p class="skills-help">
          Marca tus habilidades y ajusta el nivel (1 = básico, 5 = experto). El análisis de encaje usa este nivel.
        </p>
        <div class="skills-grid">
          <div v-for="skill in allSkills" :key="skill.skill_id" class="skill-row"
            :class="{ selected: isSelected(skill.skill_id) }">
            <label class="skill-name">
              <input type="checkbox" :checked="isSelected(skill.skill_id)"
                @change="toggleSkill(skill.skill_id)" />
              {{ skill.name }}
            </label>
            <div v-if="isSelected(skill.skill_id)" class="level-control">
              <input
                type="range"
                min="1"
                max="5"
                :value="levelOf(skill.skill_id)"
                @input="setLevel(skill.skill_id, $event.target.value)"
                :aria-label="`Nivel de ${skill.name}`"
              />
              <span class="level-value">{{ levelOf(skill.skill_id) }}/5</span>
            </div>
          </div>
        </div>
        <div class="form-actions">
          <BaseButton type="secondary" :disabled="savingSkills" @click="saveSkills">
            {{ savingSkills ? 'guardando...' : 'Guardar habilidades' }}
          </BaseButton>
        </div>
      </section>

      <div class="back-to-profile">
        <router-link to="/profile">
          <BaseButton type="text">Volver al perfil</BaseButton>
        </router-link>
      </div>
    </BaseCard>
  </div>
</template>

<script>
import InputField from '../components/InputField.vue';
import BaseButton from '../components/BaseButton.vue';
import BaseCard from '../components/BaseCard.vue';
import LoadState from '../components/LoadState.vue';
import client from '../api/client';
import authStore from '../store/authStore';

export default {
  name: 'EditProfileView',
  components: {
    InputField,
    BaseButton,
    BaseCard,
    LoadState,
  },
  data() {
    return {
      form: { firstName: '', lastName: '', headline: '', bio: '' },
      allSkills: [],
      selected: {},
      loading: true,
      error: '',
      saving: false,
      savingSkills: false,
      saveMessage: '',
      saveError: false,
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
        const [profile, skills] = await Promise.all([
          client.get('/users/me/profile'),
          client.get('/skills', { auth: false }),
        ]);
        const user = profile.user;
        this.form = {
          firstName: user.first_name || '',
          lastName: user.last_name || '',
          headline: user.headline || '',
          bio: user.bio || '',
        };
        this.allSkills = skills.skills || [];
        const selected = {};
        for (const skill of profile.skills || []) selected[skill.skill_id] = skill.level;
        this.selected = selected;
      } catch (err) {
        this.error = err.message;
      } finally {
        this.loading = false;
      }
    },
    isSelected(skillId) {
      return Object.prototype.hasOwnProperty.call(this.selected, skillId);
    },
    levelOf(skillId) {
      return this.selected[skillId] || 3;
    },
    toggleSkill(skillId) {
      if (this.isSelected(skillId)) {
        const next = { ...this.selected };
        delete next[skillId];
        this.selected = next;
      } else {
        this.selected = { ...this.selected, [skillId]: 3 };
      }
    },
    setLevel(skillId, value) {
      this.selected = { ...this.selected, [skillId]: Number(value) };
    },
    async saveProfile() {
      if (this.saving) return;
      this.saving = true;
      this.saveMessage = '';
      try {
        const data = await client.patch('/users/me/profile', this.form);
        this.saveError = false;
        this.saveMessage = 'Datos guardados.';
        authStore.methods.updateUserSession(data.user);
      } catch (err) {
        this.saveError = true;
        this.saveMessage = err.message;
      } finally {
        this.saving = false;
      }
    },
    async saveSkills() {
      if (this.savingSkills) return;
      this.savingSkills = true;
      this.saveMessage = '';
      try {
        const skills = Object.entries(this.selected).map(([skillId, level]) => ({
          skillId: Number(skillId),
          level: Number(level),
        }));
        const data = await client.put('/users/me/skills', { skills });
        const next = {};
        for (const skill of data.skills || []) next[skill.skill_id] = skill.level;
        this.selected = next;
        this.saveError = false;
        this.saveMessage = 'Habilidades guardadas.';
      } catch (err) {
        this.saveError = true;
        this.saveMessage = err.message;
      } finally {
        this.savingSkills = false;
      }
    },
  },
};
</script>

<style scoped>
.edit-profile-view {
  max-width: 720px;
  margin: 0 auto;
}

.edit-profile-card {
  padding: 2rem;
}

.profile-form {
  padding-bottom: 1.5rem;
  border-bottom: 1px solid var(--color-border);
}

.form-actions {
  display: flex;
  justify-content: flex-start;
  margin-top: 1rem;
}

.skills-section {
  padding: 1.5rem 0;
}

.skills-help {
  font-size: 0.88rem;
  opacity: 0.75;
  margin-bottom: 1rem;
}

.skills-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 0.5rem;
}

.skill-row {
  padding: 0.5rem 0.75rem;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  background-color: var(--color-background);
}

.skill-row.selected {
  border-color: var(--color-primary);
}

.skill-name {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.9rem;
  cursor: pointer;
}

.level-control {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-top: 0.4rem;
}

.level-control input[type="range"] {
  flex: 1;
  accent-color: var(--color-primary);
}

.level-value {
  font-size: 0.75rem;
  opacity: 0.7;
  min-width: 30px;
  text-align: right;
}

.error-box.ok {
  background-color: rgba(40, 167, 69, 0.12);
  border-color: rgba(40, 167, 69, 0.4);
  border-left-color: #28a745;
  color: #1e7e34;
}

.back-to-profile {
  text-align: center;
  margin-top: 1.5rem;
}
</style>
