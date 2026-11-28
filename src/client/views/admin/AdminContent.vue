<template>
  <div class="admin-users-view">
    <div class="header-actions">
      <h2 class="section-heading">Blog</h2>
      <BaseButton type="primary" @click="toggleForm">{{ showForm ? 'Cancelar' : 'Nuevo post' }}</BaseButton>
    </div>

    <div v-if="message" class="error-box" :class="{ ok: !messageError }">{{ message }}</div>

    <BaseCard v-if="showForm" class="create-card">
      <form @submit.prevent="createPost" class="form-stack">
        <InputField id="postTitle" label="Título" type="text" v-model="draft.title" required />
        <InputField id="postExcerpt" label="Extracto" type="text" v-model="draft.excerpt" />
        <div>
          <label class="field-label" for="postContent">Contenido</label>
          <textarea id="postContent" v-model="draft.content" class="text-field" rows="6"></textarea>
        </div>
        <BaseButton type="primary" native-type="submit" :disabled="saving">{{ saving ? 'publicando...' : 'Publicar' }}</BaseButton>
      </form>
    </BaseCard>

    <LoadState :loading="loading" :error="error" loading-text="cargando artículos..." retry @retry="load" />

    <table v-if="!loading && !error" class="data-table">
      <thead>
        <tr>
          <th>ID</th>
          <th>Título</th>
          <th>Autor</th>
          <th>Publicado</th>
          <th></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="post in posts" :key="post.post_id">
          <td>{{ post.post_id }}</td>
          <td>{{ post.title }}</td>
          <td>{{ `${post.first_name || ''} ${post.last_name || ''}`.trim() || 'Anónimo' }}</td>
          <td>{{ formatDate(post.published_at) }}</td>
          <td>
            <router-link :to="{ name: 'BlogPost', params: { slug: post.slug } }">ver</router-link>
          </td>
        </tr>
      </tbody>
    </table>

    <p v-if="!loading && !error && !posts.length" class="empty-state">Todavía no hay artículos.</p>

    <section class="reviews-section">
      <h2 class="section-heading">Reseñas de la demo</h2>
      <p v-if="reviewsError" class="error-box">{{ reviewsError }}</p>
      <div v-if="reviews.length" class="reviews-list">
        <div v-for="review in reviews" :key="review.review_id" class="review-item">
          <div class="review-head">
            <strong>{{ review.reviewer_name }}</strong>
            <span class="review-rating">{{ '★'.repeat(review.rating) }}</span>
          </div>
          <p class="review-role">{{ review.reviewer_role }} · {{ review.company_name }}</p>
          <p class="review-comment">{{ review.comment }}</p>
        </div>
      </div>
      <p v-else-if="!reviewsError" class="empty-state">Sin reseñas todavía.</p>
    </section>
  </div>
</template>

<script>
import BaseCard from '../../components/BaseCard.vue';
import BaseButton from '../../components/BaseButton.vue';
import InputField from '../../components/InputField.vue';
import LoadState from '../../components/LoadState.vue';
import client from '../../api/client';
import { formatDate } from '../../utils/format';

export default {
  name: 'AdminContent',
  components: { BaseCard, BaseButton, InputField, LoadState },
  data() {
    return {
      posts: [],
      reviews: [],
      reviewsError: '',
      showForm: false,
      draft: { title: '', excerpt: '', content: '' },
      loading: true,
      error: '',
      saving: false,
      message: '',
      messageError: false,
    };
  },
  mounted() {
    this.load();
    this.loadReviews();
  },
  methods: {
    formatDate,
    toggleForm() {
      this.showForm = !this.showForm;
      if (!this.showForm) this.draft = { title: '', excerpt: '', content: '' };
    },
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
    async loadReviews() {
      this.reviewsError = '';
      try {
        const data = await client.get('/admin/reviews', { auth: false });
        this.reviews = data.reviews || [];
      } catch (err) {
        this.reviewsError = err.message;
      }
    },
    async createPost() {
      if (this.saving) return;
      this.saving = true;
      this.message = '';
      try {
        await client.post('/blog', {
          title: this.draft.title,
          excerpt: this.draft.excerpt || undefined,
          content: this.draft.content || undefined,
        }, { auth: false });
        this.messageError = false;
        this.message = 'Post publicado.';
        this.showForm = false;
        this.draft = { title: '', excerpt: '', content: '' };
        await this.load();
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
.admin-users-view {
  background-color: var(--color-card-bg);
  padding: 1.5rem;
  border-radius: 8px;
  border: 1px solid var(--color-border);
}

.header-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  flex-wrap: wrap;
  margin-bottom: 1.25rem;
}

.create-card {
  margin-bottom: 1.5rem;
}

.data-table {
  width: 100%;
  border-collapse: collapse;
}

.data-table th,
.data-table td {
  padding: 0.8rem;
  text-align: left;
  border-bottom: 1px solid var(--color-border);
  font-size: 0.9rem;
}

.data-table th {
  font-weight: 600;
  background-color: var(--color-background);
}

.reviews-section {
  margin-top: 2.5rem;
  padding-top: 1.5rem;
  border-top: 1px solid var(--color-border);
}

.reviews-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.review-item {
  padding: 0.9rem 1rem;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  background-color: var(--color-background);
}

.review-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
}

.review-rating {
  color: #f0ad4e;
  letter-spacing: 0.1em;
}

.review-role {
  font-size: 0.8rem;
  opacity: 0.65;
  margin-bottom: 0.35rem;
}

.review-comment {
  font-size: 0.9rem;
}

.error-box.ok {
  background-color: rgba(40, 167, 69, 0.12);
  border-color: rgba(40, 167, 69, 0.4);
  border-left-color: #28a745;
  color: #1e7e34;
}
</style>
