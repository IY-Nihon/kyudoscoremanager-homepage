/**
 * ページの一覧（2026-12-06）。ビルド（vite.config.js）・仕上げ（after-build.mjs）・検査（test-site.mjs・check-build.mjs）で同じものを使う。
 * ページを足すときは、ここと assets/sitemap.xml に足す。
 * （読み物のページ guide/hit-rate は 12/6 に外した。検索がほとんど無く、本人「読み物はやめる」。
 * 使い方の guide は 12/29 に作った。本人「検索対策として作る」）
 */

/** 全部のページ（ファイルの道） */
export const ページたち = ['index.html', 'guide.html', 'privacy.html', 'terms.html', 'delete-account.html', '404.html'];

/**
 * ページのファイル → 住所。拡張子なし（Cloudflare Pages は /privacy.html を /privacy へ 308 で送る。
 * canonical・sitemap・Service Worker の控えの一覧・ページの中のリンクは、送られない住所で書く）
 */
export const 住所 = (ページ) => (ページ === 'index.html' ? '/' : '/' + ページ.replace(/\.html$/, ''));
