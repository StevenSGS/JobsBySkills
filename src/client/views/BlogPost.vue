<template>
  <div class="blog-post-view container">
    <LoadState :loading="loading" :error="error" loading-text="cargando el artículo..." retry @retry="load" />

    <BaseCard v-if="!loading && post">
      <div class="post-header">
        <h1>{{ post.title }}</h1>
        <p class="post-meta">
          Por {{ `${post.first_name || ''} ${post.last_name || ''}`.trim() || 'Anónimo' }}
          · {{ formatDate(post.published_at) }}
        </p>
      </div>
      <div class="post-body">{{ post.content || post.excerpt || 'Este artículo todavía no tiene contenido.' }}</div>
      <div class="back-to-blog">
        <router-link to="/blog">
          <BaseButton type="text">&larr; Volver al blog</BaseButton>
        </router-link>
      </div>
    </BaseCard>
  </div>
</template>

<script>
import BaseCard from '../components/BaseCard.vue';
import BaseButton from '../components/BaseButton.vue';
import LoadState from '../components/LoadState.vue';
import client from '../api/client';
import { formatDate } from '../utils/format';

export default {
  name: 'BlogPostView',
  components: {
    BaseCard,
    BaseButton,
    LoadState,
  },
  data() {
    return {
      post: null,
      loading: true,
      error: '',
    };
  },
  mounted() {
    this.load();
  },
  watch: {
    '$route.params.slug'() {
      this.load();
    },
  },
  methods: {
    formatDate,
    async load() {
      this.loading = true;
      this.error = '';
      try {
        const data = await client.get(`/blog/${encodeURIComponent(this.$route.params.slug)}`, { auth: false });
        this.post = data.post;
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
.blog-post-view {
  max-width: 780px;
  margin: 1rem auto;
}

.post-header {
  text-align: center;
  margin-bottom: 2rem;
  padding-bottom: 1.25rem;
  border-bottom: 1px solid var(--color-border);
}

.post-header h1 {
  font-size: 2.1rem;
  margin-bottom: 0.4rem;
}

.post-meta {
  font-size: 0.9rem;
  opacity: 0.75;
}

.post-body {
  line-height: 1.8;
  font-size: 1.05rem;
  white-space: pre-wrap;
}

.back-to-blog {
  margin-top: 2rem;
  text-align: center;
}
</style>
