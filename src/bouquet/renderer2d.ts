import {
  getFlowerColorVariant,
  getFlowerMeta,
  getRibbonOption,
  getWrappingOption,
} from './catalog';
import { clamp, deriveFlowerColorFromHex, rgbToHex } from './color';
import { evaluateBouquetScene3D } from './engine3d/bouquet3d';
import {
  bakeLily3D,
  bakeRose3D,
  bakeTulip3D,
} from './engine3d/flowers3d';
import { normalize3 } from './engine3d/math3d';
import {
  applyScreenSpace3DShading,
  BakedCloudBuilder,
  createAsciiZBuffer,
  makeMaterialRgb,
  projectBakedCloudToZBuffer,
  SurfacePart,
  type AsciiZBuffer,
} from './engine3d/zbuffer';
import { DEFAULT_SCENE_HEIGHT, DEFAULT_SCENE_WIDTH } from './layout';
import { buildWordStream } from './text';
import type { BouquetDesign } from './types';

export const MONO_FONT_STACK =
  '"JetBrains Mono", "Cascadia Mono", "Consolas", "SFMono-Regular", "Liberation Mono", monospace';

export const GRID_3D_COLS = 132;
export const GRID_3D_ROWS = 166;

const CLASSIC_ASCII_RAMP = ' .,:;-=+*#%@';

export interface SceneRenderMetrics {
  renderTimeMs: number;
  totalGlyphCount: number;
  flowerCount: number;
}

export interface FlattenedSvgGlyph {
  key: string;
  x: number;
  y: number;
  char: string;
  colorHex: string;
  alpha: number;
  fontSizePx: number;
}

export interface PreparedGlyphCell {
  col: number;
  row: number;
  x: number;
  y: number;
  char: string;
  r: number;
  g: number;
  b: number;
  colorHex: string;
  lum: number;
  part: SurfacePart;
  hash: number;
}

/**
 * Builds independent word streams for EVERY layer of the bouquet:
 * - Flowers (all together via flowerWords/customWords, OR individually per species: roseWords, tulipWords, lilyWords)
 * - Wrapping Paper (paperWords)
 * - Ribbon Bow & Band (ribbonWords)
 * - Stems & Leaves (leafWords)
 */
function buildPartWordStreams(design: BouquetDesign): Record<number, string[]> {
  const wrap = getWrappingOption(design.wrappingId);
  const ribbon = getRibbonOption(design.ribbonId);
  const lt = design.layerTexts;

  const sharedFlowerText = lt?.flowerWords?.trim() || design.customWords?.trim() || undefined;
  const roseText = lt?.roseWords?.trim() || sharedFlowerText;
  const tulipText = lt?.tulipWords?.trim() || sharedFlowerText;
  const lilyText = lt?.lilyWords?.trim() || sharedFlowerText;

  const applySharedEverywhere = Boolean(sharedFlowerText && design.wordScope === 'whole-bouquet');

  const paperText =
    lt?.paperWords?.trim() || (applySharedEverywhere ? sharedFlowerText : undefined);
  const ribbonText =
    lt?.ribbonWords?.trim() || (applySharedEverywhere ? sharedFlowerText : undefined);
  const leafText =
    lt?.leafWords?.trim() || (applySharedEverywhere ? sharedFlowerText : undefined);

  return {
    [SurfacePart.Rose]: buildWordStream(['gül', 'sevgi', 'zarafet'], roseText),
    [SurfacePart.Tulip]: buildWordStream(['lale', 'bahar', 'umut'], tulipText),
    [SurfacePart.Lily]: buildWordStream(['zambak', 'ışık', 'aç'], lilyText),
    [SurfacePart.FlowerCenter]: ['*', '+', 'o'],
    [SurfacePart.Stem]: buildWordStream(['sap', 'dal'], leafText),
    [SurfacePart.Leaf]: buildWordStream(['yaprak', 'dal'], leafText),
    [SurfacePart.WrapBack]: buildWordStream(
      wrap.words.length ? wrap.words : ['kâğıt'],
      paperText
    ),
    [SurfacePart.WrapFront]: buildWordStream(
      wrap.words.length ? wrap.words : ['kâğıt', 'buket'],
      paperText
    ),
    [SurfacePart.Ribbon]: buildWordStream(ribbon.words, ribbonText),
    [SurfacePart.Confetti]: ['*', '+', '·'],
  };
}

function extractShadedCellsFromZBuffer(
  buf: AsciiZBuffer,
  design: BouquetDesign
): PreparedGlyphCell[] {
  const streams = buildPartWordStreams(design);
  const useClassicRamp = design.glyphStyle === 'classic-ascii';
  const cells: PreparedGlyphCell[] = [];
  const { cols, rows, partBuf, lumBuf, rBuf, gBuf, bBuf } = buf;
  const cellW = buf.camera.cellW;
  const cellH = buf.camera.cellH;

  const cursors = new Int32Array(12);

  for (let row = 0; row < rows; row++) {
    for (let p = 1; p < 12; p++) {
      const st = streams[p];
      if (st && st.length > 0) {
        cursors[p] = (row * 3) % st.length;
      }
    }

    for (let col = 0; col < cols; col++) {
      const idx = row * cols + col;
      const part = partBuf[idx];
      if (part === SurfacePart.Empty) continue;

      const lum = lumBuf[idx];
      const r = Math.round(rBuf[idx]);
      const g = Math.round(gBuf[idx]);
      const b = Math.round(bBuf[idx]);

      let ch: string;
      if (useClassicRamp) {
        const rampIdx = clamp(
          Math.floor(lum * (CLASSIC_ASCII_RAMP.length - 1)),
          1,
          CLASSIC_ASCII_RAMP.length - 1
        );
        ch = CLASSIC_ASCII_RAMP[rampIdx];
      } else if (part === SurfacePart.FlowerCenter) {
        ch = '@';
      } else if (part === SurfacePart.Confetti) {
        ch = lum > 0.6 ? '*' : '·';
      } else if (lum < 0.085) {
        ch = '.';
      } else if (lum < 0.14) {
        ch = ':';
      } else {
        const st = streams[part] ?? ['*'];
        ch = st[cursors[part] % st.length];
        cursors[part]++;
      }

      const cellHash = (((col * 73856093) ^ (row * 19349663) ^ (part * 83492791)) >>> 0) / 4294967296;

      cells.push({
        col,
        row,
        x: (col + 0.5) * cellW,
        y: (row + 0.5) * cellH,
        char: ch,
        r,
        g,
        b,
        colorHex: rgbToHex(r, g, b),
        lum,
        part,
        hash: cellHash,
      });
    }
  }

  return cells;
}

function drawVolumetricGodRays(
  ctx: CanvasRenderingContext2D,
  sceneW: number,
  sceneH: number
): void {
  ctx.fillStyle = '#080607';
  ctx.fillRect(0, 0, sceneW, sceneH);

  const backGlow = ctx.createRadialGradient(
    sceneW * 0.46,
    sceneH * 0.38,
    18,
    sceneW * 0.46,
    sceneH * 0.44,
    295
  );
  backGlow.addColorStop(0, 'rgba(138, 88, 56, 0.17)');
  backGlow.addColorStop(0.55, 'rgba(68, 40, 28, 0.07)');
  backGlow.addColorStop(1, 'rgba(8, 6, 7, 0)');
  ctx.fillStyle = backGlow;
  ctx.fillRect(0, 0, sceneW, sceneH);

  const rays: ReadonlyArray<{ x: number; y: number; rx: number; ry: number; alpha: number }> = [
    { x: 45, y: 70, rx: 46, ry: 340, alpha: 0.11 },
    { x: 145, y: 95, rx: 64, ry: 410, alpha: 0.13 },
    { x: 255, y: 105, rx: 48, ry: 340, alpha: 0.08 },
  ];

  for (const ray of rays) {
    ctx.save();
    ctx.translate(ray.x, ray.y);
    ctx.rotate(-0.56);
    ctx.scale(ray.rx, ray.ry);
    const rg = ctx.createRadialGradient(0, -0.35, 0.02, 0, 0, 1.0);
    rg.addColorStop(0, `rgba(235, 186, 128, ${ray.alpha})`);
    rg.addColorStop(0.48, `rgba(196, 140, 96, ${ray.alpha * 0.45})`);
    rg.addColorStop(1, 'rgba(8, 6, 7, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(0, 0, 1.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

let lastZBufKey = '';
let lastZBufState: { zbuffer: AsciiZBuffer; flowerCount: number } | null = null;
let lastCellsKey = '';
let lastCellsResult: { cells: PreparedGlyphCell[]; flowerCount: number } | null = null;

function getEvaluated3DCells(
  design: BouquetDesign,
  yawRad: number,
  pitchRad: number
): { cells: PreparedGlyphCell[]; flowerCount: number } {
  const zKey = JSON.stringify([
    design.seed,
    design.wrappingId,
    design.ribbonId,
    design.customWrappingHex,
    design.customRibbonHex,
    design.flowers,
    Number(yawRad.toFixed(3)),
    Number(pitchRad.toFixed(3)),
  ]);

  if (zKey !== lastZBufKey || !lastZBufState) {
    lastZBufState = evaluateBouquetScene3D(
      design,
      GRID_3D_COLS,
      GRID_3D_ROWS,
      DEFAULT_SCENE_WIDTH,
      DEFAULT_SCENE_HEIGHT,
      { yawRad, pitchRad }
    );
    lastZBufKey = zKey;
  }

  const cKey = JSON.stringify([
    zKey,
    design.customWords,
    design.layerTexts,
    design.wordScope,
    design.glyphStyle,
  ]);

  if (cKey === lastCellsKey && lastCellsResult) {
    return lastCellsResult;
  }

  const cells = extractShadedCellsFromZBuffer(lastZBufState.zbuffer, design);
  lastCellsKey = cKey;
  lastCellsResult = { cells, flowerCount: lastZBufState.flowerCount };
  return lastCellsResult;
}

export function renderBouquetToCanvas(
  canvas: HTMLCanvasElement,
  design: BouquetDesign,
  viewport: {
    cssWidth: number;
    cssHeight: number;
    zoom: number;
    panX: number;
    panY: number;
    yawRad?: number;
    pitchRad?: number;
    introProgress?: number;
    timeSec?: number;
  }
): SceneRenderMetrics {
  const t0 = performance.now();
  const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 3) : 1;
  const targetW = Math.max(1, Math.round(viewport.cssWidth * dpr));
  const targetH = Math.max(1, Math.round(viewport.cssHeight * dpr));

  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { renderTimeMs: 0, totalGlyphCount: 0, flowerCount: 0 };
  }

  const sceneW = DEFAULT_SCENE_WIDTH;
  const sceneH = DEFAULT_SCENE_HEIGHT;
  const introP = clamp(viewport.introProgress ?? 1, 0, 1);
  const timeSec = viewport.timeSec ?? 0;

  const { cells, flowerCount } = getEvaluated3DCells(
    design,
    viewport.yawRad ?? 0,
    viewport.pitchRad ?? 0
  );

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#080607';
  ctx.fillRect(0, 0, viewport.cssWidth, viewport.cssHeight);

  const fitScale = Math.min(viewport.cssWidth / sceneW, viewport.cssHeight / sceneH);
  const offsetX = (viewport.cssWidth - sceneW * fitScale) / 2;
  const offsetY = (viewport.cssHeight - sceneH * fitScale) / 2;

  ctx.save();
  ctx.translate(viewport.cssWidth / 2 + viewport.panX, viewport.cssHeight / 2 + viewport.panY);
  ctx.scale(viewport.zoom, viewport.zoom);
  ctx.translate(-viewport.cssWidth / 2, -viewport.cssHeight / 2);
  ctx.translate(offsetX, offsetY);
  ctx.scale(fitScale, fitScale);

  drawVolumetricGodRays(ctx, sceneW, sceneH);

  const cellW = sceneW / GRID_3D_COLS;
  const cellH = sceneH / GRID_3D_ROWS;
  const washFade = clamp(1.25 - (viewport.zoom - 1) * 0.45, 0.14, 1.0);

  if (introP >= 0.999) {
    // Settled full 3D bouquet + gentle drifting confetti petals (Reel DhE8xS0Nh_C atmosphere!)
    for (const c of cells) {
      if (c.part === SurfacePart.Confetti) continue;
      const washAlpha = clamp(c.lum * 0.23 * washFade, 0.02, 0.25);
      ctx.fillStyle = `rgba(${c.r}, ${c.g}, ${c.b}, ${washAlpha})`;
      ctx.fillRect(c.col * cellW, c.row * cellH, cellW + 0.2, cellH + 0.2);
    }

    ctx.font = `700 4.45px ${MONO_FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (const c of cells) {
      let drawX = c.x;
      let drawY = c.y;
      let driftAlpha = 1;

      if (c.part === SurfacePart.Confetti && timeSec > 0) {
        const speedY = 10 + c.hash * 14;
        const swayX = Math.sin(timeSec * (0.7 + c.hash * 0.6) + c.hash * 6.28) * 14;
        drawX = c.x + swayX + ((timeSec * 4) % 24) - 12;
        drawY = ((c.y + timeSec * speedY) % (sceneH - 40)) + 20;
        driftAlpha = 0.72 + 0.28 * Math.sin(timeSec * 1.4 + c.hash * 12);
      }

      const lift = c.lum > 0.68 ? 34 : 18;
      const gr = Math.min(255, c.r + lift);
      const gg = Math.min(255, c.g + lift);
      const gb = Math.min(255, c.b + lift);
      const glyphAlpha = clamp((0.52 + c.lum * 0.48) * driftAlpha, 0.35, 1.0);

      ctx.fillStyle = `rgba(${gr}, ${gg}, ${gb}, ${glyphAlpha})`;
      ctx.fillText(c.char, drawX, drawY);
    }
  } else {
    // Staged Reel-style particle assembly & blooming reveal:
    // 1) Kraft cone builds bottom-up -> 2) Ribbon cinches waist -> 3) Stems & leaves grow -> 4) 3D Flowers swirl & bloom!
    ctx.font = `700 4.45px ${MONO_FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const cx = sceneW * 0.5;
    const cy = sceneH * 0.36;

    for (const c of cells) {
      const rowNorm = c.row / GRID_3D_ROWS; // 0 top .. 1 bottom
      const distNorm = clamp(Math.hypot(c.x - cx, c.y - cy) / 210, 0, 1);

      let startAt: number;
      let dur: number;
      let scatterDist: number;

      if (c.part === SurfacePart.WrapBack || c.part === SurfacePart.WrapFront) {
        startAt = (1 - rowNorm) * 0.22 + c.hash * 0.06;
        dur = 0.30;
        scatterDist = 52;
      } else if (c.part === SurfacePart.Ribbon) {
        startAt = 0.16 + c.hash * 0.08;
        dur = 0.28;
        scatterDist = 48;
      } else if (c.part === SurfacePart.Stem || c.part === SurfacePart.Leaf) {
        startAt = 0.22 + (1 - rowNorm) * 0.20 + c.hash * 0.06;
        dur = 0.30;
        scatterDist = 36;
      } else if (c.part === SurfacePart.Confetti) {
        startAt = 0.05 + c.hash * 0.35;
        dur = 0.40;
        scatterDist = 75;
      } else {
        // Flowers (Rose, Tulip, Lily, FlowerCenter): bloom outward from bouquet heart with luminous arrival!
        startAt = 0.34 + distNorm * 0.24 + c.hash * 0.10;
        dur = 0.36;
        scatterDist = 86;
      }

      const localT = clamp((introP - startAt) / dur, 0, 1);
      if (localT <= 0.001) continue;

      // Ease-out cubic for silky magnetic landing
      const inv = 1 - localT;
      const eased = 1 - inv * inv * inv;
      const remain = 1 - eased;

      // Spiral upward coalescence trajectory
      const angle = c.hash * Math.PI * 2 + remain * 2.1;
      const dx = Math.cos(angle) * scatterDist * remain;
      const dy = Math.sin(angle) * scatterDist * 0.55 * remain + 42 * remain;

      const drawX = c.x + dx;
      const drawY = c.y + dy;

      // Sub-cell 3D surface wash fades in smoothly once particles settle into place
      if (eased > 0.55 && c.part !== SurfacePart.Confetti) {
        const settleFactor = (eased - 0.55) / 0.45;
        const washAlpha = clamp(c.lum * 0.23 * washFade * settleFactor, 0.01, 0.25);
        ctx.fillStyle = `rgba(${c.r}, ${c.g}, ${c.b}, ${washAlpha})`;
        ctx.fillRect(drawX - cellW * 0.5, drawY - cellH * 0.5, cellW + 0.2, cellH + 0.2);
      }

      // Luminous arrival flash while particles fly into place, settling to true 3D shading
      const arrivalFlash = Math.sin(localT * Math.PI) * 58;
      const lift = (c.lum > 0.68 ? 34 : 18) + arrivalFlash;
      const gr = Math.min(255, Math.round(c.r + lift));
      const gg = Math.min(255, Math.round(c.g + lift * 0.92));
      const gb = Math.min(255, Math.round(c.b + lift * 0.94));
      const glyphAlpha = clamp((0.52 + c.lum * 0.48) * Math.min(1, localT * 2.2), 0.12, 1.0);

      ctx.fillStyle = `rgba(${gr}, ${gg}, ${gb}, ${glyphAlpha})`;
      ctx.fillText(c.char, drawX, drawY);
    }
  }

  ctx.restore();

  const renderTimeMs = Number((performance.now() - t0).toFixed(2));
  return {
    renderTimeMs,
    totalGlyphCount: cells.length,
    flowerCount,
  };
}

/**
 * Renders a single 360°-capable 3D volumetric flower onto a dedicated card canvas.
 */
export function renderSingleFlowerAssetCanvas(
  canvas: HTMLCanvasElement,
  assetId: string,
  colorVariantId: string,
  showGuides: boolean,
  customWords?: string,
  yawRad = 0.18,
  customColorHex?: string
): { glyphCount: number } {
  const meta = getFlowerMeta(assetId);
  const color = customColorHex
    ? deriveFlowerColorFromHex(customColorHex, meta.species)
    : getFlowerColorVariant(meta, colorVariantId);

  const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 3) : 1;
  const logicalW = 280;
  const logicalH = 276;

  if (canvas.width !== Math.round(logicalW * dpr) || canvas.height !== Math.round(logicalH * dpr)) {
    canvas.width = Math.round(logicalW * dpr);
    canvas.height = Math.round(logicalH * dpr);
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return { glyphCount: 0 };

  const cols = 74;
  const rows = 72;
  const cloud = new BakedCloudBuilder();
  const stemMatIdx = cloud.registerMaterial(
    makeMaterialRgb('#0d240b', '#336b22', '#7cc24e', '#bae884')
  );

  const tf = {
    pos: { x: 0, y: -12, z: 6 },
    crownDir: normalize3(0.08, -0.94, 0.33),
    scale: meta.species === 'lily' ? 1.55 : meta.species === 'rose' ? 1.76 : 1.65,
    spinSeed: 0.45,
  };

  if (meta.species === 'tulip') {
    bakeTulip3D(cloud, tf, color, stemMatIdx, 10);
  } else if (meta.species === 'rose') {
    bakeRose3D(cloud, tf, color, stemMatIdx, 10);
  } else {
    bakeLily3D(cloud, tf, color, stemMatIdx, 10);
  }

  const buf = createAsciiZBuffer(cols, rows, {
    yawRad,
    pitchRad: 0.08,
    fovScale: 420,
    cameraDist: 420,
    centerX: logicalW / 2,
    centerY: logicalH * 0.48,
    cellW: logicalW / cols,
    cellH: logicalH / rows,
  });

  projectBakedCloudToZBuffer(cloud, buf);
  applyScreenSpace3DShading(buf);

  const singleDesign: BouquetDesign = {
    schemaVersion: 1,
    seed: 1,
    wrappingId: 'wrap-none',
    ribbonId: 'ribbon-crimson',
    flowers: [{ assetId, colorVariantId, quantity: 1 }],
    customWords,
  };
  const cells = extractShadedCellsFromZBuffer(buf, singleDesign);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#080607';
  ctx.fillRect(0, 0, logicalW, logicalH);

  const glow = ctx.createRadialGradient(
    logicalW / 2,
    logicalH * 0.45,
    10,
    logicalW / 2,
    logicalH * 0.45,
    120
  );
  glow.addColorStop(0, `${color.primaryHex}2c`);
  glow.addColorStop(1, 'rgba(8, 6, 7, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, logicalW, logicalH);

  const cellW = logicalW / cols;
  const cellH = logicalH / rows;

  const anchorX = logicalW / 2;
  const stemStartY = meta.species === 'lily' ? logicalH * 0.56 : logicalH * 0.62;
  const anchorY = logicalH * 0.78;
  ctx.font = `700 8px ${MONO_FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let y = stemStartY; y < logicalH - 14; y += 5.5) {
    ctx.fillStyle = '#78c252';
    ctx.fillText('|', anchorX - 2, y);
    ctx.fillStyle = '#2d631d';
    ctx.fillText('|', anchorX + 2, y);
  }

  for (const c of cells) {
    ctx.fillStyle = `rgba(${c.r}, ${c.g}, ${c.b}, ${clamp(c.lum * 0.28, 0.03, 0.30)})`;
    ctx.fillRect(c.col * cellW, c.row * cellH, cellW + 0.2, cellH + 0.2);
  }

  ctx.font = `700 4.25px ${MONO_FONT_STACK}`;
  for (const c of cells) {
    const lift = c.lum > 0.7 ? 26 : 12;
    ctx.fillStyle = `rgba(${Math.min(255, c.r + lift)}, ${Math.min(255, c.g + lift)}, ${Math.min(255, c.b + lift)}, ${clamp(0.5 + c.lum * 0.5, 0.42, 1)})`;
    ctx.fillText(c.char, c.x, c.y);
  }

  if (showGuides) {
    ctx.save();
    ctx.strokeStyle = 'rgba(110, 231, 183, 0.42)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1;

    ctx.beginPath();
    ctx.moveTo(anchorX, 14);
    ctx.lineTo(anchorX, logicalH - 14);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(147, 197, 253, 0.45)';
    ctx.beginPath();
    ctx.arc(anchorX, logicalH * 0.46, meta.headRadiusPx * 1.15, 0, Math.PI * 2);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.fillStyle = '#34d399';
    ctx.beginPath();
    ctx.arc(anchorX, anchorY, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = `500 10px ${MONO_FONT_STACK}`;
    ctx.textAlign = 'left';
    ctx.fillText(`3D ankraj (${meta.headAnchor.x}, ${meta.headAnchor.y})`, anchorX + 8, anchorY + 2);
    ctx.restore();
  }

  return { glyphCount: cells.length };
}

export function buildSvgComparisonGlyphs(
  design: BouquetDesign,
  cameraAngles?: { yawRad?: number; pitchRad?: number }
): {
  sceneWidth: number;
  sceneHeight: number;
  flowerCount: number;
  glyphs: FlattenedSvgGlyph[];
} {
  const sceneWidth = DEFAULT_SCENE_WIDTH;
  const sceneHeight = DEFAULT_SCENE_HEIGHT;
  const { cells, flowerCount } = getEvaluated3DCells(
    design,
    cameraAngles?.yawRad ?? 0,
    cameraAngles?.pitchRad ?? 0
  );

  const glyphs: FlattenedSvgGlyph[] = cells.map((c, idx) => ({
    key: `g3d-${idx}`,
    x: Number(c.x.toFixed(2)),
    y: Number(c.y.toFixed(2)),
    char: c.char,
    colorHex: c.colorHex,
    alpha: Number(clamp(0.5 + c.lum * 0.5, 0.4, 1).toFixed(2)),
    fontSizePx: 4.45,
  }));

  return { sceneWidth, sceneHeight, flowerCount, glyphs };
}
