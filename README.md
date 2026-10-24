# Cek Anggota Online

Implementasi aplikasi pengecekan status anggota melalui nama, ID anggota, atau kombinasi keduanya. Website dipublikasikan sebagai ChatGPT Site publik dengan Worker proxy menuju backend Google Apps Script milik pemilik.

Production: <https://agt.app.yogiarifwidodo.my.id>

## Dokumen utama

- [Requirements](.kiro/specs/cek-data-anggota/requirements.md)
- [Design](.kiro/specs/cek-data-anggota/design.md)
- [Implementation tasks](.kiro/specs/cek-data-anggota/tasks.md)
- [Panduan Google Drive dan Excel](docs/google-drive-excel-sync.md)

## Keputusan arsitektur singkat

- Source frontend sederhana berada di `web/`; build menghasilkan Worker ESM di `dist/server/index.js`.
- Data anggota dan URL Apps Script tidak dimasukkan ke asset browser.
- Google Sheet menjadi sumber data utama yang paling sederhana untuk diedit.
- Google Apps Script membaca Sheet dan hanya mengembalikan hasil pencarian exact-match.
- Browser hanya memanggil `/api/member`; Worker menerapkan validasi, rate limit defensif, timeout, output allowlist, dan security headers.
- Metode pencarian dapat dikonfigurasi sebagai `nama`, `ID anggota`, atau `nama + ID`; mode production yang disarankan adalah ID atau kombinasi keduanya.
- File Excel lama dapat diimpor sekali, atau dipertahankan sebagai sumber dengan sinkronisasi terjadwal.
- Demo pertama dipublikasikan sebagai ChatGPT Site dengan data dummy; akun Google pribadi disambungkan setelah pemilik melakukan deployment Apps Script.

## Menjalankan lokal

```bash
npm run build
npm test
npm run check:artifact
```

`npm run serve` membutuhkan Wrangler untuk preview Worker lokal dan environment `GOOGLE_APPS_SCRIPT_URL` bila ingin menguji backend asli.

## Menghubungkan data asli

1. Upload [template Excel siap pakai](template/template-data-anggota.xlsx) ke Google Drive dan konversi menjadi Google Sheets.
2. Salin `apps-script/Code.gs` ke Apps Script yang dibuka dari spreadsheet tersebut.
3. Jalankan `setupProject()` satu kali; timestamp, dropdown, tab internal, dan Script Properties disiapkan otomatis.
4. Deploy Web App dan uji URL `/exec` dari incognito.
5. Simpan URL `/exec` sebagai environment secret hosting `GOOGLE_APPS_SCRIPT_URL`; jangan masukkan ke `web/config.js`.
6. Jalankan test dan deploy ulang Site.

Jangan memasukkan data anggota asli, credential, atau token ke repository.

Status: **frontend, Worker proxy, Apps Script, custom domain, dan koneksi production telah aktif**.
