import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  BEARD_CHOICES,
  BEARD_NONE,
  BEARD_STYLES,
  beardAllowed,
  beardFor,
  beardStyleById,
  faceFrame,
  renderCleanLayer,
} from "../js/beard.js";
import {
  BEARD_MESH,
  BEARD_MODELS,
  BEARD_TEXTURE_LOOK,
  BEARD_TEXTURE_STYLES,
  beardDonorFor,
  beardMeshPoints,
  beardModelFor,
  renderTextureBeard,
  unpackBeardTexture,
  warpBeardTexture,
} from "../js/beard-texture.js";
import { HAIR_COLORS, hairColorById, hairColorLut, hairStylesFor } from "../js/hair.js";

const read = (file) => readFile(new URL(`../${file}`, import.meta.url), "utf8");
const readBytes = (file) => readFile(new URL(`../${file}`, import.meta.url));
const META = JSON.parse(await read("assets/beards/beards.json"));

/** Width and height of a lossy (VP8) or lossless (VP8L) WebP. */
function webpSize(buf) {
  assert.equal(buf.toString("ascii", 0, 4), "RIFF");
  assert.equal(buf.toString("ascii", 8, 12), "WEBP");
  const kind = buf.toString("ascii", 12, 16);
  if (kind === "VP8 ") return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
  if (kind === "VP8L") {
    const b = buf.readUInt32LE(21);
    return { width: (b & 0x3fff) + 1, height: ((b >> 14) & 0x3fff) + 1 };
  }
  if (kind === "VP8X") return { width: (buf.readUIntLE(24, 3)) + 1, height: (buf.readUIntLE(27, 3)) + 1 };
  throw new Error(kind);
}

/** A stand-in texture (Node has no image decoder): brightness and coverage from functions of x, y. */
function synthTexture(width, height, lumAt, alphaAt) {
  const L = new Uint8Array(width * height);
  const A = new Uint8Array(width * height);
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
    L[y * width + x] = lumAt(x, y);
    A[y * width + x] = alphaAt(x, y);
  }
  return { L, A, width, height };
}
const fixture = JSON.parse(await read("tests/fixtures/men-landmarks.json"));
const W = fixture.width;
const H = fixture.height;
const MEN = Object.keys(fixture.models);

/** A sparse 468-point mesh with the points the beard uses. */
function mesh(id) {
  const lm = new Array(468).fill(null).map(() => ({ x: 0.5, y: 0.5 }));
  for (const [index, [x, y]] of Object.entries(fixture.models[id])) lm[Number(index)] = { x, y };
  return lm;
}

/** A flat, skin-colored picture the size of the models (no beard, no stubble). */
function skin(r = 196, g = 150, b = 124) {
  const data = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i += 1) {
    data[i * 4] = r;
    data[i * 4 + 1] = g;
    data[i * 4 + 2] = b;
    data[i * 4 + 3] = 255;
  }
  return { data, width: W, height: H };
}

const lutFor = (id) => hairColorLut(hairColorById(id));
const alphaAt = (layer, x, y) => layer.data[(Math.round(y) * layer.width + Math.round(x)) * 4 + 3];
const at = (lm, i) => ({ x: lm[i].x * W, y: lm[i].y * H });
/** Dense hair-like stand-in: fine vertical strands, mostly covered. */
const TEX = synthTexture(520, 380, (x) => 90 + ((x * 37) % 120), (x, y) => 150 + ((x * 13 + y * 7) % 90));
const render = (id, styleId, color = "black") => renderTextureBeard({ photo: skin(), landmarks: mesh(id), texture: TEX, verts: META.models[id]?.[styleId]?.v || META.models[id].full.v, styleId, lut: lutFor(color) });

function coverage(layer) {
  let sum = 0;
  for (let i = 3; i < layer.data.length; i += 4) sum += layer.data[i];
  return sum / 255;
}

test("the picker has the four requested styles, in order, plus an As is chip", () => {
  assert.deepEqual(BEARD_STYLES.map((item) => item.label), ["Clean-Shaven", "Light Stubble", "Short Boxed Beard", "Full Beard"]);
  assert.deepEqual(BEARD_STYLES.map((item) => item.id), ["clean", "stubble", "boxed", "full"]);
  assert.deepEqual(BEARD_CHOICES.map((item) => item.id), ["none", "clean", "stubble", "boxed", "full"]);
  assert.equal(BEARD_NONE.id, "none");
  assert.equal(beardStyleById("nope").id, "none");
  assert.equal(beardStyleById("full").label, "Full Beard");
});

test("men only: the women's set never gets a beard", () => {
  assert.equal(beardAllowed("men"), true);
  assert.equal(beardAllowed("women"), false);
  assert.equal(beardAllowed(""), false);
  for (const id of ["clean", "stubble", "boxed", "full"]) {
    assert.equal(beardFor("women", id), "none");
    assert.equal(beardFor("men", id), id);
  }
  assert.equal(beardFor("men", "junk"), "none");
  // Draws nothing for a women's pick even when asked to.
  assert.equal(beardFor("women", "full"), "none");
});

test("the Hair tab shows the Beard picker for men only, and the picker has every choice", async () => {
  const app = await read("js/app.js");
  assert.match(app, /function beardPickerHtml\(audience\)/);
  assert.match(app, /if \(!beardAllowedFor\(audience\)\) return "";/);
  assert.match(app, /\$\{beardPickerHtml\(audience\)\}/);
  assert.match(app, /data-action="hair-beard"/);
  assert.match(app, /BEARD_CHOICES\.map/);
  assert.match(app, /action === "hair-beard"/);
  // The beard follows the hair color picked above it.
  assert.match(app, /color: hairColorById\(state\.hair\.colorId\)/);
  // Saved looks keep the pick, and the saved picture includes the beard.
  assert.match(app, /beardId: beardStyleById\(hair\.beardId\)\.id/);
  assert.match(app, /beardCanvas: beard/);
  assert.match(app, /withBeard\(previewBlob, beard\)/);
  const hair = await read("js/hair.js");
  assert.match(hair, /beardId: "none"/);
  // No Try-On in the name, no network calls in the beard code.
  for (const file of ["js/beard.js", "js/beard-view.js", "js/beard-texture.js"]) {
    const source = await read(file);
    assert.doesNotMatch(source, /try-on/i);
    assert.doesNotMatch(source, /XMLHttpRequest|sendBeacon|WebSocket|https?:\/\//);
    // The only download is the app's own beard data, which is precached.
    for (const call of source.match(/\bfetch\([^)]*\)/g) || []) assert.match(call, /^fetch\("assets\/beards\/beards\.json\?v=1"\)$/);
  }
});

test("women's styles and men's styles stay separate (nothing about the beard changes the sets)", () => {
  const women = hairStylesFor("women").map((item) => item.id);
  const men = hairStylesFor("men").map((item) => item.id);
  assert.ok(!women.includes("crew") && !men.includes("bob"));
  assert.equal(BEARD_STYLES.some((item) => /woman|women/i.test(item.label)), false);
});

test("the face frame follows the head's tilt", () => {
  const lm = mesh("oval-man");
  const level = faceFrame(lm, W, H);
  assert.ok(Math.abs(level.ex.y) < 0.02, "a straight head has a level ear line");
  const tilted = lm.map((p) => ({ x: 0.5 + (p.x - 0.5) * Math.cos(0.2) - (p.y - 0.5) * Math.sin(0.2) * (H / W), y: 0.5 + (p.x - 0.5) * Math.sin(0.2) * (W / H) + (p.y - 0.5) * Math.cos(0.2) }));
  const turned = faceFrame(tilted, W, H);
  assert.ok(turned.ex.y > 0.1, "the ear line tilts with the head");
  const back = turned.toFace(turned.toPicture(0.12, 0.3));
  assert.ok(Math.abs(back.u - 0.12) < 1e-9 && Math.abs(back.v - 0.3) < 1e-9);
});

test("every sample man has a real beard texture for each style, and each is cached for offline use", async () => {
  const sw = await read("sw.js");
  assert.deepEqual(BEARD_MODELS.slice().sort(), MEN.slice().sort());
  const points = BEARD_MESH.landmarks.length + BEARD_MESH.ext.length * BEARD_MESH.rings.length;
  for (const model of BEARD_MODELS) {
    for (const styleId of BEARD_TEXTURE_STYLES) {
      const entry = META.models[model][styleId];
      assert.ok(entry, `${model} ${styleId} in beards.json`);
      assert.equal(entry.v.length, points * 2, `${model} ${styleId} has every mesh point`);
      for (let k = 0; k < entry.v.length; k += 2) {
        assert.ok(entry.v[k] >= -1 && entry.v[k] <= entry.w + 1 && entry.v[k + 1] >= -1 && entry.v[k + 1] <= entry.h + 1, `${model} ${styleId} point ${k / 2} inside its texture`);
      }
      const size = webpSize(await readBytes(`assets/beards/${model}/${styleId}.webp`));
      assert.deepEqual(size, { width: entry.w * 2, height: entry.h }, `${model} ${styleId}: brightness and coverage side by side`);
      assert.ok(sw.includes(`"./assets/beards/${model}/${styleId}.webp?v=1"`), `${model} ${styleId} precached`);
    }
  }
  assert.ok(sw.includes('"./assets/beards/beards.json?v=1"'));
  assert.ok(sw.includes('"./js/beard-texture.js?v=1"'));
});

test("the beard mesh sits on the lower face of all six men and never folds over", () => {
  const n = BEARD_MESH.landmarks.length + BEARD_MESH.ext.length * BEARD_MESH.rings.length;
  for (const tri of BEARD_MESH.triangles) for (const k of tri) assert.ok(k >= 0 && k < n);
  const sign = (pts, [i, j, k]) => Math.sign((pts[j * 2] - pts[i * 2]) * (pts[k * 2 + 1] - pts[i * 2 + 1]) - (pts[j * 2 + 1] - pts[i * 2 + 1]) * (pts[k * 2] - pts[i * 2]));
  const ref = beardMeshPoints(mesh("square-man"), W, H).pts;
  for (const id of MEN) {
    const lm = mesh(id);
    const { pts, wts } = beardMeshPoints(lm, W, H);
    assert.equal(pts.length, n * 2);
    assert.equal(wts.length, n);
    const eyeY = (at(lm, 33).y + at(lm, 263).y) / 2;
    for (let k = 1; k < pts.length; k += 2) assert.ok(pts[k] > eyeY, `${id}: mesh stays below the eyes`);
    for (const tri of BEARD_MESH.triangles) assert.equal(sign(pts, tri), sign(ref, tri), `${id}: triangle ${tri} keeps its orientation`);
    // The outer ring fades to nothing, so there is never a hard edge on the neck.
    assert.ok(wts.slice(-BEARD_MESH.ext.length).every((w) => w === 0));
  }
  assert.equal(beardMeshPoints(null, W, H), null);
  assert.equal(beardMeshPoints([], W, H), null);
});

test("the warp lands texture points on the matching face points", () => {
  const entry = META.models["square-man"].boxed;
  // A texture whose brightness encodes its own x position.
  const tex = synthTexture(entry.w, entry.h, (x) => Math.min(255, Math.round((x / entry.w) * 255)), () => 255);
  const { pts, wts } = beardMeshPoints(mesh("oval-man"), W, H);
  const out = warpBeardTexture(tex, entry.v, pts, wts, W, H);
  assert.ok(out);
  // Mouth corner 61 on the face reads the texture's own mouth-corner column.
  const k = BEARD_MESH.landmarks.indexOf(61);
  const fx = Math.round(pts[k * 2]) - out.box.x;
  const fy = Math.round(pts[k * 2 + 1]) - out.box.y;
  const expected = (entry.v[k * 2] / entry.w) * 255;
  assert.ok(Math.abs(out.L[fy * out.box.w + fx] - expected) < 6, `${out.L[fy * out.box.w + fx]} ≈ ${expected}`);
});

test("a real-texture beard is drawn on the lower face only, on all six men, and fades out at the neck", () => {
  for (const id of MEN) {
    const lm = mesh(id);
    for (const styleId of BEARD_TEXTURE_STYLES) {
      const layer = render(id, styleId);
      assert.ok(layer, `${id} ${styleId}`);
      assert.equal(layer.data.length, W * H * 4);
      const eyeY = (at(lm, 33).y + at(lm, 263).y) / 2;
      let above = 0;
      for (let y = 0; y < Math.round(eyeY); y += 1) for (let x = 0; x < W; x += 1) above += layer.data[(y * W + x) * 4 + 3];
      assert.equal(above, 0, `${id} ${styleId}: nothing above the eyes`);
      const chin = at(lm, 152);
      assert.ok(alphaAt(layer, chin.x, chin.y - 10) > 100, `${id} ${styleId}: the chin is covered`);
      const { pts } = beardMeshPoints(lm, W, H);
      const last = pts.length / 2 - Math.ceil(BEARD_MESH.ext.length / 2);
      assert.ok(alphaAt(layer, pts[last * 2], pts[last * 2 + 1] - 1) < 25, `${id} ${styleId}: fades out on the neck`);
    }
  }
});

test("stubble is a lighter shadow than the boxed beard, and the boxed lighter than the full", () => {
  for (const id of MEN) {
    const stubble = coverage(render(id, "stubble"));
    const boxed = coverage(render(id, "boxed"));
    const full = coverage(render(id, "full"));
    assert.ok(stubble < boxed && boxed < full, `${id}: ${Math.round(stubble)} < ${Math.round(boxed)} < ${Math.round(full)}`);
  }
  // Short stubble sits lower on the color ramp than a grown beard.
  assert.ok(BEARD_TEXTURE_LOOK.stubble.tone < BEARD_TEXTURE_LOOK.boxed.tone);
});

test("the same beard is drawn every time, and Clean-Shaven and none draw no beard", () => {
  const a = render("square-man", "full");
  const b = render("square-man", "full");
  assert.deepEqual(a.data, b.data);
  assert.equal(render("square-man", "clean"), null);
  assert.equal(render("square-man", "none"), null);
  assert.equal(renderTextureBeard({ photo: skin(), landmarks: null, texture: TEX, verts: META.models["square-man"].full.v, styleId: "full", lut: lutFor("black") }), null);
});

test("it uses the same color choices as the hair", () => {
  const lum = (layer) => {
    let sum = 0;
    let n = 0;
    for (let i = 0; i < layer.data.length; i += 4) {
      if (layer.data[i + 3] < 150) continue;
      sum += 0.299 * layer.data[i] + 0.587 * layer.data[i + 1] + 0.114 * layer.data[i + 2];
      n += 1;
    }
    return sum / n;
  };
  const means = HAIR_COLORS.map((color) => ({ id: color.id, lum: lum(render("oval-man", "full", color.id)) }));
  for (const item of means) assert.ok(item.lum > 0, `${item.id} draws a beard`);
  const by = Object.fromEntries(means.map((item) => [item.id, item.lum]));
  assert.ok(by.black < by.chestnut && by.chestnut < by.blonde && by.blonde < by.platinum, JSON.stringify(by));
  const pink = render("oval-man", "full", "pink");
  const o = (() => { for (let i = 0; i < pink.data.length; i += 4) if (pink.data[i + 3] > 150) return i; return -1; })();
  assert.ok(pink.data[o] > pink.data[o + 1], "pink hair gives a pink beard");
});

test("the beard keeps the photo's light: a shadowed jaw goes darker", () => {
  const lit = skin();
  const dim = skin();
  const lm = mesh("oval-man");
  const jaw = at(lm, 152).y;
  for (let y = Math.round(jaw - 70); y < H; y += 1) for (let x = 0; x < W; x += 1) {
    const o = (y * W + x) * 4;
    dim.data[o] = 110; dim.data[o + 1] = 84; dim.data[o + 2] = 70;
  }
  const verts = META.models["oval-man"].full.v;
  const a = renderTextureBeard({ photo: lit, landmarks: lm, texture: TEX, verts, styleId: "full", lut: lutFor("light-brown") });
  const b = renderTextureBeard({ photo: dim, landmarks: lm, texture: TEX, verts, styleId: "full", lut: lutFor("light-brown") });
  const probe = (layer) => {
    let sum = 0;
    let n = 0;
    for (let y = Math.round(jaw - 30); y < Math.round(jaw - 4); y += 1) for (let x = 330; x < 390; x += 1) {
      const o = (y * W + x) * 4;
      if (layer.data[o + 3] > 100) { sum += layer.data[o]; n += 1; }
    }
    return sum / n;
  };
  assert.ok(probe(b) < probe(a), `${probe(b)} < ${probe(a)}`);
});

test("sample men wear their own beard; your own photo borrows the closest jaw", () => {
  assert.equal(beardModelFor("assets/looks/square-man/crop.webp"), "square-man");
  assert.equal(beardModelFor("assets/models/diamond-man.webp"), "diamond-man");
  assert.equal(beardModelFor("blob:http://x/123"), null);
  assert.equal(beardModelFor(""), null);
  for (const id of MEN) {
    const donor = beardDonorFor(mesh(id), W, H, META, "boxed");
    assert.ok(BEARD_MODELS.includes(donor), `${id} → ${donor}`);
  }
  assert.equal(beardDonorFor(null, W, H, META, "boxed"), BEARD_MODELS[0]);
});

test("a packed texture splits into brightness and coverage", () => {
  const width = 6;
  const height = 2;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
    const o = (y * width + x) * 4;
    data[o] = data[o + 1] = data[o + 2] = x < 3 ? 10 + x : 200 + x;
    data[o + 3] = 255;
  }
  const t = unpackBeardTexture({ data, width, height });
  assert.equal(t.width, 3);
  assert.deepEqual([...t.L.slice(0, 3)], [10, 11, 12]);
  assert.deepEqual([...t.A.slice(0, 3)], [203, 204, 205]);
});

test("Clean-Shaven softens stubble on your own photo and leaves a clean face alone", () => {
  const lm = mesh("square-man");
  assert.equal(renderCleanLayer({ photo: skin(), landmarks: lm }), null, "a smooth face has nothing to clean");
  // Add dark specks over the jaw and chin, as stubble would.
  const photo = skin();
  const chin = at(lm, 152);
  let specks = 0;
  for (let y = Math.round(chin.y - 90); y < Math.round(chin.y + 6); y += 1) {
    for (let x = Math.round(chin.x - 110); x < Math.round(chin.x + 110); x += 1) {
      if ((x * 7 + y * 13) % 5 !== 0) continue;
      const o = (y * W + x) * 4;
      photo.data[o] = 120; photo.data[o + 1] = 98; photo.data[o + 2] = 90;
      specks += 1;
    }
  }
  assert.ok(specks > 500);
  const layer = renderCleanLayer({ photo, landmarks: lm });
  assert.ok(layer, "stubble gets a clean-up layer");
  const eyeY = (at(lm, 33).y + at(lm, 263).y) / 2;
  let above = 0;
  for (let y = 0; y < Math.round(eyeY); y += 1) for (let x = 0; x < W; x += 1) above += layer.data[(y * W + x) * 4 + 3];
  assert.equal(above, 0, "the clean-up stays on the lower face");
  // A pixel on a speck is mostly covered by skin color that is lighter than the speck.
  let tried = 0;
  let lighter = 0;
  for (let y = Math.round(chin.y - 60); y < Math.round(chin.y - 20); y += 1) for (let x = Math.round(chin.x - 40); x < Math.round(chin.x + 40); x += 1) {
    const o = (y * W + x) * 4;
    if (photo.data[o] !== 120) continue;
    tried += 1;
    const a = layer.data[o + 3] / 255;
    const mixed = photo.data[o] * (1 - a) + layer.data[o] * a;
    if (mixed > 150) lighter += 1;
  }
  assert.ok(tried > 20 && lighter / tried > 0.8, `${lighter}/${tried} specks lightened`);
  // A very dark, full beard is not stubble: left alone.
  const dark = skin();
  for (let y = Math.round(chin.y - 140); y < Math.round(chin.y + 40); y += 1) for (let x = Math.round(chin.x - 150); x < Math.round(chin.x + 150); x += 1) {
    const o = (y * W + x) * 4;
    dark.data[o] = 40; dark.data[o + 1] = 32; dark.data[o + 2] = 30;
  }
  assert.equal(renderCleanLayer({ photo: dark, landmarks: lm }), null);
});

test("the rendering is on the phone and fast enough for a phone", () => {
  const t0 = performance.now();
  render("long-man", "full");
  render("long-man", "boxed");
  render("long-man", "stubble");
  assert.ok(performance.now() - t0 < 4000, "three beards in well under four seconds, even in a test runner");
});

test("the cache name and every touched file's ?v= are bumped, and the new files are cached for offline use", async () => {
  const sw = await read("sw.js");
  const html = await read("index.html");
  const app = await read("js/app.js");
  assert.match(sw, /const CACHE = "wingscrew-looks-v22"/);
  assert.match(sw, /"\.\/js\/beard\.js\?v=1"/);
  assert.match(sw, /"\.\/js\/beard-view\.js\?v=1"/);
  assert.match(app, /beard\.js\?v=1/);
  assert.match(app, /beard-view\.js\?v=1/);
  assert.match(html, /app\.js\?v=22/);
  assert.match(html, /css\/app\.css\?v=19/);
  for (const file of ["js/beard-view.js", "js/face-fit.js", "js/makeup-screen.js"]) {
    assert.match(await read(file), /hair\.js\?v=21/);
  }
});

test("the license contact is the WingsCrew Looks address, and the rights line stays", async () => {
  const license = await read("LICENSE");
  assert.match(license, /Contact: wingscrew-looks@wingscrew\.com/);
  assert.doesNotMatch(license, /gmail/i);
  assert.match(license, /© 2026 WingsCrew\. All rights reserved\./);
  assert.match(license, /All rights reserved/i);
  const app = await read("js/app.js");
  assert.match(app, /const CONTACT_EMAIL = "wingscrew-looks@wingscrew\.com"/);
  assert.match(app, /© 2026 \$\{wcLink\(\)\}\. All rights reserved\./);
  const everything = [license, app, await read("README.md"), await read("index.html"), await read("manifest.json")].join("\n");
  assert.doesNotMatch(everything, /dovewingsbusiness/i);
  assert.doesNotMatch(everything, /Wingscrew\b|WINGSCREW LOOKS/);
  // Never "Try-On" in the app's name or screens (the README may name other companies' products).
  assert.doesNotMatch([app, await read("index.html"), await read("manifest.json"), await read("js/beard.js"), await read("js/beard-view.js"), await read("js/beard-texture.js")].join("\n"), /Try-On/i);
});
