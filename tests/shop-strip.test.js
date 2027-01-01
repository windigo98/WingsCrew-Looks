import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (p) => readFile(new URL(`../${p}`, import.meta.url), "utf8");

const BOOKS = "https://wingscrew.com/printables/?utm_source=wingscrew-looks&utm_medium=app_banner";
const TEES = "https://wingscrew-clothing.printify.me/collection/clean?utm_source=wingscrew-looks&utm_medium=app_banner";
const COPY = "Love WingsCrew? Shop kids' coloring books & WingsCrew tees";

test("Shop WingsCrew strip: copy, clean-collection links, close control, 30-day dismiss", async () => {
  const app = await read("js/app.js");
  const css = await read("css/app.css");
  assert.match(app, new RegExp(COPY.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(app, new RegExp(`href="\\$\\{SHOP_BOOKS_URL\\}" target="_blank" rel="noopener">Coloring books`));
  assert.match(app, new RegExp(`href="\\$\\{SHOP_TEES_URL\\}" target="_blank" rel="noopener">Tees`));
  assert.match(app, new RegExp(`const SHOP_BOOKS_URL = "${BOOKS.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`));
  assert.match(app, new RegExp(`const SHOP_TEES_URL = "${TEES.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`));
  assert.doesNotMatch(app, /printify\.me\/(?!collection\/clean)/);
  assert.doesNotMatch(app, /21\+|collection\/(?!clean)/);
  assert.match(app, /class="shop-strip-close"[^>]*aria-label="Dismiss shop banner"/);
  assert.match(app, /const SHOP_STRIP_KEY = "wcl-shop-strip-dismissed"/);
  assert.match(app, /const SHOP_STRIP_MS = 30 \* 24 \* 60 \* 60 \* 1000/);
  assert.match(app, /localStorage\.getItem\(SHOP_STRIP_KEY\)/);
  assert.match(app, /localStorage\.setItem\(SHOP_STRIP_KEY, String\(Date\.now\(\)\)\)/);
  assert.match(app, /action === "dismiss-shop"/);
  assert.match(app, /\$\{shopStripHtml\(\)\}/);
  assert.match(css, /\.shop-strip \{/);
  assert.match(css, /\.shop-strip\[hidden\]/);
  assert.match(css, /\.shop-strip p \{[^}]*text-wrap: pretty/);
  assert.match(app, /© 2026 \$\{wcLink\(\)\}\. All rights reserved\./);
  assert.match(app, /<footer class="legal">\$\{more \? moreFromWingsCrewHtml\(\) : ""\}/);
});
