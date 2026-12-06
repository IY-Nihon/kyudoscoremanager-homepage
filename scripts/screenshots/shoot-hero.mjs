/**
 * いちばん上の記録表の写し（assets/record_ui.png・OGP の絵にも入る）を撮る。
 *
 * アプリのお試しモード（登録せずに試す）で、盤面を控えに置いてから開く。ログインせず、雲へも送らない。
 * 名前はお試しの架空の部員（よくある姓と名の組み合わせ）。お試しの帯だけ隠して撮る。
 * 盤面：Aチーム・Bチーム（12/7 本人）。チームごとに 3 人立が 2 つ、立ごとに計、その端に総計。表示 75%（iPhone の最初の大きさ）
 *
 * 下ごしらえ（アプリの folder で）：BUILD_OUT=dist-stg-e2e npm run build:stg → PW_DIST=dist-stg-e2e PW_PORT=8091 node scripts/e2e-server.mjs
 * 走らせ方（このホームページの folder で）：node scripts/screenshots/shoot-hero.mjs [出す先] [表示の倍率 0.75] [総計を置く位置 0.42]
 * そのあと node scripts/make-ogp.mjs と npm run build
 */
import { chromium } from "playwright";
import path from "node:path";
import url from "node:url";

const ここ = path.dirname(url.fileURLToPath(import.meta.url));
const 出 = process.argv[2] || path.join(ここ, "..", "..", "assets", "record_ui.png");
const 倍 = Number(process.argv[3] || 0.75);
const 人 = (id, name, gender, grade, 印) => ({
  id: "a-" + id, name, memberId: id, gender, grade, marks: 印, arrowLocations: Array(8).fill(null),
  isGuest: false, isSeparator: false, isTotalCalculator: false, lockedBlocks: {}, lastModified: 1,
});
const 区切り = (id, チーム) => ({
  id: "sep-" + id, name: チーム, teamName: チーム, marks: [], isSeparator: true, gender: "未設定", grade: 0,
  isGuest: false, isTotalCalculator: false, lockedBlocks: {}, lastModified: 1,
});
const 計 = (id, またぐ) => ({
  id: "total-" + id, name: またぐ ? "総計" : "計", marks: Array(8).fill(""), arrowLocations: Array(8).fill(null),
  isTotalCalculator: true, またぐ合計: またぐ, gender: "未設定", grade: 0, isGuest: false, isSeparator: false, lockedBlocks: {}, lastModified: 1,
});
const 印 = (s) => [...s].map((c) => (c === "o" ? "○" : c === "x" ? "×" : "")).concat(Array(8).fill("")).slice(0, 8);
// 並びは右から（配列の頭が右端）。チームごとに 3 人立が 2 つ、立ごとに計、その端に総計（総計は計を飛び越え、区切りで止まる。
// src/teamGrouping.js）。1〜4 射目まで付けたところ
const 盤面 = [
  区切り("a", "Aチーム"),
  人("mem-ot-03", "高橋 颯", "男子", 3, 印("oxoo")),
  人("mem-ot-10", "加藤 海斗", "男子", 2, 印("ooxo")),
  人("mem-ot-01", "佐藤 湊", "男子", 1, 印("xoox")),
  計("a1", false),
  人("mem-ot-11", "吉田 亮", "男子", 3, 印("oooo")),
  人("mem-ot-02", "鈴木 大和", "男子", 2, 印("xoxo")),
  人("mem-ot-05", "伊藤 蓮", "男子", 1, 印("ooxx")),
  計("a2", false),
  計("a", true),
  区切り("b", "Bチーム"),
  人("mem-ot-07", "山本 莉子", "女子", 3, 印("ooox")),
  人("mem-ot-06", "渡辺 結衣", "女子", 2, 印("xoxo")),
  人("mem-ot-09", "小林 楓", "女子", 1, 印("oxxo")),
  計("b1", false),
  人("mem-ot-08", "中村 彩花", "女子", 4, 印("oxoo")),
  人("mem-ot-15", "松本 芽依", "女子", 3, 印("xoox")),
  人("mem-ot-16", "井上 美咲", "女子", 4, 印("ooxo")),
  計("b2", false),
  計("b", true),
];
const b = await chromium.launch();
const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: "ja-JP", timezoneId: "Asia/Tokyo", isMobile: true, hasTouch: true });
await c.addInitScript(
  ({ 盤面, 倍 }) => {
    sessionStorage.setItem("kyudo-otameshi", "大学");
    if (!sessionStorage.getItem("お試し:archery-score-storage"))
      sessionStorage.setItem(
        "お試し:archery-score-storage",
        JSON.stringify({ state: { archers: 盤面, shotsPerRound: 8, viewScale: 倍, 表示の大きさを決めた: true }, version: 0 })
      );
  },
  { 盤面, 倍 }
);
const p = await c.newPage();
await p.goto("http://127.0.0.1:8091/");
await p.getByText("スキップ", { exact: true }).click({ timeout: 60000 });
// お試しの帯は写さない（ふだんのアプリには無い）
await p.addStyleTag({ content: '[data-testid="お試しの帯"]{display:none!important}' });
await p.waitForTimeout(800);
// A の総計が画面の左寄り、その左に「Bチーム」が来るところまで送る（計・総計・チーム名が一度に見える）
const 位置 = Number(process.argv[4] || 0.42);
await p.evaluate((位置) => {
  const 流し = [...document.querySelectorAll("div")].filter((d) => getComputedStyle(d).overflowX === "auto" && d.scrollWidth > d.clientWidth + 10);
  const 総計たち = [...document.querySelectorAll("div")].filter((d) => d.children.length === 0 && d.textContent.trim() === "総計");
  const A = 総計たち.sort((x, y) => y.getBoundingClientRect().left - x.getBoundingClientRect().left)[0];
  const ずらす = A.getBoundingClientRect().left - innerWidth * 位置;
  流し.forEach((d) => (d.scrollLeft += ずらす));
}, 位置);
await p.waitForTimeout(400);
await p.screenshot({ path: 出 });
console.log("撮った", 出);
await b.close();
