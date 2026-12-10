/**
 * Real-texture beards. Each beard is a cutout of real facial hair (taken from
 * photo edits of the six sample men), stored as neutral brightness plus coverage
 * and laid out on a mesh of Face Mesh points. To draw it on a face, the mesh is
 * moved to that face's own jaw, chin, mouth and cheek points and the texture is
 * warped triangle by triangle, so every face gets its own beard shape. The
 * brightness runs through the hair color's gradient map, and the photo's own light
 * and shade are kept, so skin shows through stubble and the jaw shadow stays.
 * Pure functions over pixel arrays: no canvas needed, so the tests run in Node.
 */

/** Face Mesh points the beard mesh uses, and how much beard each may carry (0 fades out). */
export const BEARD_MESH = {
  landmarks: [127, 234, 93, 132, 58, 172, 136, 150, 149, 176, 148, 152, 377, 400, 378, 379, 365, 397, 288, 361, 323, 454, 356, 116, 117, 118, 119, 47, 345, 346, 347, 348, 277, 98, 2, 327, 64, 294, 97, 326, 123, 50, 205, 206, 187, 147, 207, 216, 192, 213, 352, 280, 425, 426, 411, 376, 427, 436, 416, 433, 61, 291, 0, 37, 267, 17, 84, 314, 13, 14, 40, 270, 91, 321, 164, 167, 393, 165, 391, 185, 409, 199, 175, 32, 262, 171, 396, 140, 369, 208, 428],
  weights: [0.0, 0.55, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 0.55, 0.0, 0.6, 1.0, 1.0, 1.0, 1.0, 0.6, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0],
  /** Jaw points pushed out below the jaw (neck), as [push, weight] rings. */
  ext: [58, 172, 136, 150, 149, 176, 148, 152, 377, 400, 378, 379, 365, 397, 288],
  rings: [[0.28, 1.0], [0.6, 0.0]],
  center: 164,
  triangles: [[27,0,22],[32,27,22],[105,18,19],[4,91,3],[83,87,8],[2,91,106],[91,2,3],[27,26,0],[34,27,32],[26,42,25],[31,32,22],[104,105,120],[119,104,120],[117,116,102],[73,61,84],[92,93,107],[92,107,106],[91,92,106],[92,6,93],[93,108,107],[89,87,83],[87,9,8],[9,95,8],[112,97,113],[26,24,0],[24,26,25],[24,23,0],[4,49,48],[49,4,3],[34,38,27],[31,37,32],[71,64,78],[42,46,44],[46,47,48],[46,43,47],[43,46,42],[49,46,48],[46,49,44],[21,22,120],[61,57,58],[57,56,58],[56,59,58],[59,55,19],[59,18,58],[18,59,19],[55,54,51],[59,54,55],[54,59,56],[29,31,22],[31,29,30],[30,29,51],[17,18,105],[104,17,105],[18,17,58],[17,61,58],[118,104,119],[99,114,113],[114,99,115],[97,98,113],[98,99,113],[99,100,115],[100,116,115],[90,82,81],[67,73,84],[90,67,84],[67,81,65],[67,90,81],[73,67,71],[67,64,71],[7,83,8],[7,6,83],[95,7,8],[92,5,6],[5,4,48],[4,5,91],[5,92,91],[109,108,93],[95,96,110],[9,96,95],[72,66,83],[66,89,83],[70,66,72],[81,66,65],[89,66,81],[89,85,87],[85,9,87],[85,89,81],[82,85,81],[23,1,0],[0,1,106],[1,2,106],[1,40,2],[40,1,23],[24,40,23],[47,60,48],[60,5,48],[5,60,6],[60,72,83],[6,60,83],[38,36,27],[36,38,33],[36,26,27],[36,42,26],[43,36,33],[36,43,42],[64,76,78],[54,52,51],[52,54,56],[52,37,31],[52,30,51],[52,31,30],[63,66,70],[50,55,51],[29,50,51],[80,57,61],[73,80,61],[80,73,71],[80,71,78],[57,80,78],[15,16,102],[17,16,61],[61,16,84],[16,15,84],[116,101,102],[100,101,116],[101,15,102],[12,100,99],[12,98,11],[98,12,99],[82,12,11],[69,67,65],[67,69,64],[94,109,93],[94,7,95],[94,95,110],[109,94,110],[6,94,93],[7,94,6],[112,111,97],[111,96,97],[96,111,110],[98,10,11],[10,98,97],[10,82,11],[10,85,82],[85,10,9],[96,10,97],[10,96,9],[40,45,2],[2,45,3],[45,49,3],[49,45,44],[41,24,25],[41,40,24],[42,41,25],[41,42,44],[45,41,44],[41,45,40],[79,70,72],[60,79,72],[70,79,47],[79,60,47],[39,34,32],[37,39,32],[57,53,56],[53,52,56],[53,57,78],[52,53,37],[74,38,34],[39,74,34],[74,39,76],[74,76,64],[77,63,70],[77,43,33],[77,70,47],[43,77,47],[50,20,55],[20,50,21],[55,20,19],[20,21,120],[105,20,120],[20,105,19],[50,28,21],[28,50,29],[21,28,22],[28,29,22],[16,103,102],[118,103,104],[103,17,104],[103,16,17],[103,117,102],[103,118,117],[101,14,15],[15,14,84],[86,82,90],[86,12,82],[63,68,66],[66,68,65],[68,69,65],[76,35,78],[39,35,76],[35,39,37],[35,53,78],[53,35,37],[74,75,38],[75,74,63],[77,75,63],[38,75,33],[75,77,33],[62,74,64],[74,62,63],[69,62,64],[62,68,63],[68,62,69],[12,13,100],[13,101,100],[13,14,101],[86,13,12],[14,88,84],[13,88,14],[88,13,86],[88,90,84],[88,86,90]],
};

export const BEARD_MODELS = ["square-man", "oval-man", "round-man", "heart-man", "long-man", "diamond-man"];
export const BEARD_TEXTURE_STYLES = ["stubble", "boxed", "full"];

/** How strongly each style is laid on (stubble stays a soft, low-contrast shadow). */
/** `fill` thickens coverage (1 = as cut out), `tone` is how far up the color ramp the hair reaches. */
export const BEARD_TEXTURE_LOOK = {
  stubble: { gain: 0.9, fill: 1, tone: 0.42 },
  boxed: { gain: 1, fill: 1.9, tone: 0.66 },
  full: { gain: 1, fill: 2.2, tone: 0.74 },
};

function smooth(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

/**
 * The mesh's points on one face, in picture pixels: { pts: [x0, y0, x1, y1, ...],
 * wts: [...] }. `landmarks` is the full Face Mesh ({x, y} 0..1). Null without a face.
 */
export function beardMeshPoints(landmarks, width, height) {
  if (!Array.isArray(landmarks) || landmarks.length < 468) return null;
  const pts = [];
  const wts = [];
  BEARD_MESH.landmarks.forEach((index, k) => {
    pts.push(landmarks[index].x * width, landmarks[index].y * height);
    wts.push(BEARD_MESH.weights[k]);
  });
  const cx = landmarks[BEARD_MESH.center].x * width;
  const cy = landmarks[BEARD_MESH.center].y * height;
  for (const [push, weight] of BEARD_MESH.rings) {
    for (const index of BEARD_MESH.ext) {
      const x = landmarks[index].x * width;
      const y = landmarks[index].y * height;
      pts.push(x + push * (x - cx), y + push * (y - cy));
      wts.push(weight);
    }
  }
  return { pts, wts };
}

/** Which sample man a picture shows ("square-man" …), or null for your own photo. */
export function beardModelFor(src) {
  const match = String(src || "").match(/(square|oval|round|heart|long|diamond)-man/);
  return match ? `${match[1]}-man` : null;
}

/** Face shape as a few ratios, so a photo can borrow the closest sample man's beard. */
function shapeOf(pts) {
  const p = (index) => {
    const k = BEARD_MESH.landmarks.indexOf(index);
    return { x: pts[k * 2], y: pts[k * 2 + 1] };
  };
  const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const face = d(p(234), p(454)) || 1;
  return [d(p(58), p(288)) / face, d(p(172), p(397)) / face, d(p(2), p(152)) / face, d(p(61), p(291)) / face, d(p(0), p(17)) / face];
}

/**
 * The sample man whose lower face is closest to this one (for your own photo).
 * `meta` is assets/beards/beards.json.
 */
export function beardDonorFor(landmarks, width, height, meta, styleId) {
  const mine = beardMeshPoints(landmarks, width, height);
  if (!mine || !meta?.models) return BEARD_MODELS[0];
  const want = shapeOf(mine.pts);
  let best = BEARD_MODELS[0];
  let bestD = Infinity;
  for (const id of BEARD_MODELS) {
    const entry = meta.models[id]?.[styleId];
    if (!entry) continue;
    const have = shapeOf(entry.v);
    const dist = have.reduce((s, v, k) => s + (v - want[k]) ** 2, 0);
    if (dist < bestD) {
      bestD = dist;
      best = id;
    }
  }
  return best;
}

/**
 * Split a packed beard texture (brightness on the left half, coverage on the right,
 * both gray) into { L, A, width, height }.
 */
export function unpackBeardTexture({ data, width, height }) {
  const w = Math.floor(width / 2);
  const L = new Uint8Array(w * height);
  const A = new Uint8Array(w * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < w; x += 1) {
      L[y * w + x] = data[(y * width + x) * 4];
      A[y * w + x] = data[(y * width + x + w) * 4];
    }
  }
  return { L, A, width: w, height };
}

function sample(buf, w, h, x, y) {
  if (x < 0 || y < 0 || x > w - 1 || y > h - 1) return 0;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = Math.min(w - 1, x0 + 1);
  const y1 = Math.min(h - 1, y0 + 1);
  const fx = x - x0;
  const fy = y - y0;
  const a = buf[y0 * w + x0];
  const b = buf[y0 * w + x1];
  const c = buf[y1 * w + x0];
  const d = buf[y1 * w + x1];
  return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
}

/** Box blur (3 passes) in place. */
function blur(buf, w, h, radius) {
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
  for (let n = 0; n < 3; n += 1) {
    pass(buf, tmp, true);
    pass(tmp, buf, false);
  }
  return buf;
}

/**
 * Warp a beard texture from its own mesh points (`from`, texture pixels) onto a
 * face's mesh points (`to`, picture pixels). Returns { L, A, W, box } over the
 * face's box: brightness 0..255, coverage 0..1, and mesh weight 0..1.
 */
export function warpBeardTexture(texture, from, to, wts, width, height) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let k = 0; k < to.length; k += 2) {
    minX = Math.min(minX, to[k]);
    maxX = Math.max(maxX, to[k]);
    minY = Math.min(minY, to[k + 1]);
    maxY = Math.max(maxY, to[k + 1]);
  }
  const ox = Math.max(0, Math.floor(minX));
  const oy = Math.max(0, Math.floor(minY));
  const bw = Math.min(width, Math.ceil(maxX) + 1) - ox;
  const bh = Math.min(height, Math.ceil(maxY) + 1) - oy;
  if (bw < 4 || bh < 4) return null;
  const L = new Float32Array(bw * bh);
  const A = new Float32Array(bw * bh);
  const W = new Float32Array(bw * bh);
  const { width: tw, height: th } = texture;
  for (const [i, j, k] of BEARD_MESH.triangles) {
    const ax = to[i * 2] - ox;
    const ay = to[i * 2 + 1] - oy;
    const bx = to[j * 2] - ox;
    const by = to[j * 2 + 1] - oy;
    const cx = to[k * 2] - ox;
    const cy = to[k * 2 + 1] - oy;
    const den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    if (Math.abs(den) < 1e-6) continue;
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx)));
    const x1 = Math.min(bw - 1, Math.ceil(Math.max(ax, bx, cx)));
    const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy)));
    const y1 = Math.min(bh - 1, Math.ceil(Math.max(ay, by, cy)));
    for (let y = y0; y <= y1; y += 1) {
      const py = y + 0.5;
      for (let x = x0; x <= x1; x += 1) {
        const px = x + 0.5;
        const l1 = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / den;
        const l2 = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / den;
        const l3 = 1 - l1 - l2;
        if (l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6) continue;
        const sx = l1 * from[i * 2] + l2 * from[j * 2] + l3 * from[k * 2] - 0.5;
        const sy = l1 * from[i * 2 + 1] + l2 * from[j * 2 + 1] + l3 * from[k * 2 + 1] - 0.5;
        const o = y * bw + x;
        A[o] = sample(texture.A, tw, th, sx, sy) / 255;
        L[o] = sample(texture.L, tw, th, sx, sy);
        W[o] = l1 * wts[i] + l2 * wts[j] + l3 * wts[k];
      }
    }
  }
  return { L, A, W, box: { x: ox, y: oy, w: bw, h: bh } };
}

/** Average skin color on the cheeks just above where a beard grows. */
function cheekSkin(photo, landmarks) {
  const { width, height, data } = photo;
  const at = (i) => ({ x: landmarks[i].x * width, y: landmarks[i].y * height });
  const fw = Math.hypot(at(454).x - at(234).x, at(454).y - at(234).y) || 1;
  const r = Math.max(2, Math.round(fw * 0.02));
  let sum = 0;
  let n = 0;
  for (const index of [116, 345, 50, 280]) {
    const c = at(index);
    for (let dy = -r; dy <= r; dy += 1) {
      for (let dx = -r; dx <= r; dx += 1) {
        const px = Math.round(c.x + dx);
        const py = Math.round(c.y + dy - fw * 0.02);
        if (px < 0 || py < 0 || px >= width || py >= height) continue;
        const o = (py * width + px) * 4;
        sum += 0.299 * data[o] + 0.587 * data[o + 1] + 0.114 * data[o + 2];
        n += 1;
      }
    }
  }
  return { lum: n ? sum / n : 160, fw };
}

/**
 * Draw a real-texture beard as a transparent RGBA layer the size of the picture.
 * `texture` is { L, A, width, height } (see unpackBeardTexture), `verts` its mesh
 * points; `lut` is the hair gradient map. Returns { data, width, height, box } or null.
 */
export function renderTextureBeard({ photo, landmarks, texture, verts, styleId, lut }) {
  const look = BEARD_TEXTURE_LOOK[styleId];
  if (!look || !texture || !verts) return null;
  const { width, height } = photo;
  const mesh = beardMeshPoints(landmarks, width, height);
  if (!mesh) return null;
  const warped = warpBeardTexture(texture, verts, mesh.pts, mesh.wts, width, height);
  if (!warped) return null;
  const { L, A, W, box } = warped;
  const { lum: skinLum, fw } = cheekSkin(photo, landmarks);
  // The photo's own light and shade under the beard (a soft version, so pores don't show).
  const n = box.w * box.h;
  const shade = new Float32Array(n);
  for (let y = 0; y < box.h; y += 1) {
    for (let x = 0; x < box.w; x += 1) {
      const o = ((y + box.y) * width + (x + box.x)) * 4;
      shade[y * box.w + x] = 0.299 * photo.data[o] + 0.587 * photo.data[o + 1] + 0.114 * photo.data[o + 2];
    }
  }
  blur(shade, box.w, box.h, Math.max(1, fw * 0.012));
  // Beard texture is a touch soft at the edges so no hard cut shows.
  const soft = A.slice();
  blur(soft, box.w, box.h, Math.max(0, fw * 0.0015));
  const out = new Uint8ClampedArray(width * height * 4);
  let total = 0;
  for (let i = 0; i < n; i += 1) {
    const cut = A[i] * 0.6 + soft[i] * 0.4;
    const a0 = (1 - Math.pow(1 - Math.min(1, cut), look.fill)) * look.gain * smooth(0, 0.6, W[i]);
    if (a0 < 0.004) continue;
    const light = Math.max(0.55, Math.min(1.12, shade[i] / Math.max(1, skinLum)));
    // Most of a beard sits in the shadow-to-mid part of the color ramp; only the
    // lit tips reach toward the highlight. Short stubble stays darker still.
    const step = Math.max(0, Math.min(255, Math.round(L[i] * look.tone))) * 3;
    const k = Math.pow(light, 0.85);
    const x = i % box.w;
    const y = (i / box.w) | 0;
    const o = ((y + box.y) * width + (x + box.x)) * 4;
    out[o] = lut[step] * k;
    out[o + 1] = lut[step + 1] * k;
    out[o + 2] = lut[step + 2] * k;
    out[o + 3] = Math.round(Math.min(1, a0) * 255);
    total += a0;
  }
  if (total < 1) return null;
  return { data: out, width, height, box };
}
