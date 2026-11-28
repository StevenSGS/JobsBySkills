<template>
  <div class="not-found-view container">
    <BaseCard class="not-found-card">
      <p class="not-found-code">404</p>
      <h1>No encontramos esta página</h1>
      <p class="not-found-text">
        La dirección que abriste no existe o cambió de lugar.
      </p>
      <div class="not-found-actions">
        <router-link to="/">
          <BaseButton type="primary">Ir al inicio</BaseButton>
        </router-link>
        <router-link to="/jobs">
          <BaseButton type="secondary">Ver empleos</BaseButton>
        </router-link>
      </div>
    </BaseCard>
  </div>
</template>

<script>
import BaseCard from '../components/BaseCard.vue';
import BaseButton from '../components/BaseButton.vue';

export default {
  name: 'NotFoundView',
  components: { BaseCard, BaseButton },
};
</script>

<style scoped>
.not-found-view {
  display: flex;
  justify-content: center;
  padding: 3rem 0;
}

.not-found-card {
  max-width: 480px;
  width: 100%;
  padding: 2.5rem 2rem;
  text-align: center;
}

.not-found-code {
  font-size: 3.5rem;
  font-weight: 700;
  line-height: 1;
  color: var(--color-primary);
  margin-bottom: 0.75rem;
}

.not-found-card h1 {
  font-size: 1.6rem;
  margin-bottom: 0.75rem;
}

.not-found-text {
  opacity: 0.8;
  margin-bottom: 1.75rem;
}

.not-found-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  justify-content: center;
}
</style>
