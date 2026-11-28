<template>
  <div class="blog-view container">
    <div class="page-header">
      <h1>Nuestro blog</h1>
      <p>Notas sobre contratación por habilidades y análisis de compatibilidad.</p>
    </div>

    <LoadState :loading="loading" :error="error" loading-text="cargando artículos..." retry @retry="load" />

    <div v-if="!loading && !error" class="blog-posts-grid">
      <BaseCard v-for="post in posts" :key="post.post_id" class="post-card">
        <router-link :to="{ name: 'BlogPost', params: { slug: post.slug } }" class="post-title-link">
          <h2>{{ post.title }}</h2>
        </router-link>
        <p class="post-meta">
          Por {{ `${post.first_name || ''} ${post.last_name || ''}`.trim() || 'Anónimo' }}
          · {{ formatDate(post.published_at) }}
        </p>
        <p class="post-excerpt">{{ post.excerpt }}</p>
        <router-link :to="{ name: 'BlogPost', params: { slug: post.slug } }">
          <BaseButton type="text">Leer más →</BaseButton>
        </router-link>
      </BaseCard>
    </div>
    <p v-if="!loading && !error && !posts.length" class="empty-state">
      Todavía no hay artículos publicados.
    </p>
  </div>
</template>

<script>
import BaseCard from '../components/BaseCard.vue';
import BaseButton from '../components/BaseButton.vue';
import LoadState from '../components/LoadState.vue';
import client from '../api/client';
import { formatDate } from '../utils/format';

export default {
  name: 'BlogView',
  components: {
    BaseCard,
    BaseButton,
    LoadState,
  },
  data() {
    return {
      posts: [],
      loading: true,
      error: '',
    };
  },
  mounted() {
    this.load();
  },
  methods: {
    formatDate,
    async load() {
      this.loading = true;
      this.error = '';
      try {
        const data = await client.get('/blog', { auth: false });
        this.posts = data.posts || [];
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
.blog-view {
  padding-top: 1rem;
  padding-bottom: 3rem;
}

.blog-posts-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 1.5rem;
}

.post-card {
  display: flex;
  flex-direction: column;
}

.post-title-link {
  text-decoration: none;
}

.post-content h2,
.post-card h2 {
  font-size: 1.3rem;
  margin-bottom: 0.4rem;
  color: var(--color-primary);
}

.post-title-link:hover h2 {
  color: var(--color-primary-hover);
}

.post-meta {
  font-size: 0.85rem;
  opacity: 0.7;
  margin-bottom: 0.75rem;
}

.post-excerpt {
  flex-grow: 1;
  margin-bottom: 1rem;
  line-height: 1.6;
}
</style>
