import { clamp, mixHex, sampleFourStopGradient, smoothstep } from '../color';
import { buildWordStream } from '../text';
import type { ColorVariant, GlyphCell, GlyphStamp } from '../types';
import { STAMP_CELL_H, STAMP_CELL_W } from './rose';

interface LilyTepalSpec {
  angleRad: number;
  length: number;
  maxHalfWidth: number;
  bend: number;
  isInnerFront: boolean;
}

// 6 evenly-spaced star rays (-90°, -30°, +30°, +90°, +150°, -150°) with slender lanceolate profiles
// so all 6 star tips and deep V-valleys read unmistakably with zero top clipping!
const LILY_TEPALS: readonly LilyTepalSpec[] = [
  // 3 Outer tepals (back star triad)
  { angleRad: -Math.PI * 0.5, length: 0.78, maxHalfWidth: 0.18, bend: 0.02, isInnerFront: false },
  { angleRad: Math.PI * (1 / 6), length: 0.78, maxHalfWidth: 0.18, bend: -0.03, isInnerFront: false },
  { angleRad: Math.PI * (5 / 6), length: 0.78, maxHalfWidth: 0.18, bend: 0.03, isInnerFront: false },
  // 3 Inner primary tepals (front star triad)
  { angleRad: -Math.PI * (1 / 6), length: 0.80, maxHalfWidth: 0.20, bend: -0.03, isInnerFront: true },
  { angleRad: -Math.PI * (5 / 6), length: 0.80, maxHalfWidth: 0.20, bend: 0.03, isInnerFront: true },
  { angleRad: Math.PI * 0.5, length: 0.75, maxHalfWidth: 0.19, bend: 0.01, isInnerFront: true },
];

const STAMEN_ANGLES: readonly number[] = [-1.95, -1.25, -0.55, 0.25, 2.55];

export function generateLilyStamp(
  color: ColorVariant,
  words: readonly string[],
  customWords?: string
): GlyphStamp {
  const cols = 44;
  const rows = 38;
  const centerCol = (cols - 1) / 2;
  const centerRow = rows * 0.49;
  const anchorCol = Math.round(centerCol);
  const anchorRow = Math.round(rows * 0.82);

  const radiusPx = (cols * STAMP_CELL_W) / 2;
  const stream = buildWordStream(words, customWords);
  const cells: GlyphCell[] = [];

  for (let row = 0; row < rows; row++) {
    let streamIdx = (row * 6) % stream.length;

    for (let col = 0; col < cols; col++) {
      const nx = ((col - centerCol) * STAMP_CELL_W) / (radiusPx * 0.96);
      const ny = ((row - centerRow) * STAMP_CELL_H) / (radiusPx * 0.92);

      // 1. Golden pollen anthers & delicate filaments at center throat
      let hitStamen: 'anther' | 'filament' | null = null;
      for (const ang of STAMEN_ANGLES) {
        const len = 0.36;
        const tipX = Math.cos(ang) * len;
        const tipY = Math.sin(ang) * len * 0.9 - 0.02;
        if (Math.hypot(nx - tipX, ny - tipY) <= 0.058) {
          hitStamen = 'anther';
          break;
        }
        const dot = nx * tipX + ny * tipY;
        const lenSq = tipX * tipX + tipY * tipY;
        const proj = clamp(dot / lenSq, 0, 1);
        if (proj > 0.14 && proj < 0.94) {
          const curveOffset = Math.sin(proj * Math.PI) * 0.025;
          const fx = tipX * proj + curveOffset;
          const fy = tipY * proj - curveOffset;
          if (Math.hypot(nx - fx, ny - fy) < 0.026) {
            hitStamen = 'filament';
          }
        }
      }

      if (hitStamen === 'anther') {
        cells.push({
          col,
          row,
          char: '*',
          colorHex: color.accentHex,
          alpha: 1,
          luminance: 0.98,
          part: 'center',
        });
        continue;
      }

      // 2. Evaluate the 6 distinct star-shaped lanceolate tepals
      let bestTepal: {
        spec: LilyTepalSpec;
        along: number;
        acrossNorm: number;
      } | null = null;

      for (const spec of LILY_TEPALS) {
        const dirX = Math.cos(spec.angleRad);
        const dirY = Math.sin(spec.angleRad);
        const perpX = -dirY;
        const perpY = dirX;

        const rawAlong = nx * dirX + ny * dirY;
        if (rawAlong < -0.04 || rawAlong > spec.length) {
          continue;
        }
        const t = clamp((rawAlong + 0.04) / (spec.length + 0.04), 0, 1);
        const bendShift = spec.bend * t * t;
        const across = nx * perpX + ny * perpY - bendShift;

        // Sharp star-ray silhouette: slender neck, fuller mid-blade, sharp pointed tip
        const halfW =
          spec.maxHalfWidth *
            Math.pow(Math.sin(t * Math.PI), 0.78) *
            (1.14 - 0.32 * t) +
          (t < 0.15 ? 0.045 * (1 - t / 0.15) : 0);

        if (halfW <= 0.012) continue;
        const acrossNorm = Math.abs(across) / halfW;

        if (acrossNorm <= 1.0) {
          if (
            !bestTepal ||
            (spec.isInnerFront && !bestTepal.spec.isInnerFront) ||
            (spec.isInnerFront === bestTepal.spec.isInnerFront && acrossNorm < bestTepal.acrossNorm)
          ) {
            bestTepal = { spec, along: t, acrossNorm };
          }
        }
      }

      if (hitStamen === 'filament' && bestTepal) {
        cells.push({
          col,
          row,
          char: '~',
          colorHex: mixHex('#8fd694', color.accentHex, 0.55),
          alpha: 0.95,
          luminance: 0.88,
          part: 'center',
        });
        continue;
      }

      if (bestTepal) {
        const { spec, along, acrossNorm } = bestTepal;
        const marginHighlight = smoothstep(0.62, 0.98, acrossNorm) * 0.40;
        const midrib = (1 - smoothstep(0.0, 0.15, acrossNorm)) * 0.20;
        const directional = clamp(0.52 - nx * 0.18 - ny * 0.2, 0.15, 0.92);
        const layerBoost = spec.isInnerFront ? 0.10 : -0.10;

        const luminance = clamp(
          directional + marginHighlight + midrib + along * 0.16 + layerBoost,
          0.12,
          1.0
        );

        let cellColor = sampleFourStopGradient(
          color.shadowHex,
          color.primaryHex,
          color.highlightHex,
          '#ffffff',
          luminance
        );

        if (along < 0.16) {
          cellColor = mixHex('#58b870', cellColor, along / 0.16);
        }

        const ch = stream[streamIdx % stream.length];
        streamIdx++;

        cells.push({
          col,
          row,
          char: ch,
          colorHex: cellColor,
          alpha: clamp(0.84 + luminance * 0.16, 0.84, 1),
          luminance,
          part: along < 0.15 ? 'center' : 'petal',
        });
        continue;
      }

      // Base stem attachment below lower petal
      if (ny > 0.66 && ny < 0.90 && Math.abs(nx) < 0.09) {
        cells.push({
          col,
          row,
          char: '|',
          colorHex: '#3fa362',
          alpha: 0.9,
          luminance: 0.6,
          part: 'sepal',
        });
      }
    }
  }

  return {
    cols,
    rows,
    anchorCol,
    anchorRow,
    cells,
  };
}
