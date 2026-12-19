import { clamp, mixHex } from '../color';
import type { ColorVariant } from '../types';
import {
  buildRadialFlowerBasis,
  normalize3,
  transformVec3,
  type Mat3,
  type Vec3,
} from './math3d';
import {
  makeMaterialRgb,
  SurfacePart,
  type BakedCloudBuilder,
} from './zbuffer';

export interface FlowerTransform3D {
  pos: Vec3;
  crownDir: Vec3;
  scale: number;
  spinSeed: number;
}

/**
 * Precomputes a parametric patch grid once, computes outward 3D finite-difference normals
 * (dv × du), and appends world-space 3D points into the reusable BakedCloudBuilder.
 */
function bakeParametricPatch(
  cloud: BakedCloudBuilder,
  rot: Mat3,
  origin: Vec3,
  scale: number,
  uSteps: number,
  vSteps: number,
  evalPoint: (u: number, v: number) => Vec3 | null,
  evalShade: (u: number, v: number) => {
    frontMatIdx: number;
    backMatIdx?: number;
    part: SurfacePart;
    rimStrength?: number;
    specStrength?: number;
    ambientBias?: number;
  },
  objId: number
): void {
  const cols = uSteps + 1;
  const rows = vSteps + 1;
  const grid: Array<Vec3 | null> = new Array(cols * rows);

  for (let iv = 0; iv < rows; iv++) {
    const v = iv / vSteps;
    for (let iu = 0; iu < cols; iu++) {
      const u = (iu / uSteps) * 2 - 1;
      grid[iv * cols + iu] = evalPoint(u, v);
    }
  }

  for (let iv = 0; iv < rows; iv++) {
    const v = iv / vSteps;
    const ivPrev = Math.max(0, iv - 1);
    const ivNext = Math.min(rows - 1, iv + 1);

    for (let iu = 0; iu < cols; iu++) {
      const p = grid[iv * cols + iu];
      if (!p) continue;

      const u = (iu / uSteps) * 2 - 1;
      const iuPrev = Math.max(0, iu - 1);
      const iuNext = Math.min(cols - 1, iu + 1);

      const pu = grid[iv * cols + iuNext] ?? p;
      const mu = grid[iv * cols + iuPrev] ?? p;
      const pv = grid[ivNext * cols + iu] ?? p;
      const mv = grid[ivPrev * cols + iu] ?? p;

      const dux = pu.x - mu.x;
      const duy = pu.y - mu.y;
      const duz = pu.z - mu.z;
      const dvx = pv.x - mv.x;
      const dvy = pv.y - mv.y;
      const dvz = pv.z - mv.z;

      // dv × du points radially OUTWARD from the flower's central axis!
      const cx = dvy * duz - dvz * duy;
      const cy = dvz * dux - dvx * duz;
      const cz = dvx * duy - dvy * dux;
      const localN = normalize3(cx, cy, cz);

      const wp = transformVec3(rot, p.x * scale, p.y * scale, p.z * scale);
      const wn = transformVec3(rot, localN.x, localN.y, localN.z);
      const shade = evalShade(u, v);

      cloud.addPoint(
        origin.x + wp.x,
        origin.y + wp.y,
        origin.z + wp.z,
        wn.x,
        wn.y,
        wn.z,
        shade.frontMatIdx,
        shade.part,
        objId,
        {
          backMatIdx: shade.backMatIdx,
          rimStrength: shade.rimStrength ?? 0.36,
          specStrength: shade.specStrength ?? 0.26,
          ambientBias: shade.ambientBias ?? 0.20,
          splat2x2: true,
        }
      );
    }
  }
}

/**
 * Full 360° 3D Volumetric Cupped Tulip (6 overlapping 3D goblet shells + 360° stem receptacle).
 */
export function bakeTulip3D(
  cloud: BakedCloudBuilder,
  tf: FlowerTransform3D,
  color: ColorVariant,
  sepalMatIdx: number,
  baseObjId: number
): void {
  const rot = buildRadialFlowerBasis(tf.crownDir, tf.spinSeed);

  const outerMatIdx = cloud.registerMaterial(
    makeMaterialRgb(color.shadowHex, color.primaryHex, color.highlightHex, color.accentHex)
  );
  const innerConcaveMatIdx = cloud.registerMaterial(
    makeMaterialRgb(
      mixHex('#140308', color.shadowHex, 0.65),
      mixHex(color.shadowHex, color.primaryHex, 0.68),
      color.primaryHex,
      color.highlightHex
    )
  );
  const deepHeartMatIdx = cloud.registerMaterial(
    makeMaterialRgb(
      mixHex('#180309', color.shadowHex, 0.68),
      mixHex(color.shadowHex, color.primaryHex, 0.56),
      mixHex(color.primaryHex, color.highlightHex, 0.75),
      color.highlightHex
    )
  );

  const height = 62;
  const maxRadius = 26.5;

  for (let pIdx = 0; pIdx < 6; pIdx++) {
    const isOuter = pIdx >= 3;
    const ringIdx = pIdx % 3;
    const basePhi = ringIdx * ((Math.PI * 2) / 3) + (isOuter ? 0 : Math.PI / 3);
    const layerRadiusScale = isOuter ? 1.0 : 0.89;
    const angularHalfSpan = isOuter ? 0.86 : 0.78;

    bakeParametricPatch(
      cloud,
      rot,
      tf.pos,
      tf.scale,
      16,
      20,
      (u, v) => {
        const widthEnv =
          v < 0.25
            ? Math.pow(clamp(v / 0.25, 0.08, 1), 0.38)
            : Math.pow(Math.sin(clamp((1 - (v - 0.25) / 0.75) * 0.5 * Math.PI, 0, Math.PI)), 0.58);
        if (widthEnv <= 0.03) return null;

        const cupR =
          maxRadius *
          layerRadiusScale *
          (0.18 + 0.88 * Math.sin(clamp(v * 0.86 + 0.06, 0, 1) * Math.PI * 0.88));
        const petalBelly = (1 - u * u) * (isOuter ? 4.6 : 3.2) * Math.sin(v * Math.PI);
        const vein = Math.cos(u * 13) * 0.42 * (1 - v * 0.5);
        const r = cupR + petalBelly + vein;

        const phi = basePhi + u * angularHalfSpan * widthEnv;
        const y = height * (0.48 - v * 0.98) + u * u * 3.6 * v;

        return {
          x: Math.sin(phi) * r,
          y,
          z: Math.cos(phi) * r,
        };
      },
      (u, v) => {
        const isDeepHeart = v < 0.38 && Math.abs(u) < 0.56;
        const isBrightRim = v > 0.72 || Math.abs(u) > 0.78;
        return {
          frontMatIdx: isDeepHeart ? deepHeartMatIdx : outerMatIdx,
          backMatIdx: innerConcaveMatIdx,
          part: SurfacePart.Tulip,
          rimStrength: isBrightRim ? 0.56 : 0.35,
          specStrength: isBrightRim ? 0.36 : 0.22,
          ambientBias: isOuter ? 0.23 : 0.16,
        };
      },
      baseObjId + pIdx
    );
  }

  // Full 360° (-PI..+PI) green stem receptacle collar at tulip base
  bakeParametricPatch(
    cloud,
    rot,
    tf.pos,
    tf.scale,
    14,
    5,
    (u, v) => {
      const phi = u * Math.PI;
      const r = 5.2 + (1 - v) * 3.6;
      const y = height * 0.45 + v * 8.0;
      return { x: Math.sin(phi) * r, y, z: Math.cos(phi) * r };
    },
    () => ({ frontMatIdx: sepalMatIdx, part: SurfacePart.Stem, rimStrength: 0.22 }),
    baseObjId + 9
  );
}

/**
 * Full 360° 3D Layered Spiral Rose (14 phyllotaxis 3D petals + 5 360° green calyx sepals).
 */
export function bakeRose3D(
  cloud: BakedCloudBuilder,
  tf: FlowerTransform3D,
  color: ColorVariant,
  sepalMatIdx: number,
  baseObjId: number
): void {
  const rot = buildRadialFlowerBasis(tf.crownDir, tf.spinSeed);

  const outerMatIdx = cloud.registerMaterial(
    makeMaterialRgb(color.shadowHex, color.primaryHex, color.highlightHex, color.accentHex)
  );
  const innerCoreMatIdx = cloud.registerMaterial(
    makeMaterialRgb(
      mixHex('#140207', color.shadowHex, 0.7),
      mixHex(color.shadowHex, color.primaryHex, 0.72),
      color.highlightHex,
      color.accentHex
    )
  );

  const totalPetals = 14;
  const goldenAngle = 2.39996323;

  for (let k = 0; k < totalPetals; k++) {
    const tRing = k / (totalPetals - 1);
    const basePhi = k * goldenAngle;
    const petalHeight = 28 + tRing * 22;
    const baseR = 4.5 + tRing * 23;
    const spanRad = 0.58 + tRing * 0.46;
    const reflexCurl = tRing > 0.35 ? (tRing - 0.35) * 14.5 : 0;

    bakeParametricPatch(
      cloud,
      rot,
      tf.pos,
      tf.scale,
      14,
      16,
      (u, v) => {
        const widthEnv = Math.pow(Math.sin(clamp(v * 0.9 + 0.08, 0, 1) * Math.PI), 0.52);
        if (widthEnv <= 0.04) return null;

        const coneIn = (1 - tRing) * (1 - v) * 4;
        const lipFlare = v > 0.62 ? Math.pow((v - 0.62) / 0.38, 1.5) * reflexCurl : 0;
        const cupBelly = (1 - u * u) * (3.2 + tRing * 3.6) * Math.sin(v * Math.PI);

        const r = baseR * (0.35 + 0.68 * Math.sin(v * Math.PI * 0.76)) + cupBelly + lipFlare - coneIn;
        const phi = basePhi + u * spanRad * widthEnv;
        const lipDroop = v > 0.72 ? Math.pow((v - 0.72) / 0.28, 1.6) * (tRing * 6.5) : 0;
        const y = 21 - v * petalHeight + lipDroop + (1 - tRing) * 3;

        return {
          x: Math.sin(phi) * r,
          y,
          z: Math.cos(phi) * r,
        };
      },
      (_u, v) => ({
        frontMatIdx: tRing < 0.42 ? innerCoreMatIdx : outerMatIdx,
        backMatIdx: innerCoreMatIdx,
        part: SurfacePart.Rose,
        rimStrength: v > 0.7 ? 0.56 : 0.32,
        specStrength: v > 0.7 ? 0.32 : 0.20,
        ambientBias: 0.14 + tRing * 0.07,
      }),
      baseObjId + k
    );
  }

  // 5 360° green calyx sepals + receptacle cup underneath rose
  for (let s = 0; s < 5; s++) {
    const phi0 = (s * Math.PI * 2) / 5;
    bakeParametricPatch(
      cloud,
      rot,
      tf.pos,
      tf.scale,
      6,
      8,
      (u, v) => {
        const w = (1 - v) * 0.32;
        const r = 5.5 + v * 19;
        const phi = phi0 + u * w;
        const y = 23 - v * 6 + v * v * 9;
        return { x: Math.sin(phi) * r, y, z: Math.cos(phi) * r };
      },
      () => ({ frontMatIdx: sepalMatIdx, part: SurfacePart.Leaf, rimStrength: 0.25 }),
      baseObjId + 20 + s
    );
  }
}

/**
 * Full 360° 3D Arching Stargazer Lily (6 trumpet-reflexed tepals + 6 3D stamens + 360° green trumpet base).
 */
export function bakeLily3D(
  cloud: BakedCloudBuilder,
  tf: FlowerTransform3D,
  color: ColorVariant,
  sepalMatIdx: number,
  baseObjId: number
): void {
  const rot = buildRadialFlowerBasis(tf.crownDir, tf.spinSeed);

  const tepalMatIdx = cloud.registerMaterial(
    makeMaterialRgb(color.shadowHex, color.primaryHex, color.highlightHex, '#ffffff')
  );
  const throatMatIdx = cloud.registerMaterial(
    makeMaterialRgb('#17381e', '#4ca35b', color.primaryHex, color.highlightHex)
  );
  const pollenMatIdx = cloud.registerMaterial(
    makeMaterialRgb('#6b3d06', '#d98a18', color.accentHex, '#fff6cc')
  );

  for (let k = 0; k < 6; k++) {
    const isInner = k % 2 === 0;
    const basePhi = (k * Math.PI) / 3;
    const maxLen = isInner ? 43 : 40;
    const maxAngW = isInner ? 0.34 : 0.30;

    bakeParametricPatch(
      cloud,
      rot,
      tf.pos,
      tf.scale,
      12,
      20,
      (u, v) => {
        const widthEnv =
          Math.pow(Math.sin(v * Math.PI), 0.72) * (1.12 - 0.28 * v) +
          (v < 0.16 ? 0.18 * (1 - v / 0.16) : 0);
        if (widthEnv <= 0.02) return null;

        const radialFlare = 3.8 + Math.pow(v, 1.18) * maxLen;
        const midrib = (1 - Math.min(1, Math.abs(u) * 2.5)) * 2.2;
        const r = radialFlare + midrib;
        const archY =
          20 - Math.sin(v * Math.PI * 0.66) * 35 + Math.pow(Math.max(0, v - 0.68), 2) * 36;
        const phi = basePhi + u * maxAngW * widthEnv;

        return {
          x: Math.sin(phi) * r,
          y: archY,
          z: Math.cos(phi) * r,
        };
      },
      (u, v) => ({
        frontMatIdx: v < 0.20 ? throatMatIdx : tepalMatIdx,
        backMatIdx: tepalMatIdx,
        part: SurfacePart.Lily,
        rimStrength: Math.abs(u) > 0.72 ? 0.54 : 0.32,
        specStrength: 0.28,
        ambientBias: isInner ? 0.20 : 0.16,
      }),
      baseObjId + k
    );
  }

  // 360° green trumpet base collar connecting cleanly to stem from any angle
  bakeParametricPatch(
    cloud,
    rot,
    tf.pos,
    tf.scale,
    12,
    5,
    (u, v) => {
      const phi = u * Math.PI;
      const r = 4.6 + (1 - v) * 3.0;
      const y = 19 + v * 8;
      return { x: Math.sin(phi) * r, y, z: Math.cos(phi) * r };
    },
    () => ({ frontMatIdx: sepalMatIdx, part: SurfacePart.Stem, rimStrength: 0.22 }),
    baseObjId + 10
  );

  // 6 3D curving filaments + golden pollen anthers
  for (let s = 0; s < 6; s++) {
    const phi = s * ((Math.PI * 2) / 6) + 0.22;
    const steps = 13;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const r = 1.5 + Math.pow(t, 1.35) * 18.5;
      const y = 18 - t * 31;
      const lp = transformVec3(
        rot,
        Math.sin(phi) * r * tf.scale,
        y * tf.scale,
        Math.cos(phi) * r * tf.scale
      );
      const ln = transformVec3(rot, Math.sin(phi), -0.4, Math.cos(phi));
      const isAnther = i >= steps - 1;

      cloud.addPoint(
        tf.pos.x + lp.x,
        tf.pos.y + lp.y,
        tf.pos.z + lp.z,
        ln.x,
        ln.y,
        ln.z,
        isAnther ? pollenMatIdx : sepalMatIdx,
        isAnther ? SurfacePart.FlowerCenter : SurfacePart.Stem,
        baseObjId + 12 + s,
        {
          rimStrength: isAnther ? 0.55 : 0.2,
          specStrength: isAnther ? 0.45 : 0.15,
          ambientBias: isAnther ? 0.34 : 0.16,
          splat2x2: isAnther,
        }
      );
    }
  }
}
