/**
 * On-device beards for the men's Hair tab: the picker's choices, the men-only
 * rule, and Clean-Shaven. Nothing is uploaded and no picture is stored.
 *
 * Stubble and beards are real facial-hair textures warped to each face's own
 * landmarks (see beard-texture.js). Clean-Shaven softens visible stubble on your
 * own photo from the same Face Mesh landmarks the hair fit uses.
 */
/** Men only. Women's sets never show this picker or draw a beard. */
export const BEARD_AUDIENCE = "men";

/** The picker's first chip: leave the face as it is. */
export const BEARD_NONE = { id: "none", label: "As is", note: "No beard change." };

export const BEARD_STYLES = [
  { id: "clean", label: "Clean-Shaven", note: "Softens stubble and shadow on your own photo. The models are already clean-shaven." },
  { id: "stubble", label: "Light Stubble", note: "5 o'clock shadow." },
  { id: "boxed", label: "Short Boxed Beard", note: "Short and full, with a crisp line-up." },
  { id: "full", label: "Full Beard", note: "Longer, with a natural cheek line." },
];

/** Every choice the picker shows, in order. */
export const BEARD_CHOICES = [BEARD_NONE, ...BEARD_STYLES];

export function beardStyleById(id) {
  return BEARD_CHOICES.find((item) => item.id === id) || BEARD_NONE;
}

/** Only the men's set gets a beard. */
export function beardAllowed(audience) {
  return audience === BEARD_AUDIENCE;
}

/** The beard to draw for this audience and pick, or "none" (women's set: always "none"). */
export function beardFor(audience, id) {
  return beardAllowed(audience) ? beardStyleById(id).id : "none";
}

/* ---------- small math helpers ---------- */

function smooth(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

/** A steady pseudo-random generator, so the same beard is drawn every time. */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- face geometry ---------- */

/** Mirror pairs (picture-left side / picture-right side) of the Face Mesh points used. */
const SIDE = {
  left: { sign: -1, ear: 234, temple: 127, jaw: [93, 132, 58, 172, 136, 150, 149, 176, 148], wing: 129, cheek: 205, corner: 61, fold: 216, mouthOut: 57 },
  right: { sign: 1, ear: 454, temple: 356, jaw: [323, 361, 288, 397, 365, 379, 378, 400, 377], wing: 358, cheek: 425, corner: 291, fold: 436, mouthOut: 287 },
};
const CHIN = 152;
const LIPS = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146];
const LIP_TOP = new Set([40, 39, 37, 0, 267, 269, 270]);

/**
 * How each style sits, in face widths (ear to ear). Per jaw point (ear to chin):
 * `out` pushes the edge outward, `down` pushes it below the jaw. `cheek` is the
 * cheek line from the sideburn in to the nose, as offsets from landmark anchors.
 */
export const BEARD_SHAPES = {
  // The area Clean-Shaven tidies (jaw, neck and upper lip).
  cleanup: {
    lipCover: 0,
    out: [-0.012, -0.012, -0.008, -0.006, -0.006, -0.005, -0.004, -0.003, 0],
    down: [0, 0.01, 0.03, 0.06, 0.085, 0.1, 0.11, 0.115, 0.118],
    chinDown: 0.12,
    sideburn: 0.45,
    cheek: [{ at: "cheek", du: 0.0, dv: 0.02 }, { at: "cheek", du: -0.075, dv: 0.04 }, { at: "wing", du: -0.07, dv: 0.058 }],
    mustache: 0.02,
  },
};

/** The face's own axes in the picture: ear to ear is "across", jaw to brow is "down". */
export function faceFrame(landmarks, width, height) {
  const at = (i) => ({ x: landmarks[i].x * width, y: landmarks[i].y * height });
  const a = at(SIDE.left.ear);
  const b = at(SIDE.right.ear);
  const fw = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const ex = { x: (b.x - a.x) / fw, y: (b.y - a.y) / fw };
  const ey = { x: -ex.y, y: ex.x };
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const toPicture = (u, v) => ({ x: mid.x + fw * (u * ex.x + v * ey.x), y: mid.y + fw * (u * ex.y + v * ey.y) });
  const toFace = (p) => ({ u: ((p.x - mid.x) * ex.x + (p.y - mid.y) * ex.y) / fw, v: ((p.x - mid.x) * ey.x + (p.y - mid.y) * ey.y) / fw });
  return { at, fw, ex, ey, mid, toPicture, toFace };
}

const add = (p, f, du, dv) => f.toPicture(f.toFace(p).u + du, f.toFace(p).v + dv);
const lerpPt = (p, q, t) => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });

/**
 * The beard's outline and the lip hole, in picture pixels, for one style on one
 * face. `landmarks` is the full Face Mesh ({x, y} 0..1). Returns null for
 * Clean-Shaven.
 */
export function beardGeometry(landmarks, width, height, styleId) {
  const shape = BEARD_SHAPES[styleId];
  if (!shape || !Array.isArray(landmarks) || landmarks.length < 468) return null;
  const f = faceFrame(landmarks, width, height);
  const side = (name) => SIDE[name];
  const jawPoints = (s) => s.jaw.map((index, k) => {
    const p = f.at(index);
    return add(p, f, s.sign * shape.out[k], shape.down[k]);
  });
  const chin = add(f.at(CHIN), f, 0, shape.chinDown);
  const cheekLine = (s) => {
    const sideburn = lerpPt(f.at(s.temple), f.at(s.ear), shape.sideburn);
    const start = add(sideburn, f, -s.sign * 0.006, 0);
    const pts = shape.cheek.map((c) => {
      const base = f.at(s[c.at]);
      return add(base, f, s.sign * c.du, c.dv);
    });
    return [start, ...pts];
  };
  const L = side("left");
  const R = side("right");
  const left = cheekLine(L);
  const right = cheekLine(R);
  const lipBase = f.at(0);
  const noseBase = f.at(2);
  const bridge = add(lerpPt(noseBase, lipBase, 0.0), f, 0, shape.mustache);
  // Outline, clockwise from the left sideburn: down the left jaw, under the chin,
  // up the right jaw, back along the right cheek line, under the nose, left cheek line.
  const outline = [
    left[0],
    ...jawPoints(L),
    chin,
    ...jawPoints(R).reverse(),
    right[0],
    ...right.slice(1),
    bridge,
    ...left.slice(1).reverse(),
  ];
  const lips = LIPS.map((index) => {
    const p = f.at(index);
    return LIP_TOP.has(index) ? add(p, f, 0, shape.lipCover) : p;
  });
  return { frame: f, outline: chaikin(outline, shape.round ?? 2), lips, shape };
}

/** Round the corners of a closed outline (Chaikin), keeping its overall shape. */
function chaikin(poly, rounds) {
  let pts = poly;
  for (let r = 0; r < rounds; r += 1) {
    const next = [];
    for (let i = 0; i < pts.length; i += 1) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      next.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 }, { x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 });
    }
    pts = next;
  }
  return pts;
}

/** Grow a polygon outward from its centroid by `px` pixels. */
function growPolygon(poly, px) {
  const cx = poly.reduce((s, p) => s + p.x, 0) / poly.length;
  const cy = poly.reduce((s, p) => s + p.y, 0) / poly.length;
  return poly.map((p) => {
    const d = Math.hypot(p.x - cx, p.y - cy) || 1;
    return { x: p.x + ((p.x - cx) / d) * px, y: p.y + ((p.y - cy) / d) * px };
  });
}

/* ---------- raster helpers (typed arrays; no canvas needed) ---------- */

function fillPolygon(buf, w, h, poly, ox, oy, value) {
  const pts = poly.map((p) => ({ x: p.x - ox, y: p.y - oy }));
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const y0 = Math.max(0, Math.floor(minY));
  const y1 = Math.min(h - 1, Math.ceil(maxY));
  for (let y = y0; y <= y1; y += 1) {
    const yc = y + 0.5;
    const xs = [];
    for (let i = 0; i < pts.length; i += 1) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      if ((a.y <= yc && b.y > yc) || (b.y <= yc && a.y > yc)) xs.push(a.x + ((yc - a.y) / (b.y - a.y)) * (b.x - a.x));
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const xa = Math.max(0, Math.round(xs[k]));
      const xb = Math.min(w, Math.round(xs[k + 1]));
      for (let x = xa; x < xb; x += 1) buf[y * w + x] = value;
    }
  }
}

/** Three box passes (close to a Gaussian). Radius in pixels. */
function blur(buf, w, h, radius, passes = 3) {
  const r = Math.max(0, Math.round(radius));
  if (!r) return buf;
  const tmp = new Float32Array(buf.length);
  const pass = (src, dst, horizontal) => {
    const len = horizontal ? w : h;
    const lines = horizontal ? h : w;
    const step = horizontal ? 1 : w;
    const lineStep = horizontal ? w : 1;
    const inv = 1 / (2 * r + 1);
    for (let l = 0; l < lines; l += 1) {
      const base = l * lineStep;
      let sum = 0;
      for (let i = -r; i <= r; i += 1) sum += src[base + Math.min(len - 1, Math.max(0, i)) * step];
      for (let i = 0; i < len; i += 1) {
        dst[base + i * step] = sum * inv;
        sum += src[base + Math.min(len - 1, i + r + 1) * step] - src[base + Math.max(0, i - r) * step];
      }
    }
  };
  for (let n = 0; n < passes; n += 1) {
    pass(buf, tmp, true);
    pass(tmp, buf, false);
  }
  return buf;
}

/* ---------- Clean-Shaven ---------- */

/**
 * Clean-Shaven on your own photo: soften visible stubble and 5 o'clock shadow
 * on the chin, jaw, neck and upper lip. Dark specks are replaced by the skin
 * tone around them (specks are ignored when averaging), then a little of the
 * photo's own grain is put back so the skin doesn't look airbrushed. Returns a
 * transparent RGBA layer like renderBeardLayer, or null when there is nothing
 * to clean (a bare face, a bearded one, or no face).
 */
export function renderCleanLayer({ photo, landmarks }) {
  const { width, height } = photo;
  const geo = beardGeometry(landmarks, width, height, "cleanup");
  if (!geo) return null;
  const { frame: f, outline, lips } = geo;
  const fw = f.fw;
  const xs = outline.map((p) => p.x);
  const ys = outline.map((p) => p.y);
  const pad = Math.ceil(fw * 0.06);
  const ox = Math.max(0, Math.floor(Math.min(...xs) - pad));
  const oy = Math.max(0, Math.floor(Math.min(...ys) - pad));
  const bw = Math.min(width, Math.ceil(Math.max(...xs) + pad)) - ox;
  const bh = Math.min(height, Math.ceil(Math.max(...ys) + pad)) - oy;
  if (bw < 8 || bh < 8) return null;
  const n = bw * bh;
  const mask = new Float32Array(n);
  fillPolygon(mask, bw, bh, outline, ox, oy, 1);
  const hole = new Float32Array(n);
  fillPolygon(hole, bw, bh, growPolygon(lips, fw * 0.012), ox, oy, 1);
  blur(hole, bw, bh, fw * 0.008);
  blur(mask, bw, bh, fw * 0.06);
  for (let i = 0; i < n; i += 1) mask[i] *= 1 - smooth(0.1, 0.6, hole[i]);

  const chan = [0, 1, 2].map(() => new Float32Array(n));
  const lum = new Float32Array(n);
  for (let y = 0; y < bh; y += 1) {
    for (let x = 0; x < bw; x += 1) {
      const o = ((y + oy) * width + (x + ox)) * 4;
      const i = y * bw + x;
      for (let c = 0; c < 3; c += 1) chan[c][i] = photo.data[o + c];
      lum[i] = 0.299 * photo.data[o] + 0.587 * photo.data[o + 1] + 0.114 * photo.data[o + 2];
    }
  }
  const local = blur(lum.slice(), bw, bh, fw * 0.025);
  const fine = blur(lum.slice(), bw, bh, Math.max(1, fw * 0.006));
  // Skin weight: specks and shadow darker than their surroundings count for little.
  const weight = new Float32Array(n);
  for (let i = 0; i < n; i += 1) weight[i] = 0.04 + 0.96 * smooth(0.82, 0.97, lum[i] / Math.max(1, local[i]));
  const radius = fw * 0.03;
  const skin = chan.map((ch) => {
    const num = new Float32Array(n);
    for (let i = 0; i < n; i += 1) num[i] = ch[i] * weight[i];
    blur(num, bw, bh, radius);
    return num;
  });
  const den = blur(weight.slice(), bw, bh, radius);

  // True skin color, from the cheeks above where a beard would grow.
  const ref = [0, 0, 0];
  let refN = 0;
  for (const index of [205, 425, 50, 280]) {
    const c = f.at(index);
    const up = f.toPicture(f.toFace(c).u, f.toFace(c).v - 0.02);
    const r = Math.max(2, Math.round(fw * 0.02));
    for (let dy = -r; dy <= r; dy += 1) {
      for (let dx = -r; dx <= r; dx += 1) {
        const px = Math.round(up.x + dx);
        const py = Math.round(up.y + dy);
        if (px < 0 || py < 0 || px >= width || py >= height) continue;
        const o = (py * width + px) * 4;
        for (let k = 0; k < 3; k += 1) ref[k] += photo.data[o + k];
        refN += 1;
      }
    }
  }
  if (!refN) return null;
  for (let k = 0; k < 3; k += 1) ref[k] /= refN;
  const refLum = 0.299 * ref[0] + 0.587 * ref[1] + 0.114 * ref[2];
  const inside = [];
  for (let i = 0; i < n; i += 37) if (mask[i] > 0.6) inside.push(lum[i]);
  inside.sort((p, q) => p - q);
  const median = inside.length ? inside[Math.floor(inside.length / 2)] : refLum;
  // A dark, full beard is not stubble: leave it alone.
  if (median / Math.max(1, refLum) < 0.5) return null;

  const out = new Uint8ClampedArray(width * height * 4);
  let total = 0;
  let count = 0;
  const rand = rng(91);
  for (let y = 0; y < bh; y += 1) {
    for (let x = 0; x < bw; x += 1) {
      const i = y * bw + x;
      if (mask[i] < 0.02) continue;
      const d = Math.max(1e-3, den[i]);
      const tl = (0.299 * skin[0][i] + 0.587 * skin[1][i] + 0.114 * skin[2][i]) / d;
      // The shadow stays a little (jaw and neck are naturally darker), the gray cast goes.
      const lifted = tl + Math.max(0, refLum * 0.95 - tl) * 0.85;
      const scale = lifted / Math.max(1, refLum);
      const cr = ref[0] * scale;
      const cg = ref[1] * scale;
      const cb = ref[2] * scale;
      const cl = 0.299 * cr + 0.587 * cg + 0.114 * cb;
      const o = ((y + oy) * width + (x + ox)) * 4;
      // How far this pixel is from clean skin: darker, or grayer.
      const dist = Math.hypot(photo.data[o] - cr, photo.data[o + 1] - cg, photo.data[o + 2] - cb) / Math.max(1, cl);
      const dark = Math.max(0, (cl - lum[i]) / Math.max(1, cl));
      // A plain, bright, colorless pixel is the backdrop, not skin: leave it be.
      const hi = Math.max(photo.data[o], photo.data[o + 1], photo.data[o + 2]);
      const lo = Math.min(photo.data[o], photo.data[o + 1], photo.data[o + 2]);
      const backdrop = smooth(0.07, 0.03, (hi - lo) / Math.max(1, hi)) * smooth(refLum * 0.8, refLum * 0.95, lum[i]);
      const amount = smooth(0.03, 0.17, Math.max(dist * 0.8, dark)) * 0.85 * mask[i] * (1 - backdrop);
      total += amount * mask[i];
      count += mask[i];
      if (amount < 0.01) continue;
      // Keep a little of the skin's own fine texture, but not the dark specks.
      const texture = Math.max(-7, Math.min(12, lum[i] - fine[i])) * 1.0 + (rand() - 0.5) * 6;
      out[o] = Math.max(0, Math.min(255, cr + texture));
      out[o + 1] = Math.max(0, Math.min(255, cg + texture));
      out[o + 2] = Math.max(0, Math.min(255, cb + texture));
      out[o + 3] = Math.round(amount * 255);
    }
  }
  if (!count || total / count < 0.012) return null;
  return { data: out, width, height, box: { x: ox, y: oy, w: bw, h: bh } };
}
