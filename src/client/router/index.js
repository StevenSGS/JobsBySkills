import { createRouter, createWebHistory } from 'vue-router';
import Home from '../views/Home.vue';
import Signup from '../views/Signup.vue';
import Login from '../views/Login.vue';
import Jobs from '../views/Jobs.vue';
import JobDetails from '../views/JobDetails.vue';
import Profile from '../views/Profile.vue';
import MyApplications from '../views/MyApplications.vue';
import EditProfile from '../views/EditProfile.vue';
import CompanyProfile from '../views/company/CompanyProfile.vue';
import AboutUs from '../views/AboutUs.vue';
import Companies from '../views/Companies.vue';
import Blog from '../views/Blog.vue';
import BlogPost from '../views/BlogPost.vue';
import CompanyLogin from '../views/company/CompanyLogin.vue';
import CompanySignup from '../views/company/CompanySignup.vue';
import NotFound from '../views/NotFound.vue';

import Clients from '../views/Clients.vue';
import CompanyRequests from '../views/company/CompanyRequests.vue';
import CompanyRequestDetails from '../views/company/CompanyRequestDetails.vue';

import AdminDashboard from '../views/admin/AdminDashboard.vue';
import AdminUsers from '../views/admin/AdminUsers.vue';
import AdminJobs from '../views/admin/AdminJobs.vue';
import AdminContent from '../views/admin/AdminContent.vue';
import AdminHome from '../views/admin/AdminHome.vue';
import authStore from '../store/authStore';

const routes = [
  { path: '/', name: 'Home', component: Home },
  { path: '/signup', name: 'Signup', component: Signup },
  { path: '/login', name: 'Login', component: Login },
  { path: '/jobs', name: 'Jobs', component: Jobs },
  { path: '/job/:id', name: 'JobDetails', component: JobDetails },
  { path: '/profile', name: 'Profile', component: Profile, meta: { requiresAuth: true, userType: 'user' } },
  { path: '/my-applications', name: 'MyApplications', component: MyApplications, meta: { requiresAuth: true, userType: 'user' } },
  { path: '/profile/edit', name: 'EditProfile', component: EditProfile, meta: { requiresAuth: true, userType: 'user' } },
  { path: '/company/:id', name: 'CompanyProfile', component: CompanyProfile },
  { path: '/about', name: 'AboutUs', component: AboutUs },
  { path: '/companies', name: 'Companies', component: Companies },
  { path: '/blog', name: 'Blog', component: Blog },
  { path: '/blog/:slug', name: 'BlogPost', component: BlogPost },
  { path: '/company/login', name: 'CompanyLogin', component: CompanyLogin },
  { path: '/company/signup', name: 'CompanySignup', component: CompanySignup },

  { path: '/clients', name: 'Clients', component: Clients },
  {
    path: '/company/requests',
    name: 'CompanyRequests',
    component: CompanyRequests,
    meta: { requiresAuth: true, userType: 'company' },
  },
  {
    path: '/company/edit',
    name: 'EditCompany',
    component: () => import('../views/EditCompany.vue'),
    meta: { requiresAuth: true, userType: 'company' },
  },
  { path: '/company/profile/:id', name: 'CompanyProfileView', component: CompanyProfile },
  {
    path: '/company/request/new',
    name: 'NewCompanyRequest',
    component: CompanyRequestDetails,
    meta: { requiresAuth: true, userType: 'company' },
  },
  {
    path: '/company/request/:id',
    name: 'CompanyRequestDetails',
    component: CompanyRequestDetails,
    meta: { requiresAuth: true, userType: 'company' },
  },

  {
    path: '/admin',
    component: AdminDashboard,
    name: 'AdminDashboard',
    children: [
      { path: '', name: 'AdminHome', component: AdminHome },
      { path: 'users', name: 'AdminUsers', component: AdminUsers },
      { path: 'jobs', name: 'AdminJobs', component: AdminJobs },
      { path: 'content', name: 'AdminContent', component: AdminContent },
    ],
  },

  // Catch-all last: without it an unknown address renders an empty shell.
  { path: '/:pathMatch(.*)*', name: 'NotFound', component: NotFound },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
});

// Every route used to keep the same <title>, so a browser with several tabs open
// showed one identical label and a shared link previewed without context.
// Titles are set from the route name, with the two id-based routes overriding
// them once the record is loaded.
const TITLES = {
  Home: 'Inicio',
  Signup: 'Crear cuenta',
  Login: 'Iniciar sesión',
  Jobs: 'Empleos',
  JobDetails: 'Oferta',
  Profile: 'Mi perfil',
  MyApplications: 'Mis postulaciones',
  EditProfile: 'Editar perfil',
  CompanyProfile: 'Empresa',
  CompanyProfileView: 'Empresa',
  AboutUs: 'Acerca de',
  Companies: 'Empresas',
  Blog: 'Blog',
  BlogPost: 'Artículo',
  CompanyLogin: 'Acceso de empresa',
  CompanySignup: 'Registrar empresa',
  Clients: 'Para clientes',
  CompanyRequests: 'Mis ofertas',
  CompanyRequestDetails: 'Oferta',
  NewCompanyRequest: 'Nueva oferta',
  EditCompany: 'Editar empresa',
  AdminHome: 'Panel',
  AdminUsers: 'Empresas',
  AdminJobs: 'Empleos',
  AdminContent: 'Blog y reseñas',
  NotFound: 'Página no encontrada',
};

const BASE_TITLE = 'JobsBySkills';

router.afterEach((to) => {
  const label = TITLES[to.name];
  document.title = label ? `${label} — ${BASE_TITLE}` : BASE_TITLE;
});

router.beforeEach((to) => {
  const authenticated = authStore.state.isAuthenticated;
  const role = authStore.state.userType;

  const guard = to.matched.find((record) => record.meta.requiresAuth);
  if (guard) {
    if (!authenticated) {
      return { name: role === 'company' ? 'CompanyLogin' : 'Login', query: { next: to.fullPath } };
    }
    if (guard.meta.userType && role !== guard.meta.userType) return { name: 'Home' };
  }

  return true;
});

export default router;
