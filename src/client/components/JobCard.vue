<template>
  <BaseCard class="job-card">
    <router-link :to="cardLink">
      <div class="job-card-head">
        <h3>{{ job.title }}</h3>
        <span v-if="job.status && job.status !== 'open'" class="status-tag" :class="job.status">
          {{ statusLabel(job.status) }}
        </span>
      </div>
      <p class="company-name">{{ job.company_name }}</p>
      <p class="job-meta">
        <span v-if="job.location">{{ job.location }}</span>
        <span v-if="job.modality">· {{ modalityLabel(job.modality) }}</span>
        <span v-if="job.seniority">· {{ seniorityLabel(job.seniority) }}</span>
      </p>
      <p v-if="salary" class="job-salary">{{ salary }}</p>
      <div v-if="job.skills && job.skills.length" class="job-skills">
        <span v-for="skill in job.skills" :key="skill" class="skill-tag">{{ skill }}</span>
      </div>
    </router-link>
  </BaseCard>
</template>

<script>
import BaseCard from './BaseCard.vue';
import { statusLabel, modalityLabel, seniorityLabel, formatSalary } from '../utils/format';

export default {
  name: 'JobCard',
  components: {
    BaseCard,
  },
  props: {
    job: {
      type: Object,
      required: true,
    },
    customLink: {
      type: [String, Object],
      default: null,
    },
  },
  computed: {
    cardLink() {
      if (this.customLink) return this.customLink;
      return { name: 'JobDetails', params: { id: this.job.job_id } };
    },
    salary() {
      return formatSalary(this.job.salary_min, this.job.salary_max, this.job.currency);
    },
  },
  methods: { statusLabel, modalityLabel, seniorityLabel },
};
</script>

<style scoped>
.job-card {
  cursor: pointer;
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.job-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 6px 16px var(--color-card-shadow);
}

.job-card a {
  display: block;
  color: inherit;
  text-decoration: none;
}

.job-card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.5rem;
}

.job-card h3 {
  font-size: 1.15rem;
  margin-bottom: 0.4rem;
  color: var(--color-primary);
}

.job-card .company-name {
  font-weight: 500;
  margin-bottom: 0.25rem;
}

.job-card .job-meta {
  font-size: 0.85rem;
  color: var(--color-text);
  opacity: 0.75;
  margin-bottom: 0.25rem;
}

.job-card .job-salary {
  font-size: 0.85rem;
  font-weight: 600;
  margin-bottom: 0.75rem;
}

.job-skills {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.skill-tag {
  background-color: var(--color-border);
  color: var(--color-text);
  padding: 0.2rem 0.6rem;
  border-radius: 5px;
  font-size: 0.78rem;
}
</style>
