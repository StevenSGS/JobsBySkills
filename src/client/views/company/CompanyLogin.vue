<template>
  <div class="company-auth-view container">
    <BaseCard class="auth-card">
      <h2>Acceso de empresa</h2>

      <div v-if="errorMessage" class="error-box">{{ errorMessage }}</div>

      <form @submit.prevent="handleLogin" class="form-stack">
        <InputField
          id="email"
          label="Correo de la empresa"
          type="email"
          autocomplete="email"
          v-model="email"
          placeholder="empresa@correo.com"
          required
        />
        <InputField
          id="password"
          label="Contraseña"
          type="password"
          autocomplete="current-password"
          v-model="password"
          placeholder="********"
          required
        />
        <BaseButton type="primary" native-type="submit" :disabled="loading">{{ loading ? 'entrando...' : 'Iniciar sesión' }}</BaseButton>
      </form>

      <p class="alt-action">
        ¿No tienes cuenta? <router-link to="/company/signup">Registra tu empresa</router-link>
      </p>
      <p class="alt-action small">
        ¿Buscas empleo? <router-link to="/login">Acceso de candidato</router-link>
      </p>
    </BaseCard>
  </div>
</template>

<script>
import InputField from '../../components/InputField.vue';
import BaseButton from '../../components/BaseButton.vue';
import BaseCard from '../../components/BaseCard.vue';
import authStore from '../../store/authStore';
import client from '../../api/client';

export default {
  name: 'CompanyLoginView',
  components: {
    InputField,
    BaseButton,
    BaseCard,
  },
  data() {
    return {
      email: '',
      password: '',
      errorMessage: '',
      loading: false,
    };
  },
  methods: {
    async handleLogin() {
      if (this.loading) return;
      this.errorMessage = '';
      if (!this.email || !this.password) {
        this.errorMessage = 'Completa todos los campos.';
        return;
      }

      this.loading = true;
      try {
        const data = await client.post('/auth/company/login', { email: this.email, password: this.password }, { auth: false });
        authStore.methods.login({ token: data.token, role: 'company', user: data.company });
        this.$router.push('/company/requests');
      } catch (err) {
        this.errorMessage = err.message;
      } finally {
        this.loading = false;
      }
    },
  },
};
</script>

<style scoped>
.company-auth-view {
  display: flex;
  justify-content: center;
  padding: 2rem 0;
}

.auth-card {
  max-width: 400px;
  width: 100%;
  padding: 2rem;
}

.auth-card h2 {
  font-size: 1.6rem;
  margin-bottom: 1.5rem;
  text-align: center;
}

.alt-action {
  text-align: center;
  margin-top: 1.25rem;
  font-size: 0.92rem;
}

.alt-action.small {
  margin-top: 0.5rem;
  font-size: 0.85rem;
  opacity: 0.8;
}
</style>
