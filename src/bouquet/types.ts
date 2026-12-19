export type FlowerSpecies = 'rose' | 'tulip' | 'lily';

export interface ColorVariant {
  id: string;
  label: string;
  shadowHex: string;
  primaryHex: string;
  highlightHex: string;
  accentHex: string;
}

export interface FlowerAssetMeta {
  id: string;
  species: FlowerSpecies;
  displayName: string;
  description: string;
  assetVersion: 1;
  license: 'project-procedural';
  supportedColors: ColorVariant[];
  defaultColorId: string;
  defaultScale: number;
  visualWeight: number;
  headRadiusPx: number;
  stampCols: number;
  stampRows: number;
  headAnchor: { x: number; y: number };
  defaultWords: string[];
}

export interface WrappingOption {
  id: string;
  label: string;
  isNone?: boolean;
  paperDarkHex: string;
  paperMidHex: string;
  paperLightHex: string;
  innerLiningHex: string;
  words: string[];
}

export interface RibbonOption {
  id: string;
  label: string;
  darkHex: string;
  primaryHex: string;
  highlightHex: string;
  words: string[];
}

export interface ManualPlacementOverride {
  position?: { x: number; y: number };
  rotation?: number;
  scale?: number;
  zIndex?: number;
}

export interface BouquetFlowerItem {
  assetId: string;
  colorVariantId: string;
  customColorHex?: string;
  quantity: number;
  manualOverrides?: ManualPlacementOverride[];
}

export type WordWeaveScope = 'petals-only' | 'whole-bouquet';
export type AsciiGlyphStyle = 'words' | 'classic-ascii';

export interface BouquetLayerTexts {
  flowerWords?: string;
  roseWords?: string;
  tulipWords?: string;
  lilyWords?: string;
  paperWords?: string;
  ribbonWords?: string;
  leafWords?: string;
}

export interface BouquetDesign {
  schemaVersion: 1;
  seed: number;
  flowers: BouquetFlowerItem[];
  wrappingId: string;
  ribbonId: string;
  customWrappingHex?: string;
  customRibbonHex?: string;
  customWords?: string;
  layerTexts?: BouquetLayerTexts;
  wordScope?: WordWeaveScope;
  glyphStyle?: AsciiGlyphStyle;
}

export interface GlyphCell {
  col: number;
  row: number;
  char: string;
  colorHex: string;
  alpha: number;
  luminance: number;
  part: 'petal' | 'center' | 'sepal' | 'stem' | 'leaf' | 'wrap-back' | 'wrap-front' | 'ribbon' | 'sparkle';
}

export interface GlyphStamp {
  cols: number;
  rows: number;
  anchorCol: number;
  anchorRow: number;
  cells: GlyphCell[];
}

export interface PlacedFlowerStem {
  instanceKey: string;
  assetId: string;
  species: FlowerSpecies;
  colorVariant: ColorVariant;
  headX: number;
  headY: number;
  rotationRad: number;
  scale: number;
  layerRow: number;
  zIndex: number;
  stemControlX: number;
  stemControlY: number;
  stemEndX: number;
  stemEndY: number;
}

export interface BouquetLayout {
  sceneWidth: number;
  sceneHeight: number;
  tiePoint: { x: number; y: number };
  baseEndPoint: { x: number; y: number };
  stems: PlacedFlowerStem[];
}
