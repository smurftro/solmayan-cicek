import {
  getFlowerColorVariant,
  getFlowerMeta,
  getWrappingOption,
  MAX_BOUQUET_FLOWERS,
} from './catalog';
import { clamp } from './color';
import { createSeededRng } from './text';
import type {
  BouquetDesign,
  BouquetLayout,
  FlowerAssetMeta,
  ManualPlacementOverride,
  PlacedFlowerStem,
} from './types';

export const DEFAULT_SCENE_WIDTH = 520;
export const DEFAULT_SCENE_HEIGHT = 640;

interface ExpandedCandidate {
  instanceKey: string;
  meta: FlowerAssetMeta;
  colorVariantId: string;
  override?: ManualPlacementOverride;
}

/**
 * Distributes expanded stems across 1, 2, or 3 balanced florist dome rows.
 */
function splitIntoTierCounts(total: number): number[] {
  if (total <= 0) return [];
  if (total <= 4) return [total];
  if (total <= 9) {
    const backCount = Math.ceil(total * 0.54);
    return [backCount, total - backCount];
  }
  const topCount = Math.ceil(total * 0.34);
  const midCount = Math.ceil((total - topCount) * 0.55);
  const frontCount = total - topCount - midCount;
  return [topCount, midCount, frontCount];
}

/**
 * Orders items from center outward (center, left, right, far-left, far-right...)
 * so focal flowers sit naturally balanced instead of lopsided on one side.
 */
function arrangeCenterOut<T>(items: readonly T[]): T[] {
  if (items.length <= 2) {
    return [...items];
  }
  const slots = new Array<T>(items.length);
  const mid = Math.floor((items.length - 1) / 2);
  slots[mid] = items[0];

  let left = mid - 1;
  let right = mid + 1;
  let idx = 1;
  let placeRight = true;

  while (idx < items.length) {
    if (placeRight && right < items.length) {
      slots[right++] = items[idx++];
    } else if (!placeRight && left >= 0) {
      slots[left--] = items[idx++];
    } else if (right < items.length) {
      slots[right++] = items[idx++];
    } else if (left >= 0) {
      slots[left--] = items[idx++];
    }
    placeRight = !placeRight;
  }

  return slots;
}

export function computeBouquetLayout(
  design: BouquetDesign,
  sceneWidth = DEFAULT_SCENE_WIDTH,
  sceneHeight = DEFAULT_SCENE_HEIGHT
): BouquetLayout {
  const centerX = sceneWidth / 2;
  const tiePoint = { x: centerX, y: 458 };
  const baseEndPoint = { x: centerX, y: 564 };
  const wrap = getWrappingOption(design.wrappingId);

  const expanded: ExpandedCandidate[] = [];

  for (const item of design.flowers) {
    if (item.quantity <= 0) continue;
    const meta = getFlowerMeta(item.assetId);
    const safeQty = Math.max(0, Math.floor(item.quantity));

    for (let i = 0; i < safeQty; i++) {
      if (expanded.length >= MAX_BOUQUET_FLOWERS) break;
      expanded.push({
        instanceKey: `${item.assetId}-${item.colorVariantId}-${i}`,
        meta,
        colorVariantId: item.colorVariantId,
        override: item.manualOverrides?.[i],
      });
    }
    if (expanded.length >= MAX_BOUQUET_FLOWERS) break;
  }

  if (expanded.length === 0) {
    return {
      sceneWidth,
      sceneHeight,
      tiePoint,
      baseEndPoint,
      stems: [],
    };
  }

  // Sort by visualWeight descending so prominent flowers anchor focal slots cleanly,
  // interleaving species slightly when counts allow.
  expanded.sort((a, b) => b.meta.visualWeight - a.meta.visualWeight);

  const rng = createSeededRng(design.seed);
  const tierCounts = splitIntoTierCounts(expanded.length);
  const numTiers = tierCounts.length;

  const rawStems: Array<{
    cand: ExpandedCandidate;
    x: number;
    y: number;
    layerRow: number;
    radius: number;
  }> = [];

  let cursor = 0;
  for (let tierIdx = 0; tierIdx < numTiers; tierIdx++) {
    const countInTier = tierCounts[tierIdx];
    const slice = arrangeCenterOut(expanded.slice(cursor, cursor + countInTier));
    cursor += countInTier;

    // Tier vertical base & horizontal spread (extra top headroom so large lilies never clip!)
    const tierNorm = numTiers === 1 ? 0.5 : tierIdx / (numTiers - 1); // 0 = back/top, 1 = front/low
    const baseY =
      expanded.length === 1
        ? 250
        : numTiers === 1
          ? 246
          : numTiers === 2
            ? 216 + tierNorm * 72
            : 198 + tierNorm * 108;

    const maxSpread =
      countInTier === 1
        ? 0
        : clamp(46 + (countInTier - 1) * 38 + tierNorm * 14, 48, 152);

    for (let i = 0; i < countInTier; i++) {
      const cand = slice[i];
      const u = countInTier === 1 ? 0 : (i / (countInTier - 1)) * 2 - 1; // -1..1
      // Arch curvature: center flowers sit higher than outer side flowers
      const archDrop = u * u * (24 + (1 - tierNorm) * 14);
      const jitterX = expanded.length === 1 ? 0 : (rng() - 0.5) * 10;
      const jitterY = expanded.length === 1 ? 0 : (rng() - 0.5) * 9;

      rawStems.push({
        cand,
        x: centerX + u * maxSpread + jitterX,
        y: baseY + archDrop + jitterY,
        layerRow: tierIdx,
        radius: cand.meta.headRadiusPx * cand.meta.defaultScale,
      });
    }
  }

  // Gentle deterministic collision-relaxation pass so flower heads never clump or overflow margins
  const minX = 98;
  const maxX = sceneWidth - 98;
  const minY = 176;
  const maxY = 336;

  for (let iter = 0; iter < 10; iter++) {
    for (let i = 0; i < rawStems.length; i++) {
      for (let j = i + 1; j < rawStems.length; j++) {
        const a = rawStems[i];
        const b = rawStems[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.01;
        const minDist = (a.radius + b.radius) * 0.66;

        if (dist < minDist) {
          const push = (minDist - dist) * 0.36;
          const ux = dx / dist;
          const uy = dy / dist;
          a.x -= ux * push;
          a.y -= uy * push * 0.75;
          b.x += ux * push;
          b.y += uy * push * 0.75;
        }
      }
    }

    for (const s of rawStems) {
      s.x = clamp(s.x, minX, maxX);
      s.y = clamp(s.y, minY, maxY);
    }
  }

  const stems: PlacedFlowerStem[] = rawStems.map((s, idx) => {
    const { cand } = s;
    const ov = cand.override;
    const headX = ov?.position?.x ?? s.x;
    const headY = ov?.position?.y ?? s.y;

    const dxFromCenter = headX - tiePoint.x;
    const naturalTilt = clamp((dxFromCenter / 170) * 0.42, -0.46, 0.46);
    const rotationRad = ov?.rotation ?? naturalTilt;

    // Slight depth scaling: front tier marginally fuller than back tier
    const depthScale = 0.94 + s.layerRow * 0.05;
    const densityScale = expanded.length > 10 ? 0.9 : expanded.length > 6 ? 0.95 : 1.02;
    const scale = ov?.scale ?? cand.meta.defaultScale * depthScale * densityScale;

    // Quadratic Bézier control point bows gently outward before gathering into tiePoint
    const stemControlX = tiePoint.x + dxFromCenter * 0.56;
    const stemControlY = headY + (tiePoint.y - headY) * 0.52;

    // In unwrapped mode, stems cross through tiePoint and flare slightly at the bottom cut
    const stemEndX = wrap.isNone
      ? tiePoint.x - dxFromCenter * 0.28
      : tiePoint.x + dxFromCenter * 0.06;
    const stemEndY = wrap.isNone
      ? baseEndPoint.y - Math.abs(dxFromCenter) * 0.08
      : tiePoint.y + 30;

    return {
      instanceKey: `${cand.instanceKey}-${idx}`,
      assetId: cand.meta.id,
      species: cand.meta.species,
      colorVariant: getFlowerColorVariant(cand.meta, cand.colorVariantId),
      headX,
      headY,
      rotationRad,
      scale,
      layerRow: s.layerRow,
      zIndex: ov?.zIndex ?? Math.round(s.layerRow * 1000 + headY),
      stemControlX,
      stemControlY,
      stemEndX,
      stemEndY,
    };
  });

  // Painter's algorithm sort: back-to-front
  stems.sort((a, b) => a.zIndex - b.zIndex);

  return {
    sceneWidth,
    sceneHeight,
    tiePoint,
    baseEndPoint,
    stems,
  };
}
