import {defineRouting} from 'next-intl/routing';

export const routing = defineRouting({
  locales: ['en', 'ar'] as const,
  defaultLocale: 'ar',
  localeDetection: true
});
