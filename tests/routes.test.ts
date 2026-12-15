import { describe, expect, test } from 'vitest';
import { pathFor, alternateLocale, absoluteUrl } from '../src/i18n/routes';

describe('rotas bilíngues', () => {
  test('pathFor devolve a rota de cada página em cada idioma', () => {
    expect(pathFor('home', 'pt')).toBe('/');
    expect(pathFor('home', 'en')).toBe('/en/');
    expect(pathFor('resume', 'pt')).toBe('/curriculo/');
    expect(pathFor('resume', 'en')).toBe('/en/resume/');
    expect(pathFor('about', 'pt')).toBe('/sobre/');
    expect(pathFor('about', 'en')).toBe('/en/about/');
  });

  test('alternateLocale troca pt por en e vice-versa', () => {
    expect(alternateLocale('pt')).toBe('en');
    expect(alternateLocale('en')).toBe('pt');
  });

  test('absoluteUrl usa a URL do site', () => {
    expect(absoluteUrl('/en/')).toBe('https://andreycastilho.dev/en/');
  });
});
