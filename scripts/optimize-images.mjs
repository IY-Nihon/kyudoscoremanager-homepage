/**
 * assets/ の画像を webp・avif にする（npm run build の始めに走る）。
 *
 * 元の画像も作り方も変わっていなければ作り直さない（2027-01-01）。前は毎回 29 枚を全部作り直していて、
 * 字を 1 つ直しただけでも GitHub の検査に 5〜8 分かかっていた。
 * 作ったときの元の画像の印は scripts/optimized-moto.json に残す（作り直したら、画像と一緒にコミットする）。
 *
 *   node scripts/optimize-images.mjs          … 変わった画像だけ
 *   node scripts/optimize-images.mjs --zenbu  … 全部作り直す
 */
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import crypto from 'node:crypto';
import sharp from 'sharp';

const ここ = path.dirname(url.fileURLToPath(import.meta.url));
const 元の場所 = path.join(ここ, '..', 'assets');
const 出す場所 = path.join(元の場所, 'optimized');
const 印の場所 = path.join(ここ, 'optimized-moto.json');

const 作り方 = {
  webp: { quality: 80, effort: 6 },
  avif: { quality: 50, effort: 9 },
};

const 全部 = process.argv.includes('--zenbu');
const 前の印 = fs.existsSync(印の場所) ? JSON.parse(fs.readFileSync(印の場所, 'utf8')) : {};
const 新しい印 = {};

fs.mkdirSync(出す場所, { recursive: true });
// 写真（.jpg）も同じく webp・avif にする（2026-12-06。写真の読み取りの見本の板）。
// ogp.jpg は SNS に渡すだけの古い画像なので、作らない
const 画像たち = fs
  .readdirSync(元の場所)
  .filter((名) => /\.(png|jpe?g)$/i.test(名) && 名 !== 'ogp.jpg')
  .sort();

let 作った数 = 0;
let 失敗 = 0;
for (const 名 of 画像たち) {
  const 元 = path.join(元の場所, 名);
  const 中身 = fs.readFileSync(元);
  const 印 = crypto.createHash('sha256').update(中身).update(JSON.stringify(作り方)).digest('hex').slice(0, 16);
  const 出す先 = (形) => path.join(出す場所, `${path.parse(名).name}.${形}`);
  新しい印[名] = 印;
  if (!全部 && 前の印[名] === 印 && Object.keys(作り方).every((形) => fs.existsSync(出す先(形)))) continue;
  try {
    for (const [形, 決め] of Object.entries(作り方)) await sharp(中身).toFormat(形, 決め).toFile(出す先(形));
    作った数++;
    console.log(`  ${名} を作り直した`);
  } catch (誤り) {
    // 前は知らせるだけで先へ進み、古い画像のまま組み立てが通っていた
    console.error(`  ✗ ${名}：${誤り.message}`);
    delete 新しい印[名];
    失敗++;
  }
}

const 出す字 = JSON.stringify(新しい印, null, 2) + '\n';
const 今の字 = fs.existsSync(印の場所) ? fs.readFileSync(印の場所, 'utf8').replace(/\r\n/g, '\n') : '';
if (出す字 !== 今の字) fs.writeFileSync(印の場所, 出す字);
console.log(`画像 ${画像たち.length} 枚：作り直した ${作った数}・そのまま ${画像たち.length - 作った数 - 失敗}・失敗 ${失敗}`);
if (失敗) process.exit(1);
