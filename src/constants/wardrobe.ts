// Gardırop kontrollü sözlüğü. Değerler veritabanındaki kontrollerle birebir aynıdır
// (supabase/migrations/20261213000000_wardrobe.sql); bir değer eklenirse iki yer birlikte
// güncellenir. Ekranda görünen adlar çeviri dosyalarındadır (colors.*, patterns.*,
// baseTypes.*, categories.*).

export type BaseType = 'top' | 'bottom' | 'dress' | 'outerwear' | 'shoes' | 'accessory';

export const BASE_TYPE_ORDER: BaseType[] = ['top', 'bottom', 'dress', 'outerwear', 'shoes', 'accessory'];

// Renkler: ekranda ince tonlar (32), kural motorunda renk aileleri kullanılır.
// - family: kombin uyumu kurallarının çalıştığı ana renk grubu
// - neutral: her renkle uyumlu sayılan tonlar
// - suggest: fotoğraftan otomatik önerilebilir mi (metalikler piksellerden güvenilir ayırt
//   edilemediği için yalnızca kullanıcı seçer)
// Sıra, ekrandaki renk paletinin sırasıdır.
export const COLORS = [
  {
    id: 'black',
    hex: '#1A1A1A',
    family: 'neutral',
    neutral: true,
    suggest: true,
  },
  {
    id: 'charcoal',
    hex: '#3C3F44',
    family: 'neutral',
    neutral: true,
    suggest: true,
  },
  {
    id: 'gray',
    hex: '#8C8C8C',
    family: 'neutral',
    neutral: true,
    suggest: true,
  },
  {
    id: 'white',
    hex: '#F7F7F5',
    family: 'neutral',
    neutral: true,
    suggest: true,
  },
  {
    id: 'cream',
    hex: '#EFE6D2',
    family: 'neutral',
    neutral: true,
    suggest: true,
  },
  {
    id: 'beige',
    hex: '#D6C2A0',
    family: 'neutral',
    neutral: true,
    suggest: true,
  },
  {
    id: 'taupe',
    hex: '#8B7D70',
    family: 'neutral',
    neutral: true,
    suggest: true,
  },
  {
    id: 'camel',
    hex: '#B5854B',
    family: 'brown',
    neutral: true,
    suggest: true,
  },
  {
    id: 'brown',
    hex: '#6B4428',
    family: 'brown',
    neutral: false,
    suggest: true,
  },
  { id: 'navy', hex: '#1F2A44', family: 'blue', neutral: true, suggest: true },
  { id: 'blue', hex: '#2F6FD0', family: 'blue', neutral: false, suggest: true },
  {
    id: 'light_blue',
    hex: '#9EC4E8',
    family: 'blue',
    neutral: false,
    suggest: true,
  },
  {
    id: 'turquoise',
    hex: '#3CC4C2',
    family: 'blue',
    neutral: false,
    suggest: true,
  },
  { id: 'teal', hex: '#1F6F78', family: 'blue', neutral: false, suggest: true },
  {
    id: 'mint',
    hex: '#A8E6CF',
    family: 'green',
    neutral: false,
    suggest: true,
  },
  {
    id: 'green',
    hex: '#3A8A4E',
    family: 'green',
    neutral: false,
    suggest: true,
  },
  {
    id: 'emerald',
    hex: '#0F7B5A',
    family: 'green',
    neutral: false,
    suggest: true,
  },
  {
    id: 'olive',
    hex: '#6F7046',
    family: 'green',
    neutral: false,
    suggest: true,
  },
  {
    id: 'yellow',
    hex: '#F1C84B',
    family: 'yellow',
    neutral: false,
    suggest: true,
  },
  {
    id: 'mustard',
    hex: '#C99A2E',
    family: 'yellow',
    neutral: false,
    suggest: true,
  },
  {
    id: 'orange',
    hex: '#E5823A',
    family: 'orange',
    neutral: false,
    suggest: true,
  },
  {
    id: 'terracotta',
    hex: '#B65C3A',
    family: 'orange',
    neutral: false,
    suggest: true,
  },
  { id: 'coral', hex: '#F2786B', family: 'red', neutral: false, suggest: true },
  { id: 'red', hex: '#C62828', family: 'red', neutral: false, suggest: true },
  {
    id: 'burgundy',
    hex: '#6B1D2C',
    family: 'red',
    neutral: false,
    suggest: true,
  },
  {
    id: 'powder_pink',
    hex: '#F3C9CF',
    family: 'pink',
    neutral: false,
    suggest: true,
  },
  { id: 'pink', hex: '#E88AAE', family: 'pink', neutral: false, suggest: true },
  {
    id: 'fuchsia',
    hex: '#C2187A',
    family: 'pink',
    neutral: false,
    suggest: true,
  },
  {
    id: 'lilac',
    hex: '#C8A2D8',
    family: 'purple',
    neutral: false,
    suggest: true,
  },
  {
    id: 'purple',
    hex: '#6B3F98',
    family: 'purple',
    neutral: false,
    suggest: true,
  },
  {
    id: 'gold',
    hex: '#C9A646',
    family: 'metallic',
    neutral: true,
    suggest: false,
  },
  {
    id: 'silver',
    hex: '#BFC3C7',
    family: 'metallic',
    neutral: true,
    suggest: false,
  },
] as const;

export type ColorFamily = (typeof COLORS)[number]['family'];

export type ColorId = (typeof COLORS)[number]['id'];

export const PATTERNS = [
  { id: 'solid' },
  // Melanj (kırçıllı): uzaktan düz görünür; öneri motoru düz sayar.
  { id: 'heather' },
  { id: 'striped' },
  { id: 'checked' },
  { id: 'floral' },
  { id: 'dotted' },
  { id: 'printed' },
] as const;

export type PatternId = (typeof PATTERNS)[number]['id'];

// Kesim ve kumaş: isteğe bağlı etiketler. Boş bırakılırsa motor bu kuralları atlar.
export const FITS = ['slim', 'regular', 'relaxed'] as const;
export type FitId = (typeof FITS)[number];

export const FABRICS = ['cotton', 'denim', 'knit', 'wool', 'linen', 'satin', 'leather', 'synthetic', 'velvet'] as const;
export type FabricId = (typeof FABRICS)[number];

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
    if (!color.suggest) continue;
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
