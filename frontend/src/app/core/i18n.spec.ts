import { TestBed } from '@angular/core/testing';

import { DICTS, I18n } from './i18n';

describe('I18n', () => {
  let i18n: I18n;
  beforeEach(() => {
    localStorage.clear();
    i18n = TestBed.inject(I18n);
    i18n.setLocale('fr');
  });

  it('traduit et remplace les paramètres', () => {
    expect(i18n.t('home.greeting', { name: 'Ons' })).toBe('Bonjour, Ons');
    i18n.setLocale('en');
    expect(i18n.t('home.greeting', { name: 'Ons' })).toBe('Hello, Ons');
  });

  it('retourne la clé si elle est inconnue', () => {
    expect(i18n.t('cle.inconnue')).toBe('cle.inconnue');
  });

  it('ignore une langue non prise en charge', () => {
    i18n.setLocale('de');
    expect(i18n.locale()).toBe('fr');
  });

  it('a exactement les mêmes clés en français et en anglais', () => {
    expect(Object.keys(DICTS.en).sort()).toEqual(Object.keys(DICTS.fr).sort());
  });
});
