import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { ページたち } from './pages.mjs';

// このファイルの 1 つ上（homepage）を見る。置き場を移しても動くよう決め打ちしない（9/18 の整理で Downloads から移って落ちていた）
const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REQUIRED_FILES = [
  ...ページたち,
  'style.css',
  'script.js',
  'assets/site.webmanifest',
  'assets/sw.js',
  'assets/_headers',
  'assets/favicon.ico',
  'assets/sitemap.xml',
  'assets/robots.txt',
  'assets/og-image.png',
  'assets/icon-192.png',
  'assets/icon-512.png',
  'assets/qr_app.svg'
];

console.log('🔍 Running Comprehensive Site Integrity Test...\n');
let errors = 0;

// 1. 必須ファイル存在チェック
console.log('--- 1. Checking Required Files ---');
REQUIRED_FILES.forEach(file => {
  const fullPath = path.join(ROOT_DIR, file);
  if (!fs.existsSync(fullPath)) {
    console.error(`❌ Missing required file: ${file}`);
    errors++;
  } else {
    console.log(`✅ Found: ${file}`);
  }
});

// 2. HTML ファイル検証
const htmlFiles = ページたち;

htmlFiles.forEach(file => {
  console.log(`\n--- 2. Validating ${file} ---`);
  const content = fs.readFileSync(path.join(ROOT_DIR, file), 'utf8');

  // JSON-LD 構文チェック
  const jsonLdRegex = /<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/g;
  let jsonMatch;
  let jsonCount = 0;
  while ((jsonMatch = jsonLdRegex.exec(content)) !== null) {
    jsonCount++;
    try {
      JSON.parse(jsonMatch[1]);
      console.log(`  ✅ JSON-LD #${jsonCount} parsed successfully`);
    } catch (e) {
      console.error(`  ❌ Invalid JSON-LD in ${file}: ${e.message}`);
      errors++;
    }
  }

  // 内部リンク切れチェック
  const linkRegex = /<a\s+[^>]*?href=["']([^"']+)["'][^>]*?>/g;
  let linkMatch;
  while ((linkMatch = linkRegex.exec(content)) !== null) {
    const href = linkMatch[1];
    if (href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('http')) continue;
    // 住所は拡張子なしで書く（/privacy → privacy.html）。/ で始まらないものは、そのページの置き場から見る
    const 素 = href.split('#')[0].split('?')[0];
    const filePart = 素.startsWith('/') ? 素.replace(/^\//, '') : path.posix.join(path.posix.dirname(file), 素);
    if (filePart && filePart !== '' && filePart !== '.') {
      const 候補 = [filePart, filePart + '.html', path.posix.join(filePart, 'index.html'), path.posix.join('assets', filePart)];
      const targetPath = path.join(ROOT_DIR, filePart);
      if (!候補.some((c) => fs.existsSync(path.join(ROOT_DIR, c)))) {
        console.error(`  ❌ Broken link in ${file}: ${href} (target ${targetPath} not found)`);
        errors++;
      }
    }
  }
});

console.log('\n========================================');
if (errors === 0) {
  console.log('🎉 ALL INTEGRITY TESTS PASSED! (0 errors)');
  process.exit(0);
} else {
  console.error(`❌ FAILED with ${errors} errors.`);
  process.exit(1);
}
