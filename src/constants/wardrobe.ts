// Gardırop kontrollü sözlüğü. Değerler veritabanındaki kontrollerle birebir aynıdır
// (supabase/migrations/20261213000000_wardrobe.sql); bir değer eklenirse iki yer birlikte
// güncellenir. Ekranda görünen adlar çeviri dosyalarındadır (colors.*, patterns.*,
// baseTypes.*, categories.*).

export type BaseType = 'top' | 'bottom' | 'dress' | 'outerwear' | 'shoes' | 'accessory';

export const BASE_TYPE_ORDER: BaseType[] = ['top', 'bottom', 'dress', 'outerwear', 'shoes', 'accessory'];

// Renkler: kural motoru "nötr" renkleri her renkle uyumlu sayacak.
export const COLORS = [
  { id: 'black', hex: '#1A1A1A', neutral: true },
  { id: 'white', hex: '#F7F7F5', neutral: true },
  { id: 'cream', hex: '#EFE6D2', neutral: true },
  { id: 'gray', hex: '#8C8C8C', neutral: true },
  { id: 'navy', hex: '#1F2A44', neutral: true },
  { id: 'beige', hex: '#D6C2A0', neutral: true },
  { id: 'brown', hex: '#6B4428', neutral: false },
  { id: 'blue', hex: '#2F6FD0', neutral: false },
  { id: 'light_blue', hex: '#9EC4E8', neutral: false },
  { id: 'green', hex: '#3A8A4E', neutral: false },
  { id: 'olive', hex: '#6F7046', neutral: false },
  { id: 'red', hex: '#C62828', neutral: false },
  { id: 'burgundy', hex: '#6B1D2C', neutral: false },
  { id: 'pink', hex: '#F0A5C0', neutral: false },
  { id: 'purple', hex: '#6B3F98', neutral: false },
  { id: 'yellow', hex: '#F1C84B', neutral: false },
  { id: 'orange', hex: '#E5823A', neutral: false },
] as const;

export type ColorId = (typeof COLORS)[number]['id'];

export const PATTERNS = [
  { id: 'solid' },
  { id: 'striped' },
  { id: 'checked' },
  { id: 'floral' },
  { id: 'dotted' },
  { id: 'printed' },
] as const;

export type PatternId = (typeof PATTERNS)[number]['id'];

// Resmiyet ve kalınlık 1–5 arası seviyelerdir; etiketleri çeviri dosyalarındadır.
export const LEVELS = [1, 2, 3, 4, 5] as const;

// Depo
export const WARDROBE_BUCKET = 'wardrobe';
export const MAX_BATCH_SIZE = 20;

// Cihazda çıkarılan bir rengi sözlükteki en yakın renge eşler. Algıya yakın sonuç için
// RGB yerine CIELAB uzayında uzaklık kullanılır.
export function nearestColor(hex: string): ColorId {
  const target = hexToLab(hex);
  let best: ColorId = COLORS[0].id;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const color of COLORS) {
    const lab = hexToLab(color.hex);
    const distance = (lab[0] - target[0]) ** 2 + (lab[1] - target[1]) ** 2 + (lab[2] - target[2]) ** 2;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = color.id;
    }
  }
  return best;
}

export function colorById(id: string | null | undefined) {
  return COLORS.find((color) => color.id === id);
}

function hexToLab(hex: string): [number, number, number] {
  const value = hex.replace('#', '');
  const channel = (offset: number) => {
    const c = parseInt(value.slice(offset, offset + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const r = channel(0);
  const g = channel(2);
  const b = channel(4);
  const x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047;
  const y = r * 0.2126 + g * 0.7152 + b * 0.0722;
  const z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}
