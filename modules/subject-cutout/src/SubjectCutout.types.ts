export type CutoutResult = {
  /** Kesilmiş şeffaf PNG'nin cihazdaki geçici adresi (file://...). */
  uri: string;
  width: number;
  height: number;
  /** Baskın renkler, en çok yer kaplayandan başlayarak (#RRGGBB). */
  colors: string[];
  /** Her rengin payı (0–1), colors ile aynı sırada. */
  colorShares: number[];
};

/** Swift tarafındaki hata sınıflarından üretilen kodlar. */
export type CutoutErrorCode = 'ERR_INVALID_IMAGE' | 'ERR_NO_SUBJECT' | 'ERR_SAVE_FAILED';
