<template>
  <div class="login-view container">
    <BaseCard class="login-card">
      <h2>Iniciar sesión</h2>

      <div v-if="errorMessage" class="error-box">{{ errorMessage }}</div>

      <form @submit.prevent="handleLogin" class="form-stack">
        <InputField
          id="email"
          label="Correo electrónico"
          type="email"
          autocomplete="email"
          v-model="email"
          placeholder="tu@correo.com"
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
        ¿No tienes cuenta? <router-link to="/signup">Regístrate aquí</router-link>
      </p>
      <p class="alt-action small">
        ¿Eres una empresa? <router-link to="/company/login">Acceso de empresa</router-link>
      </p>
    </BaseCard>
  </div>
</template>

<script>
import InputField from '../components/InputField.vue';
import BaseButton from '../components/BaseButton.vue';
import BaseCard from '../components/BaseCard.vue';
import authStore from '../store/authStore';
import client from '../api/client';

export default {
  name: 'LoginView',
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
        const data = await client.post('/auth/login', { email: this.email, password: this.password }, { auth: false });
        authStore.methods.login({ token: data.token, role: 'user', user: data.user });
        const next = this.$route.query.next;
        this.$router.push(typeof next === 'string' ? next : '/jobs');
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
.login-view {
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 2rem 0;
}

.login-card {
  max-width: 400px;
  width: 100%;
  padding: 2rem;
}

.login-card h2 {
  font-size: 1.75rem;
  margin-bottom: 1.5rem;
  text-align: center;
}

.alt-action {
  text-align: center;
  margin-top: 1.25rem;
  font-size: 0.95rem;
}

.alt-action.small {
  margin-top: 0.5rem;
  font-size: 0.85rem;
  opacity: 0.8;
}
</style>
