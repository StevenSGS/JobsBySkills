import { reactive } from 'vue';

const AUTH_STORAGE = 'jbs-auth';

const state = reactive({
  token: null,
  userType: null,
  userData: null,
  get isAuthenticated() {
    return Boolean(this.token);
  },
  get isLoggedIn() {
    return Boolean(this.token);
  },
});

function decodeExpiry(token) {
  try {
    const payload = JSON.parse(atob(token.split('.')[0].replace(/-/g, '+').replace(/_/g, '/')));
    return typeof payload.exp === 'number' ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

function persist() {
  localStorage.setItem(AUTH_STORAGE, JSON.stringify({
    token: state.token,
    userType: state.userType,
    userData: state.userData,
  }));
}

function apply({ token, userType, userData }) {
  state.token = token;
  state.userType = userType;
  state.userData = userData;
}

const methods = {
  getToken() {
    return state.token;
  },

  login({ token, role, user }) {
    apply({ token, userType: role, userData: user });
    persist();
  },

  logout() {
    this.clearSession();
    if (window.location.pathname !== '/login') {
      window.location.href = '/login';
    }
  },

  clearSession() {
    apply({ token: null, userType: null, userData: null });
    localStorage.removeItem(AUTH_STORAGE);
  },

  initializeStore() {
    let saved;
    try {
      saved = JSON.parse(localStorage.getItem(AUTH_STORAGE) || 'null');
    } catch {
      saved = null;
    }

    if (!saved || !saved.token) {
      this.clearSession();
      return;
    }

    const expiry = decodeExpiry(saved.token);
    if (expiry && expiry <= Date.now()) {
      this.clearSession();
      return;
    }

    apply({ token: saved.token, userType: saved.userType, userData: saved.userData });
  },

  updateUserSession(updates) {
    if (!state.token) return;
    state.userData = { ...state.userData, ...updates };
    persist();
  },

  isCompany() {
    return state.userType === 'company';
  },
};

export default {
  state,
  methods,
};
