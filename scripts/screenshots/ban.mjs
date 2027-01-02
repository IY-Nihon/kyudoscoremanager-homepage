/**
 * 白板の絵を描く台本（make-board.mjs・make-ban-2mai.mjs）の共通の部分：記録の数え方・2 射の印・写真にする所（2027-01-02）。
 * 大きさと並びは、絵ごとに違うのでそれぞれの台本が決める
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import url from "node:url";

const ここ = path.dirname(url.fileURLToPath(import.meta.url));
const 記録の道 = path.join(ここ, "..", "..", "..", "app", "scripts", "ocr-cells", "kiroku.mjs");
/** 元の板の射手たち（アプリの読み取りの正解と同じもの。名前は入っていない） */
export const { 射手たち } = await import(url.pathToFileURL(記録の道).href);

/** a 射目から b 射目の手前までの中り */
export const 中り = (人, a, b) => [...人.印].slice(a, b).filter((c) => c === "○").length;

/** 板に書いてある的中と、記録が合うか。合わなければ描かずに止める */
export function 的中を確かめる(人たち, 的中) {
  人たち.forEach((人, i) => {
    if (人.的中 !== 的中[i]) throw new Error(`的中が合わない：${i + 1} 人目`);
  });
}

/** 2 射を 1 つの印に */
export const 印の形 = (一, 二) => (一 === "○" && 二 === "○" ? "◎" : 一 === "○" ? "＼" : 二 === "○" ? "／" : "×");

const 斜線 = (cx, cy, k, 右下がり) =>
  `<line x1="${cx - k}" y1="${cy - (右下がり ? k : -k)}" x2="${cx + k}" y2="${cy + (右下がり ? k : -k)}" />`;
/** 印を描く手を作る。丸・中の丸の半径と、× の腕の長さ */
export const 印を描く手 = ({ 丸: r, 中: 中の丸, 腕 }) => (形, cx, cy) => {
  const 丸 = `<circle cx="${cx}" cy="${cy}" r="${r}" />`;
  if (形 === "◎") return 丸 + `<circle cx="${cx}" cy="${cy}" r="${中の丸}" />`;
  if (形 === "×") return 斜線(cx, cy, 腕, true) + 斜線(cx, cy, 腕, false);
  return 丸 + 斜線(cx, cy, (r + 5) / Math.SQRT2, 形 === "＼");
};

export const 字 = (x, y, 文, 大きさ, 揃え = "middle") =>
  `<text x="${x}" y="${y}" font-size="${大きさ}" text-anchor="${揃え}">${文}</text>`;

/** 絵（svg）を JPEG にする。使う字 … Klee One で書く字の全部（読めなければ、別の字で描かずに止める） */
export async function 写真にする(svg, { 幅, 高さ, 倍 = 1, 質 = 90, 使う字, 出 }) {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 幅, height: 高さ }, deviceScaleFactor: 倍 });
  await p.setContent(
    `<html><head><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Klee+One:wght@600&display=block&text=${encodeURIComponent(使う字)}"></head><body style="margin:0">${svg}</body></html>`,
  );
  await p.evaluate(() => document.fonts.ready);
  if (!(await p.evaluate((字たち) => document.fonts.check("600 30px 'Klee One'", 字たち), 使う字))) {
    console.error("停止：Klee One が読めませんでした");
    process.exit(1);
  }
  const 絵 = await p.screenshot({ type: "png", clip: { x: 0, y: 0, width: 幅, height: 高さ } });
  await b.close();
  const sharp = (await import("sharp")).default;
  const 板 = sharp(絵);
  await (倍 === 1 ? 板 : 板.resize(幅)).jpeg({ quality: 質, mozjpeg: true }).toFile(出);
  console.log(`${path.relative(process.cwd(), 出)}（${Math.round(fs.statSync(出).size / 1024)}KB）を作りました`);
}
