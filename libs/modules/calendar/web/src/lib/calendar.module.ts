import {WebDashboardModule} from '@pd/web-core';

export const calendarModule: WebDashboardModule = {
  id: 'calendar',
  nav: {labelKey: 'calendar.title', icon: 'calendar_month'},
  loadRoutes: async () => [
    {
      path: '',
      loadComponent: () => import('./calendar.page').then(m => m.CalendarPage),
    },
  ],
  translations: {
    en: () => import('./i18n/en.json'),
    ru: () => import('./i18n/ru.json'),
  },
};
