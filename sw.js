const CACHE = "wingscrew-looks-v22";

const PRECACHE = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/app.css?v=19",
  "./js/app.js?v=22",
  "./js/hair.js?v=21",
  "./js/face-fit.js?v=21",
  "./js/beard.js?v=1",
  "./js/beard-view.js?v=1",
  "./js/beard-texture.js?v=1",
  "./assets/beards/beards.json?v=1",
  "./assets/beards/square-man/stubble.webp?v=1",
  "./assets/beards/square-man/boxed.webp?v=1",
  "./assets/beards/square-man/full.webp?v=1",
  "./assets/beards/oval-man/stubble.webp?v=1",
  "./assets/beards/oval-man/boxed.webp?v=1",
  "./assets/beards/oval-man/full.webp?v=1",
  "./assets/beards/round-man/stubble.webp?v=1",
  "./assets/beards/round-man/boxed.webp?v=1",
  "./assets/beards/round-man/full.webp?v=1",
  "./assets/beards/heart-man/stubble.webp?v=1",
  "./assets/beards/heart-man/boxed.webp?v=1",
  "./assets/beards/heart-man/full.webp?v=1",
  "./assets/beards/long-man/stubble.webp?v=1",
  "./assets/beards/long-man/boxed.webp?v=1",
  "./assets/beards/long-man/full.webp?v=1",
  "./assets/beards/diamond-man/stubble.webp?v=1",
  "./assets/beards/diamond-man/boxed.webp?v=1",
  "./assets/beards/diamond-man/full.webp?v=1",
  "./css/makeup.css?v=2",
  "./js/makeup-screen.js?v=4",
  "./js/makeup-engine.js",
  "./js/makeup-looks.js",
  "./assets/brand/logo.webp",
  "./assets/brand/logo.png",
  "./assets/favicon.svg",
  "./assets/hair/afro.webp",
  "./assets/hair/beach-waves.webp",
  "./assets/hair/bixie.webp",
  "./assets/hair/blowout.webp",
  "./assets/hair/bob.webp",
  "./assets/hair/boho.webp",
  "./assets/hair/braids.webp",
  "./assets/hair/burst.webp",
  "./assets/hair/butterfly.webp",
  "./assets/hair/buzz.webp",
  "./assets/hair/comma.webp",
  "./assets/hair/cornrows.webp",
  "./assets/hair/crew.webp",
  "./assets/hair/crop.webp",
  "./assets/hair/curls.webp",
  "./assets/hair/curlyshag.webp",
  "./assets/hair/curlytop.webp",
  "./assets/hair/curtain.webp",
  "./assets/hair/flow.webp",
  "./assets/hair/frenchbob.webp",
  "./assets/hair/frenchcrop.webp",
  "./assets/hair/halfup.webp",
  "./assets/hair/high-bun.webp",
  "./assets/hair/high-top-fade.webp",
  "./assets/hair/ivy.webp",
  "./assets/hair/lob.webp",
  "./assets/hair/locs.webp",
  "./assets/hair/long-layers.webp",
  "./assets/hair/middlepart.webp",
  "./assets/hair/mullet.webp",
  "./assets/hair/pixie.webp",
  "./assets/hair/ponytail.webp",
  "./assets/hair/shag.webp",
  "./assets/hair/silk-press.webp",
  "./assets/hair/slickback.webp",
  "./assets/hair/softwolf.webp",
  "./assets/hair/taper.webp",
  "./assets/hair/twists.webp",
  "./assets/hair/twoblock.webp",
  "./assets/hair/waves360.webp",
  "./assets/hair/wolf.webp",
  "./assets/models/diamond-man.webp",
  "./assets/models/diamond-woman.webp",
  "./assets/models/heart-man.webp",
  "./assets/models/heart-woman.webp",
  "./assets/models/long-man.webp",
  "./assets/models/long-woman.webp",
  "./assets/models/oval-man.webp",
  "./assets/models/oval-woman.webp",
  "./assets/models/round-man.webp",
  "./assets/models/round-woman.webp",
  "./assets/models/square-man.webp",
  "./assets/models/square-woman.webp",
  "./assets/vendor/mediapipe/vision_bundle.mjs",
  "./assets/vendor/mediapipe/wasm/vision_wasm_internal.js",
  "./assets/vendor/mediapipe/wasm/vision_wasm_internal.wasm",
  "./assets/vendor/mediapipe/face_landmarker.task",
  "./assets/vendor/mediapipe/hair_segmenter.tflite",
];

/** Model portraits (assets/looks/) are not precached: each is cached the first time it's viewed. */
const LOOKS_PATH = "/assets/looks/";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes(LOOKS_PATH)) {
    event.respondWith(
      caches.match(request).then((cached) => cached || fetch(request).then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
        }
        return response;
      })),
    );
    return;
  }
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
        }
        return response;
      })
      .catch(() => caches.match(request).then((cached) => cached || caches.match("./index.html"))),
  );
});
