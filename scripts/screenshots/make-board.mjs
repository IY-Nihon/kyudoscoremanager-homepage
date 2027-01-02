/**
 * 「写真から読み取り」の図の板（assets/board_photo.jpg）を、きれいに描き直して作る（12/7 本人「板の手書きが汚い。きれいなのを作成して」）。
 *
 * 元は app/docs/ocr-samples/PXL_20260906_081921509.jpg の左の板の上の部分（9/6 の記録。名前は写っていない）。
 * 印・数字・並びは元の板と同じにし、線と字だけを整える。図の小さい電話の動画は元の写真を読んでいるので、中身がそろう。
 *
 * 印の並び（app の hakari/zenbu-1009.mjs と同じ決まり）：1 つのマスに印が 2 つ（1 立＝4 射）。列は下から書く（いちばん下が 1〜2 射目）。
 * 印 1 つで 2 射：◎＝○○・＼の入った○＝○×・／の入った○＝×○・×＝××。
 * 写すのは上の 4 段（17〜20・13〜16・9〜12・5〜8 射目）。数字（的中・小計）も元の板のまま。
 * 射手の○×は app の scripts/ocr-cells/kiroku.mjs（この板の正しい記録）から作る。板の的中数・小計と合うことを確かめてから描く。
 *
 * 走らせ方（このホームページの folder で）：node scripts/screenshots/make-board.mjs → npm run build
 * 字は Google Fonts の Klee One（読めなければ止める）
 */
import path from "node:path";
import url from "node:url";
import { 射手たち, 中り, 的中を確かめる, 印の形, 印を描く手, 字, 写真にする } from "./ban.mjs";

const ここ = path.dirname(url.fileURLToPath(import.meta.url));
const 出 = path.join(ここ, "..", "..", "assets", "board_photo.jpg");
const 自校 = 射手たち.slice(0, 8);

// 元の板に書いてある数（上の段から）。描く前に記録と合うかを確かめる
const 的中 = [12, 15, 15, 16, 14, 11, 13, 11];
// いちばん上の「38」は元の板の書き違い（通算は 14+11+13+10+10＝58）。正しい数で描く
const 小計A = [["58", "10"], ["48", "10"], ["38", "13"], ["25", "11"]];
const 小計B = [["49", "9"], ["40", "13"], ["27", "8"], ["19", "11"]];
const 合計 = [["107", "19"], ["88", "23"], ["65", "21"], ["44", "22"]];
const 段 = [[16, 20], [12, 16], [8, 12], [4, 8]];
的中を確かめる(自校, 的中);
段.forEach(([a, b], 行) => {
  const 前 = 自校.slice(0, 4).reduce((s, 人) => s + 中り(人, a, b), 0);
  const 後 = 自校.slice(4, 8).reduce((s, 人) => s + 中り(人, a, b), 0);
  if (String(前) !== 小計A[行][1] || String(後) !== 小計B[行][1] || String(前 + 後) !== 合計[行][1])
    throw new Error(`小計が合わない：${行 + 1} 段目`);
});

// 並び（幅 1200・高さ 493）。左の名前の欄は空のまま（12/7 本人「大大大はいらない」）。
// 小計・合計の欄は、斜めの線と数字が重ならない幅にする（12/7 本人「数字が重なってるものがある」）
const 射手の幅 = 82;
const 射手の列 = (始め) => [0, 1, 2, 3].map((i) => [始め + i * 射手の幅, 始め + (i + 1) * 射手の幅]);
const 前 = 射手の列(70);
const A = [前[3][1], 前[3][1] + 112];
const 後 = 射手の列(A[1]);
const B = [後[3][1], 後[3][1] + 112];
const C = [B[1], B[1] + 112];
const 列 = { 名: [0, 70], 射手: [...前, ...後], A, B, C, 端: [C[1], 1166] };
const 上 = 30;
const 見出し下 = 92;
const 段の高さ = 100;
const 線 = "#9ea4ab";
const 墨 = "#25282c";

const 印を描く = 印を描く手({ 丸: 17, 中: 6.5, 腕: 15 });

let 印たち = "";
自校.forEach((人, i) => {
  const [x0, x1] = 列.射手[i];
  const cx = (x0 + x1) / 2;
  段.forEach(([a], 行) => {
    const y0 = 見出し下 + 行 * 段の高さ;
    // マスの下の印が早い 2 射（下から書く）
    const 下 = 印の形(人.印[a], 人.印[a + 1]);
    const 上の印 = 印の形(人.印[a + 2], 人.印[a + 3]);
    印たち += 印を描く(上の印, cx, y0 + 30) + 印を描く(下, cx, y0 + 72);
  });
});

let 字たち = "";
列.射手.forEach(([x0, x1], i) => (字たち += 字((x0 + x1) / 2, 上 + 47, String(的中[i]), 38)));
for (let 行 = 0; 行 < 4; 行++) {
  const y0 = 見出し下 + 行 * 段の高さ;
  for (const [枠, 数] of [[列.A, 小計A[行]], [列.B, 小計B[行]], [列.C, 合計[行]]]) {
    const [x0, x1] = 枠;
    字たち += `<line class="細" x1="${x0 + 30}" y1="${y0 + 段の高さ - 8}" x2="${x1 - 30}" y2="${y0 + 8}" />`;
    字たち += 字(x0 + 10, y0 + 38, 数[0], 28, "start") + 字(x1 - 10, y0 + 88, 数[1], 28, "end");
  }
}

let 罫 = "";
const 縦 = [列.名[1], ...列.射手.map((c) => c[1]), 列.A[1], 列.B[1], 列.C[1]];
縦.forEach((x) => (罫 += `<line x1="${x}" y1="${上}" x2="${x}" y2="493" />`));
for (let 行 = 0; 行 <= 4; 行++) {
  const y = 見出し下 + 行 * 段の高さ;
  罫 += `<line x1="0" y1="${y}" x2="${列.端[1]}" y2="${y}" />`;
}
// 前の 4 人と後の 4 人の境（小計の両側）は少し太く
const 太 = [列.射手[3][1], 列.A[1], 列.射手[7][1]].map((x) => `<line class="太" x1="${x}" y1="${上}" x2="${x}" y2="493" />`).join("");

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="493" viewBox="0 0 1200 493">
<defs>
  <linearGradient id="地" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbfbf9"/><stop offset="1" stop-color="#eeefec"/></linearGradient>
  <linearGradient id="枠" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9dcdf"/><stop offset="1" stop-color="#b9bdc2"/></linearGradient>
</defs>
<rect width="1200" height="493" fill="url(#地)"/>
<rect x="0" y="0" width="1200" height="14" fill="url(#枠)"/>
<rect x="1172" y="0" width="28" height="493" fill="url(#枠)"/>
<line x1="0" y1="${上}" x2="${列.端[1]}" y2="${上}" stroke="${墨}" stroke-width="5"/>
<line x1="${列.端[1]}" y1="${上}" x2="${列.端[1]}" y2="493" stroke="${墨}" stroke-width="5"/>
<g stroke="${線}" stroke-width="2.2" fill="none">${罫}</g>
<g stroke="${線}" stroke-width="3.4" fill="none">${太}</g>
<g stroke="${墨}" stroke-width="4.2" stroke-linecap="round" fill="none">${印たち}</g>
<g font-family="'Klee One'" font-weight="600" fill="${墨}" stroke="none">${字たち.replace(/<line class="細"([^>]*)\/>/g, "")}</g>
<g stroke="${墨}" stroke-width="2.6" stroke-linecap="round">${(字たち.match(/<line class="細"[^>]*\/>/g) || []).join("")}</g>
</svg>`;

await 写真にする(svg, { 幅: 1200, 高さ: 493, 倍: 2, 使う字: "0123456789", 出 });
