/**
 * Browser side of the beard picker: finds the face (the bundled on-device
 * Face Landmarker), warps a real beard texture onto it (beard-texture.js), and
 * hands the Hair tab a canvas the size of the picture. Nothing leaves the phone.
 * A sample man wears his own beard; your own photo borrows the beard of the
 * sample man whose jaw is closest to yours, reshaped to your face.
 */
import { beardFor, renderCleanLayer } from "./beard.js?v=1";
import { beardDonorFor, beardModelFor, renderTextureBeard, unpackBeardTexture } from "./beard-texture.js?v=1";
import { detectFace } from "./face-fit.js?v=21";
import { hairColorLut } from "./hair.js?v=21";
import { loadImage } from "./images.js";

const MAX_SIDE = 1280;
const cache = new Map();
const textures = new Map();
let metaPromise = null;

function beardMeta() {
  if (!metaPromise) {
    metaPromise = fetch("assets/beards/beards.json?v=1").then((response) => {
      if (!response.ok) throw new Error("beard data");
      return response.json();
    }).catch((error) => {
      metaPromise = null;
      throw error;
    });
  }
  return metaPromise;
}

/** One packed beard texture, unpacked to brightness and coverage. */
async function beardTexture(model, styleId) {
  const key = `${model}/${styleId}`;
  if (!textures.has(key)) {
    textures.set(key, loadImage(`assets/beards/${key}.webp?v=1`).then((image) => {
      const w = image.naturalWidth || image.width;
      const h = image.naturalHeight || image.height;
      const work = document.createElement("canvas");
      work.width = w;
      work.height = h;
      const ctx = work.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(image, 0, 0);
      return unpackBeardTexture({ data: ctx.getImageData(0, 0, w, h).data, width: w, height: h });
    }).catch((error) => {
      textures.delete(key);
      throw error;
    }));
  }
  return textures.get(key);
}

/**
 * The beard for one picture as { canvas, pose } (canvas is null when there is
 * nothing to draw), or { canvas: null, noFace: true }.
 * `src` and `key` are the picture's address and its cache key; `audience` is
 * "men" or "women" (women never get a beard); `own` is true for the person's own
 * photo (Clean-Shaven only edits those).
 */
export async function beardCanvasFor({ src, key, audience, beardId, color, own }) {
  const styleId = beardFor(audience, beardId);
  if (styleId === "none" || (styleId === "clean" && !own)) return { canvas: null, styleId };
  const cacheKey = `${key}|${styleId}|${styleId === "clean" ? "-" : color.id}`;
  if (cache.has(cacheKey)) return cache.get(cacheKey);
  const image = await loadImage(src);
  const face = await detectFace(image, key);
  if (!face) return { canvas: null, styleId, noFace: true };
  const naturalW = image.naturalWidth || image.width;
  const naturalH = image.naturalHeight || image.height;
  const scale = Math.min(1, MAX_SIDE / Math.max(naturalW, naturalH));
  const width = Math.max(1, Math.round(naturalW * scale));
  const height = Math.max(1, Math.round(naturalH * scale));
  const work = document.createElement("canvas");
  work.width = width;
  work.height = height;
  const ctx = work.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, width, height);
  const pixels = ctx.getImageData(0, 0, width, height);
  const photo = { data: pixels.data, width, height };
  let layer = null;
  if (styleId === "clean") {
    layer = renderCleanLayer({ photo, landmarks: face.landmarks });
  } else {
    const meta = await beardMeta();
    const model = (!own && beardModelFor(src)) || beardDonorFor(face.landmarks, width, height, meta, styleId);
    const entry = meta.models?.[model]?.[styleId];
    if (entry) {
      const texture = await beardTexture(model, styleId);
      layer = renderTextureBeard({ photo, landmarks: face.landmarks, texture, verts: entry.v, styleId, lut: hairColorLut(color) });
    }
  }
  let canvas = null;
  if (layer) {
    canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d").putImageData(new ImageData(layer.data, width, height), 0, 0);
  }
  const answer = { canvas, styleId, pose: face.pose || null };
  if (cache.size > 12) cache.delete(cache.keys().next().value);
  cache.set(cacheKey, answer);
  return answer;
}
