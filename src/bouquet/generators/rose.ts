import { clamp, mixHex, sampleFourStopGradient, smoothstep } from '../color';
import { buildWordStream } from '../text';
import type { ColorVariant, GlyphCell, GlyphStamp } from '../types';

export const STAMP_CELL_W = 6.6;
export const STAMP_CELL_H = 10.6;

interface PetalLayer {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  tilt: number;
  cupDepth: number;
  rimBoost: number;
  layerOrder: number;
}

const ROSE_LAYERS: readonly PetalLayer[] = [
  // Outer broad petals (back-to-front ring)
  { cx: -0.44, cy: -0.10, rx: 0.46, ry: 0.38, tilt: -0.45, cupDepth: 0.25, rimBoost: 0.82, layerOrder: 1 },
  { cx: 0.44, cy: -0.08, rx: 0.46, ry: 0.38, tilt: 0.45, cupDepth: 0.22, rimBoost: 0.75, layerOrder: 1 },
  { cx: 0.0, cy: -0.36, rx: 0.52, ry: 0.34, tilt: 0.0, cupDepth: 0.20, rimBoost: 0.90, layerOrder: 2 },
  { cx: -0.52, cy: 0.18, rx: 0.44, ry: 0.36, tilt: -0.55, cupDepth: 0.30, rimBoost: 0.84, layerOrder: 3 },
  { cx: 0.52, cy: 0.20, rx: 0.44, ry: 0.36, tilt: 0.55, cupDepth: 0.28, rimBoost: 0.74, layerOrder: 3 },
  { cx: 0.0, cy: 0.34, rx: 0.56, ry: 0.34, tilt: 0.02, cupDepth: 0.34, rimBoost: 0.88, layerOrder: 4 },

  // Middle cupped petals
  { cx: -0.28, cy: -0.16, rx: 0.36, ry: 0.28, tilt: -0.30, cupDepth: 0.38, rimBoost: 0.92, layerOrder: 5 },
  { cx: 0.29, cy: -0.15, rx: 0.36, ry: 0.28, tilt: 0.32, cupDepth: 0.35, rimBoost: 0.84, layerOrder: 5 },
  { cx: -0.24, cy: 0.14, rx: 0.38, ry: 0.28, tilt: -0.22, cupDepth: 0.42, rimBoost: 0.90, layerOrder: 6 },
  { cx: 0.25, cy: 0.15, rx: 0.38, ry: 0.28, tilt: 0.24, cupDepth: 0.40, rimBoost: 0.85, layerOrder: 6 },
  { cx: 0.0, cy: 0.20, rx: 0.42, ry: 0.26, tilt: 0.0, cupDepth: 0.46, rimBoost: 0.95, layerOrder: 7 },

  // Inner tight spiral bud heart
  { cx: -0.12, cy: -0.06, rx: 0.25, ry: 0.19, tilt: -0.25, cupDepth: 0.55, rimBoost: 0.96, layerOrder: 8 },
  { cx: 0.13, cy: -0.04, rx: 0.24, ry: 0.19, tilt: 0.28, cupDepth: 0.55, rimBoost: 0.92, layerOrder: 9 },
  { cx: 0.0, cy: -0.02, rx: 0.17, ry: 0.13, tilt: 0.05, cupDepth: 0.68, rimBoost: 1.0, layerOrder: 10 },
];

export function generateRoseStamp(
  color: ColorVariant,
  words: readonly string[],
  customWords?: string
): GlyphStamp {
  const cols = 38;
  const rows = 32;
  const centerCol = (cols - 1) / 2;
  const centerRow = rows * 0.47;
  const anchorCol = Math.round(centerCol);
  const anchorRow = Math.round(rows * 0.84);

  const halfWidthPx = (cols * STAMP_CELL_W) / 2;
  const stream = buildWordStream(words, customWords);
  const sepalStream = buildWordStream(['yaprak', 'gül']);
  const cells: GlyphCell[] = [];

  for (let row = 0; row < rows; row++) {
    let streamIdx = (row * 5) % stream.length;
    let sepalIdx = (row * 3) % sepalStream.length;

    for (let col = 0; col < cols; col++) {
      const nx = ((col - centerCol) * STAMP_CELL_W) / (halfWidthPx * 0.88);
      const ny = ((row - centerRow) * STAMP_CELL_H) / (halfWidthPx * 0.84);

      let activeLayer: PetalLayer | null = null;
      let activeDist = 99;
      let shadowFromFront = 0;

      for (const layer of ROSE_LAYERS) {
        const dx = nx - layer.cx;
        const dy = ny - layer.cy;
        const cosT = Math.cos(layer.tilt);
        const sinT = Math.sin(layer.tilt);
        const lx = dx * cosT + dy * sinT;
        const ly = -dx * sinT + dy * cosT;

        // Subtle organic ruffle along petal upper rim
        const ruffle = 0.035 * Math.sin(lx * 9.5 + layer.layerOrder * 1.7);
        const dist = Math.hypot(lx / layer.rx, (ly + ruffle) / layer.ry);

        if (dist <= 1.0) {
          if (!activeLayer || layer.layerOrder >= activeLayer.layerOrder) {
            activeLayer = layer;
            activeDist = dist;
          }
        } else if (activeLayer && layer.layerOrder > activeLayer.layerOrder && dist < 1.24) {
          // Cast ambient occlusion shadow from overlapping inner petal onto outer petal
          const ao = 1 - (dist - 1.0) / 0.24;
          shadowFromFront = Math.max(shadowFromFront, ao * 0.44);
        }
      }

      if (activeLayer) {
        // Directional top-left light + curled petal rim highlight + spiral heart swirl
        const directional = clamp(0.54 - nx * 0.24 - ny * 0.28, 0.08, 0.95);
        const rim = smoothstep(0.68, 0.99, activeDist) * activeLayer.rimBoost * 0.46;
        const innerSwirl =
          activeLayer.layerOrder >= 8
            ? 0.22 * Math.sin(Math.atan2(ny + 0.03, nx) * 3 + Math.hypot(nx, ny) * 16)
            : 0;

        const luminance = clamp(
          directional * (1 - activeLayer.cupDepth * 0.28) + rim + innerSwirl - shadowFromFront,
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
          alpha: clamp(0.76 + luminance * 0.24, 0.75, 1),
          luminance,
          part: activeLayer.layerOrder >= 9 ? 'center' : 'petal',
        });
        continue;
      }

      // Emerald calyx sepals cradling the lower rose cup down to the stem anchor
      if (ny > 0.46 && ny < 1.06) {
        const t = (ny - 0.46) / 0.6;
        const calyxHalfW = 0.42 * (1 - t * 0.76) + 0.08 * Math.cos(nx * 14);
        const leftWhisker =
          ny < 0.78 && Math.abs(nx + (0.28 + (0.78 - ny) * 0.62)) < 0.09 * (0.82 - ny);
        const rightWhisker =
          ny < 0.78 && Math.abs(nx - (0.28 + (0.78 - ny) * 0.62)) < 0.09 * (0.82 - ny);

        if (Math.abs(nx) <= calyxHalfW || leftWhisker || rightWhisker) {
          const sepalLight = clamp(0.55 - nx * 0.3 - (ny - 0.5) * 0.25, 0.15, 0.92);
          const ch = sepalStream[sepalIdx % sepalStream.length];
          sepalIdx++;
          cells.push({
            col,
            row,
            char: ch,
            colorHex: mixHex('#144024', '#63cf85', sepalLight),
            alpha: 0.94,
            luminance: sepalLight,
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
