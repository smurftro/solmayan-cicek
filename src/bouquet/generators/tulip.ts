import { clamp, mixHex, sampleFourStopGradient, smoothstep } from '../color';
import { buildWordStream } from '../text';
import type { ColorVariant, GlyphCell, GlyphStamp } from '../types';
import { STAMP_CELL_H, STAMP_CELL_W } from './rose';

interface TulipPetalHit {
  layer: number;
  localU: number; // -1..1 across petal width
  localV: number; // 0..1 base to tip
  edgeDist: number;
}

function evalTulipPetal(
  nx: number,
  ny: number,
  baseOffsetX: number,
  tipOffsetX: number,
  baseY: number,
  tipY: number,
  maxWidth: number,
  layer: number
): TulipPetalHit | null {
  if (ny > baseY || ny < tipY) {
    return null;
  }
  const v = (baseY - ny) / (baseY - tipY); // 0 at base, 1 at pointed crown tip

  // Smooth S-curve from gathered U-cup base out toward distinct 3-lobed crown tips
  const bellyOut = Math.sin(v * Math.PI * 0.82) * baseOffsetX * 0.55;
  const centerCurve = baseOffsetX * (1 - v) + tipOffsetX * Math.pow(v, 1.15) + bellyOut;

  // Plump lower cup (v=0.15..0.55) tapering sharply into a distinct pointed tulip petal tip (v->1)
  const cupEnvelope =
    v < 0.35
      ? Math.pow(clamp(v / 0.35, 0.05, 1), 0.42)
      : Math.pow(clamp((1 - v) / 0.65, 0, 1), 0.72);
  const widthProfile = maxWidth * cupEnvelope;

  if (widthProfile <= 0.018) {
    return null;
  }

  const u = (nx - centerCurve) / widthProfile;
  if (Math.abs(u) > 1.0) {
    return null;
  }

  return {
    layer,
    localU: u,
    localV: v,
    edgeDist: 1.0 - Math.abs(u),
  };
}

export function generateTulipStamp(
  color: ColorVariant,
  words: readonly string[],
  customWords?: string
): GlyphStamp {
  const cols = 34;
  const rows = 32;
  const centerCol = (cols - 1) / 2;
  const centerRow = rows * 0.50;
  const anchorCol = Math.round(centerCol);
  const anchorRow = Math.round(rows * 0.86);

  const scalePx = (cols * STAMP_CELL_W) / 2;
  const stream = buildWordStream(words, customWords);
  const sepalStream = buildWordStream(['sap', 'lale']);
  const cells: GlyphCell[] = [];

  for (let row = 0; row < rows; row++) {
    let streamIdx = (row * 4) % stream.length;
    let sepalIdx = (row * 2) % sepalStream.length;

    for (let col = 0; col < cols; col++) {
      const nx = ((col - centerCol) * STAMP_CELL_W) / (scalePx * 0.90);
      const ny = ((row - centerRow) * STAMP_CELL_H) / (scalePx * 0.90);

      // 3 unmistakable pointed tulip crown lobes with clean V-clefts at the top
      // while uniting smoothly into a rounded U-shaped cup at the bottom!
      const candidates: Array<TulipPetalHit | null> = [
        // Subtle inner-back petal peaks visible inside the V-clefts
        evalTulipPetal(nx, ny, -0.14, -0.25, 0.45, -0.74, 0.24, 1),
        evalTulipPetal(nx, ny, 0.14, 0.25, 0.45, -0.74, 0.24, 1),
        // Left & right outer flaring goblet petals with distinct outer tips
        evalTulipPetal(nx, ny, -0.24, -0.52, 0.60, -0.82, 0.42, 2),
        evalTulipPetal(nx, ny, 0.24, 0.52, 0.60, -0.82, 0.42, 2),
        // Central tall pointed front petal
        evalTulipPetal(nx, ny, 0.0, 0.0, 0.62, -0.88, 0.43, 3),
      ];

      let topHit: TulipPetalHit | null = null;
      let underOverlapShadow = 0;

      for (const hit of candidates) {
        if (!hit) continue;
        if (!topHit || hit.layer >= topHit.layer) {
          if (topHit && hit.layer > topHit.layer && hit.edgeDist < 0.26) {
            underOverlapShadow = 0.30;
          }
          topHit = hit;
        }
      }

      if (topHit) {
        const normalX = topHit.localU * 0.78;
        const normalY = (0.45 - topHit.localV) * 0.65;
        const normalZ = Math.sqrt(clamp(1 - normalX * normalX - normalY * normalY, 0.05, 1));

        const diffuse = clamp(-normalX * 0.48 - normalY * 0.52 + normalZ * 0.7, 0.08, 1.0);
        const rimGlow = smoothstep(0.20, 0.0, topHit.edgeDist) * 0.30;
        const tipWarmth = smoothstep(0.55, 0.98, topHit.localV) * 0.24;
        const backDim = topHit.layer === 1 ? 0.32 : topHit.layer === 2 ? 0.06 : 0;
        const ridge = 0.05 * Math.cos(topHit.localU * 14);

        const luminance = clamp(
          diffuse + rimGlow + tipWarmth + ridge - backDim - underOverlapShadow,
          0.08,
          1.0
        );

        const ch = stream[streamIdx % stream.length];
        streamIdx++;

        cells.push({
          col,
          row,
          char: ch,
          colorHex: sampleFourStopGradient(
            color.shadowHex,
            color.primaryHex,
            color.highlightHex,
            color.accentHex,
            luminance
          ),
          alpha: clamp(0.84 + luminance * 0.16, 0.84, 1),
          luminance,
          part: 'petal',
        });
        continue;
      }

      // Smooth green receptacle collar at the base of the tulip goblet
      if (ny >= 0.56 && ny <= 1.0) {
        const t = (ny - 0.56) / 0.44;
        const collarW = 0.22 * (1 - t * 0.55);
        if (Math.abs(nx) <= collarW) {
          const greenLight = clamp(0.58 - nx * 0.45, 0.18, 0.92);
          const ch = sepalStream[sepalIdx % sepalStream.length];
          sepalIdx++;
          cells.push({
            col,
            row,
            char: ch,
            colorHex: mixHex('#164628', '#74dc96', greenLight),
            alpha: 0.95,
            luminance: greenLight,
            part: 'sepal',
          });
        }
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
