import {
  getFlowerColorVariant,
  getFlowerMeta,
  getRibbonOption,
  getWrappingOption,
  MAX_BOUQUET_FLOWERS,
} from '../catalog';
import {
  clamp,
  deriveFlowerColorFromHex,
  deriveRibbonFromHex,
  deriveWrappingFromHex,
  mixHex,
} from '../color';
import { createSeededRng } from '../text';
import type {
  BouquetDesign,
  ColorVariant,
  FlowerAssetMeta,
  RibbonOption,
  WrappingOption,
} from '../types';
import {
  bakeLily3D,
  bakeRose3D,
  bakeTulip3D,
  type FlowerTransform3D,
} from './flowers3d';
import { cross3, normalize3, type Vec3 } from './math3d';
import {
  applyScreenSpace3DShading,
  BakedCloudBuilder,
  createAsciiZBuffer,
  makeMaterialRgb,
  projectBakedCloudToZBuffer,
  SurfacePart,
  type AsciiZBuffer,
} from './zbuffer';

export interface PlacedFlower3D {
  meta: FlowerAssetMeta;
  color: ColorVariant;
  tf: FlowerTransform3D;
}

/**
 * Arranges 1..15 flowers into a true 360° radially symmetric concentric florist dome
 * around the vertical Y axis so the bouquet looks lush, balanced, and 3D from EVERY angle (0°..360°)!
 */
export function computeBouquet3DPlacements(design: BouquetDesign): PlacedFlower3D[] {
  // Group by item and interleave round-robin so mixed bouquets distribute species evenly across all 360°!
  const buckets: Array<Array<{ meta: FlowerAssetMeta; color: ColorVariant }>> = [];
  for (const item of design.flowers) {
    if (item.quantity <= 0) continue;
    const meta = getFlowerMeta(item.assetId);
    const color = item.customColorHex
      ? deriveFlowerColorFromHex(item.customColorHex, meta.species)
      : getFlowerColorVariant(meta, item.colorVariantId);
    const group: Array<{ meta: FlowerAssetMeta; color: ColorVariant }> = [];
    for (let i = 0; i < Math.floor(item.quantity); i++) {
      group.push({ meta, color });
    }
    if (group.length > 0) buckets.push(group);
  }
  buckets.sort((a, b) => b[0].meta.visualWeight - a[0].meta.visualWeight);

  const expanded: Array<{ meta: FlowerAssetMeta; color: ColorVariant }> = [];
  let added = true;
  while (added && expanded.length < MAX_BOUQUET_FLOWERS) {
    added = false;
    for (const b of buckets) {
      const next = b.shift();
      if (next) {
        expanded.push(next);
        added = true;
        if (expanded.length >= MAX_BOUQUET_FLOWERS) break;
      }
    }
  }

  if (expanded.length === 0) return [];

  const rng = createSeededRng(design.seed);
  const n = expanded.length;

  // Build concentric 360° rings around vertical bouquet axis:
  // [ring0 (center crown), ring1 (middle 360° circle), ring2 (outer 360° perimeter collar)]
  let ringCounts: number[];
  if (n === 1) {
    ringCounts = [1];
  } else if (n <= 3) {
    ringCounts = [0, n];
  } else if (n <= 8) {
    ringCounts = [1, n - 1];
  } else if (n <= 12) {
    ringCounts = [1, 4, n - 5];
  } else {
    ringCounts = [1, 5, n - 6];
  }

  const raw: Array<{
    meta: FlowerAssetMeta;
    color: ColorVariant;
    x: number;
    y: number;
    z: number;
  }> = [];

  let cursor = 0;
  const activeRings = ringCounts.filter((c) => c > 0);
  const totalRings = ringCounts.length;

  for (let rIdx = 0; rIdx < totalRings; rIdx++) {
    const count = ringCounts[rIdx];
    if (count === 0) continue;

    if (rIdx === 0 && count === 1) {
      // Apex top-center crown bloom sitting proudly at the summit of the 360° dome
      const entry = expanded[cursor++];
      raw.push({
        meta: entry.meta,
        color: entry.color,
        x: n === 1 ? 0 : (rng() - 0.5) * 5,
        y: n === 1 ? -104 : activeRings.length >= 3 ? -154 : -142,
        z: n === 1 ? 4 : (rng() - 0.5) * 5,
      });
      continue;
    }

    // Determine ring radius and dome elevation (proudly above the 360° paper collar!)
    const isOuterOfThree = totalRings === 3 && rIdx === 2;
    const isMidOfThree = totalRings === 3 && rIdx === 1;

    const ringRadius =
      n <= 3
        ? 38 + (n - 2) * 8
        : isMidOfThree
          ? 48
          : isOuterOfThree
            ? 84
            : 66;

    const ringY =
      n <= 3
        ? -112
        : isMidOfThree
          ? -132
          : isOuterOfThree
            ? -102
            : -114;

    // Stagger azimuth offset per ring so outer flowers sit cleanly in windows between inner flowers!
    const phaseOffset =
      rIdx === 1
        ? Math.PI * 0.25
        : Math.PI * 0.5 + Math.PI / count;

    for (let k = 0; k < count; k++) {
      const entry = expanded[cursor++];
      const theta = phaseOffset + (k / count) * Math.PI * 2 + (rng() - 0.5) * 0.08;
      const rJitter = ringRadius + (rng() - 0.5) * 6;
      const yWave = Math.sin(k * 2.1) * 4 + (rng() - 0.5) * 5;

      raw.push({
        meta: entry.meta,
        color: entry.color,
        x: Math.cos(theta) * rJitter,
        y: ringY + yWave,
        z: Math.sin(theta) * rJitter,
      });
    }
  }

  // Gentle 3D sphere-relaxation so neighboring blooms kiss without intersecting cores
  for (let iter = 0; iter < 10; iter++) {
    for (let i = 0; i < raw.length; i++) {
      for (let j = i + 1; j < raw.length; j++) {
        const a = raw[i];
        const b = raw[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dz = b.z - a.z;
        const dist = Math.hypot(dx, dy, dz) || 0.01;
        const minDist = 45 * (n > 11 ? 0.88 : 0.96);

        if (dist < minDist) {
          const push = (minDist - dist) * 0.32;
          a.x -= (dx / dist) * push;
          a.y -= (dy / dist) * push * 0.7;
          a.z -= (dz / dist) * push;
          b.x += (dx / dist) * push;
          b.y += (dy / dist) * push * 0.7;
          b.z += (dz / dist) * push;
        }
      }
    }
    for (const s of raw) {
      const horizR = Math.hypot(s.x, s.z);
      if (horizR > 98) {
        const scaleBack = 98 / horizR;
        s.x *= scaleBack;
        s.z *= scaleBack;
      }
      s.y = clamp(s.y, -166, -78);
    }
  }

  const densityScale = n > 11 ? 1.02 : n > 7 ? 1.10 : 1.16;
  // Stem convergence pivot below flower dome: vector from pivot -> flower head gives natural 360° radial tilt!
  const stemPivotY = 54;

  return raw.map((s, idx) => {
    const crownDir =
      n === 1
        ? normalize3(0, -1, 0.14)
        : normalize3(s.x * 0.92, s.y - stemPivotY, s.z * 0.92);

    return {
      meta: s.meta,
      color: s.color,
      tf: {
        pos: { x: s.x, y: s.y, z: s.z },
        crownDir,
        scale: s.meta.defaultScale * densityScale,
        spinSeed: idx * 2.1 + rng() * Math.PI * 2,
      },
    };
  });
}

function bakeStemTube3D(
  cloud: BakedCloudBuilder,
  p0: Vec3,
  p1: Vec3,
  p2: Vec3,
  radius: number,
  stemMatIdx: number,
  objId: number
): void {
  const tSteps = 32;
  const phiSteps = 8;

  for (let it = 0; it <= tSteps; it++) {
    const t = it / tSteps;
    const mt = 1 - t;
    const cx = mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x;
    const cy = mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y;
    const cz = mt * mt * p0.z + 2 * mt * t * p1.z + t * t * p2.z;

    const tx = 2 * mt * (p1.x - p0.x) + 2 * t * (p2.x - p1.x);
    const ty = 2 * mt * (p1.y - p0.y) + 2 * t * (p2.y - p1.y);
    const tz = 2 * mt * (p1.z - p0.z) + 2 * t * (p2.z - p1.z);
    const tangent = normalize3(tx, ty, tz);

    const upRef: Vec3 = Math.abs(tangent.z) < 0.9 ? { x: 0, y: 0, z: 1 } : { x: 1, y: 0, z: 0 };
    const sideA = normalize3(
      cross3(tangent, upRef).x,
      cross3(tangent, upRef).y,
      cross3(tangent, upRef).z
    );
    const sideB = normalize3(
      cross3(tangent, sideA).x,
      cross3(tangent, sideA).y,
      cross3(tangent, sideA).z
    );

    const cavityBias = clamp(0.16 - t * 0.10, 0.05, 0.16);

    for (let ip = 0; ip < phiSteps; ip++) {
      const phi = (ip / phiSteps) * Math.PI * 2;
      const cosP = Math.cos(phi);
      const sinP = Math.sin(phi);

      const nx = sideA.x * cosP + sideB.x * sinP;
      const ny = sideA.y * cosP + sideB.y * sinP;
      const nz = sideA.z * cosP + sideB.z * sinP;

      cloud.addPoint(
        cx + nx * radius,
        cy + ny * radius,
        cz + nz * radius,
        nx,
        ny,
        nz,
        stemMatIdx,
        SurfacePart.Stem,
        objId,
        { rimStrength: 0.24, specStrength: 0.20, ambientBias: cavityBias, splat2x2: true }
      );
    }
  }
}

function bakeRadialStrapLeaf3D(
  cloud: BakedCloudBuilder,
  base: Vec3,
  tip: Vec3,
  bowOut: Vec3,
  maxWidth: number,
  leafMatIdx: number,
  objId: number
): void {
  const vSteps = 20;
  const uSteps = 7;

  const radialOut = normalize3(tip.x - base.x, 0, tip.z - base.z);
  const across = normalize3(-radialOut.z, 0, radialOut.x);

  for (let iv = 0; iv <= vSteps; iv++) {
    const v = iv / vSteps;
    const mt = 1 - v;
    const sx = mt * mt * base.x + 2 * mt * v * bowOut.x + v * v * tip.x;
    const sy = mt * mt * base.y + 2 * mt * v * bowOut.y + v * v * tip.y;
    const sz = mt * mt * base.z + 2 * mt * v * bowOut.z + v * v * tip.z;

    const halfW = maxWidth * Math.sin(clamp(v * 0.92 + 0.06, 0, 1) * Math.PI) * (1.08 - 0.35 * v);

    for (let iu = 0; iu <= uSteps; iu++) {
      const u = (iu / uSteps) * 2 - 1;
      const ridge = (1 - Math.abs(u)) * 2.8;
      const wx = sx + across.x * u * halfW + radialOut.x * ridge;
      const wy = sy;
      const wz = sz + across.z * u * halfW + radialOut.z * ridge;

      const norm = normalize3(
        radialOut.x * 0.72 + across.x * u * 0.48,
        -0.32,
        radialOut.z * 0.72 + across.z * u * 0.48
      );

      cloud.addPoint(
        wx,
        wy,
        wz,
        norm.x,
        norm.y,
        norm.z,
        leafMatIdx,
        SurfacePart.Leaf,
        objId,
        { rimStrength: 0.28, specStrength: 0.18, ambientBias: 0.11, splat2x2: true }
      );
    }
  }
}

/**
 * Water-tight 360° Double-Sheet Spiral Florist Paper Cone:
 * - Wraps continuously 405° around the vertical Y axis (full 360° coverage + physical overlapping diagonal lapel!)
 * - Two-sided material physics: exterior faces render warm lit Kraft/Mauve/Midnight paper;
 *   interior faces visible across the open bouquet mouth automatically render dark inner pocket lining!
 * - Sculpted 4-peak 360° florist crown collar + front V-neckline + flared 360° pleated lower skirt!
 */
function bakeWrappingCone3D(
  cloud: BakedCloudBuilder,
  wrap: WrappingOption,
  tieY: number
): void {
  if (wrap.isNone) return;

  const outerPaperMatIdx = cloud.registerMaterial(
    makeMaterialRgb(
      wrap.paperDarkHex,
      wrap.paperMidHex,
      wrap.paperLightHex,
      mixHex(wrap.paperLightHex, '#fff6eb', 0.55)
    )
  );
  const innerCavityMatIdx = cloud.registerMaterial(
    makeMaterialRgb(
      '#0b0806',
      wrap.innerLiningHex,
      wrap.paperDarkHex,
      wrap.paperMidHex
    )
  );

  // Spiral wrap sweeps 1.14 full revolutions (410°), starting at front-right (+0.34*PI)
  // and ending overlapping across the front (+2.62*PI) so there is a real physical diagonal lapel!
  const thetaStart = Math.PI * 0.34;
  const totalSweep = Math.PI * 2.28;

  // --- 1. Upper 360° Spiral Florist Collar (snugly hugging stems & flaring gently beneath the 360° flower dome!) ---
  const hStepsUpper = 60;
  const sStepsUpper = 148;
  const maxUpperSpan = 176;

  for (let is = 0; is <= sStepsUpper; is++) {
    const s = is / sStepsUpper; // 0 (inner tuck) .. 1 (outer overlapping lapel)
    const theta = thetaStart + s * totalSweep;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);

    // Front alignment: +Z (theta = PI/2 mod 2PI -> sinT = +1) is the 0° front V-window!
    const frontness = clamp((sinT - 0.15) / 0.85, 0, 1);
    // 4 organic florist origami peaks around the 360° collar + front V-crossover dip
    const crownWave = Math.cos(theta * 3 - 0.6) * 9 + Math.sin(theta * 2) * 5;
    const endTaper =
      s < 0.13 ? (0.13 - s) * 280 : s > 0.87 ? (s - 0.87) * 265 : 0;

    // Sits cleanly below the flower heads (-54 on back/sides, dipping to -8 at front V-window)
    const topRimY = -52 + frontness * 36 + crownWave + endTaper;
    const spiralRadiusOffset = s * 4.8;
    const isOuterLap = s > 0.65;
    const sheetObjId = isOuterLap ? 902 : 901;

    for (let ih = 0; ih <= hStepsUpper; ih++) {
      const h = ih / hStepsUpper; // 0 at waist, 1 at max height
      const wy = tieY - h * maxUpperSpan;
      if (wy < topRimY) continue;

      const pleat = Math.sin(theta * 7) * (2.0 * h);
      const baseR = 23.0 + Math.pow(h, 0.88) * 76 + spiralRadiusOffset + pleat;

      // Subtle rolled top edge bevel along topRimY
      const distFromRim = wy - topRimY;
      const rimFlare = distFromRim < 10 ? (1 - distFromRim / 10) * 3.2 : 0;
      const r = baseR + rimFlare;

      const wx = cosT * r;
      const wz = sinT * r;

      // Outward 3D cone normal (tilted slightly downward because cone widens upward, plus pleat & edge bevel!)
      const pleatTangent = Math.cos(theta * 7) * 0.14 * h;
      const edgeNormLift = distFromRim < 10 ? -0.38 * (1 - distFromRim / 10) : 0.24;
      const lapEdgeBevel = s > 0.96 ? 0.35 : 0;

      const norm = normalize3(
        cosT - sinT * (pleatTangent + lapEdgeBevel),
        edgeNormLift,
        sinT + cosT * (pleatTangent + lapEdgeBevel)
      );

      cloud.addPoint(
        wx,
        wy,
        wz,
        norm.x,
        norm.y,
        norm.z,
        outerPaperMatIdx,
        SurfacePart.WrapFront,
        sheetObjId,
        {
          backMatIdx: innerCavityMatIdx,
          rimStrength: distFromRim < 10 || s > 0.96 ? 0.36 : 0.22,
          specStrength: distFromRim < 10 || s > 0.96 ? 0.24 : 0.14,
          ambientBias: 0.15,
          splat2x2: true,
        }
      );
    }
  }

  // --- 2. Lower 360° Flared Pleated Skirt (from waist tieY down to bottomHemY) ---
  const hStepsLower = 44;
  const sStepsLower = 116;
  const maxSkirtDrop = 104;

  for (let is = 0; is <= sStepsLower; is++) {
    const s = is / sStepsLower;
    const theta = thetaStart + s * totalSweep;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);

    const spiralOffset = s * 4.4;
    const isOuterLap = s > 0.65;
    const bottomHemY = tieY + maxSkirtDrop - Math.abs(Math.sin(theta * 2 - 0.4)) * 12;

    for (let ih = 0; ih <= hStepsLower; ih++) {
      const t = ih / hStepsLower; // 0 at waist, 1 at bottom hem
      const wy = tieY + t * maxSkirtDrop;
      if (wy > bottomHemY) continue;

      const pleat = Math.sin(theta * 8) * (2.4 * t);
      const r = 23.5 + Math.pow(t, 0.88) * 50 + spiralOffset + pleat;

      const wx = cosT * r;
      const wz = sinT * r;

      const pleatTangent = Math.cos(theta * 8) * 0.18 * t;
      // Cone widens downward below waist -> outward normal tilts slightly upward (-0.22)
      const norm = normalize3(
        cosT - sinT * pleatTangent,
        -0.22,
        sinT + cosT * pleatTangent
      );

      cloud.addPoint(
        wx,
        wy,
        wz,
        norm.x,
        norm.y,
        norm.z,
        outerPaperMatIdx,
        SurfacePart.WrapFront,
        isOuterLap ? 902 : 901,
        {
          backMatIdx: innerCavityMatIdx,
          rimStrength: 0.22,
          specStrength: 0.15,
          ambientBias: 0.14,
          splat2x2: true,
        }
      );
    }
  }
}

/**
 * Full 360° Cinched Ribbon Band + 3D Thick Bow Loops, Spherical Knot & 3D Draping Tails!
 */
function bakeRibbonBow3D(
  cloud: BakedCloudBuilder,
  ribbon: RibbonOption,
  tieY: number,
  isUnwrapped: boolean
): void {
  const ribMatIdx = cloud.registerMaterial(
    makeMaterialRgb(
      ribbon.darkHex,
      ribbon.primaryHex,
      ribbon.highlightHex,
      mixHex(ribbon.highlightHex, '#ffffff', 0.45)
    )
  );
  const ribDarkHollowMatIdx = cloud.registerMaterial(
    makeMaterialRgb(
      '#1a050b',
      ribbon.darkHex,
      ribbon.primaryHex,
      ribbon.highlightHex
    )
  );

  const waistR = isUnwrapped ? 17.5 : 29.5;

  // 1. Full 360° (0..2*PI) Cinched Torus Waistband around the entire bouquet waist!
  for (let iv = -6; iv <= 6; iv++) {
    const v = iv / 6;
    const bulge = (1 - v * v) * 2.4;
    for (let ia = 0; ia < 84; ia++) {
      const theta = (ia / 84) * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      const wx = cosT * (waistR + bulge);
      const wy = tieY + v * 7.5;
      const wz = sinT * (waistR + bulge);
      const norm = normalize3(cosT, v * 0.45, sinT);

      cloud.addPoint(wx, wy, wz, norm.x, norm.y, norm.z, ribMatIdx, SurfacePart.Ribbon, 950, {
        rimStrength: 0.28,
        specStrength: 0.28,
        ambientBias: 0.16,
        splat2x2: true,
      });
    }
  }

  // 2. Full 360° 3D Pillow Knot on the Front (+Z)
  for (let iv = 0; iv <= 16; iv++) {
    const phi = (iv / 16 - 0.5) * Math.PI;
    for (let iu = 0; iu < 28; iu++) {
      const theta = (iu / 28) * Math.PI * 2;
      const nx = Math.cos(phi) * Math.cos(theta);
      const ny = Math.sin(phi);
      const nz = Math.cos(phi) * Math.sin(theta);

      cloud.addPoint(
        nx * 12.5,
        tieY + ny * 9.5,
        waistR + 4 + nz * 9.5,
        nx,
        ny,
        nz,
        ribMatIdx,
        SurfacePart.Ribbon,
        951,
        { rimStrength: 0.3, specStrength: 0.32, ambientBias: 0.18, splat2x2: true }
      );
    }
  }

  // 3. Left (-1) & Right (+1) Full 3D Curled Ribbon Loops (visible in 3D from front, sides & back!)
  for (const dir of [-1, 1] as const) {
    const objId = dir < 0 ? 952 : 953;
    const tSteps = 56;
    const wSteps = 10;

    for (let it = 0; it <= tSteps; it++) {
      const t = (it / tSteps) * Math.PI * 2;
      const reach = Math.sin(t * 0.5);
      const cx = dir * (8 + Math.pow(reach, 0.78) * 54);
      const loopOpenY = Math.sin(t) * 14 * Math.pow(reach, 0.55);
      const droopY = Math.pow(reach, 1.3) * 6;
      const cy = tieY - 2 + loopOpenY + droopY;
      // Curves gracefully around the waist cylinder curvature while projecting out in 3D!
      const wrapCurveZ = waistR + 4 - Math.pow(reach, 1.5) * 9 + Math.sin(t) * 11;

      const tx = dir * Math.cos(t * 0.5) * 27;
      const ty = Math.cos(t) * 14;
      const tz = Math.cos(t) * 11;
      const tangent = normalize3(tx, ty, tz);
      const stripSide: Vec3 = { x: -dir * 0.18, y: 0.74, z: 0.65 };
      const surfN = normalize3(
        cross3(tangent, stripSide).x,
        cross3(tangent, stripSide).y,
        cross3(tangent, stripSide).z
      );

      for (let iw = 0; iw <= wSteps; iw++) {
        const w = (iw / wSteps - 0.5) * 2;
        const halfStrip = 6.4 * (0.55 + 0.45 * reach);
        // Add subtle 3D ribbon thickness (+1.5 front / -1.5 back) so side profiles look crisp
        cloud.addPoint(
          cx + stripSide.x * w * halfStrip,
          cy + stripSide.y * w * halfStrip,
          wrapCurveZ + (1 - w * w) * 1.8,
          surfN.x,
          surfN.y,
          surfN.z,
          ribMatIdx,
          SurfacePart.Ribbon,
          objId,
          {
            backMatIdx: ribDarkHollowMatIdx,
            rimStrength: 0.34,
            specStrength: 0.32,
            ambientBias: 0.17,
            splat2x2: true,
          }
        );
      }
    }
  }

  // 4. Two 3D Undulating Draping Ribbon Tails hugging the lower cone curvature
  for (const dir of [-1, 1] as const) {
    const objId = dir < 0 ? 954 : 955;
    const vSteps = 38;
    const uSteps = 9;

    for (let iv = 0; iv <= vSteps; iv++) {
      const v = iv / vSteps;
      const cx = dir * (8 + v * 30 + Math.sin(v * 4.4) * 4.8);
      const cy = tieY + 6 + v * 82;
      const coneRAtY = isUnwrapped ? 16 : 25 + Math.pow(v * 0.8, 0.88) * 38;
      const baseZ = Math.sqrt(Math.max(16, coneRAtY * coneRAtY - cx * cx * 0.75));
      const cz = baseZ + 6.5 + Math.sin(v * Math.PI * 2.2) * 3.2;

      const waveNz = 0.78 + Math.cos(v * Math.PI * 2.2) * 0.22;
      const waveNy = -Math.sin(v * Math.PI * 2.2) * 0.35;

      for (let iu = 0; iu <= uSteps; iu++) {
        const u = (iu / uSteps) * 2 - 1;
        const notchCut = 0.90 + Math.abs(u) * 0.10;
        if (v > notchCut) continue;

        const halfW = 7.8 * (0.82 + 0.25 * v);
        const norm = normalize3(u * 0.28 + dir * 0.16, waveNy, waveNz);

        cloud.addPoint(
          cx + u * halfW,
          cy,
          cz + (1 - u * u) * 1.6,
          norm.x,
          norm.y,
          norm.z,
          ribMatIdx,
          SurfacePart.Ribbon,
          objId,
          {
            backMatIdx: ribDarkHollowMatIdx,
            rimStrength: 0.28,
            specStrength: 0.28,
            ambientBias: 0.16,
            splat2x2: true,
          }
        );
      }
    }
  }
}

function bakeFloatingPetalConfetti3D(cloud: BakedCloudBuilder, seed: number): void {
  const rng = createSeededRng(seed ^ 0x517cc1b7);
  const confettiMatIdx = cloud.registerMaterial(
    makeMaterialRgb('#782236', '#d8647c', '#f59eb0', '#ffd2dc')
  );

  // Orbiting 360° halo of 24 drifting petal flakes around the bouquet
  for (let i = 0; i < 24; i++) {
    const theta = (i / 24) * Math.PI * 2 + rng() * 0.25;
    const radius = 142 + rng() * 78;
    const wx = Math.cos(theta) * radius;
    const wz = Math.sin(theta) * radius;
    const wy = -215 + rng() * 395;
    const flakeSize = 2.4 + rng() * 2.0;

    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (Math.abs(dx) + Math.abs(dy) > 1 && rng() > 0.4) continue;
        cloud.addPoint(
          wx + dx * flakeSize,
          wy + dy * flakeSize,
          wz + (dx - dy) * flakeSize * 0.4,
          Math.cos(theta) * 0.5,
          -0.3,
          Math.sin(theta) * 0.5,
          confettiMatIdx,
          SurfacePart.Confetti,
          1200 + i,
          { ambientBias: 0.18, rimStrength: 0.2, specStrength: 0.08, splat2x2: false }
        );
      }
    }
  }
}

interface CachedGeometryEntry {
  key: string;
  cloud: BakedCloudBuilder;
  flowerCount: number;
}

let cachedGeometry: CachedGeometryEntry | null = null;

function getOrBakeBouquetGeometry(design: BouquetDesign): CachedGeometryEntry {
  // Only structural geometry fields affect the 3D world-space cloud (text changes don't!)
  const geomKey = JSON.stringify({
    seed: design.seed,
    wrappingId: design.wrappingId,
    ribbonId: design.ribbonId,
    customWrappingHex: design.customWrappingHex,
    customRibbonHex: design.customRibbonHex,
    flowers: design.flowers,
  });

  if (cachedGeometry && cachedGeometry.key === geomKey) {
    return cachedGeometry;
  }

  const cloud = new BakedCloudBuilder();
  const stemMatIdx = cloud.registerMaterial(
    makeMaterialRgb('#0d240b', '#336b22', '#7cc24e', '#bae884')
  );
  const leafMatIdx = cloud.registerMaterial(
    makeMaterialRgb('#0c210b', '#2b5e1d', '#6db344', '#a7de78')
  );

  const tieY = 108;
  const baseWrap = getWrappingOption(design.wrappingId);
  const wrap =
    design.customWrappingHex && !baseWrap.isNone
      ? deriveWrappingFromHex(design.customWrappingHex)
      : baseWrap;
  const ribbon = design.customRibbonHex
    ? deriveRibbonFromHex(design.customRibbonHex)
    : getRibbonOption(design.ribbonId);
  const placements = computeBouquet3DPlacements(design);

  // 1. Water-tight 360° Spiral Florist Wrapping Cone
  bakeWrappingCone3D(cloud, wrap, tieY);

  // 2. 360° Radial Cylindrical Stems
  placements.forEach((p, idx) => {
    const baseOffset = 22 * p.tf.scale;
    const stemStart: Vec3 = {
      x: p.tf.pos.x - p.tf.crownDir.x * baseOffset,
      y: p.tf.pos.y - p.tf.crownDir.y * baseOffset,
      z: p.tf.pos.z - p.tf.crownDir.z * baseOffset,
    };
    const waistTarget: Vec3 = {
      x: p.tf.pos.x * 0.08,
      y: tieY + 2,
      z: p.tf.pos.z * 0.08,
    };
    const ctrl: Vec3 = {
      x: p.tf.pos.x * 0.42,
      y: (stemStart.y + tieY) * 0.54,
      z: p.tf.pos.z * 0.42,
    };

    bakeStemTube3D(cloud, stemStart, ctrl, waistTarget, 4.2, stemMatIdx, 200 + idx);

    if (wrap.isNone) {
      const cutEnd: Vec3 = {
        x: -p.tf.pos.x * 0.28,
        y: 208 - Math.hypot(p.tf.pos.x, p.tf.pos.z) * 0.08,
        z: -p.tf.pos.z * 0.28,
      };
      bakeStemTube3D(
        cloud,
        waistTarget,
        { x: 0, y: (tieY + 208) * 0.5, z: 0 },
        cutEnd,
        3.9,
        stemMatIdx,
        250 + idx
      );
    }
  });

  // 3. 360° Ring of Lush Botanical Strap Leaves around the inner collar
  const rng = createSeededRng(design.seed ^ 0x1234abcd);
  const leafCount = Math.max(6, Math.min(10, placements.length + 2));
  for (let l = 0; l < leafCount; l++) {
    const theta = (l / leafCount) * Math.PI * 2 + rng() * 0.25;
    const reachR = 54 + rng() * 22;
    const leafBase: Vec3 = {
      x: Math.cos(theta) * 8,
      y: tieY - 6,
      z: Math.sin(theta) * 8,
    };
    const leafTip: Vec3 = {
      x: Math.cos(theta) * reachR,
      y: -52 - rng() * 24,
      z: Math.sin(theta) * reachR,
    };
    const leafBow: Vec3 = {
      x: Math.cos(theta) * (reachR * 0.56),
      y: 24,
      z: Math.sin(theta) * (reachR * 0.56),
    };
    bakeRadialStrapLeaf3D(cloud, leafBase, leafTip, leafBow, 9.5, leafMatIdx, 300 + l);
  }

  // 4. 360° Radial 3D Volumetric Flowers
  placements.forEach((p, idx) => {
    const baseObjId = 400 + idx * 32;
    switch (p.meta.species) {
      case 'tulip':
        bakeTulip3D(cloud, p.tf, p.color, stemMatIdx, baseObjId);
        break;
      case 'rose':
        bakeRose3D(cloud, p.tf, p.color, stemMatIdx, baseObjId);
        break;
      case 'lily':
        bakeLily3D(cloud, p.tf, p.color, stemMatIdx, baseObjId);
        break;
    }
  });

  // 5. 360° Cinched Ribbon Band, Loops, Knot & Tails
  bakeRibbonBow3D(cloud, ribbon, tieY, Boolean(wrap.isNone));

  // 6. 360° Orbiting Petal Confetti
  bakeFloatingPetalConfetti3D(cloud, design.seed);

  cachedGeometry = {
    key: geomKey,
    cloud,
    flowerCount: placements.length,
  };
  return cachedGeometry;
}

/**
 * Projects the baked 360° 3D bouquet cloud at ANY 360° yaw & pitch in ~2-4 ms!
 */
export function evaluateBouquetScene3D(
  design: BouquetDesign,
  cols: number,
  rows: number,
  sceneWidth: number,
  sceneHeight: number,
  cameraAngles?: { yawRad?: number; pitchRad?: number }
): { zbuffer: AsciiZBuffer; flowerCount: number } {
  const { cloud, flowerCount } = getOrBakeBouquetGeometry(design);

  const buf = createAsciiZBuffer(cols, rows, {
    yawRad: cameraAngles?.yawRad ?? 0,
    pitchRad: cameraAngles?.pitchRad ?? 0,
    fovScale: 640,
    cameraDist: 640,
    centerX: sceneWidth / 2,
    centerY: sceneHeight * 0.468,
    cellW: sceneWidth / cols,
    cellH: sceneHeight / rows,
  });

  projectBakedCloudToZBuffer(cloud, buf);
  applyScreenSpace3DShading(buf);

  return {
    zbuffer: buf,
    flowerCount,
  };
}
