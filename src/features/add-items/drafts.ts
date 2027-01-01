import { useSyncExternalStore } from 'react';

import { type ColorId, type FabricId, type FitId, nearestColor, type PatternId } from '@/constants/wardrobe';
import { cutoutAsync, type CutoutResult } from '@modules/subject-cutout';

// Eklenmek üzere seçilen fotoğrafların taslakları.
// Fotoğraflar sırayla (bellek kullanımı için birer birer) işlenir: arka plan temizlenir,
// renk önerisi çıkarılır. Kullanıcı hazır olanları etiketlerken diğerleri işlenmeye devam eder.

export type DraftSource = 'camera' | 'gallery';

export type DraftError = 'noSubject' | 'invalidImage' | 'failed' | 'saveFailed';

export type DraftForm = {
  categoryId: string | null;
  primaryColor: ColorId | null;
  secondaryColor: ColorId | null;
  pattern: PatternId;
  fit: FitId | null;
  fabric: FabricId | null;
  formality: number;
  warmth: number;
  /** Kullanıcı resmiyet/sıcaklığı elle değiştirdiyse kategori varsayılanı üzerine yazılmaz. */
  formalityTouched: boolean;
  warmthTouched: boolean;
  /** Önerilen ana renk (analitik: kullanıcı öneriyi değiştirdi mi). */
  suggestedColor: ColorId | null;
};

export type Draft = {
  key: string;
  source: DraftSource;
  sourceUri: string;
  status: 'waiting' | 'processing' | 'ready' | 'failed' | 'saving' | 'saved';
  /** Hata çeviri anahtarı olarak tutulur; dil değişirse mesaj da değişir. */
  error?: DraftError;
  cutout?: CutoutResult;
  form: DraftForm;
};

let drafts: Draft[] = [];
const listeners = new Set<() => void>();
let processing = false;

function emit() {
  for (const listener of listeners) listener();
}

function set(next: Draft[]) {
  drafts = next;
  emit();
}

export function updateDraft(key: string, change: Partial<Draft> | ((draft: Draft) => Partial<Draft>)) {
  set(drafts.map((d) => (d.key === key ? { ...d, ...(typeof change === 'function' ? change(d) : change) } : d)));
}

export function updateDraftForm(key: string, change: Partial<DraftForm>) {
  updateDraft(key, (d) => ({ form: { ...d.form, ...change } }));
}

export function removeDraft(key: string) {
  set(drafts.filter((d) => d.key !== key));
}

export function clearDrafts() {
  set([]);
}

export function addDrafts(uris: string[], source: DraftSource) {
  const created: Draft[] = uris.map((uri, index) => ({
    key: `${Date.now()}-${index}-${Math.random().toString(36).slice(2, 8)}`,
    source,
    sourceUri: uri,
    status: 'waiting',
    form: {
      categoryId: null,
      primaryColor: null,
      secondaryColor: null,
      pattern: 'solid',
      fit: null,
      fabric: null,
      formality: 3,
      warmth: 3,
      formalityTouched: false,
      warmthTouched: false,
      suggestedColor: null,
    },
  }));
  set([...drafts, ...created]);
  void processQueue();
}

export function retryDraft(key: string) {
  updateDraft(key, { status: 'waiting', error: undefined });
  void processQueue();
}

async function processQueue() {
  if (processing) return;
  processing = true;
  try {
    let next = drafts.find((d) => d.status === 'waiting');
    while (next) {
      const key = next.key;
      updateDraft(key, { status: 'processing' });
      try {
        const cutout = await cutoutAsync(next.sourceUri);
        const [primary, secondary] = suggestColors(cutout);
        updateDraft(key, (d) => ({
          status: 'ready',
          cutout,
          form: {
            ...d.form,
            primaryColor: primary,
            secondaryColor: secondary,
            suggestedColor: primary,
          },
        }));
      } catch (error) {
        updateDraft(key, { status: 'failed', error: cutoutError(error) });
      }
      next = drafts.find((d) => d.status === 'waiting');
    }
  } finally {
    processing = false;
  }
}

// Ana renk: en çok yer kaplayan küme. İkinci renk: en az %20 yer kaplıyor ve ana renkten
// farklı bir sözlük rengine karşılık geliyorsa önerilir.
function suggestColors(cutout: CutoutResult): [ColorId | null, ColorId | null] {
  if (cutout.colors.length === 0) return [null, null];
  const primary = nearestColor(cutout.colors[0]);
  for (let i = 1; i < cutout.colors.length; i++) {
    if ((cutout.colorShares[i] ?? 0) < 0.2) continue;
    const candidate = nearestColor(cutout.colors[i]);
    if (candidate !== primary) return [primary, candidate];
  }
  return [primary, null];
}

function cutoutError(error: unknown): DraftError {
  const code = (error as { code?: string } | null)?.code;
  if (code === 'ERR_NO_SUBJECT') return 'noSubject';
  if (code === 'ERR_INVALID_IMAGE') return 'invalidImage';
  return 'failed';
}

export function useDrafts() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => drafts,
  );
}
