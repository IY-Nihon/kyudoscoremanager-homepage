# 古い Netlify の住所を新しいホームページへ送る版（2026-12-07）

kyudoscoremanagehomepage.netlify.app を開いた人を、すべて https://kyudo-note.pages.dev/ の同じ住所へ 301 で送る。
このフォルダー（_redirects だけ）を Netlify に出すと、前の版にあった画面写真（/未整理/…）も消える。
出したあと、`/未整理/debug_member_id_unmasked.png` が転送になり、新しい住所で 404 になることを確かめる。
