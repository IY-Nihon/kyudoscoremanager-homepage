/**
 * ページの一覧（2026-12-06）。ビルド（vite.config.js）・仕上げ（after-build.mjs）・検査（test-site.mjs・check-build.mjs）で同じものを使う。
 * ページを足すときは、ここと assets/sitemap.xml に足す。
 */

/** 読み物（検索から来る人向けの説明のページ） */
export const 読み物たち = ['guide/hit-rate.html'];

/** 全部のページ（ファイルの道） */
export const ページたち = ['index.html', 'privacy.html', 'terms.html', '404.html', ...読み物たち];

/**
 * ページのファイル → 住所。拡張子なし（Cloudflare Pages は /privacy.html を /privacy へ 308 で送る。
 * canonical・sitemap・Service Worker の控えの一覧・ページの中のリンクは、送られない住所で書く）
 */
export const 住所 = (ページ) => (ページ === 'index.html' ? '/' : '/' + ページ.replace(/\.html$/, ''));
