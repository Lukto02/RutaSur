// Orthorectify onto the nominal footprint plane. Units are metres, +depth points toward the street.
const rate = 10,
  pad = 124;
export function frame(w, p) {
  const tx = (w.c - w.a) / w.len,
    tz = (w.d - w.b) / w.len;
  const sign = Math.sign((p.x - w.a) * tz - (p.z - w.b) * tx);
  const nx = sign * tz,
    nz = -sign * tx;
  return {
    tx,
    tz,
    nx,
    nz,
    x: (p.x - w.a) * tx + (p.z - w.b) * tz,
    y: p.y - w.house.base,
    d: (p.x - w.a) * nx + (p.z - w.b) * nz,
  };
}
function ortho(w, p, width, height) {
  const a = new Uint8Array(width * height),
    valid = new Uint8Array(width * height);
  const { tx, tz } = frame(w, p);
  for (let i = 0; i < width; i++) {
    const s = (i - pad) / rate,
      dx = w.a + s * tx - p.x,
      dz = w.b + s * tz - p.z;
    const u = (2.5 + Math.atan2(dx, -dz) / (2 * Math.PI) - p.az / 360) % 1;
    const r = Math.hypot(dx, dz),
      ix = Math.floor(u * p.width);
    for (let j = 0; j < height; j++) {
      const v =
        0.5 + Math.atan2(w.house.base + (j - 14) / rate - p.y, r) / Math.PI;
      const k = j * width + i;
      a[k] = p.gray[Math.floor(v * p.height) * p.width + ix];
      const label =
        p.mask?.[Math.floor((0.8 - v) * 80) * 160 + Math.floor(u * 160)];
      valid[k] = !p.mask || label === 2 || label === 3 || label === 4 ? 1 : 0;
    }
  }
  return { a, valid, width };
}
// Zero-mean normalized correlation. Discard flat patches, ambiguous matches and occluders.
function search(A, B, i, j, dx, dy) {
  const { width } = A,
    first = j * width + i;
  if (!A.valid[first]) return;
  let best = 0.57,
    bx,
    by,
    alt = 0.57;
  const samples = [];
  const patch = [];
  let sa = 0,
    aa = 0;
  for (let y = -6; y <= 6; y += 2)
    for (let x = -6; x <= 6; x += 2) {
      const k = first + y * width + x,
        val = A.a[k];
      patch.push(val);
      sa += val;
      aa += val * val;
    }
  const va = aa - (sa * sa) / 49;
  if (va < 49 * 49) return;
  for (let y = -dy; y <= dy; y++)
    for (let x = -dx; x <= dx; x++) {
      const k = first + y * width + x;
      if (
        i + x < 6 ||
        i + x >= width - 6 ||
        j + y < 6 ||
        j + y >= B.a.length / width - 6 ||
        !B.valid[k]
      )
        continue;
      let sb = 0,
        bb = 0,
        ab = 0,
        n = 0;
      for (let v = -6; v <= 6; v += 2)
        for (let u = -6; u <= 6; u += 2) {
          const val = B.a[k + v * width + u];
          sb += val;
          bb += val * val;
          ab += val * patch[n++];
        }
      const vb = bb - (sb * sb) / 49;
      if (vb < 49 * 36) continue;
      const c = (ab - (sa * sb) / 49) / Math.sqrt(va * vb);
      if (c > 0.57) samples.push([c, x, y]);
      if (c > best) {
        best = c;
        bx = x;
        by = y;
      }
    }
  if (best < 0.745 || Math.abs(bx) === dx || Math.abs(by) === dy) return;
  for (const [c, x, y] of samples)
    if (Math.abs(x - bx) > 3 || Math.abs(y - by) > 3) alt = Math.max(alt, c);
  if (best - alt < 0.045) return;
  return { x: bx, y: by, c: best };
}
function median(v) {
  return v.slice().sort((a, b) => a - b)[v.length >> 1];
}
export function stereo(w, p, q) {
  const a = frame(w, p),
    b = frame(w, q);
  const angle = Math.abs((a.x - w.len / 2) / a.d - (b.x - w.len / 2) / b.d);
  if (
    a.nx * b.nx + a.nz * b.nz < 0.9 ||
    angle < 0.18 ||
    angle > 4.6 ||
    a.d < 3 ||
    b.d < 3
  )
    return;
  const top = Math.min(12, w.house.h);
  const width = Math.ceil(w.len * rate) + pad * 2,
    height = Math.ceil(top * rate) + 28;
  const A = ortho(w, p, width, height),
    B = ortho(w, q, width, height);
  const pts = [],
    dx = Math.min(110, Math.ceil(angle * 49 + 16)),
    dy = 14;
  const stride = Math.max(3, Math.round(Math.sqrt((top * w.len) / 650) * rate));
  for (let j = 21; j < height - 19; j += stride)
    for (let i = pad + 5; i < width - pad - 4; i += stride) {
      const m = search(A, B, i, j, dx, dy);
      if (!m) continue;
      const x = (i - pad) / rate,
        y = (j - 14) / rate;
      const d = m.x / rate / ((a.x - x) / a.d - (b.x - x - m.x / rate) / b.d);
      if (
        !Number.isFinite(d) ||
        Math.abs(d) > 5.5 ||
        d > Math.min(a.d, b.d) * 0.45
      )
        continue;
      const err =
        m.y / rate + d * ((b.y - y - m.y / rate) / b.d - (a.y - y) / a.d);
      if (Math.abs(err) > 1.25) continue;
      const back = search(B, A, i + m.x, j + m.y, dx, dy);
      if (!back || Math.abs(back.x + m.x) > 1 || Math.abs(back.y + m.y) > 1)
        continue;
      pts.push({
        x: x + ((a.x - x) * d) / a.d,
        y: y + ((a.y - y) * d) / a.d,
        d,
        c: m.c,
        err,
      });
    }
  if (pts.length < 5) return;
  // Find the dominant displacement mode before estimating the plane. A median across
  // two walls or a foreground tree would put the surface between them.
  let inliers = [];
  for (const seed of pts) {
    const group = pts.filter(
      (t) => Math.abs(t.d - seed.d) < 0.55 && Math.abs(t.err - seed.err) < 0.2,
    );
    if (group.length > inliers.length) inliers = group;
  }
  if (
    inliers.length < 5 ||
    (inliers.length < pts.length * 0.5 && inliers.length < 10)
  )
    return;
  const vertical = median(inliers.map((t) => t.err));
  if (median(inliers.map((t) => t.c)) < 0.8) return;
  const span = (k) =>
    Math.max(...inliers.map((t) => t[k])) -
    Math.min(...inliers.map((t) => t[k]));
  if (span("x") < Math.min(1.5, w.len * 0.32) || span("y") < 0.55) return;
  return {
    depth: median(inliers.map((t) => t.d)),
    vertical,
    points: inliers,
    nx: a.nx,
    nz: a.nz,
  };
}
// Interpolate only supported local relief. Taper the overlay at corners to meet the original footprint.
export function surface(fit, s, y, length, height) {
  let sum = 0,
    z = 0;
  for (const t of fit.points) {
    const r = (s - t.x) ** 2 + (y - t.y) ** 2;
    if (r > 5) continue;
    const weight = t.c / (0.42 + r) ** 2;
    z += (t.d - fit.depth) * weight;
    sum += weight;
  }
  const local = Math.max(-0.15, Math.min(0.21, z / (sum + 0.9)));
  const fade = Math.min(
    1,
    s / 0.7,
    (length - s) / 0.7,
    y / 0.4,
    (height - y) / 0.45,
  );
  return {
    offset:
      Math.max(
        0,
        Math.min(
          0.55,
          0.08 + Math.min(0.1, Math.max(-0.025, fit.depth * 0.06)) + local,
        ),
      ) * fade,
    depth: fit.depth + local,
  };
}

// Relative coordinates keep the same wall identity when the driving origin changes.
export function pairKey(w, p, q) {
  const f = frame(w, p);
  return [
    p.id,
    q.id,
    ...[f.x, f.d, w.len, w.house.h, f.nx * 10, f.nz * 10].map((v) =>
      Math.round(v * 10),
    ),
  ].join("/");
}
export function selectFit(fits) {
  if (!fits.length) return;
  // Prefer depths independently supported from another baseline.
  const weight = (f) =>
    Math.sqrt(f.points.length) * median(f.points.map((t) => t.c));
  const support = (f) =>
    fits.reduce(
      (n, g) => (Math.abs(g.depth - f.depth) < 0.42 ? n + weight(g) : n),
      0,
    );
  const best = fits
    .slice()
    .sort((a, b) => support(b) - support(a) || weight(b) - weight(a))[0];
  const consistent = fits.filter((f) => Math.abs(f.depth - best.depth) < 0.42);
  const points = consistent.flatMap((f) => f.points);
  return {
    ...best,
    depth: median(points.map((t) => t.d)),
    points,
    ids: consistent.map((f) => f.id),
  };
}
