import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium } from "playwright";

const origin = new URL(process.argv[2]).origin;
const chrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_EXECUTABLE ||
    (fs.existsSync(chrome) ? chrome : undefined),
});
try {
  const page = await browser.newPage();
  await page.goto(origin);
  await page.locator(".login-brand img").waitFor();
  const check = await page.evaluate(async () => {
    const paths = [
      "/brand/lex-on-light.svg",
      "/brand/lex-on-dark.svg",
      "/brand/lex-mark.svg",
    ];
    const symbols = [];
    for (const path of paths) {
      const doc = new DOMParser().parseFromString(
        await (await fetch(path)).text(),
        "image/svg+xml",
      );
      if (doc.querySelector("parsererror")) throw Error("Invalid SVG " + path);
      if (doc.querySelector("title")?.textContent !== "LEX Risk Console")
        throw Error("Wrong brand " + path);
      if (
        path.includes("lex-on-") &&
        doc.querySelector("text")?.textContent !== "LEX Risk Console"
      )
        throw Error("Missing wordmark");
      const group = doc.querySelector("svg > g") || doc.documentElement;
      const outline = [...group.querySelectorAll(":scope > path")];
      symbols.push(
        outline.map((p) => [p.getAttribute("d"), p.getAttribute("fill")]),
      );
    }
    const png = new Image();
    png.src = document.querySelector('link[rel="apple-touch-icon"]').href;
    await png.decode();
    const canvas = document.createElement("canvas");
    canvas.width = png.width;
    canvas.height = png.height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(png, 0, 0);
    const pixels = ctx.getImageData(0, 0, png.width, png.height).data;
    let dark = 0,
      white = 0,
      green = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i + 3] < 240) continue;
      if (pixels[i] === 38 && pixels[i + 1] === 52 && pixels[i + 2] === 72)
        dark++;
      if (pixels[i] > 245 && pixels[i + 1] > 245 && pixels[i + 2] > 245)
        white++;
      if (pixels[i + 1] > 180 && pixels[i + 2] < 110) green++;
    }
    return {
      symbols,
      width: png.width,
      dark,
      white,
      green,
      favicon: new URL(document.querySelector('link[rel="icon"]').href)
        .pathname,
    };
  });
  assert.equal(check.favicon, "/brand/lex-mark.svg");
  assert.equal(check.symbols[0].length, 7);
  assert.deepEqual(check.symbols[0], check.symbols[1]);
  assert.deepEqual(check.symbols[0], check.symbols[2]);
  assert.equal(check.symbols[0][0][1], "#263448");
  assert.equal(check.width, 180);
  assert.ok(check.dark > 10000 && check.white > 500 && check.green === 0);
  console.log(
    "Passed: both LEX wordmarks, SVG favicon and rendered graphite touch/notification icon",
  );
} finally {
  await browser.close();
}
