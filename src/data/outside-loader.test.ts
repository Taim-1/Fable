import { describe, expect, it } from 'vitest';
import type { ContentCard, ContentItem, Localized } from '@/domain/types';
import { mergeOutsideCategoryBank } from '@/data/outside-loader';

const localized = (ar: string, en: string, fr: string, es: string): Localized => ({ ar, en, fr, es });
const item = (id: string, title: Localized): ContentItem<ContentCard> => ({
  id,
  familyId: id,
  value: {
    title,
    prompt: localized('كلمة من التصنيف', 'A category word', 'Un mot de catégorie', 'Una palabra de categoría'),
    category: 'food',
  },
});

describe('Outside category merging', () => {
  it('does not add remote entries that repeat curated labels in any language', () => {
    const curated = [
      item('seed-school', localized('مدرسة', 'School', 'École', 'Escuela')),
    ];
    const remote = [
      item('remote-same-arabic', localized('مدرسه', 'A different English label', 'Une autre étiquette', 'Otra etiqueta')),
      item('remote-same-english', localized('طعام جديد', 'School', 'Nouveau', 'Nuevo')),
      item('remote-unique', localized('تفاحة', 'Apple', 'Pomme', 'Manzana')),
    ];

    const merged = mergeOutsideCategoryBank(curated, remote);
    expect(merged.map(entry => entry.id)).toEqual(['seed-school', 'remote-unique']);
  });

  it('normalizes Arabic hamza and diacritics before accepting a word', () => {
    const curated = [
      item('seed-lion', localized('أَسَد', 'Lion', 'Lion', 'León')),
    ];
    const remote = [
      item('remote-lion', localized('اسد', 'A different animal', 'Un autre animal', 'Otro animal')),
      item('remote-unique', localized('نمر', 'Tiger', 'Tigre', 'Tigre')),
    ];

    const merged = mergeOutsideCategoryBank(curated, remote);
    expect(merged.map(entry => entry.id)).toEqual(['seed-lion', 'remote-unique']);
  });

  it('keeps IDs unique and skips labels repeated by earlier remote entries', () => {
    const curated = [item('same-id', localized('بذرة', 'Seed', 'Graine', 'Semilla'))];
    const remote = [
      item('same-id', localized('تغيير', 'Change', 'Changer', 'Cambiar')),
      item('remote-one', localized('موز', 'Banana', 'Banane', 'Plátano')),
      item('remote-two', localized('موز', 'Banana two', 'Banane deux', 'Plátano dos')),
    ];

    const merged = mergeOutsideCategoryBank(curated, remote);
    expect(merged.map(entry => entry.id)).toEqual(['same-id', 'remote-one']);
  });
});
