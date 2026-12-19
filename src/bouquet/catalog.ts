import type {
  BouquetDesign,
  ColorVariant,
  FlowerAssetMeta,
  RibbonOption,
  WrappingOption,
} from './types';

export const MAX_BOUQUET_FLOWERS = 15;

export const FLOWER_CATALOG: readonly FlowerAssetMeta[] = [
  {
    id: 'flower-rose',
    species: 'rose',
    displayName: 'Gül',
    description: 'Spiral katmanlı kadife taç yapraklar; buketin romantik odak çiçeği.',
    assetVersion: 1,
    license: 'project-procedural',
    defaultColorId: 'rose-crimson',
    defaultScale: 1.0,
    visualWeight: 2,
    headRadiusPx: 62,
    stampCols: 38,
    stampRows: 32,
    headAnchor: { x: 0.5, y: 0.84 },
    defaultWords: ['gül', 'sevgi', 'zarafet'],
    supportedColors: [
      {
        id: 'rose-crimson',
        label: 'Kadife Kırmızı',
        shadowHex: '#4b0816',
        primaryHex: '#d81e43',
        highlightHex: '#ff8da1',
        accentHex: '#ffccd5',
      },
      {
        id: 'rose-blush',
        label: 'Toz Pembe',
        shadowHex: '#591d36',
        primaryHex: '#df658f',
        highlightHex: '#ffc2d6',
        accentHex: '#ffe8f0',
      },
      {
        id: 'rose-ivory',
        label: 'Fildişi Beyaz',
        shadowHex: '#4b4640',
        primaryHex: '#cfc7b8',
        highlightHex: '#fff9ed',
        accentHex: '#ffffff',
      },
    ],
  },
  {
    id: 'flower-tulip',
    species: 'tulip',
    displayName: 'Lale',
    description: 'Yumuşak kadeh formlu üçlü taç yapraklar; sıcak ışık geçişli modern görünüm.',
    assetVersion: 1,
    license: 'project-procedural',
    defaultColorId: 'tulip-coral',
    defaultScale: 0.95,
    visualWeight: 1,
    headRadiusPx: 54,
    stampCols: 34,
    stampRows: 32,
    headAnchor: { x: 0.5, y: 0.86 },
    defaultWords: ['lale', 'bahar', 'umut'],
    supportedColors: [
      {
        id: 'tulip-coral',
        label: 'Mercan Pembe',
        shadowHex: '#4f1222',
        primaryHex: '#e26a82',
        highlightHex: '#ffbecb',
        accentHex: '#fff3f6',
      },
      {
        id: 'tulip-ruby',
        label: 'Yakut Kırmızı',
        shadowHex: '#450a16',
        primaryHex: '#cf344d',
        highlightHex: '#ff96a6',
        accentHex: '#ffe3e8',
      },
      {
        id: 'tulip-amber',
        label: 'Günışığı Sarı',
        shadowHex: '#5c3807',
        primaryHex: '#ebb028',
        highlightHex: '#ffe98a',
        accentHex: '#fff8d6',
      },
    ],
  },
  {
    id: 'flower-lily',
    species: 'lily',
    displayName: 'Zambak',
    description: 'Altı yapraklı yıldız form ve altın polen uçları; gösterişli ve hacimli tasarım.',
    assetVersion: 1,
    license: 'project-procedural',
    defaultColorId: 'lily-starlight',
    defaultScale: 1.14,
    visualWeight: 3,
    headRadiusPx: 70,
    stampCols: 44,
    stampRows: 38,
    headAnchor: { x: 0.5, y: 0.82 },
    defaultWords: ['zambak', 'ışık', 'aç'],
    supportedColors: [
      {
        id: 'lily-starlight',
        label: 'Yıldız Beyazı',
        shadowHex: '#474c5e',
        primaryHex: '#cfd6e6',
        highlightHex: '#ffffff',
        accentHex: '#ffd166',
      },
      {
        id: 'lily-stargazer',
        label: 'Stargazer Pembe',
        shadowHex: '#541435',
        primaryHex: '#e04886',
        highlightHex: '#ffd6e7',
        accentHex: '#ffd46b',
      },
    ],
  },
];

export const WRAPPING_OPTIONS: readonly WrappingOption[] = [
  {
    id: 'wrap-kraft',
    label: 'Sıcak Kraft Kağıt',
    paperDarkHex: '#3a2819',
    paperMidHex: '#8f6d4f',
    paperLightHex: '#dec1a1',
    innerLiningHex: '#17100a',
    words: ['kâğıt', 'buket', 'solmayan'],
  },
  {
    id: 'wrap-blush',
    label: 'Pudra Mauve Kağıt',
    paperDarkHex: '#4f3040',
    paperMidHex: '#96627c',
    paperLightHex: '#d9a3be',
    innerLiningHex: '#2d1a24',
    words: ['kâğıt', 'zarafet', 'hediye'],
  },
  {
    id: 'wrap-midnight',
    label: 'Gece Mat Siyah',
    paperDarkHex: '#181a24',
    paperMidHex: '#303548',
    paperLightHex: '#57607d',
    innerLiningHex: '#101219',
    words: ['gece', 'buket', 'ışık'],
  },
  {
    id: 'wrap-none',
    label: 'Ambalajsız (Doğal Saplar)',
    isNone: true,
    paperDarkHex: '#000000',
    paperMidHex: '#000000',
    paperLightHex: '#000000',
    innerLiningHex: '#000000',
    words: [],
  },
];

export const RIBBON_OPTIONS: readonly RibbonOption[] = [
  {
    id: 'ribbon-crimson',
    label: 'Gül Kurusu Kurdele',
    darkHex: '#4f1824',
    primaryHex: '#b85468',
    highlightHex: '#f0a6b3',
    words: ['kurdele', 'bağ'],
  },
  {
    id: 'ribbon-gold',
    label: 'Sıcak Altın',
    darkHex: '#5c4110',
    primaryHex: '#c89632',
    highlightHex: '#ffe394',
    words: ['kurdele', 'ışıltı'],
  },
  {
    id: 'ribbon-rose',
    label: 'İpek Pembe',
    darkHex: '#5c2841',
    primaryHex: '#cf6d98',
    highlightHex: '#ffc7df',
    words: ['kurdele', 'sevgi'],
  },
];

/**
 * Stage 1 canonical multi-species showcase bouquet combining Rose, Tulip, and Lily
 * inside Kraft paper and a Crimson ribbon.
 */
export const STAGE_1_SHOWCASE_DESIGN: BouquetDesign = {
  schemaVersion: 1,
  seed: 20261218,
  wrappingId: 'wrap-kraft',
  ribbonId: 'ribbon-crimson',
  flowers: [
    { assetId: 'flower-lily', colorVariantId: 'lily-starlight', quantity: 2 },
    { assetId: 'flower-rose', colorVariantId: 'rose-crimson', quantity: 3 },
    { assetId: 'flower-tulip', colorVariantId: 'tulip-coral', quantity: 3 },
  ],
};

export function getFlowerMeta(assetId: string): FlowerAssetMeta {
  const found = FLOWER_CATALOG.find((item) => item.id === assetId);
  if (!found) {
    throw new Error(`Bilinmeyen çiçek varlığı: ${assetId}`);
  }
  return found;
}

export function getFlowerColorVariant(meta: FlowerAssetMeta, colorVariantId: string): ColorVariant {
  return (
    meta.supportedColors.find((c) => c.id === colorVariantId) ??
    meta.supportedColors[0]
  );
}

export function getWrappingOption(wrappingId: string): WrappingOption {
  return WRAPPING_OPTIONS.find((w) => w.id === wrappingId) ?? WRAPPING_OPTIONS[0];
}

export function getRibbonOption(ribbonId: string): RibbonOption {
  return RIBBON_OPTIONS.find((r) => r.id === ribbonId) ?? RIBBON_OPTIONS[0];
}
