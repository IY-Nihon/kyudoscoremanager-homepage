/**
 * shoot-videos.mjs で撮った絵（scripts/screenshots/.video-raw/<名>/*.jpg）を、ホームページの動画にまとめる。
 *
 *   node scripts/screenshots/make-videos.mjs [名 ...]
 *
 * 出すもの（assets/video/。publicDir なので /video/<名>.mp4 で届く）:
 *   <名>.mp4  … 幅 600（図の電話は幅 262px。3 倍の画面でもにじまない）・H.264・音なし・頭から流せる形（faststart）
 *   <名>.webp … 止まっているときの絵（最後の絵）。動きを減らす設定の人と、流れ始める前に見える
 *
 * 絵は画面が変わったときだけ届くので、届いた時刻の差をそのまま 1 枚の長さにする（アプリの scripts/usage-videos.mjs と同じ）。
 */
import fs from "node:fs";
import path from "node:path";
import url from "node:url";
import { execFileSync } from "node:child_process";
import sharp from "sharp";

const ここ = path.dirname(url.fileURLToPath(import.meta.url));
const 元 = process.env.VIDEO_RAW || path.join(ここ, ".video-raw");
const 先 = path.join(ここ, "..", "..", "assets", "video");
const 幅 = 600;
// 早送り（押す間の待ちを詰める。撮るときの連写で、押すのが実際より少し遅くなる）
const 速さ = { video_kiroku: 1.25 };

fs.mkdirSync(先, { recursive: true });
const 名たち = process.argv.slice(2).length
  ? process.argv.slice(2)
  : fs.readdirSync(元).filter((名) => fs.statSync(path.join(元, 名)).isDirectory());

for (const 名 of 名たち) {
  const 絵 = fs
    .readdirSync(path.join(元, 名))
    .filter((f) => f.endsWith(".jpg"))
    .sort();
  if (絵.length === 0) continue;
  const 時 = 絵.map((f) => Number(f.split("_")[1].replace(".jpg", "")));
  const 長さたち = 絵.map((f, 番) => (番 + 1 < 絵.length ? Math.max(0.02, 時[番 + 1] - 時[番]) : 0.5));
  // 待ちの間（shoot-videos.mjs の tsumeru.json：{ から, まで, 長さ }）を、その長さに縮める
  const 詰める台帳 = path.join(元, 名, "tsumeru.json");
  // 1 枚が待ちの間をまたぐことがある（端末が読んでいる間は連写が詰まる）ので、重なった分だけを縮める
  for (const { から, まで, 長さ } of fs.existsSync(詰める台帳) ? JSON.parse(fs.readFileSync(詰める台帳, "utf8")) : []) {
    const 重なり = 時.map((t, 番) => Math.max(0, Math.min(t + 長さたち[番], まで) - Math.max(t, から)));
    const 合計 = 重なり.reduce((s, x) => s + x, 0);
    if (合計 > 長さ) 長さたち.forEach((d, 番) => (長さたち[番] = Math.max(0.02, d - 重なり[番] * (1 - 長さ / 合計))));
  }
  let 書き = "ffconcat version 1.0\n";
  絵.forEach((f, 番) => {
    書き += `file '${path.resolve(元, 名, f).replace(/\\/g, "/")}'\nduration ${長さたち[番].toFixed(3)}\n`;
  });
  // 最後の絵は duration が効かないので、もう一度並べる
  書き += `file '${path.resolve(元, 名, 絵.at(-1)).replace(/\\/g, "/")}'\n`;
  const 台帳 = path.join(元, 名, "list.txt");
  fs.writeFileSync(台帳, 書き);
  const 出 = path.join(先, `${名}.mp4`);
  execFileSync(
    "ffmpeg",
    [
      "-y", "-loglevel", "error",
      "-safe", "0", "-f", "concat", "-i", 台帳,
      "-vf", `setpts=PTS/${速さ[名] || 1},scale=${幅}:-2:flags=lanczos,fps=30`,
      "-c:v", "libx264", "-preset", "slow", "-tune", "animation", "-crf", "24",
      "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an",
      出,
    ],
    { stdio: "inherit" },
  );
  await sharp(path.join(元, 名, 絵.at(-1)))
    .resize(幅)
    .webp({ quality: 82 })
    .toFile(path.join(先, `${名}.webp`));
  const 秒 = 長さたち.reduce((s, x) => s + x, 0) / (速さ[名] || 1);
  console.log(
    `${名}: ${秒.toFixed(1)} 秒・mp4 ${Math.round(fs.statSync(出).size / 1024)}KB・絵 ${Math.round(fs.statSync(path.join(先, `${名}.webp`)).size / 1024)}KB`,
  );
}
