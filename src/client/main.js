import { createApp } from 'vue';
import App from './App.vue';
import router from './router';
import './assets/style.css';
import authStore from './store/authStore';
import aiStore from './store/aiStore';

authStore.methods.initializeStore();
aiStore.methods.load();

const app = createApp(App);

app.use(router);

app.mount('#app');
