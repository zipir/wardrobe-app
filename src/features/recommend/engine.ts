// Kural tabanlı öneri motoru (rules-3).
//
// Saf bir modüldür: ağ, depolama veya React kullanmaz. Aynı girdiye her zaman aynı çıktıyı
// verir; bu yüzden telefondan bağımsız test edilebilir ve ileride sunucuya taşınabilir.
// Stil kuralları style-guide.ts dosyasındadır; bu dosya onları uygular.
//
// Akış: 1) hedefleri belirle (resmiyet aralığı, kalınlık seviyesi) → 2) her yuva için uygun
// parçaları ele → 3) tamamlanmış kombinleri üret → 4) stil kılavuzuna göre puanla →
// 5) birbirinden farklı (farklı renk hikâyeli) en iyi 3 kombini seç.
// 6) her kombine uyumlu aksesuarları ekle (çanta + bir tane daha).
// Kombin çıkmazsa önce resmiyet, en son sıcaklık kuralı bir kademe gevşetilir.
// Geçmiş: giyilen kombinler 7 gün, beğenilmeyenler 30 gün tekrar önerilmez.

import {
  type BaseType,
  COLORS,
  type ColorId,
  type FabricId,
  type FitId,
  type PatternId,
} from '../../constants/wardrobe';
import {
  ACCESSORY_MIN_SCORE,
  CATEGORY_CLASHES,
  CLASH_PAIRS,
  CONTRAST,
  COOL_FABRICS,
  DENIM_NEUTRAL,
  DRESSY_FABRICS,
  FORMALITY_RANGE,
  FORMULAS,
  GOLD_WITH,
  GOOD_PAIRS,
  JEWELRY_BONUS,
  LEATHER_NEUTRAL,
  MAX_FORMALITY_DRIFT,
  NOT_COMFY,
  type Occasion,
  SHOE_HARMONY,
  SILVER_WITH,
  STATEMENT_FABRICS,
  type Steer,
  WARM_FABRICS,
  WEIGHTS,
} from './style-guide';

export { FORMALITY_RANGE, type Occasion, type Steer } from './style-guide';

export const ENGINE_VERSION = 'rules-3';

/** Varsayılan sıra; kullanım sıklığına göre ekranda yeniden sıralanır. */
export const OCCASIONS: Occasion[] = ['casual', 'work', 'dinner', 'event', 'sport'];

export type Slot = 'top' | 'bottom' | 'dress' | 'outerwear' | 'shoes' | 'accessory';

export type EngineItem = {
  id: string;
  baseType: BaseType;
  /** Sistem kategorisinin kimliği (sneakers, coat …); kullanıcı kategorisinde null. */
  slug: string | null;
  primaryColor: ColorId;
  secondaryColor: ColorId | null;
  pattern: PatternId;
  /** İsteğe bağlı etiketler; boşsa ilgili kurallar atlanır. */
  fit?: FitId | null;
  fabric?: FabricId | null;
  formality: number;
  warmth: number;
  /** Kategorinin varsayılan resmiyeti; hatalı etiketleri sınırlamak için. */
  categoryFormality?: number;
};

export type EngineWeather = {
  highC: number;
  lowC: number;
  /** 0–1 */
  precipitationChance: number;
  precipitation: string;
};

export type OutfitPiece = { itemId: string; slot: Slot };

export type HistoryOutfit = {
  /** YYYY-MM-DD, kullanıcının yerel tarihi */
  localDate: string;
  items: OutfitPiece[];
  /** Kullanıcı "Bunu giyiyorum" dedi */
  worn?: boolean;
  /** Kullanıcı "Beğenmedim" dedi */
  disliked?: boolean;
};

export type EngineInput = {
  items: EngineItem[];
  occasion: Occasion;
  /** Hava durumu alınamadıysa null: ılık bir gün varsayılır. */
  weather: EngineWeather | null;
  /** Son günlerin önerileri (tekrar engeli için). */
  history: HistoryOutfit[];
  /** YYYY-MM-DD */
  today: string;
  /** Yönlendirme: "Daha rahat", "Daha şık", "Daha sade", "Bambaşka" */
  steer?: Steer | null;
  /** "Bambaşka" için: bir önceki önerideki parçalar (mümkün olduğunca tekrar kullanılmaz). */
  avoid?: string[];
};

export type Reason =
  | 'classic_formula'
  | 'neutral_base'
  | 'accent_color'
  | 'color_pair'
  | 'tonal'
  | 'contrast'
  | 'one_pattern'
  | 'warm_layer'
  | 'light_layer'
  | 'rain_ready'
  | 'occasion_match'
  | 'balanced_silhouette'
  | 'fabric_weather'
  | 'accessory_match'
  | 'fresh';

export type RecommendedOutfit = {
  rank: number;
  score: number;
  reasons: Reason[];
  items: OutfitPiece[];
};

/** Kombin kurulamadığında ya da hava için yetersiz kaldığında eksik olan şey. */
export type Missing = 'top_or_dress' | 'bottom' | 'shoes' | 'outerwear';

export type EngineResult = {
  outfits: RecommendedOutfit[];
  /** Hedef kalınlık seviyesi (1 çok hafif … 5 çok kalın) */
  warmthTarget: number;
  formalityRange: [number, number];
  rainy: boolean;
  /** Kurallar gevşetilerek mi bulundu? */
  relaxed: boolean;
  /** Kombin yoksa: neyin eksik olduğu. Kombin varsa: hava için eksik kalan parça (uyarı). */
  missing: Missing[];
};

// ---------------------------------------------------------------------------
// Hedefler
// ---------------------------------------------------------------------------

const notComfy = new Set(NOT_COMFY);

/** Günün hissedilen sıcaklığı: gündüz saatleri ağırlıklı (en yüksek %65, en düşük %35). */
export function dayTemperature(weather: EngineWeather) {
  return weather.highC * 0.65 + weather.lowC * 0.35;
}

/** Sıcaklık → giysi kalınlığı seviyesi (parçalardaki 1–5 ölçeğiyle aynı). */
export function warmthTarget(weather: EngineWeather | null) {
  if (!weather) return 3;
  const t = dayTemperature(weather);
  if (t >= 24) return 1;
  if (t >= 18) return 2;
  if (t >= 12) return 3;
  if (t >= 5) return 4;
  return 5;
}

export function isRainy(weather: EngineWeather | null) {
  if (!weather) return false;
  return weather.precipitationChance >= 0.5 && weather.precipitation !== 'none';
}

// ---------------------------------------------------------------------------
// Yardımcılar
// ---------------------------------------------------------------------------

type ColorInfo = { family: string; neutral: boolean; lightness: number };

const colorInfo = new Map<string, ColorInfo>(
  COLORS.map((c) => [c.id, { family: c.family, neutral: c.neutral, lightness: lightness(c.hex) }]),
);

/** CIELAB açıklığı (0 siyah … 100 beyaz). */
function lightness(hex: string) {
  const value = hex.replace('#', '');
  const channel = (offset: number) => {
    const c = parseInt(value.slice(offset, offset + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const y = channel(0) * 0.2126 + channel(2) * 0.7152 + channel(4) * 0.0722;
  return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y;
}

const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
const goodPairs = new Set(GOOD_PAIRS.map(([a, b]) => pairKey(a, b)));
const clashPairs = new Set(CLASH_PAIRS.map(([a, b]) => pairKey(a, b)));
const categoryClashes = new Set(CATEGORY_CLASHES.map(([a, b]) => pairKey(a, b)));

function daysBetween(a: string, b: string) {
  return Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86_400_000);
}

/** Küçük, kararlı bir karıştırma: aynı gün aynı sonuç, farklı günlerde farklı sıralama. */
function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

function outsideBy(value: number, [min, max]: [number, number]) {
  if (value < min) return min - value;
  if (value > max) return value - max;
  return 0;
}

/** Kategorisinden çok uzak resmiyet etiketleri (ör. mont 4, babet 5) sınırlanır. */
function formalityOf(item: EngineItem) {
  if (item.categoryFormality === undefined) return item.formality;
  const min = item.categoryFormality - MAX_FORMALITY_DRIFT;
  const max = item.categoryFormality + MAX_FORMALITY_DRIFT;
  return Math.min(max, Math.max(min, item.formality));
}

const MAIN_SLOTS: Slot[] = ['top', 'bottom', 'dress'];

function mainKey(pieces: OutfitPiece[]) {
  return pieces
    .filter((p) => MAIN_SLOTS.includes(p.slot))
    .map((p) => p.itemId)
    .sort()
    .join('+');
}

// ---------------------------------------------------------------------------
// Motor
// ---------------------------------------------------------------------------

type Rules = {
  formality: [number, number];
  warmth: number;
  rainy: boolean;
  /** Resmiyet aralığını genişletme miktarı */
  formalitySlack: number;
  /** Sıcaklık kuralını gevşetme miktarı (son çare; kullanıcı uyarılır) */
  warmthSlack: number;
};

type Candidate = { item: EngineItem; slot: Slot; base: number };

/** Renk hikâyesi: 3 kombinin birbirinden farklı görünmesi için. */
type Story = 'neutral' | 'accent' | 'pair' | 'tonal' | 'mixed';

type Combo = {
  pieces: Candidate[];
  score: number;
  reasons: Reason[];
  story: Story;
};

const PER_SLOT = 10;

const PHASES = [
  { formalitySlack: 0, warmthSlack: 0 },
  { formalitySlack: 1, warmthSlack: 0 },
  { formalitySlack: 1, warmthSlack: 1 },
];

/** Yönlendirmeyle kaydırılmış resmiyet aralığı. */
function formalityRange(occasion: Occasion, steer: Steer | null | undefined): [number, number] {
  const [min, max] = FORMALITY_RANGE[occasion];
  if (steer === 'more_casual') return [Math.max(1, min - 1), Math.max(1, max - 1)];
  if (steer === 'more_formal') return [Math.min(5, min + 1), Math.min(5, max + 1)];
  return [min, max];
}

export function recommend(input: EngineInput): EngineResult {
  const formality = formalityRange(input.occasion, input.steer);
  const warmth = warmthTarget(input.weather);
  const rainy = isRainy(input.weather);

  for (let phase = 0; phase < PHASES.length; phase++) {
    const rules: Rules = { formality, warmth, rainy, ...PHASES[phase] };
    const outfits = run(input, rules);
    if (outfits.length > 0) {
      // Sıcaklık gevşetildiyse kombin var ama hava için eksik parça var: kullanıcıya söylenir.
      const missing = rules.warmthSlack > 0 ? findMissing(input, { ...rules, warmthSlack: 0, formalitySlack: 1 }) : [];
      return {
        outfits,
        warmthTarget: warmth,
        formalityRange: formality,
        rainy,
        relaxed: phase > 0,
        missing,
      };
    }
  }

  return {
    outfits: [],
    warmthTarget: warmth,
    formalityRange: formality,
    rainy,
    relaxed: true,
    missing: findMissing(input, {
      formality,
      warmth,
      rainy,
      formalitySlack: 1,
      warmthSlack: 0,
    }),
  };
}

function run(input: EngineInput, rules: Rules): RecommendedOutfit[] {
  const recent = recentUse(input);
  const slots = candidatesBySlot(input, rules, recent);
  const combos = buildCombos(slots, rules, input, recent);
  const chosen = pickDiverse(combos, 3).sort((a, b) => b.score - a.score);
  const usedAccessories = new Map<string, number>();
  return chosen.map((combo, index) => {
    const accessories = pickAccessories(combo, input, rules, usedAccessories);
    const reasons =
      accessories.length > 0 ? [...combo.reasons.slice(0, 2), 'accessory_match' as Reason] : combo.reasons;
    return {
      rank: index + 1,
      score: Math.round(combo.score * 100) / 100,
      reasons: reasons.slice(0, 3),
      items: [
        ...combo.pieces.map((p) => ({ itemId: p.item.id, slot: p.slot })),
        ...accessories.map((item) => ({
          itemId: item.id,
          slot: 'accessory' as Slot,
        })),
      ],
    };
  });
}

type RecentUse = {
  /** Parçanın en son kaç gün önce giyildiği */
  wornDaysAgo: Map<string, number>;
  /** Parçanın en son kaç gün önce önerildiği (giyilmese de) */
  shownDaysAgo: Map<string, number>;
  /** Son 7 günde giyilen ana parça birleşimleri: tekrar önerilmez */
  wornCombos: Set<string>;
  /** Son 30 günde beğenilmeyen ana parça birleşimleri: tekrar önerilmez */
  dislikedCombos: Set<string>;
  /** Son 7 günde önerilmiş (ama giyilmemiş) birleşimler: hafif ceza */
  shownCombos: Set<string>;
};

function recentUse(input: EngineInput): RecentUse {
  const wornDaysAgo = new Map<string, number>();
  const shownDaysAgo = new Map<string, number>();
  const wornCombos = new Set<string>();
  const dislikedCombos = new Set<string>();
  const shownCombos = new Set<string>();
  const remember = (map: Map<string, number>, id: string, ago: number) => {
    const prev = map.get(id);
    if (prev === undefined || ago < prev) map.set(id, ago);
  };
  for (const outfit of input.history) {
    const ago = daysBetween(input.today, outfit.localDate);
    if (ago < 0 || ago > 30) continue;
    const key = mainKey(outfit.items);
    // Beğenilmeyen kombin bugün de dahil 30 gün önerilmez.
    if (outfit.disliked) dislikedCombos.add(key);
    // Bugünün önerileri tekrar sayılmaz; aynı gün başka etkinlik için aynı parça önerilebilir.
    if (ago === 0 || ago > 7) continue;
    if (outfit.worn) {
      wornCombos.add(key);
      for (const piece of outfit.items) remember(wornDaysAgo, piece.itemId, ago);
    } else {
      shownCombos.add(key);
      for (const piece of outfit.items) remember(shownDaysAgo, piece.itemId, ago);
    }
  }
  return { wornDaysAgo, shownDaysAgo, wornCombos, dislikedCombos, shownCombos };
}

function slotOf(item: EngineItem): Slot | null {
  switch (item.baseType) {
    case 'top':
    case 'bottom':
    case 'dress':
    case 'outerwear':
    case 'shoes':
      return item.baseType;
    default:
      // Aksesuarlar ana kombin kurulduktan sonra ayrıca eklenir (pickAccessories).
      return null;
  }
}

/** Parça bu yuva için uygun mu? Uygunsa parçanın tek başına cezası (0'a yakın = iyi). */
function eligibility(item: EngineItem, slot: Slot, rules: Rules, occasion: Occasion): number | null {
  const { formality, warmth: T, rainy } = rules;
  const fs = rules.formalitySlack;
  const ws = rules.warmthSlack;
  const w = item.warmth;
  const f = formalityOf(item);

  // Resmiyet: ana parçalar aralığın içinde, ayakkabı ve dış giyim bir kademe toleranslı.
  const tolerance = (slot === 'shoes' || slot === 'outerwear' ? 1 : 0) + fs;
  const fOut = outsideBy(f, formality);
  if (fOut > tolerance) return null;

  // Sıcaklık
  switch (slot) {
    case 'top':
    case 'dress': {
      // 12° altında dış giyim zorunlu olduğu için içteki parça daha ince olabilir (katmanlı giyim).
      const layered = T >= 4 ? 1 : 0;
      if (w < T - 2 - layered - ws || w > T + 1 + ws) return null;
      break;
    }
    case 'bottom':
      if (w < T - 2 - ws || w > T + 2 + ws) return null;
      // Serin havada şort olmaz.
      if (T >= 3 && item.slug === 'shorts' && ws === 0) return null;
      break;
    case 'outerwear':
      if (T <= 1 && ws === 0) return null;
      if (w > T + 1 + ws) return null;
      break;
    case 'shoes':
      if (w < T - 2 - ws || w > T + 2 + ws) return null;
      // Yağmurda ve serin havada sandalet olmaz.
      if ((rainy || T >= 3) && (item.slug === 'sandals' || w <= 1)) return null;
      break;
  }

  // Rahat / Spor şık: topuklu ve klasik ayakkabı olmaz (diğer resmi parçalar puanla elenir).
  if (occasion === 'sport' && slot === 'shoes' && (item.slug === 'heels' || item.slug === 'oxfords')) return null;

  return fOut * 8 + Math.abs(w - T) * 2;
}

function candidatesBySlot(input: EngineInput, rules: Rules, recent: RecentUse) {
  const bySlot = new Map<Slot, Candidate[]>();
  for (const item of input.items) {
    const slot = slotOf(item);
    if (!slot) continue;
    const penalty = eligibility(item, slot, rules, input.occasion);
    if (penalty === null) continue;
    const worn = recent.wornDaysAgo.get(item.id);
    const repeat = worn === undefined ? 0 : worn <= 2 ? 6 : 2;
    const jitter = hash(`${input.today}|${input.occasion}|${item.id}`) * 2;
    const list = bySlot.get(slot) ?? [];
    list.push({ item, slot, base: penalty + repeat - jitter });
    bySlot.set(slot, list);
  }
  // Her yuvada en uygun ilk 10 parça: büyük gardıroplarda kombin sayısını sınırlar.
  for (const [slot, list] of bySlot) {
    list.sort((a, b) => a.base - b.base);
    bySlot.set(slot, list.slice(0, PER_SLOT));
  }
  return bySlot;
}

function buildCombos(slots: Map<Slot, Candidate[]>, rules: Rules, input: EngineInput, recent: RecentUse): Combo[] {
  const tops = slots.get('top') ?? [];
  const bottoms = slots.get('bottom') ?? [];
  const dresses = slots.get('dress') ?? [];
  const shoes = slots.get('shoes') ?? [];
  const outers = slots.get('outerwear') ?? [];

  const outerRequired = rules.warmth >= 4;
  const outerOptions: (Candidate | null)[] = outerRequired ? outers : [null, ...outers];

  const cores: Candidate[][] = [];
  for (const top of tops) for (const bottom of bottoms) cores.push([top, bottom]);
  for (const dress of dresses) cores.push([dress]);

  const combos: Combo[] = [];
  for (const core of cores) {
    for (const shoe of shoes) {
      for (const outer of outerOptions) {
        const pieces = [...core, shoe, ...(outer ? [outer] : [])];
        const combo = scoreCombo(pieces, outer, rules, input, recent);
        if (combo) combos.push(combo);
      }
    }
  }
  return combos.sort((a, b) => b.score - a.score);
}

const REASON_ORDER: Reason[] = [
  'occasion_match',
  'classic_formula',
  'warm_layer',
  'rain_ready',
  'color_pair',
  'accent_color',
  'contrast',
  'tonal',
  'neutral_base',
  'balanced_silhouette',
  'fabric_weather',
  'light_layer',
  'one_pattern',
  'fresh',
  'accessory_match',
];

function scoreCombo(
  pieces: Candidate[],
  outer: Candidate | null,
  rules: Rules,
  input: EngineInput,
  recent: RecentUse,
): Combo | null {
  const T = rules.warmth;
  const upper = pieces.find((p) => p.slot === 'top' || p.slot === 'dress')!;
  const bottom = pieces.find((p) => p.slot === 'bottom') ?? null;
  const shoe = pieces.find((p) => p.slot === 'shoes')!;

  // Katmanlı sıcaklık: dış giyim varsa üst parça daha hafif olabilir.
  const effective = outer ? Math.max(upper.item.warmth, outer.item.warmth) : upper.item.warmth;
  if (effective < T - 1 - rules.warmthSlack) return null;
  // Soğukta (12° altı) dış giyim gerçekten kalın olmalı: ceket yetmez, mont ya da kaban gerekir.
  if (outer && T >= 4 && outer.item.warmth < T - rules.warmthSlack) return null;

  // Tekrar engeli: beğenilmeyen birleşim hiç, son 7 günde giyilen birleşim kurallar
  // gevşetilmedikçe önerilmez.
  const key = mainKey(pieces.map((p) => ({ itemId: p.item.id, slot: p.slot })));
  if (recent.dislikedCombos.has(key)) return null;
  const repeated = recent.wornCombos.has(key);
  if (repeated && rules.formalitySlack === 0) return null;

  const reasons: Reason[] = [];
  let score = 100;

  for (const piece of pieces) score -= piece.base;

  // --- Sıcaklık ---
  score -= Math.abs(effective - T) * 5;
  if (outer && T >= 4) reasons.push('warm_layer');
  else if (outer) reasons.push('light_layer');

  // --- Parça türü uyumu ---
  for (let i = 0; i < pieces.length; i++) {
    for (let j = i + 1; j < pieces.length; j++) {
      const a = pieces[i].item.slug;
      const b = pieces[j].item.slug;
      if (a && b && categoryClashes.has(pairKey(a, b))) score += WEIGHTS.categoryClash;
    }
  }

  // --- Resmiyet tutarlılığı ---
  const levels = pieces.map((p) => formalityOf(p.item));
  const spread = Math.max(...levels) - Math.min(...levels);
  if (spread > 2) score += (spread - 2) * WEIGHTS.formalitySpread;

  // --- Kombin formülü ---
  if (matchesFormula(pieces, input.occasion)) {
    score += WEIGHTS.formula;
    reasons.push('classic_formula');
  }

  // --- Tekrar ---
  const upperWorn = recent.wornDaysAgo.get(upper.item.id);
  if (upperWorn !== undefined && upperWorn <= 2) score += WEIGHTS.upperWornRecently;
  const upperShown = recent.shownDaysAgo.get(upper.item.id);
  if (upperShown !== undefined && upperShown <= 1) score += WEIGHTS.upperShownYesterday;
  if (repeated) score -= 25;
  if (recent.shownCombos.has(key)) score += WEIGHTS.shownRecently;

  // --- Kesim ve kumaş (isteğe bağlı etiketler) ---
  const fabric = scoreFitAndFabric(pieces, upper, bottom, rules, input.occasion);
  score += fabric.score;
  reasons.push(...fabric.reasons);

  // --- Renk ---
  const color = scoreColors(pieces, upper, bottom, shoe);
  score += color.score;
  reasons.push(...color.reasons);

  // --- Desen: en fazla bir desenli parça (melanj düz sayılır) ---
  const patterned = pieces.filter((p) => p.item.pattern !== 'solid' && p.item.pattern !== 'heather').length;
  if (patterned === 1) {
    score += WEIGHTS.onePattern;
    reasons.push('one_pattern');
  } else if (patterned > 1) {
    score += (patterned - 1) * WEIGHTS.extraPattern;
  }

  // --- Yağmura hazırlık ---
  if (rules.rainy) {
    const goodShoe = shoe.item.slug === 'boots' || shoe.item.slug === 'sneakers';
    const goodOuter = outer && ['trench_coat', 'coat', 'puffer'].includes(outer.item.slug ?? '');
    if (goodShoe) {
      score += 4;
      reasons.push('rain_ready');
    } else {
      score -= 6; // babet, topuklu: yağmurda rahatsız
    }
    if (goodOuter) score += 3;
  }

  // --- Etkinliğe özel ---
  let occasionBonus = 0;
  if (input.occasion === 'event' && upper.slot === 'dress') occasionBonus += 6;
  if (input.occasion === 'work' && outer?.item.slug === 'blazer') occasionBonus += 4;
  if (input.occasion === 'sport') {
    if (shoe.item.slug === 'sneakers') occasionBonus += WEIGHTS.comfySneakers;
    score += pieces.filter((p) => p.item.slug && notComfy.has(p.item.slug)).length * WEIGHTS.notComfy;
  }
  if (occasionBonus > 0) reasons.push('occasion_match');
  score += occasionBonus;

  // --- Yönlendirme ---
  if (input.steer === 'simpler') {
    if (color.story === 'neutral') score += WEIGHTS.steerSimplerNeutral;
    const coloredCount = pieces.filter((p) => !colorInfo.get(p.item.primaryColor)?.neutral).length;
    score += coloredCount * WEIGHTS.steerSimplerColor + patterned * WEIGHTS.steerSimplerPattern;
  }
  if (input.steer === 'different' && input.avoid?.length) {
    for (const piece of pieces) {
      if (!input.avoid.includes(piece.item.id)) continue;
      score += MAIN_SLOTS.includes(piece.slot) ? WEIGHTS.steerDifferentMain : WEIGHTS.steerDifferentOther;
    }
  }

  // --- Hiçbir parçası son 7 günde önerilmemiş ya da giyilmemiş kombin ---
  if (pieces.every((p) => !recent.wornDaysAgo.has(p.item.id) && !recent.shownDaysAgo.has(p.item.id))) {
    score += 2;
    reasons.push('fresh');
  }

  reasons.sort((a, b) => REASON_ORDER.indexOf(a) - REASON_ORDER.indexOf(b));
  return { pieces, score, reasons, story: color.story };
}

function matchesFormula(pieces: Candidate[], occasion: Occasion) {
  const slugOf = (slot: Slot) => pieces.find((p) => p.slot === slot)?.item.slug ?? null;
  const top = slugOf('top');
  const bottom = slugOf('bottom');
  const dress = slugOf('dress');
  const shoes = slugOf('shoes');
  const outer = slugOf('outerwear');
  return FORMULAS[occasion].some((formula) => {
    if (!shoes || !formula.shoes.includes(shoes)) return false;
    if (formula.outerwear && (!outer || !formula.outerwear.includes(outer))) return false;
    if (formula.dress) return !!dress && formula.dress.includes(dress);
    return !!top && !!bottom && !!formula.top?.includes(top) && !!formula.bottom?.includes(bottom);
  });
}

/** Bir parçanın rengi bu kombinde "nötr" mü? Kot ve deri tonları bağlama göre nötr sayılır. */
function actsNeutral(color: ColorId, piece: Candidate) {
  const info = colorInfo.get(color);
  if (!info) return true;
  if (info.neutral) return true;
  if (piece.item.slug === 'jeans' && DENIM_NEUTRAL.includes(color)) return true;
  if ((piece.slot === 'shoes' || piece.slot === 'outerwear') && LEATHER_NEUTRAL.includes(color)) return true;
  return false;
}

function scoreColors(pieces: Candidate[], upper: Candidate, bottom: Candidate | null, shoe: Candidate) {
  const reasons: Reason[] = [];
  let score = 0;

  // Renkli (nötr olmayan) renkler; aynı renk iki parçada tekrar ediyorsa bir kez sayılır.
  const colored = new Set<ColorId>();
  for (const piece of pieces) {
    for (const color of [piece.item.primaryColor, piece.item.secondaryColor]) {
      if (color && !actsNeutral(color, piece)) colored.add(color);
    }
  }
  const list = [...colored];
  const families = new Set(list.map((c) => colorInfo.get(c)?.family));

  let story: Story;
  if (list.length === 0) {
    story = 'neutral';
    score += WEIGHTS.neutralBase;
    reasons.push('neutral_base');
  } else if (families.size === 1) {
    // Tek renk ya da aynı aileden tonlar (pembe + pudra).
    story = list.length === 1 ? 'accent' : 'tonal';
    score += list.length === 1 ? WEIGHTS.accentColor : WEIGHTS.tonal;
    reasons.push(list.length === 1 ? 'accent_color' : 'tonal');
  } else {
    // İki ve daha fazla renk: her ikili kontrol edilir.
    let good = 0;
    let clash = 0;
    let risky = 0;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i];
        const b = list[j];
        if (colorInfo.get(a)?.family === colorInfo.get(b)?.family) continue;
        const key = pairKey(a, b);
        if (clashPairs.has(key)) clash++;
        else if (goodPairs.has(key)) good++;
        else risky++;
      }
    }
    score += clash * WEIGHTS.clashPair + risky * WEIGHTS.riskyPair;
    if (families.size > 2) score += (families.size - 2) * WEIGHTS.extraColor;
    if (families.size === 2 && clash === 0 && risky === 0 && good > 0) {
      story = 'pair';
      score += WEIGHTS.goodPair;
      reasons.push('color_pair');
    } else {
      story = 'mixed';
    }
  }

  // Açık–koyu kontrast: üst ile alt (elbisede üst katmanla) arasındaki açıklık farkı.
  const second = bottom ?? pieces.find((p) => p.slot === 'outerwear') ?? null;
  if (second) {
    const l1 = colorInfo.get(upper.item.primaryColor)?.lightness ?? 50;
    const l2 = colorInfo.get(second.item.primaryColor)?.lightness ?? 50;
    const diff = Math.abs(l1 - l2);
    const sameFamily =
      colorInfo.get(upper.item.primaryColor)?.family === colorInfo.get(second.item.primaryColor)?.family;
    if (diff >= CONTRAST.strong) {
      score += WEIGHTS.strongContrast;
      reasons.push('contrast');
    } else if (diff < CONTRAST.flat && !sameFamily && upper.item.pattern === 'solid') {
      // Birbirine yakın ama farklı tonlar (ör. kahve kazak + siyah kot) "çamurlu" görünür.
      score += WEIGHTS.flatContrast;
    }
  }

  // Deri tonu uyumu: ayakkabı alt parçayla (elbisede elbiseyle) uyumlu olmalı.
  const base = bottom ?? upper;
  const shoeColor = shoe.item.primaryColor;
  const rule = SHOE_HARMONY.find((r) => r.shoes.includes(shoeColor));
  if (rule) {
    if (rule.avoidWith.includes(base.item.primaryColor)) score += WEIGHTS.shoeAvoid;
    else if (rule.goodWith.includes(base.item.primaryColor)) score += WEIGHTS.shoeGood;
    // Dış giyimle de çatışmasın (kahve bot + siyah kaban).
    const outer = pieces.find((p) => p.slot === 'outerwear');
    if (outer && rule.avoidWith.includes(outer.item.primaryColor)) score += WEIGHTS.shoeAvoid / 2;
  }

  return { score, reasons, story };
}

/** Kesim (siluet dengesi) ve kumaş (hava, etkinlik, doku) kuralları. Etiket yoksa puan değişmez. */
function scoreFitAndFabric(
  pieces: Candidate[],
  upper: Candidate,
  bottom: Candidate | null,
  rules: Rules,
  occasion: Occasion,
) {
  const reasons: Reason[] = [];
  let score = 0;

  // Siluet: bol üst + dar alt ya da dar üst + bol alt dengeli; iki bol parça hacimli.
  if (bottom && upper.item.fit && bottom.item.fit) {
    const fits = [upper.item.fit, bottom.item.fit];
    if (fits.includes('relaxed') && fits.includes('slim')) {
      score += WEIGHTS.balancedSilhouette;
      reasons.push('balanced_silhouette');
    } else if (fits[0] === 'relaxed' && fits[1] === 'relaxed' && occasion !== 'sport') {
      score += WEIGHTS.doubleVolume;
    }
  }

  const core = pieces.filter((p) => MAIN_SLOTS.includes(p.slot));
  const T = rules.warmth;
  let weatherGood = false;
  for (const piece of core) {
    const fabric = piece.item.fabric;
    if (!fabric) continue;
    // Hava: keten sıcakta, yün/triko/kadife soğukta.
    if (COOL_FABRICS.includes(fabric)) {
      if (T <= 2) weatherGood = true;
      else if (T >= 4) score += WEIGHTS.fabricWeatherBad;
    }
    if (WARM_FABRICS.includes(fabric)) {
      if (T >= 4) weatherGood = true;
      else if (T <= 1) score += WEIGHTS.fabricWeatherBad;
    }
    // Etkinlik: saten ve kadife akşamda öne çıkar, rahat giyimde uymaz.
    if (DRESSY_FABRICS.includes(fabric)) {
      if (occasion === 'dinner' || occasion === 'event') score += WEIGHTS.dressyFabricMatch;
      else if (occasion === 'sport') score += WEIGHTS.dressyFabricComfy;
      if (rules.rainy && fabric === 'satin') score -= 3;
    }
  }
  if (weatherGood) {
    score += WEIGHTS.fabricWeatherGood;
    reasons.push('fabric_weather');
  }

  // Kot üstüne kot: tonlar yeterince ayrışmıyorsa cezalı.
  if (bottom && upper.item.fabric === 'denim' && (bottom.item.fabric === 'denim' || bottom.item.slug === 'jeans')) {
    const l1 = colorInfo.get(upper.item.primaryColor)?.lightness ?? 50;
    const l2 = colorInfo.get(bottom.item.primaryColor)?.lightness ?? 50;
    if (Math.abs(l1 - l2) < 25) score += WEIGHTS.doubleDenim;
  }

  // Dikkat çeken dokular (saten, deri, kadife): ana parçalarda en fazla bir tane.
  const statements = core.filter((p) => p.item.fabric && STATEMENT_FABRICS.includes(p.item.fabric)).length;
  if (statements > 1) score += (statements - 1) * WEIGHTS.extraStatement;

  return { score, reasons };
}

/** Siyah tonlu mu, kahve tonlu mu (deri eşyalarda ayakkabıyla uyum için)? */
function leatherGroup(color: ColorId) {
  return SHOE_HARMONY.findIndex((rule) => rule.shoes.includes(color));
}

/**
 * Kombine uyumlu aksesuarları ekler: en fazla bir çanta ve bir tane daha (kemer, şal ya da takı).
 * Aksesuar ana kombinin puanını değiştirmez; uymuyorsa hiç eklenmez.
 */
function pickAccessories(combo: Combo, input: EngineInput, rules: Rules, used: Map<string, number>): EngineItem[] {
  const pieces = combo.pieces;
  const shoe = pieces.find((p) => p.slot === 'shoes')!;
  const bottom = pieces.find((p) => p.slot === 'bottom');
  const upper = pieces.find((p) => p.slot === 'top' || p.slot === 'dress')!;
  const outfitColors = new Set<ColorId>();
  const outfitFamilies = new Set<string>();
  for (const piece of pieces) {
    for (const color of [piece.item.primaryColor, piece.item.secondaryColor]) {
      if (color && !actsNeutral(color, piece)) {
        outfitColors.add(color);
        outfitFamilies.add(colorInfo.get(color)?.family ?? '');
      }
    }
  }
  const outfitPatterned = pieces.some((p) => p.item.pattern !== 'solid' && p.item.pattern !== 'heather');
  const shoeGroup = leatherGroup(shoe.item.primaryColor);

  const scored: { item: EngineItem; kind: string; score: number }[] = [];
  for (const item of input.items) {
    if (item.baseType !== 'accessory' || !item.slug) continue;
    const kind = item.slug;
    if (!['bag', 'belt', 'scarf', 'jewelry'].includes(kind)) continue;
    if (input.avoid?.includes(item.id) && input.steer === 'different') continue;

    const f = formalityOf(item);
    if (outsideBy(f, rules.formality) > 1) continue;

    let score = 0;
    const info = colorInfo.get(item.primaryColor);
    const patterned = item.pattern !== 'solid' && item.pattern !== 'heather';
    if (patterned && outfitPatterned) continue;

    // Renk: nötr her zaman uyar; renkliyse kombindeki bir rengi tekrar ediyorsa en iyisi.
    if (!info || info.neutral || LEATHER_NEUTRAL.includes(item.primaryColor)) {
      score += 2;
    } else if (outfitColors.has(item.primaryColor) || outfitFamilies.has(info.family)) {
      score += 5;
    } else if (outfitColors.size === 0) {
      score += 3; // nötr kombine tek vurgu rengi
    } else {
      const clash = [...outfitColors].some((c) => clashPairs.has(pairKey(c, item.primaryColor)));
      if (clash) continue;
      score -= 4;
    }

    switch (kind) {
      case 'bag':
      case 'belt': {
        // Deri tonu ayakkabıyla aynı grupta olmalı (siyah–siyah, kahve–kahve).
        const group = leatherGroup(item.primaryColor);
        if (group >= 0 && shoeGroup >= 0) score += group === shoeGroup ? 3 : -5;
        if (kind === 'belt') {
          // Kemer: gömlek, bluz ya da elbiseyle; ayakkabıyla aynı deri tonunda; rahat giyimde yok.
          if (input.occasion === 'sport') continue;
          if (!['blouse', 'shirt', 'dress', 'jumpsuit'].includes(upper.item.slug ?? '')) continue;
          if (upper.item.fit === 'relaxed') continue; // bol üst parça kemeri örter
          if (group < 0 || group !== shoeGroup) continue;
        }
        break;
      }
      case 'scarf':
        if (rules.warmth <= 2) continue;
        if (rules.warmth >= 4) score += 4;
        break;
      case 'jewelry': {
        score += JEWELRY_BONUS[input.occasion];
        const base = bottom?.item.primaryColor ?? upper.item.primaryColor;
        if (item.primaryColor === 'gold' && GOLD_WITH.includes(base)) score += 2;
        if (item.primaryColor === 'silver' && SILVER_WITH.includes(base)) score += 2;
        break;
      }
    }

    // Aynı aksesuar üç kombinin hepsinde olmasın.
    score -= (used.get(item.id) ?? 0) * 3;
    score += hash(`${input.today}|acc|${item.id}`);
    if (score >= ACCESSORY_MIN_SCORE) scored.push({ item, kind, score });
  }

  scored.sort((a, b) => b.score - a.score);
  const picked: EngineItem[] = [];
  const bag = scored.find((s) => s.kind === 'bag');
  if (bag) picked.push(bag.item);
  const other = scored.find((s) => s.kind !== 'bag');
  if (other) picked.push(other.item);
  for (const item of picked) used.set(item.id, (used.get(item.id) ?? 0) + 1);
  return picked;
}

/**
 * En iyi kombinlerden birbirinden farklı olanları seçer: her biri en az bir ana parçada ayrışır,
 * ortak parçalar cezalandırılır ve farklı bir renk hikâyesi (nötr, vurgu, renk ikilisi…) ödüllendirilir.
 */
function pickDiverse(combos: Combo[], count: number): Combo[] {
  const chosen: Combo[] = [];
  const chosenKeys = new Set<string>();
  const remaining = [...combos];
  while (chosen.length < count && remaining.length > 0) {
    let bestIndex = -1;
    let bestValue = Number.NEGATIVE_INFINITY;
    for (let i = 0; i < remaining.length; i++) {
      const combo = remaining[i];
      const key = mainKey(combo.pieces.map((p) => ({ itemId: p.item.id, slot: p.slot })));
      if (chosenKeys.has(key)) continue;
      let shared = 0;
      for (const other of chosen) {
        for (const piece of combo.pieces) {
          if (other.pieces.some((p) => p.item.id === piece.item.id)) {
            shared += MAIN_SLOTS.includes(piece.slot) ? 20 : 6;
          }
        }
      }
      const newStory = chosen.length > 0 && !chosen.some((c) => c.story === combo.story) ? WEIGHTS.newColorStory : 0;
      const value = combo.score - shared + newStory;
      if (value > bestValue) {
        bestValue = value;
        bestIndex = i;
      }
    }
    if (bestIndex < 0) break;
    const [picked] = remaining.splice(bestIndex, 1);
    chosen.push(picked);
    chosenKeys.add(mainKey(picked.pieces.map((p) => ({ itemId: p.item.id, slot: p.slot }))));
  }
  return chosen;
}

/** Hangi yuvada uygun parça olmadığını bulur. */
function findMissing(input: EngineInput, rules: Rules): Missing[] {
  const has = (slot: Slot) =>
    input.items.some((item) => slotOf(item) === slot && eligibility(item, slot, rules, input.occasion) !== null);
  const missing: Missing[] = [];
  const hasTop = has('top');
  const hasDress = has('dress');
  const hasBottom = has('bottom');
  if (!hasTop && !hasDress) missing.push('top_or_dress');
  else if (hasTop && !hasBottom && !hasDress) missing.push('bottom');
  if (!has('shoes')) missing.push('shoes');
  if (rules.warmth >= 4) {
    const warmOuter = input.items.some(
      (item) =>
        slotOf(item) === 'outerwear' &&
        item.warmth >= rules.warmth &&
        eligibility(item, 'outerwear', rules, input.occasion) !== null,
    );
    if (!warmOuter) missing.push('outerwear');
  }
  // Parçalar tek tek uygun ama birlikte kombin olmuyorsa
  if (missing.length === 0) missing.push(rules.warmth >= 4 ? 'outerwear' : 'top_or_dress');
  return missing;
}
