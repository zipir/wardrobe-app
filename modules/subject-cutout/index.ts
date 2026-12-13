import SubjectCutoutModule from './src/SubjectCutoutModule';

export type { CutoutErrorCode, CutoutResult } from './src/SubjectCutout.types';

/** Bu cihazda (geliştirme sürümü veya TestFlight, iOS 17+) arka plan temizleme kullanılabilir mi? */
export const isCutoutAvailable = SubjectCutoutModule != null;

/** Fotoğrafın arka planını temizler; en uzun kenarı maxSize pikseli geçmez. */
export function cutoutAsync(uri: string, maxSize = 1024) {
  if (!SubjectCutoutModule) {
    throw new Error('Arka plan temizleme bu ortamda kullanılamıyor.');
  }
  return SubjectCutoutModule.cutoutAsync(uri, maxSize);
}
