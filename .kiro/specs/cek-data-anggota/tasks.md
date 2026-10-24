# Implementation Plan — Cek Anggota Online

Status: UI redesign implemented; production data connection pending  
Depends on: `requirements.md`, `design.md`

Setiap task dianggap selesai hanya setelah acceptance check di bawahnya terpenuhi.

## Phase 0 — Konfirmasi data

- [ ] 0.1 Tentukan nama organisasi, copy final, kontak admin, warna/logo, dan domain.
- [ ] 0.2 Audit header Excel dan petakan ke `id_anggota`, `nama`, `status`, `updated_at`.
- [ ] 0.3 Putuskan Mode A (Google Sheet master, direkomendasikan) atau Mode B (Excel master).
- [ ] 0.4 Pilih lookup policy production: `NAME_ONLY`, `ID_ONLY`, `NAME_OR_ID`, atau `NAME_AND_ID`.
- [ ] 0.5 Tentukan format/pola ID, contoh aman, dan aturan masking hasil.
- [ ] 0.6 Catat jumlah baris, estimasi pencarian/hari, dan frekuensi perubahan.

Acceptance: contoh data anonim dan keputusan mode sumber tersedia; tidak ada data asli masuk repository.

## Phase 1 — Spreadsheet dan Apps Script

- [ ] 1.1 Buat Google Sheet dengan tab `Anggota`, `Import_Staging`, dan `Sync_Log`.
- [ ] 1.2 Tambahkan validasi status dan conditional formatting untuk duplikat.
- [ ] 1.3 Buat project Apps Script dan Script Properties.
- [ ] 1.4 Implementasikan normalisasi nama dan ID yang identik dengan kontrak.
- [ ] 1.5 Implementasikan endpoint lookup exact-match read-only untuk nama, ID, dan kombinasi.
- [ ] 1.6 Terapkan `LOOKUP_POLICY`, penanganan nama duplikat, dan masking ID.
- [ ] 1.7 Tambahkan response schema, input limit, cache singkat, dan error handling.
- [ ] 1.8 Pastikan log tidak menyimpan nama maupun ID mentah.
- [ ] 1.9 Deploy Web App sebagai pemilik akun dan uji URL `/exec` dari incognito.

Acceptance: found/not-found bekerja dengan data dummy; endpoint tidak dapat mengambil list atau menulis data.

## Phase 2 — Sinkronisasi Excel (hanya Mode B)

- [ ] 2.1 Aktifkan Advanced Drive service pada project Apps Script.
- [ ] 2.2 Simpan file ID sumber dalam Script Properties.
- [ ] 2.3 Implementasikan deteksi perubahan `modifiedTime`/checksum.
- [ ] 2.4 Implementasikan impor/konversi ke file sementara dan `Import_Staging`.
- [ ] 2.5 Implementasikan validasi header, required field, status, ID unik, dan nama normalisasi unik.
- [ ] 2.6 Gunakan lock dan swap data aktif hanya setelah semua validasi lolos.
- [ ] 2.7 Tambahkan log sukses/gagal dan cleanup file sementara.
- [ ] 2.8 Pasang time-driven trigger 5–15 menit dan uji failure recovery.

Acceptance: perubahan Excel masuk otomatis; file rusak atau schema salah tidak mengubah data aktif.

## Phase 3 — Frontend `dist/`

- [x] 3.1 Refactor semantic HTML untuk utility bar, header gelap, hero, lookup panel, proof strip, cara cek, bantuan, dan footer.
- [x] 3.2 Ganti token hijau/hangat menjadi sistem hitam-putih-merah sesuai `design.md`, sambil mempertahankan warna status semantik.
- [x] 3.3 Implementasikan pilihan metode nama/ID dan layout dua input untuk `NAME_AND_ID`.
- [x] 3.4 Implementasikan state machine UI dan adapter endpoint berdasarkan `LOOKUP_POLICY`.
- [x] 3.5 Tambahkan validasi, timeout, abort/ignore stale request, retry, dan offline state.
- [x] 3.6 Tambahkan focus management, `aria-live`, error association, dan reduced-motion support.
- [x] 3.7 Buat mode demo menggunakan data dummy untuk nama dan ID tanpa meniru data anggota asli.
- [x] 3.8 Pastikan output backend hanya masuk melalui `textContent` dan ID hasil dimasking.
- [x] 3.9 Buat dekorasi data-grid/garis abstrak sendiri menggunakan CSS atau SVG repo-native; jangan memakai aset CrowdStrike.
- [x] 3.10 Terapkan headline display responsif, CTA merah 8px, section gelap/terang, dan layout 7/5 kolom.
- [x] 3.11 Pastikan tidak ada logo, font proprietary, copy, atau trade dress CrowdStrike yang disalin.

Acceptance: seluruh state bekerja di 320 px, mobile, dan desktop; keyboard-only flow berhasil; lookup terlihat pada first viewport desktop; hasil visual sesuai acceptance section 5.9 pada `design.md`.

## Phase 4 — Test dan security review

- [x] 4.1 Unit test normalisasi/validasi nama dan ID, termasuk nol di depan.
- [ ] 4.2 Integration test keempat lookup policy, found, not-found, inactive, duplicate, malformed response, timeout, dan offline.
- [x] 4.3 Periksa source/bundle/network agar database, token, dan Sheet ID privat tidak bocor.
- [ ] 4.4 Uji endpoint terhadap parameter kosong, sangat panjang, Unicode, dan injection strings.
- [ ] 4.5 Jalankan accessibility smoke test dan cek kontras WCAG AA.
- [ ] 4.6 Uji perubahan Sheet dan, bila dipakai, recovery sinkronisasi Excel.
- [ ] 4.7 Ambil screenshot desktop 1366×768 dan mobile 360×800 untuk membuktikan hierarchy, fold, dan perbedaan identitas dari referensi.
- [x] 4.8 Audit build untuk memastikan tidak ada URL aset, nama font, logo, atau copy milik CrowdStrike.

Acceptance: checklist pengujian lulus dan temuan high severity terselesaikan.

## Phase 5 — Demo ChatGPT Sites

- [ ] 5.1 Buat ChatGPT Site baru dalam keadaan private.
- [ ] 5.2 Simpan `project_id` dan `static.directory = dist` dalam `.openai/hosting.json`.
- [ ] 5.3 Package dan deploy versi demo.
- [ ] 5.4 Verifikasi URL deployment serta alur pada HP dan PC.
- [ ] 5.5 Serahkan link demo untuk revisi copy/brand.

Acceptance: URL private dapat dibuka pemilik dan demo jelas berlabel data dummy.

## Phase 6 — Go-live

- [ ] 6.1 Ganti adapter demo dengan endpoint `/exec` production.
- [ ] 6.2 Lakukan smoke test menggunakan data uji khusus, bukan nama anggota nyata di log/chat.
- [ ] 6.3 Tetapkan audience Site dan custom domain sesuai keputusan pemilik.
- [ ] 6.4 Dokumentasikan pemilik akun, file sumber, deployment Apps Script, trigger, dan recovery.
- [ ] 6.5 Pantau error dan kuota selama 7 hari pertama.

Acceptance: data dapat dikelola dari Drive/Sheet tanpa redeploy dan tidak ada data sensitif di frontend.

## Definition of done

- Semua acceptance criteria prioritas MVP terpenuhi.
- Admin dapat memperbarui data mengikuti panduan tanpa bantuan developer.
- Pencarian tidak pernah mengembalikan daftar atau kecocokan parsial.
- Demo dan production menggunakan konfigurasi terpisah.
- Recovery untuk sinkronisasi gagal sudah diuji.
