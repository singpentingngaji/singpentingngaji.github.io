# Halaman Sing Penting Ngaji

Tayang di https://singpentingngaji.github.io

- `situs/`: halaman, gambar, dan daftar video. Produk, harga, dan kutipan diubah di `situs/index.html`, bagian bertanda DATA.
- `skrip/perbarui.mjs`: mengambil daftar video publik dari YouTube. Short dilewati.
- `.github/workflows/perbarui.yml`: menjalankan skrip tiap 3 jam dan sekitar 18.47 WIB, lalu menayangkan halaman.

Ingin langsung diperbarui: tab Actions, pilih "Perbarui dan tayangkan halaman", lalu Run workflow.
