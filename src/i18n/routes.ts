import { SITE } from '../config';

export type Locale = 'pt' | 'en';
export type PageKey = 'home' | 'resume' | 'about';

export const LOCALES: Locale[] = ['pt', 'en'];

const ROUTES: Record<PageKey, Record<Locale, string>> = {
  home: { pt: '/', en: '/en/' },
  resume: { pt: '/curriculo/', en: '/en/resume/' },
  about: { pt: '/sobre/', en: '/en/about/' },
};

export function pathFor(page: PageKey, locale: Locale): string {
  return ROUTES[page][locale];
}

export function alternateLocale(locale: Locale): Locale {
  return locale === 'pt' ? 'en' : 'pt';
}

export function absoluteUrl(path: string): string {
  return new URL(path, SITE.url).href;
}
