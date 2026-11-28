<template>
  <div class="company-auth-view container">
    <BaseCard class="auth-card">
      <h2>Registrar empresa</h2>

      <div v-if="error" class="error-box">{{ error }}</div>

      <form @submit.prevent="handleSignup" class="form-stack">
        <InputField
          id="companyName"
          label="Nombre de la empresa"
          type="text"
          v-model="companyName"
          placeholder="Tu Empresa S.A."
          required
        />
        <InputField
          id="email"
          label="Correo de contacto"
          type="email"
          autocomplete="email"
          v-model="email"
          placeholder="contacto@tuempresa.com"
          required
        />
        <div class="two-columns">
          <InputField id="location" label="Ubicación" type="text" v-model="location" placeholder="San José" />
          <InputField id="industry" label="Sector" type="text" v-model="industry" placeholder="Tecnología" />
        </div>
        <InputField
          id="password"
          label="Contraseña (mínimo 8 caracteres)"
          type="password"
          autocomplete="new-password"
          v-model="password"
          placeholder="********"
          required
        />
        <BaseButton type="primary" native-type="submit" :disabled="loading">{{ loading ? 'creando...' : 'Crear cuenta' }}</BaseButton>
      </form>

      <p class="alt-action">
        ¿Ya tienes cuenta? <router-link to="/company/login">Inicia sesión</router-link>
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
  name: 'CompanySignupView',
  components: {
    InputField,
    BaseButton,
    BaseCard,
  },
  data() {
    return {
      companyName: '',
      email: '',
      password: '',
      location: '',
      industry: '',
      error: '',
      loading: false,
    };
  },
  methods: {
    async handleSignup() {
      if (this.loading) return;
      if (this.password.length < 8) {
        this.error = 'La contraseña debe tener al menos 8 caracteres.';
        return;
      }

      this.loading = true;
      this.error = '';
      try {
        const data = await client.post('/auth/company/register', {
          companyName: this.companyName.trim(),
          email: this.email.trim(),
          password: this.password,
          location: this.location.trim() || undefined,
          industry: this.industry.trim() || undefined,
        }, { auth: false });

        authStore.methods.login({ token: data.token, role: 'company', user: data.company });
        this.$router.push('/company/requests');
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
.company-auth-view {
  display: flex;
  justify-content: center;
  padding: 2rem 0;
}

.auth-card {
  max-width: 440px;
  width: 100%;
  padding: 2rem;
}

.auth-card h2 {
  font-size: 1.6rem;
  margin-bottom: 1.5rem;
  text-align: center;
}

.two-columns {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
}

.alt-action {
  text-align: center;
  margin-top: 1.25rem;
  font-size: 0.92rem;
}
</style>
