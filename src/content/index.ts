import type { Locale } from '../i18n/routes';
import type { SiteContent } from './types';
import { pt } from './pt';
import { en } from './en';

const CONTENT: Record<Locale, SiteContent> = { pt, en };

export function getContent(locale: Locale): SiteContent {
  return CONTENT[locale];
}

export type { SiteContent, Job } from './types';
