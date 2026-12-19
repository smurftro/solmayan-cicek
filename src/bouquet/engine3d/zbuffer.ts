import { clamp, hexToRgb } from '../color';
import { normalize3, type Vec3 } from './math3d';

export const enum SurfacePart {
  Empty = 0,
  WrapBack = 1,
  Stem = 2,
  Leaf = 3,
  Rose = 4,
  Tulip = 5,
  Lily = 6,
  FlowerCenter = 7,
  WrapFront = 8,
  Ribbon = 9,
  Confetti = 10,
}

export interface Camera3D {
  yawRad: number;
  pitchRad: number;
  fovScale: number;
  cameraDist: number;
  centerX: number;
  centerY: number;
  cellW: number;
  cellH: number;
}

export interface AsciiZBuffer {
  cols: number;
  rows: number;
  camera: Camera3D;
  cosYaw: number;
  sinYaw: number;
  cosPitch: number;
  sinPitch: number;
  zBuf: Float32Array;
  rBuf: Float32Array;
  gBuf: Float32Array;
  bBuf: Float32Array;
  lumBuf: Float32Array;
  partBuf: Uint8Array;
  objIdBuf: Uint16Array;
}

export interface MaterialStopRgb {
  shadow: [number, number, number];
  primary: [number, number, number];
  highlight: [number, number, number];
  accent: [number, number, number];
}

export function makeMaterialRgb(
  shadowHex: string,
  primaryHex: string,
  highlightHex: string,
  accentHex: string
): MaterialStopRgb {
  return {
    shadow: hexToRgb(shadowHex),
    primary: hexToRgb(primaryHex),
    highlight: hexToRgb(highlightHex),
    accent: hexToRgb(accentHex),
  };
}

/**
 * World-space baked 3D point cloud buffer so 360° camera rotation runs at 60 FPS
 * (~2 ms projection) without rebuilding parametric flower/paper meshes on every angle!
 */
export class BakedCloudBuilder {
  private cap = 65536;
  public count = 0;

  public wx = new Float32Array(this.cap);
  public wy = new Float32Array(this.cap);
  public wz = new Float32Array(this.cap);
  public nx = new Float32Array(this.cap);
  public ny = new Float32Array(this.cap);
  public nz = new Float32Array(this.cap);

  public frontMatIdx = new Uint8Array(this.cap);
  public backMatIdx = new Uint8Array(this.cap);
  public part = new Uint8Array(this.cap);
  public objId = new Uint16Array(this.cap);
  public rimByte = new Uint8Array(this.cap);
  public specByte = new Uint8Array(this.cap);
  public ambByte = new Uint8Array(this.cap);
  public flags = new Uint8Array(this.cap); // bit 0: 2x2 splat, bit 1: two-sided distinct inner material

  public materials: MaterialStopRgb[] = [];

  public registerMaterial(mat: MaterialStopRgb): number {
    const idx = this.materials.length;
    this.materials.push(mat);
    return idx;
  }

  private grow(): void {
    const nextCap = this.cap * 2;
    const copyF32 = (src: Float32Array) => {
      const dst = new Float32Array(nextCap);
      dst.set(src);
      return dst;
    };
    const copyU8 = (src: Uint8Array) => {
      const dst = new Uint8Array(nextCap);
      dst.set(src);
      return dst;
    };
    const copyU16 = (src: Uint16Array) => {
      const dst = new Uint16Array(nextCap);
      dst.set(src);
      return dst;
    };

    this.wx = copyF32(this.wx);
    this.wy = copyF32(this.wy);
    this.wz = copyF32(this.wz);
    this.nx = copyF32(this.nx);
    this.ny = copyF32(this.ny);
    this.nz = copyF32(this.nz);
    this.frontMatIdx = copyU8(this.frontMatIdx);
    this.backMatIdx = copyU8(this.backMatIdx);
    this.part = copyU8(this.part);
    this.objId = copyU16(this.objId);
    this.rimByte = copyU8(this.rimByte);
    this.specByte = copyU8(this.specByte);
    this.ambByte = copyU8(this.ambByte);
    this.flags = copyU8(this.flags);
    this.cap = nextCap;
  }

  public addPoint(
    wx: number,
    wy: number,
    wz: number,
    nx: number,
    ny: number,
    nz: number,
    frontMatIdx: number,
    part: SurfacePart,
    objId: number,
    opts?: {
      backMatIdx?: number;
      rimStrength?: number;
      specStrength?: number;
      ambientBias?: number;
      splat2x2?: boolean;
    }
  ): void {
    if (this.count >= this.cap) {
      this.grow();
    }
    const i = this.count++;
    this.wx[i] = wx;
    this.wy[i] = wy;
    this.wz[i] = wz;
    this.nx[i] = nx;
    this.ny[i] = ny;
    this.nz[i] = nz;
    this.frontMatIdx[i] = frontMatIdx;
    this.backMatIdx[i] = opts?.backMatIdx ?? frontMatIdx;
    this.part[i] = part;
    this.objId[i] = objId;
    this.rimByte[i] = clamp(Math.round((opts?.rimStrength ?? 0.32) * 255), 0, 255);
    this.specByte[i] = clamp(Math.round((opts?.specStrength ?? 0.24) * 255), 0, 255);
    this.ambByte[i] = clamp(Math.round((opts?.ambientBias ?? 0.18) * 255), 0, 255);

    let fl = opts?.splat2x2 !== false ? 1 : 0;
    if (opts?.backMatIdx !== undefined && opts.backMatIdx !== frontMatIdx) {
      fl |= 2;
    }
    this.flags[i] = fl;
  }
}

// Camera-space warm key light (always illuminates bouquet from upper-left-front as you spin it 360°,
// just like inspecting a real bouquet under a studio skylight!)
const KEY_LIGHT: Vec3 = normalize3(-0.54, -0.52, 0.66);
const FILL_LIGHT: Vec3 = normalize3(0.45, 0.24, 0.38);
const HALF_VEC: Vec3 = normalize3(KEY_LIGHT.x, KEY_LIGHT.y, KEY_LIGHT.z + 1.0);

export function createAsciiZBuffer(
  cols: number,
  rows: number,
  camera: Camera3D
): AsciiZBuffer {
  const size = cols * rows;
  const zBuf = new Float32Array(size);
  zBuf.fill(-1e9);

  return {
    cols,
    rows,
    camera,
    cosYaw: Math.cos(camera.yawRad),
    sinYaw: Math.sin(camera.yawRad),
    cosPitch: Math.cos(camera.pitchRad),
    sinPitch: Math.sin(camera.pitchRad),
    zBuf,
    rBuf: new Float32Array(size),
    gBuf: new Float32Array(size),
    bBuf: new Float32Array(size),
    lumBuf: new Float32Array(size),
    partBuf: new Uint8Array(size),
    objIdBuf: new Uint16Array(size),
  };
}

/**
 * Projects an entire pre-baked 360° 3D bouquet cloud into the Z-buffer at any 360° yaw & pitch!
 */
export function projectBakedCloudToZBuffer(
  cloud: BakedCloudBuilder,
  buf: AsciiZBuffer
): void {
  const {
    cols,
    rows,
    cosYaw,
    sinYaw,
    cosPitch,
    sinPitch,
    camera,
    zBuf,
    rBuf,
    gBuf,
    bBuf,
    lumBuf,
    partBuf,
    objIdBuf,
  } = buf;
  const {
    count,
    wx,
    wy,
    wz,
    nx,
    ny,
    nz,
    frontMatIdx,
    backMatIdx,
    part,
    objId,
    rimByte,
    specByte,
    ambByte,
    flags,
    materials,
  } = cloud;

  const pivotY = -12;
  const camDist = camera.cameraDist;
  const fov = camera.fovScale;
  const cxScreen = camera.centerX;
  const cyScreen = camera.centerY;
  const invCellW = 1 / camera.cellW;
  const invCellH = 1 / camera.cellH;

  for (let i = 0; i < count; i++) {
    const px = wx[i];
    const py = wy[i] - pivotY;
    const pz = wz[i];

    // Rotate around Y (360° horizontal turntable yaw)
    const rx1 = px * cosYaw + pz * sinYaw;
    const rz1 = -px * sinYaw + pz * cosYaw;
    // Tilt around X so positive pitch (+0° -> +88°) tilts the top flowers (-Y) toward the camera (top-down view!)
    const ry2 = py * cosPitch + rz1 * sinPitch + pivotY;
    const rz2 = -py * sinPitch + rz1 * cosPitch;

    const camZ = camDist - rz2;
    if (camZ < 50) continue;

    const persp = fov / camZ;
    const cCol = Math.floor((cxScreen + rx1 * persp) * invCellW);
    const cRow = Math.floor((cyScreen + ry2 * persp) * invCellH);

    if (cCol < 0 || cCol >= cols || cRow < 0 || cRow >= rows) continue;

    // Rotate normal with the exact same Ry(yaw) then Rx(-pitch)
    const pnx = nx[i];
    const pny = ny[i];
    const pnz = nz[i];
    const rnx1 = pnx * cosYaw + pnz * sinYaw;
    const rnz1 = -pnx * sinYaw + pnz * cosYaw;
    const rny2 = pny * cosPitch + rnz1 * sinPitch;
    const rnz2 = -pny * sinPitch + rnz1 * cosPitch;

    const fl = flags[i];
    const isBackFace = rnz2 < 0;
    const hasDistinctBackMat = (fl & 2) !== 0;

    // If looking at the inside wall of the wrapping paper cone (isBackFace && hasDistinctBackMat),
    // switch automatically to the dark inner cavity material & recessed ambient bias!
    const mat = materials[isBackFace ? backMatIdx[i] : frontMatIdx[i]];
    const flip = isBackFace ? -1 : 1;
    const vnx = rnx1 * flip;
    const vny = rny2 * flip;
    const vnz = Math.max(0.04, rnz2 * flip);

    const nDotKey = Math.max(0, vnx * KEY_LIGHT.x + vny * KEY_LIGHT.y + vnz * KEY_LIGHT.z);
    const nDotFill = Math.max(0, vnx * FILL_LIGHT.x + vny * FILL_LIGHT.y + vnz * FILL_LIGHT.z);
    const nDotH = Math.max(0, vnx * HALF_VEC.x + vny * HALF_VEC.y + vnz * HALF_VEC.z);

    let rimStr = rimByte[i] / 255;
    let specStr = specByte[i] / 255;
    let amb = ambByte[i] / 255;

    if (isBackFace && hasDistinctBackMat) {
      // Inside hollow pocket of wrapping paper!
      rimStr *= 0.22;
      specStr *= 0.15;
      amb *= 0.26;
    }

    // Fast x^16 specular (4 squarings!)
    const h2 = nDotH * nDotH;
    const h4 = h2 * h2;
    const h8 = h4 * h4;
    const spec = h8 * h8 * specStr;

    const oneMinusZ = 1 - (vnz > 1 ? 1 : vnz);
    const fresnelRim =
      oneMinusZ *
      oneMinusZ *
      rimStr *
      clamp(0.38 - vnx * 0.52 - vny * 0.52, 0.1, 1.15);

    const depthFactor = clamp(0.88 + (rz2 / 150) * 0.20, 0.58, 1.12);
    const diffMult = isBackFace && hasDistinctBackMat ? 0.34 : 0.72;
    const lum = clamp(
      (amb + nDotKey * diffMult + nDotFill * 0.14 + fresnelRim) * depthFactor + spec * 0.7,
      0.04,
      1.0
    );

    let r: number;
    let g: number;
    let b: number;
    if (lum < 0.42) {
      const t = lum / 0.42;
      r = mat.shadow[0] + (mat.primary[0] - mat.shadow[0]) * t;
      g = mat.shadow[1] + (mat.primary[1] - mat.shadow[1]) * t;
      b = mat.shadow[2] + (mat.primary[2] - mat.shadow[2]) * t;
    } else if (lum < 0.80) {
      const t = (lum - 0.42) / 0.38;
      r = mat.primary[0] + (mat.highlight[0] - mat.primary[0]) * t;
      g = mat.primary[1] + (mat.highlight[1] - mat.primary[1]) * t;
      b = mat.primary[2] + (mat.highlight[2] - mat.primary[2]) * t;
    } else {
      const t = (lum - 0.80) / 0.20;
      r = mat.highlight[0] + (mat.accent[0] - mat.highlight[0]) * t;
      g = mat.highlight[1] + (mat.accent[1] - mat.highlight[1]) * t;
      b = mat.highlight[2] + (mat.accent[2] - mat.highlight[2]) * t;
    }

    const ptPart =
      isBackFace && hasDistinctBackMat && part[i] === SurfacePart.WrapFront
        ? SurfacePart.WrapBack
        : part[i];
    const ptObj = objId[i];

    if ((fl & 1) === 0) {
      const idx = cRow * cols + cCol;
      if (rz2 > zBuf[idx]) {
        zBuf[idx] = rz2;
        rBuf[idx] = r;
        gBuf[idx] = g;
        bBuf[idx] = b;
        lumBuf[idx] = lum;
        partBuf[idx] = ptPart;
        objIdBuf[idx] = ptObj;
      }
    } else {
      const maxC = cCol + 1 < cols ? cCol + 1 : cCol;
      const maxR = cRow + 1 < rows ? cRow + 1 : cRow;
      for (let rr = cRow; rr <= maxR; rr++) {
        const rowOff = rr * cols;
        for (let cc = cCol; cc <= maxC; cc++) {
          const idx = rowOff + cc;
          if (rz2 > zBuf[idx]) {
            zBuf[idx] = rz2;
            rBuf[idx] = r;
            gBuf[idx] = g;
            bBuf[idx] = b;
            lumBuf[idx] = lum;
            partBuf[idx] = ptPart;
            objIdBuf[idx] = ptObj;
          }
        }
      }
    }
  }
}

export function applyScreenSpace3DShading(buf: AsciiZBuffer): void {
  const { cols, rows, zBuf, lumBuf, rBuf, gBuf, bBuf, partBuf, objIdBuf } = buf;
  const aoFactor = new Float32Array(cols * rows);
  aoFactor.fill(1.0);

  const offsets: ReadonlyArray<[number, number, number]> = [
    [-1, -1, 1.35],
    [0, -1, 1.15],
    [-1, 0, 1.15],
    [1, 0, 0.75],
    [0, 1, 0.75],
    [-2, -2, 0.95],
    [-1, -2, 0.75],
    [-2, -1, 0.75],
  ];

  for (let row = 2; row < rows - 2; row++) {
    for (let col = 2; col < cols - 2; col++) {
      const idx = row * cols + col;
      if (partBuf[idx] === SurfacePart.Empty || partBuf[idx] === SurfacePart.Confetti) {
        continue;
      }

      const zSelf = zBuf[idx];
      const idSelf = objIdBuf[idx];
      let occSum = 0;

      for (const [dc, dr, weight] of offsets) {
        const nIdx = (row + dr) * cols + (col + dc);
        if (partBuf[nIdx] === SurfacePart.Empty) continue;
        if (objIdBuf[nIdx] === idSelf) continue;

        const dz = zBuf[nIdx] - zSelf;
        if (dz > 1.8 && dz < 65) {
          occSum += clamp(dz / 18, 0.15, 1.0) * weight;
        }
      }

      if (occSum > 0) {
        aoFactor[idx] = clamp(1.0 - occSum * 0.135, 0.30, 1.0);
      }

      const ulIdx = (row - 1) * cols + (col - 1);
      const isUpperLeftClear =
        partBuf[ulIdx] === SurfacePart.Empty || zSelf - zBuf[ulIdx] > 8.5;
      if (isUpperLeftClear && aoFactor[idx] > 0.85) {
        aoFactor[idx] = Math.min(1.20, aoFactor[idx] * 1.11);
      }
    }
  }

  for (let i = 0; i < aoFactor.length; i++) {
    if (partBuf[i] === SurfacePart.Empty) continue;
    const f = aoFactor[i];
    if (f < 1.0) {
      const colorPow = Math.pow(f, 1.12);
      rBuf[i] = clamp(rBuf[i] * f, 0, 255);
      gBuf[i] = clamp(gBuf[i] * colorPow, 0, 255);
      bBuf[i] = clamp(bBuf[i] * colorPow, 0, 255);
      lumBuf[i] = clamp(lumBuf[i] * f, 0.03, 1.0);
    } else if (f > 1.0) {
      const boost = (f - 1.0) * 135;
      rBuf[i] = clamp(rBuf[i] + boost, 0, 255);
      gBuf[i] = clamp(gBuf[i] + boost * 0.92, 0, 255);
      bBuf[i] = clamp(bBuf[i] + boost * 0.9, 0, 255);
      lumBuf[i] = clamp(lumBuf[i] * f, 0.03, 1.0);
    }
  }
}
