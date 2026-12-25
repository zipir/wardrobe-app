// Kural tabanlı öneri motoru (rules-1).
//
// Saf bir modüldür: ağ, depolama veya React kullanmaz. Aynı girdiye her zaman aynı çıktıyı
// verir; bu yüzden telefondan bağımsız test edilebilir ve ileride sunucuya taşınabilir.
//
// Akış: 1) hedefleri belirle (resmiyet aralığı, sıcaklık seviyesi) → 2) her yuva için uygun
// parçaları ele → 3) tamamlanmış kombinleri üret → 4) puanla → 5) birbirinden farklı en iyi 3
// kombini seç. Hiç kombin çıkmazsa kurallar bir kademe gevşetilip tekrar denenir.

import { type BaseType, COLORS, type ColorId, type PatternId } from '../../constants/wardrobe';

export const ENGINE_VERSION = 'rules-1';

export type Occasion = 'work' | 'casual' | 'sport' | 'event' | 'dinner';

/** Varsayılan sıra; kullanım sıklığına göre ekranda yeniden sıralanır. */
export const OCCASIONS: Occasion[] = ['casual', 'work', 'dinner', 'event', 'sport'];

export type Slot = 'top' | 'bottom' | 'dress' | 'outerwear' | 'shoes';

export type EngineItem = {
  id: string;
  baseType: BaseType;
  /** Sistem kategorisinin kimliği (sneakers, coat …); kullanıcı kategorisinde null. */
  slug: string | null;
  primaryColor: ColorId;
  secondaryColor: ColorId | null;
  pattern: PatternId;
  formality: number;
  warmth: number;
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
};

export type Reason =
  | 'neutral_base'
  | 'accent_color'
  | 'tonal'
  | 'one_pattern'
  | 'warm_layer'
  | 'light_layer'
  | 'rain_ready'
  | 'occasion_match'
  | 'fresh';

export type RecommendedOutfit = {
  rank: number;
  score: number;
  reasons: Reason[];
  items: OutfitPiece[];
};

/** Kombin kurulamadığında eksik olan şey; kullanıcıya ne eklemesi gerektiğini söyler. */
export type Missing = 'top_or_dress' | 'bottom' | 'shoes' | 'outerwear';

export type EngineResult = {
  outfits: RecommendedOutfit[];
  /** Hedef sıcaklık seviyesi (1 çok hafif … 5 çok kalın) */
  warmthTarget: number;
  formalityRange: [number, number];
  rainy: boolean;
  /** Kurallar gevşetilerek mi bulundu? */
  relaxed: boolean;
  missing: Missing[];
};

// ---------------------------------------------------------------------------
// Hedefler
// ---------------------------------------------------------------------------

/** Her etkinlik bir resmiyet aralığına karşılık gelir (1 çok rahat … 5 çok resmi). */
export const FORMALITY_RANGE: Record<Occasion, [number, number]> = {
  casual: [1, 3],
  sport: [1, 2],
  work: [3, 4],
  dinner: [3, 4],
  event: [4, 5],
};

const SPORT_SLUGS = new Set(['t_shirt', 'sweatshirt', 'leggings', 'shorts', 'sneakers', 'puffer']);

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

const colorInfo = new Map<string, { family: string; neutral: boolean }>(
  COLORS.map((c) => [c.id, { family: c.family, neutral: c.neutral }]),
);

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
  /** Gevşetilmiş kurallarda aralıklar bir kademe genişler, tekrar engeli yumuşar. */
  slack: number;
};

type Candidate = { item: EngineItem; slot: Slot; base: number };

type Combo = {
  pieces: Candidate[];
  score: number;
  reasons: Reason[];
};

const PER_SLOT = 10;

export function recommend(input: EngineInput): EngineResult {
  const formality = FORMALITY_RANGE[input.occasion];
  const warmth = warmthTarget(input.weather);
  const rainy = isRainy(input.weather);

  for (const slack of [0, 1]) {
    const rules: Rules = { formality, warmth, rainy, slack };
    const outfits = run(input, rules);
    if (outfits.length > 0) {
      return { outfits, warmthTarget: warmth, formalityRange: formality, rainy, relaxed: slack > 0, missing: [] };
    }
  }

  return {
    outfits: [],
    warmthTarget: warmth,
    formalityRange: formality,
    rainy,
    relaxed: true,
    missing: findMissing(input, { formality, warmth, rainy, slack: 1 }),
  };
}

function run(input: EngineInput, rules: Rules): RecommendedOutfit[] {
  const recent = recentUse(input);
  const slots = candidatesBySlot(input, rules, recent);
  const combos = buildCombos(slots, rules, input, recent);
  const chosen = pickDiverse(combos, 3).sort((a, b) => b.score - a.score);
  return chosen.map((combo, index) => ({
    rank: index + 1,
    score: Math.round(combo.score * 100) / 100,
    reasons: combo.reasons.slice(0, 3),
    items: combo.pieces.map((p) => ({ itemId: p.item.id, slot: p.slot })),
  }));
}

type RecentUse = {
  /** Parçanın en son kaç gün önce önerildiği */
  daysAgo: Map<string, number>;
  /** Son 7 günde önerilmiş ana parça birleşimleri */
  combos: Set<string>;
};

function recentUse(input: EngineInput): RecentUse {
  const daysAgo = new Map<string, number>();
  const combos = new Set<string>();
  for (const outfit of input.history) {
    const ago = daysBetween(input.today, outfit.localDate);
    // Bugünün önerileri tekrar sayılmaz; aynı gün başka etkinlik için aynı parça önerilebilir.
    if (ago <= 0 || ago > 7) continue;
    combos.add(mainKey(outfit.items));
    for (const piece of outfit.items) {
      const prev = daysAgo.get(piece.itemId);
      if (prev === undefined || ago < prev) daysAgo.set(piece.itemId, ago);
    }
  }
  return { daysAgo, combos };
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
      // Aksesuarlar V1'de kombine eklenmiyor.
      return null;
  }
}

/** Parça bu yuva için uygun mu? Uygunsa parçanın tek başına puanı (0'a yakın = iyi). */
function eligibility(item: EngineItem, slot: Slot, rules: Rules, occasion: Occasion): number | null {
  const { formality, warmth: T, rainy, slack } = rules;
  const w = item.warmth;

  // Resmiyet: ana parçalar aralığın içinde, ayakkabı ve dış giyim bir kademe toleranslı.
  const tolerance = (slot === 'shoes' || slot === 'outerwear' ? 1 : 0) + slack;
  const fOut = outsideBy(item.formality, formality);
  if (fOut > tolerance) return null;

  // Sıcaklık
  switch (slot) {
    case 'top':
    case 'dress': {
      // 12° altında dış giyim zorunlu olduğu için içteki parça daha ince olabilir (katmanlı giyim).
      const layered = T >= 4 ? 1 : 0;
      if (w < T - 2 - layered - slack || w > T + 1 + slack) return null;
      break;
    }
    case 'bottom':
      if (w < T - 2 - slack || w > T + 2 + slack) return null;
      break;
    case 'outerwear':
      if (T <= 1 && slack === 0) return null;
      if (w > T + 1 + slack) return null;
      break;
    case 'shoes':
      if (w < T - 2 - slack || w > T + 2 + slack) return null;
      // Yağmurda ve serin havada sandalet olmaz.
      if ((rainy || T >= 3) && (item.slug === 'sandals' || w <= 1)) return null;
      break;
  }

  // Spor: ayakkabı spor ayakkabı olmalı; elbise önerilmez.
  if (occasion === 'sport') {
    if (slot === 'dress') return null;
    if (slot === 'shoes' && item.slug !== null && item.slug !== 'sneakers') return null;
  }

  return fOut * 8 + Math.abs(w - T) * 2;
}

function candidatesBySlot(input: EngineInput, rules: Rules, recent: RecentUse) {
  const bySlot = new Map<Slot, Candidate[]>();
  for (const item of input.items) {
    const slot = slotOf(item);
    if (!slot) continue;
    const penalty = eligibility(item, slot, rules, input.occasion);
    if (penalty === null) continue;
    const ago = recent.daysAgo.get(item.id);
    const repeat = ago === undefined ? 0 : ago <= 2 ? 6 : 2;
    const jitter = hash(`${input.today}|${input.occasion}|${item.id}`) * 3;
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

function buildCombos(
  slots: Map<Slot, Candidate[]>,
  rules: Rules,
  input: EngineInput,
  recent: RecentUse,
): Combo[] {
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

function scoreCombo(
  pieces: Candidate[],
  outer: Candidate | null,
  rules: Rules,
  input: EngineInput,
  recent: RecentUse,
): Combo | null {
  const T = rules.warmth;
  const upper = pieces.find((p) => p.slot === 'top' || p.slot === 'dress')!;

  // Katmanlı sıcaklık: dış giyim varsa üst parça daha hafif olabilir.
  const effective = outer ? Math.max(upper.item.warmth, outer.item.warmth) : upper.item.warmth;
  if (effective < T - 1 - rules.slack) return null;
  // Soğukta (12° altı) dış giyim gerçekten kalın olmalı: ceket yetmez, mont ya da kaban gerekir.
  if (outer && T >= 4 && outer.item.warmth < T - rules.slack) return null;

  // Tekrar engeli: aynı ana parça birleşimi son 7 günde önerildiyse kullanılmaz.
  const key = mainKey(pieces.map((p) => ({ itemId: p.item.id, slot: p.slot })));
  const repeated = recent.combos.has(key);
  if (repeated && rules.slack === 0) return null;

  const reasons: Reason[] = [];
  let score = 100;

  // Parçaların tek tek uygunluğu
  for (const piece of pieces) score -= piece.base;

  // Sıcaklık uyumu
  score -= Math.abs(effective - T) * 5;
  if (outer && T >= 4) reasons.push('warm_layer');
  else if (outer) reasons.push('light_layer');

  // Resmiyet tutarlılığı: parçalar arasında büyük fark (spor ayakkabı + abiye) cezalı.
  const levels = pieces.map((p) => p.item.formality);
  const spread = Math.max(...levels) - Math.min(...levels);
  if (spread > 2) score -= (spread - 2) * 8;

  // Üst parça son 2 günde önerildiyse ek ceza (alt ve ayakkabı tekrar edebilir).
  const upperAgo = recent.daysAgo.get(upper.item.id);
  if (upperAgo !== undefined && upperAgo <= 2) score -= 15;
  if (repeated) score -= 25;

  // Renk uyumu: nötrler her şeyle uyumlu; aynı renk ailesi uyumlu; çok renk cezalı.
  const colors = pieces.flatMap((p) => [p.item.primaryColor, p.item.secondaryColor]).filter(Boolean) as ColorId[];
  const families = new Set<string>();
  let neutralCount = 0;
  for (const color of colors) {
    const info = colorInfo.get(color);
    if (!info) continue;
    if (info.neutral) neutralCount++;
    else families.add(info.family);
  }
  if (families.size === 0) {
    score += 4;
    reasons.push('neutral_base');
  } else if (families.size === 1) {
    if (neutralCount > 0) {
      score += 8;
      reasons.push('accent_color');
    } else {
      score += 6;
      reasons.push('tonal');
    }
  } else if (families.size === 2) {
    score -= 2;
  } else {
    score -= (families.size - 2) * 12;
  }

  // Desen: en fazla bir desenli parça.
  const patterned = pieces.filter((p) => p.item.pattern !== 'solid').length;
  if (patterned === 1) {
    score += 2;
    reasons.push('one_pattern');
  } else if (patterned > 1) {
    score -= (patterned - 1) * 15;
  }

  // Yağmura hazırlık
  if (rules.rainy) {
    const shoe = pieces.find((p) => p.slot === 'shoes');
    const goodShoe = shoe && (shoe.item.slug === 'boots' || shoe.item.slug === 'sneakers');
    const goodOuter = outer && ['trench_coat', 'coat', 'puffer'].includes(outer.item.slug ?? '');
    if (goodShoe) score += 4;
    else score -= 6; // babet, topuklu: yağmurda rahatsız
    if (goodOuter) score += 3;
    // "Yağmura hazır" yalnızca ayakkabı da uygunsa söylenir.
    if (goodShoe) reasons.push('rain_ready');
  }

  // Etkinliğe özel küçük tercihler
  let occasionBonus = 0;
  if (input.occasion === 'event' && upper.slot === 'dress') occasionBonus += 6;
  if (input.occasion === 'work' && outer?.item.slug === 'blazer') occasionBonus += 4;
  if (input.occasion === 'sport') {
    occasionBonus += pieces.filter((p) => p.item.slug && SPORT_SLUGS.has(p.item.slug)).length * 3;
    score -= pieces.filter((p) => p.item.slug && !SPORT_SLUGS.has(p.item.slug)).length * 8;
  }
  if (occasionBonus > 0) reasons.push('occasion_match');
  score += occasionBonus;

  // Hiçbir parçası son 7 günde önerilmemiş kombin
  if (pieces.every((p) => !recent.daysAgo.has(p.item.id))) {
    score += 2;
    reasons.push('fresh');
  }

  // Öncelik: etkinlik ve hava gerekçeleri renk gerekçelerinden önce gösterilsin.
  const order: Reason[] = [
    'occasion_match',
    'warm_layer',
    'rain_ready',
    'light_layer',
    'accent_color',
    'tonal',
    'neutral_base',
    'one_pattern',
    'fresh',
  ];
  reasons.sort((a, b) => order.indexOf(a) - order.indexOf(b));

  return { pieces, score, reasons };
}

/** En iyi kombinlerden birbirinden farklı olanları seçer: her biri en az bir ana parçada ayrışır. */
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
      // Seçilenlerle paylaşılan her parça için ceza: ana parça 20, diğerleri 6.
      let shared = 0;
      for (const other of chosen) {
        for (const piece of combo.pieces) {
          if (other.pieces.some((p) => p.item.id === piece.item.id)) {
            shared += MAIN_SLOTS.includes(piece.slot) ? 20 : 6;
          }
        }
      }
      const value = combo.score - shared;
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

/** Kombin kurulamadıysa hangi yuvada uygun parça olmadığını bulur. */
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
  if (rules.warmth >= 4 && !has('outerwear')) missing.push('outerwear');
  // Parçalar tek tek uygun ama birlikte kombin olmuyorsa (örneğin dış giyim çok ince)
  if (missing.length === 0) missing.push(rules.warmth >= 4 ? 'outerwear' : 'top_or_dress');
  return missing;
}
