# Requirements Document — Cek Anggota Online

Status: v3 — security hardening and server-side proxy
Tanggal: 24 Oktober 2026  
Bahasa antarmuka: Indonesia

## 1. Ringkasan

Aplikasi web sederhana untuk memeriksa apakah seseorang tercatat sebagai anggota. Pengunjung dapat melakukan pengecekan menggunakan nama, ID anggota, atau kombinasi keduanya sesuai konfigurasi organisasi. Jika ditemukan, aplikasi menampilkan nama dan status `TERDAFTAR`. Data awal berasal dari Excel milik pemilik aplikasi dan dikelola melalui akun Google Drive pribadi.

Website dipublikasikan melalui ChatGPT Sites. Source frontend tetap berupa HTML/CSS/JavaScript sederhana di `web/`, lalu dibungkus Worker ringan saat build agar endpoint sumber dan kontrol keamanan tidak berada di browser. Artefak deploy dihasilkan ke `dist/`.

## 2. Tujuan

- Pengunjung dapat mengecek status anggota melalui nama atau ID anggota dari HP maupun PC dalam kurang dari satu menit.
- Pemilik dapat menambah, mengubah, atau menonaktifkan anggota tanpa membangun ulang frontend.
- Perubahan pada Google Sheet tersedia untuk pencarian sesegera mungkin.
- File Excel yang dipertahankan sebagai sumber dapat disinkronkan otomatis secara berkala.
- Database lengkap dan kredensial Google tidak pernah dibundel ke browser.

## 3. Pengguna

### Pengunjung

Masyarakat atau calon anggota yang hanya perlu mengecek satu nama tanpa login.

### Admin/pemilik

Pemilik akun Google pribadi yang mengelola data melalui Google Drive/Google Sheets dan dapat melihat log eksekusi Apps Script.

## 4. User stories dan acceptance criteria

### US-01 — Mencari anggota

Sebagai pengunjung, saya ingin memasukkan nama atau ID anggota agar mengetahui apakah data tersebut terdaftar.

1. THE SYSTEM SHALL mendukung empat kebijakan lookup: `NAME_ONLY`, `ID_ONLY`, `NAME_OR_ID`, dan `NAME_AND_ID`.
2. WHEN kebijakan `NAME_OR_ID` aktif, THE SYSTEM SHALL menampilkan pilihan `Nama lengkap` dan `ID anggota` pada viewport pertama.
3. WHEN metode nama dipilih, THE SYSTEM SHALL menampilkan input nama dan tombol `Cek status`.
4. WHEN metode ID dipilih, THE SYSTEM SHALL menampilkan input ID anggota dan tombol `Cek status`.
5. WHEN kebijakan `NAME_AND_ID` aktif, THE SYSTEM SHALL menampilkan kedua input dan mewajibkan keduanya cocok pada baris anggota yang sama.
6. WHEN nama kosong atau kurang dari 3 karakter setelah trim, THE SYSTEM SHALL menolak pencarian dan menampilkan petunjuk inline.
7. WHEN ID kosong atau tidak sesuai format yang dikonfigurasi, THE SYSTEM SHALL menolak pencarian dan menampilkan petunjuk inline.
8. WHEN pengguna mengirim input valid, THE SYSTEM SHALL menampilkan status loading dan mencegah submit ganda.
9. WHEN input cocok secara exact-match setelah normalisasi, THE SYSTEM SHALL menampilkan nama resmi dari sumber dan label `TERDAFTAR`.
10. WHEN input tidak cocok, THE SYSTEM SHALL menampilkan `Data tidak ditemukan` tanpa mengungkapkan field mana yang salah.
11. WHEN backend gagal atau koneksi terputus, THE SYSTEM SHALL menampilkan error ramah pengguna dan aksi `Coba lagi`.
12. THE SYSTEM SHALL mendukung submit melalui tombol dan tombol Enter.

### US-02 — Normalisasi nama

Sebagai pengunjung, saya ingin variasi kapitalisasi dan spasi tidak membuat hasil keliru.

1. THE SYSTEM SHALL menghapus spasi awal/akhir dan merapikan spasi ganda.
2. THE SYSTEM SHALL membandingkan nama tanpa membedakan huruf besar/kecil.
3. THE SYSTEM SHALL mempertahankan ejaan dan kapitalisasi resmi ketika menampilkan hasil.
4. THE SYSTEM SHALL menggunakan pencocokan exact-match, bukan pencarian substring atau daftar saran.
5. THE SYSTEM SHALL mempertahankan huruf, tanda hubung, apostrof, dan karakter nama Unicode yang sah.

### US-02A — Validasi ID anggota

Sebagai pengunjung, saya ingin memakai ID anggota agar hasil lebih presisi dan nama kembar tidak membingungkan.

1. THE SYSTEM SHALL memperlakukan ID sebagai string, sehingga angka nol di depan tidak hilang.
2. THE SYSTEM SHALL merapikan spasi awal/akhir dan membandingkan ID tanpa membedakan kapitalisasi huruf.
3. THE SYSTEM SHALL mendukung pola ID yang dapat dikonfigurasi, misalnya `AGT-000123`.
4. THE SYSTEM SHALL menggunakan exact-match dan tidak menyediakan autocomplete atau kecocokan sebagian ID.
5. THE SYSTEM SHALL NOT menampilkan ID anggota lengkap dalam hasil kecuali organisasi menyetujuinya; default-nya disamarkan, misalnya `AGT-•••123`.
6. WHEN nama anggota duplikat, pencarian berdasarkan ID atau `NAME_AND_ID` SHALL tetap menghasilkan maksimal satu anggota.

### US-03 — Mengelola data

Sebagai admin, saya ingin menambah atau mengedit data dari akun Google pribadi.

1. WHEN admin menambah atau mengubah baris di Google Sheet utama, THE SYSTEM SHALL menggunakan nilai terbaru pada pencarian berikutnya tanpa redeploy frontend.
2. WHEN `status` bukan `AKTIF`, THE SYSTEM SHALL memperlakukan entri sebagai tidak terdaftar untuk publik.
3. WHEN ada nama normalisasi duplikat, THE SYSTEM SHALL menandainya pada sheet/log validasi; pencarian `NAME_ONLY` tidak boleh menghasilkan respons ambigu dan SHOULD meminta pengguna memakai ID anggota.
4. THE SYSTEM SHALL menggunakan kolom minimum `id_anggota`, `nama`, `status`, dan `updated_at`.
5. THE SYSTEM SHALL mengabaikan baris kosong dan tidak mengekspos kolom admin/catatan internal.

### US-04 — Sinkronisasi Excel dari Drive

Sebagai admin yang masih memakai Excel, saya ingin perubahan file sumber tersalin otomatis ke tabel pencarian.

1. WHEN file `.xlsx` sumber berubah, THE SYSTEM SHALL mendeteksinya melalui waktu modifikasi atau checksum.
2. WHEN perubahan terdeteksi, THE SYSTEM SHALL mengimpor data ke sheet staging terlebih dahulu.
3. WHEN struktur dan data staging valid, THE SYSTEM SHALL mengganti data aktif secara atomik/logis.
4. WHEN impor gagal, THE SYSTEM SHALL mempertahankan data aktif terakhir yang valid.
5. THE SYSTEM SHALL mencatat waktu, hasil, jumlah baris, dan pesan error sinkronisasi.
6. Sinkronisasi terjadwal SHOULD berjalan setiap 5–15 menit; frekuensi final mengikuti kebutuhan dan kuota akun Google.

### US-05 — Privasi dan keamanan

Sebagai pemilik dan anggota, saya ingin data tidak terbuka sebagai daftar publik.

1. THE SYSTEM SHALL hanya menerima metode lookup yang diizinkan beserta nilai nama/ID yang relevan, lalu hanya mengembalikan `found`, `displayName`, `maskedMemberId`, `status`, serta metadata respons non-sensitif.
2. THE SYSTEM SHALL NOT menyediakan endpoint untuk mengambil seluruh daftar anggota.
3. THE SYSTEM SHALL NOT menyimpan credential, OAuth token, Sheet ID privat, atau isi database di `dist/`.
4. THE SYSTEM SHALL NOT menampilkan nomor telepon, alamat, email, NIK, tanggal lahir, atau catatan internal.
5. THE SYSTEM SHALL menambahkan pembatasan panjang input, validasi tipe, throttling pada UI, dan cache singkat bila sesuai.
6. Log SHALL NOT merekam nama lengkap mentah; gunakan nilai tersamarkan atau hash bila metrik pencarian diperlukan.
7. Production SHOULD menggunakan `ID_ONLY` atau `NAME_AND_ID` bila status keanggotaan dianggap data sensitif atau risiko enumerasi nama tinggi.
8. THE SYSTEM SHALL mengirim pencarian browser hanya ke endpoint same-origin `/api/member`; URL Google Apps Script SHALL disimpan sebagai environment secret hosting dan SHALL NOT hadir di HTML, JavaScript browser, source map, atau repository.
9. THE SYSTEM SHALL memvalidasi metode, tipe, panjang, dan karakter kontrol pada proxy sebelum menghubungi upstream.
10. THE SYSTEM SHALL menerapkan timeout upstream, respons error generik, `Cache-Control: no-store` untuk hasil lookup, dan allowlist field respons publik.
11. THE SYSTEM SHALL menolak request browser cross-site berdasarkan `Origin`/Fetch Metadata bila header tersedia dan SHALL menerapkan rate limit defensif pada endpoint publik.
12. THE SYSTEM SHALL mengirim Content Security Policy yang membatasi resource dan koneksi ke same-origin, serta header HSTS, anti-clickjacking, MIME sniffing, referrer, dan permissions policy.
13. THE SYSTEM SHALL NOT menerbitkan source map production.
14. THE SYSTEM SHALL NOT menganggap pemblokiran klik kanan, shortcut keyboard, atau DevTools sebagai kontrol keamanan karena dapat dilewati dan merusak aksesibilitas.
15. THE SYSTEM SHALL menganggap HTML/CSS/JavaScript yang dikirim ke browser sebagai materi publik; perlindungan source code dilakukan melalui minimisasi data/logika sensitif, lisensi/hak cipta, dan penyimpanan rahasia di server.

### US-06 — Responsif dan aksesibel

1. THE SYSTEM SHALL berfungsi pada lebar viewport 320 px hingga desktop modern.
2. THE SYSTEM SHALL memiliki target sentuh minimum 44 × 44 px.
3. THE SYSTEM SHALL memiliki label form, focus state, pesan error yang terhubung ke input, dan status dinamis melalui `aria-live`.
4. THE SYSTEM SHALL memenuhi WCAG 2.2 AA untuk kontras teks dan kontrol utama.
5. THE SYSTEM SHALL tetap dapat digunakan dengan keyboard dan tanpa animasi.
6. THE SYSTEM SHALL memakai sistem visual high-contrast dengan dominasi hitam, putih, abu terang, dan merah sebagai warna aksi.
7. THE SYSTEM SHALL menjaga form lookup sebagai aksi paling dominan pada viewport pertama di desktop maupun mobile.
8. THE SYSTEM SHALL NOT menyalin logo, font proprietary, aset, copy, ilustrasi, komposisi hero, atau trade dress CrowdStrike secara persis.
9. THE SYSTEM SHALL NOT menambahkan mega-menu, carousel hero, pricing card, atau elemen enterprise lain yang tidak membantu pengecekan anggota.
10. Animasi SHALL bersifat singkat dan fungsional, serta dinonaktifkan ketika pengguna memilih `prefers-reduced-motion`.

### US-07 — Demo dan deployment

1. THE SYSTEM SHALL mempertahankan source frontend sederhana di `web/` dan menghasilkan Worker ESM production ke `dist/server/index.js`.
2. THE SYSTEM SHALL memiliki `.openai/hosting.json` untuk Worker hosting tanpa deklarasi static directory.
3. Demo SHALL menggunakan data dummy yang jelas ditandai dan tidak menggunakan data anggota asli sebelum koneksi Google selesai.
4. WHEN environment secret upstream belum dikonfigurasi, THE SYSTEM SHALL mengembalikan pesan layanan belum dikonfigurasi tanpa membocorkan detail internal.
5. THE SYSTEM SHALL memisahkan environment secret upstream dari konfigurasi browser; lookup policy tetap dapat diubah tanpa redesign.

## 5. Bentuk data minimum

Nama sheet aktif: `Anggota`

| Kolom | Wajib | Contoh | Aturan |
|---|---|---|---|
| `id_anggota` | Ya | `AGT-000123` | Unik; tidak ditampilkan pada mode pencarian nama saja |
| `nama` | Ya | `Siti Rahmawati` | Nama resmi yang boleh ditampilkan |
| `status` | Ya | `AKTIF` | Hanya `AKTIF` dianggap terdaftar |
| `updated_at` | Ya | `2026-10-24T09:30:00+08:00` | ISO 8601 |
| `catatan_internal` | Tidak | `Verifikasi ulang` | Tidak pernah dikirim ke publik |

Sheet tambahan:

- `Import_Staging`: hasil impor sementara dari Excel.
- `Sync_Log`: waktu, sumber, jumlah baris, status, dan pesan sinkronisasi.

## 6. Respons API konseptual

Berhasil ditemukan menggunakan ID:

```json
{
  "ok": true,
  "found": true,
  "displayName": "Siti Rahmawati",
  "maskedMemberId": "AGT-•••123",
  "status": "TERDAFTAR"
}
```

Tidak ditemukan:

```json
{
  "ok": true,
  "found": false,
  "status": "TIDAK_DITEMUKAN"
}
```

Request konseptual:

```text
GET /exec?method=name&name=Siti%20Rahmawati
GET /exec?method=id&memberId=AGT-000123
GET /exec?method=name_and_id&name=Siti%20Rahmawati&memberId=AGT-000123
```

Backend hanya menerima metode yang diizinkan oleh `LOOKUP_POLICY`. Respons tidak boleh mengandung kecocokan parsial, ID lengkap secara default, baris lain, atau data internal.

## 7. Non-goals MVP

- Login atau dashboard admin di website publik.
- Edit data langsung dari website publik.
- Pencarian fuzzy, autocomplete, atau menampilkan daftar nama/ID.
- Pembayaran, notifikasi WhatsApp/email, kartu anggota, dan QR code.
- Penyimpanan database di frontend atau localStorage.
- Jaminan sinkronisasi real-time untuk file Excel; target MVP bersifat near-real-time.

## 8. Metrik penerimaan

- Hasil exact-match normal: target p95 ≤ 2,5 detik pada koneksi seluler wajar.
- Tidak ada endpoint upstream, secret, atau data anggota asli di source map, JavaScript, atau HTML; Network response hanya boleh memuat satu hasil cocok.
- Skenario ditemukan, tidak ditemukan, input salah, offline, timeout, dan backend error lulus uji.
- Perubahan satu baris Google Sheet terlihat pada pencarian berikutnya.
- Kegagalan impor Excel tidak merusak data aktif terakhir.

## 9. Keputusan yang perlu dikonfirmasi sebelum production

- Nama organisasi, logo, warna merek, dan domain final.
- Lookup policy production: `NAME_ONLY`, `ID_ONLY`, `NAME_OR_ID`, atau `NAME_AND_ID`.
- Pola ID anggota dan apakah ID perlu ditampilkan tersamarkan pada hasil.
- Apakah Google Sheet menjadi master, atau `.xlsx` harus tetap menjadi master.
- Frekuensi sinkronisasi Excel dan perkiraan jumlah anggota/pencarian harian.
- Pesan resmi untuk status tidak ditemukan dan kanal kontak bantuan.
