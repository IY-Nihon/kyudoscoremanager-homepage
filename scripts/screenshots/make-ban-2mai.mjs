/**
 * 「写真から読み取り」の小さい電話の動画（video_shashin）で選ぶ写真を、きれいに描き直して作る
 * （12/7 本人：動画の中で一瞬映る元の板の写真も「直して」）。
 *
 * 元は app/docs/ocr-samples/PXL_20260906_081921509.jpg（9/6 の板が 2 枚。名前は写っていない）。
 * 並び・印・数字は元の板と同じにし、線と字だけを整える。左の名前の欄（元は「大」）は空にする（12/7 本人「大大大はいらない」）。
 *   左の板：名・空・射手 4（大前〜大落）・小計・射手 4・小計・合計・空
 *   右の板：空・合計・小計・射手 4（大落〜大前）・小計・射手 4（大落〜大前）・空・名（外側が大前）
 *   段は 5 つ。1 つのマスに印が 2 つ（1 立＝4 射）。いちばん下の段が 1〜4 射目、マスの下の印が早い 2 射（下から書く）
 *   印 1 つで 2 射：◎＝○○・＼の入った○＝○×・／の入った○＝×○・×＝××
 *   小計・合計：上が 1 射目からの通算、下がその段の的中（いちばん下の段は 1 つだけ）
 * 射手の○×は app の scripts/ocr-cells/kiroku.mjs から作る。元の板に書いてある数と合うことを確かめてから描く。
 *
 * 出す先：scripts/screenshots/ban-2mai.jpg（ホームページには載せない。動画の中で選ぶ写真）
 * 走らせ方（このホームページの folder で）：node scripts/screenshots/make-ban-2mai.mjs
 * 描いたあと、端末の読み取りで 320 射が記録と合うかを確かめる（app の 8091 で：node scripts/screenshots/make-ban-2mai.mjs --yomu）
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import url from "node:url";

const ここ = path.dirname(url.fileURLToPath(import.meta.url));
const 出 = path.join(ここ, "ban-2mai.jpg");
const 記録の道 = path.join(ここ, "..", "..", "..", "app", "scripts", "ocr-cells", "kiroku.mjs");
const { 射手たち } = await import(url.pathToFileURL(記録の道).href);

// 元の板に書いてある数（確かめ用）
const 元の的中 = [12, 15, 15, 16, 14, 11, 13, 11, 11, 5, 14, 11, 13, 15, 8, 13];
// 左の板の前の組のいちばん上は、元の板では「38」と書いてあるが、通算は 58（14+11+13+10+10）。書き違いなので正しい数で描く
const 元の左上 = { A: ["58", "10"], B: ["49", "9"], 合計: ["107", "19"] };
const 元の右上 = { 合計: ["90", "20"], 小計近: ["49", "12"], 小計遠: ["41", "8"] };
射手たち.forEach((人, i) => {
  if (人.的中 !== 元の的中[i]) throw new Error(`的中が合わない：${i + 1} 人目`);
});

const 段の数 = 5;
const 中り = (人, a, b) => [...人.印].slice(a, b).filter((c) => c === "○").length;
// 段 r（0 が上）は (4-r)*4 射目から 4 射
const 段の始め = (r) => (段の数 - 1 - r) * 4;
const 組の数 = (組, r) => {
  const a = 段の始め(r);
  const その段 = 組.reduce((s, 人) => s + 中り(人, a, a + 4), 0);
  const 通算 = 組.reduce((s, 人) => s + 中り(人, 0, a + 4), 0);
  return r === 段の数 - 1 ? [String(その段)] : [String(通算), String(その段)];
};
const 左A = 射手たち.slice(0, 4);
const 左B = 射手たち.slice(4, 8);
const 右近 = 射手たち.slice(12, 16); // 合計の隣の組（大前 12 〜 大落 15）
const 右遠 = 射手たち.slice(8, 12);
const 合う = (実, 元) => 実.join("/") === 元.join("/");
if (!合う(組の数(左A, 0), 元の左上.A) || !合う(組の数(左B, 0), 元の左上.B) || !合う(組の数([...左A, ...左B], 0), 元の左上.合計))
  throw new Error("左の板の小計が元の板と合わない");
if (!合う(組の数([...右近, ...右遠], 0), 元の右上.合計) || !合う(組の数(右近, 0), 元の右上.小計近) || !合う(組の数(右遠, 0), 元の右上.小計遠))
  throw new Error("右の板の小計が元の板と合わない");

const 印の形 = (一, 二) => (一 === "○" && 二 === "○" ? "◎" : 一 === "○" ? "＼" : 二 === "○" ? "／" : "×");

// 寸法
const 幅 = { 空: 70, 射: 84, 数: 112 };
const 見出し = 76;
const 段の高さ = 124;
const 名の段 = 120;
const 線 = "#9ea4ab";
const 墨 = "#25282c";

// 列の並び：{ 種, 幅, 人?, 組?, 名札? }
const 射 = (人, 名札) => ({ 種: "射", 幅: 幅.射, 人, 名札 });
const 数 = (組, 名札) => ({ 種: "数", 幅: 幅.数, 組, 名札 });
const 空 = () => ({ 種: "空", 幅: 幅.空 });
const 立の名 = ["大前", "二的", "落前", "大落"];
const 左の列 = [空(), 空(), ...左A.map((人, i) => 射(人, 立の名[i])), 数(左A, "小計"), ...左B.map((人, i) => 射(人, 立の名[i])), 数(左B, "小計"), 数([...左A, ...左B], "合計"), 空()];
const 右の列 = [
  空(),
  数([...右近, ...右遠], "合計"),
  数(右近, "小計"),
  ...[...右近].reverse().map((人, i) => 射(人, 立の名[3 - i])),
  数(右遠, "小計"),
  ...[...右遠].reverse().map((人, i) => 射(人, 立の名[3 - i])),
  空(),
  空(),
];

const 印を描く = (形, cx, cy) => {
  const r = 18;
  const 丸 = `<circle cx="${cx}" cy="${cy}" r="${r}" />`;
  const k = (r + 5) / Math.SQRT2;
  if (形 === "◎") return 丸 + `<circle cx="${cx}" cy="${cy}" r="7" />`;
  if (形 === "×") return `<line x1="${cx - 16}" y1="${cy - 16}" x2="${cx + 16}" y2="${cy + 16}" /><line x1="${cx - 16}" y1="${cy + 16}" x2="${cx + 16}" y2="${cy - 16}" />`;
  return 丸 + (形 === "＼"
    ? `<line x1="${cx - k}" y1="${cy - k}" x2="${cx + k}" y2="${cy + k}" />`
    : `<line x1="${cx - k}" y1="${cy + k}" x2="${cx + k}" y2="${cy - k}" />`);
};
const 字 = (x, y, 文, 大きさ, 揃え = "middle") => `<text x="${x}" y="${y}" font-size="${大きさ}" text-anchor="${揃え}">${文}</text>`;

function 板(列たち, 左, 上) {
  const 内幅 = 列たち.reduce((s, c) => s + c.幅, 0);
  const 余白 = 22;
  const 格子の上 = 上 + 余白;
  const 格子の下 = 格子の上 + 見出し + 段の数 * 段の高さ + 名の段;
  const 板の幅 = 内幅 + 余白 * 2;
  const 板の高さ = 格子の下 - 上 + 70;
  let 罫 = "", 太 = "", 印 = "", 字たち = "", 斜め = "";
  let x = 左 + 余白;
  for (const c of 列たち) {
    const x0 = x, x1 = x + c.幅, cx = (x0 + x1) / 2;
    if (c.種 === "射") {
      字たち += 字(cx, 格子の上 + 54, String(c.人.的中), 40);
      for (let r = 0; r < 段の数; r++) {
        const a = 段の始め(r);
        const y0 = 格子の上 + 見出し + r * 段の高さ;
        印 += 印を描く(印の形(c.人.印[a + 2], c.人.印[a + 3]), cx, y0 + 36) + 印を描く(印の形(c.人.印[a], c.人.印[a + 1]), cx, y0 + 88);
      }
    }
    if (c.種 === "数") {
      for (let r = 0; r < 段の数; r++) {
        const y0 = 格子の上 + 見出し + r * 段の高さ;
        const 数たち = 組の数(c.組, r);
        if (数たち.length === 1) {
          字たち += 字(cx, y0 + 80, 数たち[0], 44);
        } else {
          斜め += `<line x1="${x0 + 32}" y1="${y0 + 段の高さ - 10}" x2="${x1 - 32}" y2="${y0 + 10}" />`;
          字たち += 字(x0 + 10, y0 + 44, 数たち[0], 30, "start") + 字(x1 - 10, y0 + 106, 数たち[1], 30, "end");
        }
      }
    }
    if (c.名札) 字たち += `<text x="${cx}" y="${格子の下 + 40}" font-size="26" text-anchor="middle" class="札">${c.名札}</text>`;
    罫 += `<line x1="${x1}" y1="${格子の上}" x2="${x1}" y2="${格子の下}" />`;
    if (c.種 === "数") 太 += `<line x1="${x0}" y1="${格子の上}" x2="${x0}" y2="${格子の下}" /><line x1="${x1}" y1="${格子の上}" x2="${x1}" y2="${格子の下}" />`;
    x = x1;
  }
  for (let r = 0; r <= 段の数; r++) {
    const y = 格子の上 + 見出し + r * 段の高さ;
    罫 += `<line x1="${左 + 余白}" y1="${y}" x2="${左 + 余白 + 内幅}" y2="${y}" />`;
  }
  return `
<rect x="${左 - 10}" y="${上 - 10}" width="${板の幅 + 20}" height="${板の高さ + 20}" rx="6" fill="url(#枠)"/>
<rect x="${左}" y="${上}" width="${板の幅}" height="${板の高さ}" fill="url(#地)"/>
<rect x="${左 + 余白}" y="${格子の上}" width="${内幅}" height="${格子の下 - 格子の上}" fill="none" stroke="${墨}" stroke-width="4"/>
<g stroke="${線}" stroke-width="2.4" fill="none">${罫}</g>
<g stroke="${線}" stroke-width="3.6" fill="none">${太}</g>
<g stroke="${墨}" stroke-width="4.4" stroke-linecap="round" fill="none">${印}</g>
<g stroke="${墨}" stroke-width="2.8" stroke-linecap="round">${斜め}</g>
<g font-family="'Klee One'" font-weight="600" fill="${墨}" stroke="none">${字たち}</g>
<rect x="${左 + 板の幅 * 0.12}" y="${上 + 板の高さ + 10}" width="${板の幅 * 0.3}" height="16" rx="4" fill="#b8bcc0"/>`;
}

const 全幅 = 2600;
const 全高 = 1800;
const 板の上 = 420;
const 左の板の幅 = 左の列.reduce((s, c) => s + c.幅, 0) + 44;
const 間 = 40;
const 左端 = (全幅 - 左の板の幅 * 2 - 間) / 2;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${全幅}" height="${全高}" viewBox="0 0 ${全幅} ${全高}">
<defs>
  <linearGradient id="壁" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3efe6"/><stop offset="1" stop-color="#e9e3d6"/></linearGradient>
  <linearGradient id="地" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbfbf9"/><stop offset="1" stop-color="#eeefec"/></linearGradient>
  <linearGradient id="枠" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9dcdf"/><stop offset="1" stop-color="#a9adb2"/></linearGradient>
  <linearGradient id="木" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a6a3c"/><stop offset="1" stop-color="#7c5330"/></linearGradient>
</defs>
<rect width="${全幅}" height="${全高}" fill="url(#壁)"/>
<rect x="0" y="${板の上 - 60}" width="${全幅}" height="22" fill="#8a5a30"/>
<rect x="0" y="${全高 - 330}" width="${全幅}" height="330" fill="url(#木)"/>
${板(左の列, 左端, 板の上)}
${板(右の列, 左端 + 左の板の幅 + 間, 板の上)}
</svg>`;

const 使う字 = [...new Set("0123456789大前二的落小計合" + "")].join("");
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 全幅, height: 全高 }, deviceScaleFactor: 1 });
await p.setContent(
  `<html><head><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Klee+One:wght@600&display=block&text=${encodeURIComponent(使う字)}"></head><body style="margin:0">${svg}</body></html>`,
);
await p.evaluate(() => document.fonts.ready);
if (!(await p.evaluate(() => document.fonts.check("600 30px 'Klee One'", "合計10")))) {
  console.error("停止：Klee One が読めませんでした");
  process.exit(1);
}
const 絵 = await p.screenshot({ type: "png", clip: { x: 0, y: 0, width: 全幅, height: 全高 } });
await b.close();
const sharp = (await import("sharp")).default;
await sharp(絵).jpeg({ quality: 92, mozjpeg: true }).toFile(出);
console.log(`${path.relative(process.cwd(), 出)}（${Math.round(fs.statSync(出).size / 1024)}KB）を作りました`);

// 端末の読み取りで読めるかを確かめる（app を 8091 で配っているとき）
if (process.argv.includes("--yomu")) {
  const { マスを開く, 一射目からの順にする } = await import(url.pathToFileURL(path.join(ここ, "..", "..", "..", "app", "src", "ocrCells.js")).href);
  const { 大前から並べる } = await import(url.pathToFileURL(path.join(ここ, "..", "..", "..", "app", "src", "ocr", "yomu.js")).href);
  const b2 = await chromium.launch();
  const p2 = await b2.newPage();
  await p2.addInitScript(() => localStorage.setItem("tutorialCompleted", "true"));
  await p2.goto("http://127.0.0.1:8091/");
  await p2.waitForFunction(() => window.端末の読み取り != null, null, { timeout: 90_000 });
  const 板たち = await p2.evaluate(([b64]) => window.端末の読み取り.板の印を読む(b64, [8, 8], 10), [fs.readFileSync(出).toString("base64")]);
  await b2.close();
  let 合 = 0, 番 = 0;
  const 外れ = [];
  板たち.forEach((板, i) => {
    for (const 列 of 大前から並べる(板.列たち, "左右から", i, 板たち.length)) {
      const 印 = マスを開く(一射目からの順にする(列, "下から"), "2射");
      const 真 = [...射手たち[番].印];
      for (let k = 0; k < 真.length; k++) (印[k] === 真[k] ? 合++ : 外れ.push(`${番 + 1}人目${k + 1}射`));
      番++;
    }
  });
  console.log(`板 ${板たち.length} 枚・合ったのは ${合}/320`, 外れ.slice(0, 20).join(" "));
}
