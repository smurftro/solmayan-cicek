export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Mat3 {
  m00: number; m01: number; m02: number;
  m10: number; m11: number; m12: number;
  m20: number; m21: number; m22: number;
}

export function normalize3(x: number, y: number, z: number): Vec3 {
  const len = Math.hypot(x, y, z) || 1;
  return { x: x / len, y: y / len, z: z / len };
}

export function cross3(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

export function dot3(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function buildRotationMat3(pitch: number, yaw: number, roll: number): Mat3 {
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cr = Math.cos(roll);
  const sr = Math.sin(roll);

  const a00 = cy;
  const a01 = 0;
  const a02 = sy;
  const a10 = sp * sy;
  const a11 = cp;
  const a12 = -sp * cy;
  const a20 = -cp * sy;
  const a21 = sp;
  const a22 = cp * cy;

  return {
    m00: cr * a00 - sr * a10,
    m01: cr * a01 - sr * a11,
    m02: cr * a02 - sr * a12,
    m10: sr * a00 + cr * a10,
    m11: sr * a01 + cr * a11,
    m12: sr * a02 + cr * a12,
    m20: a20,
    m21: a21,
    m22: a22,
  };
}

/**
 * Builds an orthonormal 3D basis where local -Y ("flower crown up") aligns with `crownDir`
 * and local +Z faces radially outward around the 360° bouquet dome, twisted by `spinAngle`.
 */
export function buildRadialFlowerBasis(crownDir: Vec3, spinAngle: number): Mat3 {
  // Local -Y = crownDir => Local +Y = -crownDir
  const yAxis: Vec3 = { x: -crownDir.x, y: -crownDir.y, z: -crownDir.z };
  const ref: Vec3 = Math.abs(yAxis.y) < 0.92 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
  const x0 = normalize3(
    cross3(yAxis, ref).x,
    cross3(yAxis, ref).y,
    cross3(yAxis, ref).z
  );
  const z0 = normalize3(
    cross3(x0, yAxis).x,
    cross3(x0, yAxis).y,
    cross3(x0, yAxis).z
  );

  // Spin around local Y axis by spinAngle so every flower shows an organic petal orientation
  const cs = Math.cos(spinAngle);
  const ss = Math.sin(spinAngle);
  const xAxis: Vec3 = {
    x: x0.x * cs + z0.x * ss,
    y: x0.y * cs + z0.y * ss,
    z: x0.z * cs + z0.z * ss,
  };
  const zAxis: Vec3 = {
    x: -x0.x * ss + z0.x * cs,
    y: -x0.y * ss + z0.y * cs,
    z: -x0.z * ss + z0.z * cs,
  };

  return {
    m00: xAxis.x, m01: yAxis.x, m02: zAxis.x,
    m10: xAxis.y, m11: yAxis.y, m12: zAxis.y,
    m20: xAxis.z, m21: yAxis.z, m22: zAxis.z,
  };
}

export function transformVec3(m: Mat3, x: number, y: number, z: number): Vec3 {
  return {
    x: m.m00 * x + m.m01 * y + m.m02 * z,
    y: m.m10 * x + m.m11 * y + m.m12 * z,
    z: m.m20 * x + m.m21 * y + m.m22 * z,
  };
}
