import {WebDashboardModule} from '@pd/web-core';

/** Web part of My goals. Plugged in at apps/web/src/app/modules.ts. */
export const goalsModule: WebDashboardModule = {
  id: 'goals',
  nav: {labelKey: 'goals.title', icon: 'flag', group: 'me'},
  loadRoutes: async () => [
    {
      path: '',
      loadComponent: () => import('./goals.page').then(m => m.GoalsPage),
    },
  ],
  translations: {
    en: () => import('./i18n/en.json'),
    ru: () => import('./i18n/ru.json'),
  },
};
