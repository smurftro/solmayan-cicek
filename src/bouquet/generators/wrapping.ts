import { clamp, mixHex, smoothstep } from '../color';
import { buildWordStream } from '../text';
import type { GlyphCell, RibbonOption, WrappingOption } from '../types';

export const SCENE_CELL_W = 6.4;
export const SCENE_CELL_H = 10.4;

export interface SceneGrid {
  cols: number;
  rows: number;
}

export function getSceneGrid(sceneWidth: number, sceneHeight: number): SceneGrid {
  return {
    cols: Math.floor(sceneWidth / SCENE_CELL_W),
    rows: Math.floor(sceneHeight / SCENE_CELL_H),
  };
}

/**
 * Generates the back florist paper collar behind the flower dome.
 */
export function generateBackWrapCells(
  sceneWidth: number,
  sceneHeight: number,
  tieY: number,
  wrap: WrappingOption
): GlyphCell[] {
  if (wrap.isNone) {
    return [];
  }

  const { cols, rows } = getSceneGrid(sceneWidth, sceneHeight);
  const centerX = sceneWidth / 2;
  const stream = buildWordStream(wrap.words);
  const cells: GlyphCell[] = [];

  for (let row = 0; row < rows; row++) {
    const py = (row + 0.5) * SCENE_CELL_H;
    if (py < 98 || py > tieY + 6) continue;

    let streamIdx = (row * 5) % stream.length;

    for (let col = 0; col < cols; col++) {
      const px = (col + 0.5) * SCENE_CELL_W;
      const dx = px - centerX;

      // Normalized height from waist (0 at tieY) up to top collar peaks (1 at py=102)
      const h = clamp((tieY - py) / (tieY - 102), 0, 1);
      // Cone widens upward from waist half-width 36px to wide florist sheet 204px
      const maxHalfW = 34 + Math.pow(h, 0.82) * 174;
      if (Math.abs(dx) > maxHalfW) continue;

      const u = dx / maxHalfW; // -1..1
      // Twin origami peaks on left (-0.52) and right (+0.48), dipping slightly in center
      const leftPeak = 108 + Math.abs(u + 0.5) * 112;
      const rightPeak = 114 + Math.abs(u - 0.46) * 114;
      const centerSheet = 142 + Math.abs(u) * 44;
      const topEdgeY = Math.min(leftPeak, rightPeak, centerSheet);

      if (py < topEdgeY) continue;

      const edgeDist = clamp((py - topEdgeY) / 54, 0, 1);
      const sideEdgeDist = clamp((maxHalfW - Math.abs(dx)) / 36, 0, 1);
      // Inner pocket behind stems stays warm-dark; folded upper & outer rims catch warm top-left light
      const rimLight = Math.max(1 - edgeDist, (1 - sideEdgeDist) * 0.75) * 0.78;
      const diagLight = clamp(0.5 - u * 0.25 + h * 0.24, 0.14, 0.94);
      const luminance = clamp(diagLight * 0.55 + rimLight, 0.16, 0.95);

      const baseHex =
        edgeDist < 0.45 || sideEdgeDist < 0.4
          ? mixHex(wrap.paperMidHex, wrap.paperLightHex, clamp(rimLight * 1.1, 0, 1))
          : mixHex(wrap.innerLiningHex, wrap.paperDarkHex, diagLight);

      cells.push({
        col,
        row,
        char: stream[streamIdx++ % stream.length],
        colorHex: baseHex,
        alpha: 0.9,
        luminance,
        part: 'wrap-back',
      });
    }
  }

  return cells;
}

/**
 * Generates the front overlapping folded paper cone & pleated lower skirt.
 */
export function generateFrontWrapCells(
  sceneWidth: number,
  sceneHeight: number,
  tieY: number,
  wrap: WrappingOption
): GlyphCell[] {
  if (wrap.isNone) {
    return [];
  }

  const { cols, rows } = getSceneGrid(sceneWidth, sceneHeight);
  const centerX = sceneWidth / 2;
  const stream = buildWordStream(wrap.words);
  const cells: GlyphCell[] = [];
  const topWrapY = 304;
  const bottomWrapY = 564;

  for (let row = 0; row < rows; row++) {
    const py = (row + 0.5) * SCENE_CELL_H;
    if (py < topWrapY || py > bottomWrapY) continue;

    let streamIdx = (row * 7) % stream.length;

    for (let col = 0; col < cols; col++) {
      const px = (col + 0.5) * SCENE_CELL_W;
      const dx = px - centerX;

      let halfW: number;
      if (py <= tieY) {
        // Upper cone tapering down toward tieY
        const t = (tieY - py) / (tieY - topWrapY); // 0 at waist, 1 at top
        halfW = 32 + Math.pow(t, 0.92) * 124;
      } else {
        // Lower flared skirt below tieY
        const t = (py - tieY) / (bottomWrapY - tieY); // 0 at waist, 1 at bottom
        halfW = 32 + Math.pow(t, 0.88) * 64;
      }

      if (Math.abs(dx) > halfW) continue;
      const u = dx / halfW; // -1..1

      // V-shaped overlapping neckline at top of front cone so middle flowers sit nestled inside
      if (py <= tieY) {
        const leftFlapTop = topWrapY + (1 + u) * 34;
        const rightFlapTop = topWrapY + 10 + (1 - u) * 36;
        const neckCutY = Math.min(leftFlapTop, rightFlapTop) + (1 - Math.abs(u)) * 22;
        if (py < neckCutY) continue;
      } else {
        // Crisp angled hem cut at bottom skirt
        const bottomHem = bottomWrapY - Math.abs(u - 0.12) * 18;
        if (py > bottomHem) continue;
      }

      // Diagonal overlap seam line running from top-right-ish down across waist
      const seamX = -14 + ((py - topWrapY) / (bottomWrapY - topWrapY)) * 46;
      const seamDist = dx - seamX;
      const isLeftOverlappingFlap = seamDist <= 0;

      // Realistic paper shading: warm top-left light + crisp crease shadow just right of the overlap seam
      let light = clamp(0.56 - u * 0.32 - ((py - topWrapY) / 300) * 0.16, 0.12, 0.96);
      if (!isLeftOverlappingFlap && seamDist < 18) {
        light *= 0.48 + (seamDist / 18) * 0.52;
      } else if (isLeftOverlappingFlap && seamDist > -9) {
        light = clamp(light + 0.22, 0, 1);
      }

      // Subtle paper fiber pleat near waist
      const waistFactor = 1 - clamp(Math.abs(py - tieY) / 55, 0, 1);
      light += Math.sin(u * 12) * 0.06 * waistFactor;
      light = clamp(light, 0.1, 0.98);

      const paperColor =
        light < 0.48
          ? mixHex(wrap.paperDarkHex, wrap.paperMidHex, light / 0.48)
          : mixHex(wrap.paperMidHex, wrap.paperLightHex, (light - 0.48) / 0.52);

      cells.push({
        col,
        row,
        char: stream[streamIdx++ % stream.length],
        colorHex: paperColor,
        alpha: 0.97,
        luminance: light,
        part: 'wrap-front',
      });
    }
  }

  return cells;
}

/**
 * Generates the sculpted ASCII ribbon waistband, twin bow loops, center knot, and tails.
 */
export function generateRibbonCells(
  sceneWidth: number,
  sceneHeight: number,
  tieX: number,
  tieY: number,
  ribbon: RibbonOption,
  isUnwrapped: boolean
): GlyphCell[] {
  const { cols, rows } = getSceneGrid(sceneWidth, sceneHeight);
  const stream = buildWordStream(ribbon.words);
  const cells: GlyphCell[] = [];
  const bandHalfWidth = isUnwrapped ? 20 : 35;

  for (let row = 0; row < rows; row++) {
    const py = (row + 0.5) * SCENE_CELL_H;
    if (py < tieY - 38 || py > tieY + 108) continue;

    let streamIdx = (row * 4) % stream.length;

    for (let col = 0; col < cols; col++) {
      const px = (col + 0.5) * SCENE_CELL_W;
      const dx = px - tieX;
      const dy = py - tieY;

      let hitPart: 'knot' | 'band' | 'loop' | 'tail' | null = null;
      let localLight = 0.6;

      // 1. Central silk knot
      if (Math.hypot(dx / 12, dy / 10) <= 1.0) {
        hitPart = 'knot';
        localLight = clamp(0.75 - (dx / 12) * 0.25 - (dy / 10) * 0.25, 0.3, 1.0);
      }

      // 2. Left & right bow loops (flaring out prominently past the paper waist)
      if (!hitPart) {
        const leftLoopX = (dx + 38) / 30;
        const leftLoopY = (dy + 5 + (dx + 38) * 0.16) / 16;
        const leftDist = Math.hypot(leftLoopX, leftLoopY);

        const rightLoopX = (dx - 38) / 30;
        const rightLoopY = (dy + 5 - (dx - 38) * 0.16) / 16;
        const rightDist = Math.hypot(rightLoopX, rightLoopY);

        if (leftDist <= 1.0 && leftDist >= 0.34) {
          hitPart = 'loop';
          localLight = clamp(0.88 - leftLoopY * 0.28, 0.32, 1.0);
        } else if (rightDist <= 1.0 && rightDist >= 0.34) {
          hitPart = 'loop';
          localLight = clamp(0.80 - rightLoopY * 0.28, 0.28, 0.96);
        }
      }

      // 3. Tight horizontal waistband
      if (!hitPart && Math.abs(dx) <= bandHalfWidth && Math.abs(dy) <= 8.5) {
        hitPart = 'band';
        localLight = clamp(0.68 - Math.abs(dx / bandHalfWidth) * 0.35 - (dy / 9) * 0.2, 0.2, 0.92);
      }

      // 4. Flowing left & right ribbon tails
      if (!hitPart && dy > 6 && dy < 98) {
        const t = (dy - 6) / 92;
        const leftTailCenter = -10 - t * 28 - Math.sin(t * 4.2) * 5;
        const rightTailCenter = 10 + t * 30 + Math.sin(t * 3.8) * 5;
        const tailHalfW = 7.5 * (1 - t * 0.32);

        if (Math.abs(px - (tieX + leftTailCenter)) <= tailHalfW) {
          hitPart = 'tail';
          localLight = clamp(0.72 - t * 0.28, 0.25, 0.9);
        } else if (Math.abs(px - (tieX + rightTailCenter)) <= tailHalfW) {
          hitPart = 'tail';
          localLight = clamp(0.66 - t * 0.28, 0.22, 0.88);
        }
      }

      if (hitPart) {
        const colorHex =
          localLight < 0.5
            ? mixHex(ribbon.darkHex, ribbon.primaryHex, localLight / 0.5)
            : mixHex(ribbon.primaryHex, ribbon.highlightHex, (localLight - 0.5) / 0.5);

        cells.push({
          col,
          row,
          char: stream[streamIdx++ % stream.length],
          colorHex,
          alpha: 0.99,
          luminance: smoothstep(0, 1, localLight),
          part: 'ribbon',
        });
      }
    }
  }

  return cells;
}
