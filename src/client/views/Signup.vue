<template>
  <div class="signup-view container">
    <BaseCard class="signup-card">
      <h2>Crear cuenta</h2>

      <div v-if="error" class="error-box">{{ error }}</div>

      <form @submit.prevent="handleSignup" class="form-stack">
        <InputField
          id="firstName"
          label="Nombre"
          type="text"
          v-model="firstName"
          placeholder="Tu nombre"
          required
        />
        <InputField
          id="lastName"
          label="Apellidos"
          type="text"
          v-model="lastName"
          placeholder="Tus apellidos"
          required
        />
        <InputField
          id="email"
          label="Correo electrónico"
          type="email"
          autocomplete="email"
          v-model="email"
          placeholder="tu@ejemplo.com"
          required
        />
        <InputField
          id="password"
          label="Contraseña (mínimo 8 caracteres)"
          type="password"
          autocomplete="new-password"
          v-model="password"
          placeholder="********"
          required
        />
        <InputField
          id="confirmPassword"
          label="Confirmar contraseña"
          type="password"
          autocomplete="new-password"
          v-model="confirmPassword"
          placeholder="********"
          required
        />
        <BaseButton type="primary" native-type="submit" :disabled="loading">{{ loading ? 'creando...' : 'Registrarse' }}</BaseButton>
      </form>
      <p class="alt-action">
        ¿Ya tienes cuenta? <router-link to="/login">Inicia sesión</router-link>
      </p>
      <p class="alt-action small">
        ¿Eres una empresa? <router-link to="/company/signup">Registra tu empresa</router-link>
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
  name: 'SignupView',
  components: {
    InputField,
    BaseButton,
    BaseCard,
  },
  data() {
    return {
      firstName: '',
      lastName: '',
      email: '',
      password: '',
      confirmPassword: '',
      error: '',
      loading: false,
    };
  },
  methods: {
    async handleSignup() {
      if (this.loading) return;
      if (this.password !== this.confirmPassword) {
        this.error = 'Las contraseñas no coinciden.';
        return;
      }
      if (this.password.length < 8) {
        this.error = 'La contraseña debe tener al menos 8 caracteres.';
        return;
      }

      this.loading = true;
      this.error = '';
      try {
        const data = await client.post('/auth/register', {
          firstName: this.firstName.trim(),
          lastName: this.lastName.trim(),
          email: this.email.trim(),
          password: this.password,
        }, { auth: false });

        authStore.methods.login({ token: data.token, role: 'user', user: data.user });
        this.$router.push('/profile/edit');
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
.signup-view {
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 2rem 0;
}

.signup-card {
  max-width: 420px;
  width: 100%;
  padding: 2rem;
}

.signup-card h2 {
  font-size: 1.75rem;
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
