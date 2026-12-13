import type { TFunction } from 'i18next';

import { tr } from '@/i18n/locales/tr';
import type { Category } from '@/lib/wardrobe-api';

type CategorySlug = keyof typeof tr.categories;

function isKnownSlug(slug: string | null): slug is CategorySlug {
  return slug !== null && slug in tr.categories;
}

/** Sistem kategorisi kullanıcının dilinde, kullanıcı kategorisi yazıldığı haliyle gösterilir. */
export function categoryLabel(t: TFunction, category: Pick<Category, 'slug' | 'name'>) {
  return isKnownSlug(category.slug) ? t(`categories.${category.slug}`) : category.name;
}
