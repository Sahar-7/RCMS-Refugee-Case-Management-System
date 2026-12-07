import { createRouter, createWebHashHistory } from 'vue-router';
import { useAuthStore } from '../stores/auth';

const staff = (path, name, loader, meta = {}) => ({ path, name, component: loader, meta: { staff: true, ...meta }, props: path.includes(':') });
const portal = (path, name, loader) => ({ path, name, component: loader, meta: { portal: true } });

const routes = [
  { path: '/login', name: 'login', component: () => import('../views/LoginView.vue'), meta: { public: true } },
  { path: '/change-password', name: 'change-password', component: () => import('../views/ChangePasswordView.vue') },

  // ---------- Staff portal ----------
  {
    path: '/',
    component: () => import('../layouts/StaffLayout.vue'),
    children: [
      staff('', 'dashboard', () => import('../views/DashboardView.vue')),
      staff('clients', 'clients', () => import('../views/ClientsView.vue')),
      staff('clients/:id', 'client', () => import('../views/ClientDetailView.vue')),
      staff('households', 'households', () => import('../views/HouseholdsView.vue')),
      staff('households/:id', 'household', () => import('../views/HouseholdDetailView.vue')),
      staff('cases', 'cases', () => import('../views/CaseBoardView.vue')),
      staff('cases/:id', 'case', () => import('../views/CaseDetailView.vue')),
      staff('tasks', 'tasks', () => import('../views/TasksView.vue')),
      staff('programs', 'programs', () => import('../views/ProgramsView.vue')),
      staff('programs/:id', 'program', () => import('../views/ProgramDetailView.vue')),
      staff('appointments', 'appointments', () => import('../views/AppointmentsView.vue')),
      staff('documents', 'documents', () => import('../views/DocumentsView.vue'), { roles: ['admin', 'caseworker'] }),
      staff('messages/:id?', 'messages', () => import('../views/MessagesView.vue'), { roles: ['admin', 'caseworker'] }),
      staff('referrals', 'referrals', () => import('../views/ReferralsView.vue')),
      staff('reports', 'reports', () => import('../views/ReportsView.vue')),
      staff('notifications', 'notifications', () => import('../views/NotificationsView.vue')),
      staff('team', 'team', () => import('../views/TeamView.vue')),
      staff('activity', 'activity', () => import('../views/ActivityView.vue'), { roles: ['admin'] }),
      staff('settings', 'settings', () => import('../views/SettingsView.vue')),
    ],
  },

  // ---------- Refugee self-service portal ----------
  {
    path: '/portal',
    component: () => import('../layouts/PortalLayout.vue'),
    children: [
      portal('', 'portal-home', () => import('../views/portal/PortalHome.vue')),
      portal('case', 'portal-case', () => import('../views/portal/PortalCase.vue')),
      portal('programs', 'portal-programs', () => import('../views/portal/PortalPrograms.vue')),
      portal('tasks', 'portal-tasks', () => import('../views/portal/PortalTasks.vue')),
      portal('appointments', 'portal-appointments', () => import('../views/portal/PortalAppointments.vue')),
      portal('documents', 'portal-documents', () => import('../views/portal/PortalDocuments.vue')),
      portal('messages', 'portal-messages', () => import('../views/portal/PortalMessages.vue')),
      portal('notifications', 'portal-notifications', () => import('../views/portal/PortalNotifications.vue')),
      portal('profile', 'portal-profile', () => import('../views/portal/PortalProfile.vue')),
    ],
  },
  { path: '/:pathMatch(.*)*', redirect: '/' },
];

// Hash history keeps it a true SPA that works on any static host without server configuration
const router = createRouter({
  history: createWebHashHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 }),
});

// Navigation guard. (The real protection is on the API; this only keeps people on the right screens.)
router.beforeEach((to) => {
  const auth = useAuthStore();
  if (to.meta.public) return auth.isLoggedIn && to.name === 'login' ? auth.home : true;
  if (!auth.isLoggedIn) return { name: 'login', query: { redirect: to.fullPath } };
  if (auth.mustChangePassword && to.name !== 'change-password') return { name: 'change-password' };
  if (to.meta.portal && !auth.isClient) return '/';
  if (to.meta.staff && auth.isClient) return '/portal';
  if (to.meta.roles && !to.meta.roles.includes(auth.role)) return '/';
  return true;
});

export default router;
