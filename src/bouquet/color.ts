import type { ColorVariant, FlowerSpecies, RibbonOption, WrappingOption } from './types';

export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.startsWith('#') ? hex.slice(1) : hex;
  const num = Number.parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const rr = clamp(Math.round(r), 0, 255).toString(16).padStart(2, '0');
  const gg = clamp(Math.round(g), 0, 255).toString(16).padStart(2, '0');
  const bb = clamp(Math.round(b), 0, 255).toString(16).padStart(2, '0');
  return `#${rr}${gg}${bb}`;
}

export function mixHex(hexA: string, hexB: string, t: number): string {
  const factor = clamp(t, 0, 1);
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  return rgbToHex(
    r1 + (r2 - r1) * factor,
    g1 + (g2 - g1) * factor,
    b1 + (b2 - b1) * factor
  );
}

/**
 * Maps a normalized lighting value (0..1) across a 4-stop botanical ramp:
 * shadow -> primary -> highlight -> specular accent.
 */
export function sampleFourStopGradient(
  shadowHex: string,
  primaryHex: string,
  highlightHex: string,
  accentHex: string,
  light: number
): string {
  const l = clamp(light, 0, 1);
  if (l < 0.45) {
    return mixHex(shadowHex, primaryHex, l / 0.45);
  }
  if (l < 0.82) {
    return mixHex(primaryHex, highlightHex, (l - 0.45) / 0.37);
  }
  return mixHex(highlightHex, accentHex, (l - 0.82) / 0.18);
}

/**
 * Generates a full 4-stop 3D volumetric botanical palette from any user-picked hex color.
 */
export function deriveFlowerColorFromHex(hex: string, species: FlowerSpecies): ColorVariant {
  return {
    id: `custom-${hex}`,
    label: 'Özel Renk',
    shadowHex: mixHex('#12070d', hex, 0.34),
    primaryHex: hex,
    highlightHex: mixHex(hex, '#ffffff', 0.48),
    accentHex: species === 'lily' ? '#ffd166' : mixHex(hex, '#ffffff', 0.82),
  };
}

export function deriveWrappingFromHex(hex: string): WrappingOption {
  return {
    id: `wrap-custom-${hex}`,
    label: 'Özel Renk',
    paperDarkHex: mixHex('#140d09', hex, 0.44),
    paperMidHex: hex,
    paperLightHex: mixHex(hex, '#fff7ed', 0.46),
    innerLiningHex: mixHex('#0b0806', hex, 0.24),
    words: ['kâğıt', 'buket', 'solmayan'],
  };
}

export function deriveRibbonFromHex(hex: string): RibbonOption {
  return {
    id: `ribbon-custom-${hex}`,
    label: 'Özel Renk',
    darkHex: mixHex('#15080d', hex, 0.42),
    primaryHex: hex,
    highlightHex: mixHex(hex, '#ffffff', 0.48),
    words: ['kurdele', 'bağ'],
  };
}
