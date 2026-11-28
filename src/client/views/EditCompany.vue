<template>
  <div class="edit-company-view container">
    <LoadState :loading="loading" :error="error" loading-text="cargando el perfil de la empresa..." retry @retry="load" />

    <BaseCard v-if="!loading && !error" class="edit-card">
      <h1 class="page-title">Editar perfil de empresa</h1>

      <div v-if="message" class="error-box" :class="{ ok: !messageError }">{{ message }}</div>

      <form @submit.prevent="save" class="form-stack">
        <InputField id="name" label="Nombre de la empresa" type="text" v-model="form.name" required />
        <div class="grid-2">
          <InputField id="location" label="Ubicación" type="text" v-model="form.location" />
          <InputField id="industry" label="Sector" type="text" v-model="form.industry" />
          <InputField id="companySize" label="Tamaño (empleados)" type="text" v-model="form.companySize" />
          <InputField id="website" label="Sitio web" type="url" v-model="form.website" placeholder="https://" />
        </div>
        <div>
          <label class="field-label" for="description">Descripción</label>
          <textarea id="description" v-model="form.description" class="text-field" rows="5"></textarea>
        </div>

        <div>
          <label class="field-label">Valores</label>
          <div class="values-list">
            <div v-for="(value, index) in values" :key="index" class="value-row">
              <input v-model="values[index]" class="text-field" type="text" />
              <button type="button" class="remove-value" @click="values.splice(index, 1)">×</button>
            </div>
            <button type="button" class="add-value" @click="values.push('')">+ Añadir valor</button>
          </div>
        </div>

        <div class="form-actions">
          <BaseButton type="primary" native-type="submit" :disabled="saving">{{ saving ? 'guardando...' : 'Guardar cambios' }}</BaseButton>
          <router-link :to="`/company/profile/${companyId}`">
            <BaseButton type="secondary">Ver perfil</BaseButton>
          </router-link>
        </div>
      </form>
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
  name: 'EditCompanyView',
  components: {
    InputField,
    BaseButton,
    BaseCard,
    LoadState,
  },
  data() {
    return {
      form: {
        name: '',
        location: '',
        industry: '',
        companySize: '',
        website: '',
        description: '',
      },
      values: [],
      loading: true,
      error: '',
      saving: false,
      message: '',
      messageError: false,
    };
  },
  computed: {
    companyId() {
      return authStore.state.userData?.id;
    },
  },
  mounted() {
    this.load();
  },
  methods: {
    async load() {
      this.loading = true;
      this.error = '';
      try {
        const data = await client.get('/companies/me/profile');
        const company = data.company;
        this.form = {
          name: company.name || '',
          location: company.location || '',
          industry: company.industry || '',
          companySize: company.company_size || '',
          website: company.website || '',
          description: company.description || '',
        };
        this.values = (data.values || []).map((value) => value.value_text);
      } catch (err) {
        this.error = err.message;
      } finally {
        this.loading = false;
      }
    },
    async save() {
      if (this.saving) return;
      this.saving = true;
      this.message = '';
      try {
        const payload = {
          ...this.form,
          values: this.values.map((value) => value.trim()).filter(Boolean),
        };
        const data = await client.patch('/companies/me/profile', payload);
        this.messageError = false;
        this.message = 'Perfil actualizado.';
        authStore.methods.updateUserSession({ name: data.company.name });
      } catch (err) {
        this.messageError = true;
        this.message = err.message;
      } finally {
        this.saving = false;
      }
    },
  },
};
</script>

<style scoped>
.edit-company-view {
  max-width: 720px;
  margin: 0 auto;
}

.edit-card {
  padding: 2rem;
}

.grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
}

.values-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.value-row {
  display: flex;
  gap: 0.5rem;
  align-items: center;
}

.remove-value {
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  border-radius: 6px;
  border: 1px solid var(--color-border);
  background: transparent;
  color: var(--color-text);
  cursor: pointer;
  font-size: 1.1rem;
  line-height: 1;
}

.add-value {
  align-self: flex-start;
  margin-top: 0.35rem;
  background: none;
  border: 1px dashed var(--color-border);
  border-radius: 6px;
  padding: 0.4rem 0.8rem;
  color: var(--color-primary);
  cursor: pointer;
  font-size: 0.85rem;
}

.form-actions {
  display: flex;
  gap: 0.75rem;
  margin-top: 1rem;
}

.error-box.ok {
  background-color: rgba(40, 167, 69, 0.12);
  border-color: rgba(40, 167, 69, 0.4);
  border-left-color: #28a745;
  color: #1e7e34;
}
</style>
