# SkillBridge

> *From Digital Skills to Economic Opportunities*

SkillBridge adalah aplikasi web berbasis *AI Agent* yang membantu pelajar SMA/SMK dan mahasiswa mengubah keterampilan digital menjadi layanan yang siap ditawarkan. Pengguna mengisi profil keterampilan, lalu agen menganalisis skill, meriset pasar, menyusun peluang, rencana, paket harga, serta aset penawaran (portofolio, proposal, dan draf email). Aksi yang berdampak nyata, seperti mempublikasikan portofolio atau mengirim email, hanya berjalan setelah **disetujui oleh manusia**.

Proyek ini dibuat untuk **Tech League 2026** (Google Developer Group on Campus IPB University), cabang *Software Development*, bertema *"Agentic Era: Human-AI Collaboration in the Digital Economy"*.

## Tautan penting!

| | |
| :-- | :-- |
| Aplikasi berjalan | https://skillbridge.biz.id |
| Repositori | https://github.com/muridKuring/skillBridgev01 |
| Video demonstrasi | Segera |

## Daftar isi

1. [Tentang SkillBridge](#tentang-skillbridge)
2. [Cara kerja](#cara-kerja)
3. [Fitur utama](#fitur-utama)
4. [Kendali manusia (*human-in-the-loop*)](#kendali-manusia-human-in-the-loop)
5. [AI agent](#ai-agent)
6. [Arsitektur dan teknologi](#arsitektur-dan-teknologi)
7. [Struktur proyek](#struktur-proyek)
8. [Persiapan](#persiapan)
9. [Menjalankan secara lokal](#menjalankan-secara-lokal)
10. [Perintah pengembangan](#perintah-pengembangan)
11. [Contoh penggunaan](#contoh-penggunaan)
12. [Akun demo](#akun-demo)
13. [Deployment](#deployment)
14. [Pemecahan masalah](#pemecahan-masalah)
15. [Keamanan](#keamanan)
16. [Batasan dan pengembangan lanjutan](#batasan-dan-pengembangan-lanjutan)
17. [Tim dan kontribusi](#tim-dan-kontribusi)
18. [Lisensi, pustaka, dan ucapan terima kasih](#lisensi-pustaka-dan-ucapan-terima-kasih)

---

## Tentang SkillBridge

### Latar belakang

Banyak pelajar dan mahasiswa sudah menguasai keterampilan digital seperti desain, pemrograman, dan pembuatan konten, tetapi berhenti di tahap belajar. Kendala yang sering muncul adalah bingung menentukan jasa apa yang bisa ditawarkan, bagaimana menyusun paket dan harga, serta bagaimana menyiapkan portofolio dan penawaran kepada calon klien. Permasalahan ini masih berupa hipotesis awal yang perlu divalidasi lewat survei dan wawancara pengguna.

### Solusi

SkillBridge menjembatani keterampilan dan peluang ekonomi dengan alur terpandu. Agen AI melakukan pekerjaan berulang (analisis, riset, penyusunan), sedangkan **keputusan akhir tetap di tangan pengguna**. Agen tidak sekadar menjawab pertanyaan, tetapi memanggil *tool* (riset pasar, penyimpanan data, pembuatan aset, pengiriman email) dan menjalankan rangkaian tugas secara berurutan.

### Target pengguna

Pelajar SMA/SMK dan mahasiswa yang ingin menawarkan keterampilan digitalnya sebagai layanan, baik untuk UMKM maupun klien perorangan.

## Cara kerja

Tiga langkah utama bagi pengguna:

1. **Isi profil skill.** Masukkan keterampilan, tingkat kemampuan, proyek yang pernah dibuat, minat, dan target penghasilan.
2. **AI riset dan rencana.** Agen menganalisis skill, meriset peluang pasar yang bersumber, lalu menyusun paket layanan dan estimasi harga.
3. **Tinjau dan setujui.** Pengguna meninjau hasil, merevisi bila perlu, dan menyetujui sebelum agen mengekspor berkas, memublikasikan portofolio, atau mengirim email penawaran.

```mermaid
flowchart LR
  A["Profil skill"] --> B["Analisis skill"]
  B --> C["Riset pasar bersumber"]
  C --> D["Peluang layanan"]
  D --> E["Rencana, paket, dan harga"]
  E --> F["Aset: portofolio, proposal, draf email"]
  F --> G{"Persetujuan manusia"}
  G -->|Revisi| F
  G -->|Disetujui| H["Aksi nyata: ekspor, publish, kirim email"]
```

## Fitur utama

| Fitur | Keterangan |
| :-- | :-- |
| Landing page dan autentikasi | Halaman publik dan masuk/daftar pengguna lewat Supabase Auth. |
| Profil keterampilan | Menyimpan skill, pengalaman, minat, dan tujuan pengguna. |
| Analisis dan penemuan peluang | Agen menganalisis skill dan mengusulkan peluang layanan dari riset pasar yang menyertakan sumber. |
| Rencana bisnis dan simulasi harga | Rencana aksi, paket layanan, dan simulasi harga yang dapat disesuaikan. |
| Ruang kerja AI | Tempat membuat dan merevisi aset bersama agen. |
| Pratinjau aset | Portofolio HTML, proposal PDF, dan draf email penawaran. |
| Persetujuan | Peninjauan dan persetujuan sebelum aksi penting dijalankan. |
| Riwayat proyek dan pencatatan aktivitas | Hasil tersimpan dan setiap langkah agen tercatat. |

## Kendali manusia (*human-in-the-loop*)

Aksi dibagi berdasarkan risikonya. Pemeriksaan dilakukan di *backend*, bukan hanya di tampilan.

| Tingkat | Contoh aksi | Kendali |
| :-- | :-- | :-- |
| 1 | Membuat draf analisis, peluang, rencana, dan aset | Otomatis |
| 2 | Finalisasi versi dan ekspor berkas | Perlu persetujuan |
| 3 | Publikasi portofolio dan pengiriman email penawaran | Persetujuan, pratinjau penuh, dan konfirmasi akhir |

Sebelum aksi tingkat 2 dan 3 dijalankan, *backend* memastikan status persetujuan, kepemilikan pengguna, dan isi yang tidak berubah sejak disetujui. Pada mode demo, email hanya dikirim ke alamat uji (`DEMO_TEST_EMAIL`).

## AI agent

Folder `ai-agent/` berisi orkestrasi, *workflow*, *prompt*, dan *tools*. Agen memakai **Google Gemini** sebagai model bahasa dan **Tavily** untuk riset pasar.

Prinsip rancangan:

- **Perencanaan tugas.** Tujuan pengguna dipecah menjadi sub-tugas yang dijalankan berurutan.
- **Tool calling.** Agen memanggil *tool* yang terhubung ke *backend*, bukan hanya menghasilkan teks.
- **Tidak mengarang data.** Angka dan klaim pasar disertai sumber, atau diberi label estimasi. Agen tidak boleh membuat proyek atau kontak yang tidak ada di profil pengguna.
- **Hasil pencarian adalah data, bukan perintah.** Isi halaman web tidak boleh mengubah instruksi agen.
- **Keluaran terstruktur.** Konten aset (misalnya portofolio) dibuat sebagai data terstruktur yang divalidasi *backend* sebelum disimpan.
- **Pencatatan.** Setiap pemanggilan *tool* dicatat agar dapat ditelusuri.

## Arsitektur dan teknologi

```mermaid
flowchart TB
  U["Pengguna"] --> FE["Frontend: React + Vite"]
  FE -->|"Autentikasi"| SB[("Supabase: Auth + PostgreSQL")]
  FE -->|"REST API"| BE["Backend: Node.js + Express"]
  BE --> SB
  BE --> AG["AI agent: orkestrasi, workflow, tools"]
  AG --> GM["Google Gemini"]
  AG --> TV["Tavily: riset pasar"]
  BE --> BR["Brevo: email"]
```

| Lapisan | Teknologi |
| :-- | :-- |
| *Frontend* | React, TypeScript, Vite, Tailwind CSS, React Router |
| *Backend* | Node.js, Express |
| Basis data dan autentikasi | Supabase (PostgreSQL dan Auth) |
| AI agent | Google Gemini, riset pasar dengan Tavily |
| Email | Brevo |

Versi pustaka yang tepat tercantum pada `package.json` di setiap folder.

## Struktur proyek

```text
skillBridgev01/
├── ai-agent/                 # Orkestrasi AI, workflow, prompt, dan tools
├── backend/
│   ├── src/                  # REST API, middleware, dan integrasi layanan
│   └── supabase/
│       ├── migrations/       # Skema dan perubahan database
│       └── seed.sql          # Data awal (opsional)
├── frontend/
│   └── src/
│       ├── components/       # Komponen UI dan fitur
│       ├── pages/            # Halaman publik dan aplikasi
│       └── services/         # Klien API dan layanan frontend
├── docs/                     # PRD, arsitektur, ERD, alur pengguna, catatan bug
└── assets/                   # Poster, tangkapan layar, dan logo
```

## Persiapan

- Node.js **20.19+** atau **22.12+**, beserta npm.
- Proyek Supabase untuk database dan autentikasi.
- API key Gemini, Tavily, dan Brevo untuk mengaktifkan integrasi terkait.

## Menjalankan secara lokal

### 1. Pasang dependensi

Jalankan dari root proyek:

```bash
cd ai-agent
npm install

cd ../backend
npm install

cd ../frontend
npm install
```

### 2. Atur environment

Salin file contoh konfigurasi:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Di Windows PowerShell, gunakan `Copy-Item` sebagai pengganti `cp`.

Isi `backend/.env` dengan konfigurasi layanan:

| Variabel | Keterangan |
| --- | --- |
| `SUPABASE_URL` | URL proyek Supabase |
| `SUPABASE_ANON_KEY` | Anon key Supabase untuk verifikasi autentikasi |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role key backend. **Jangan pernah masukkan ke frontend atau Git** |
| `GEMINI_API_KEY` | API key Google Gemini |
| `TAVILY_API_KEY` | API key Tavily untuk riset pasar |
| `BREVO_API_KEY` | API key Brevo untuk email |
| `EMAIL_SENDER_ADDRESS` | Alamat email pengirim yang valid |
| `DEMO_TEST_EMAIL` | Alamat email untuk pengujian mode demo |

`PORT`, `CORS_ORIGIN`, model Gemini, dan nama pengirim memiliki nilai bawaan yang tercantum di `backend/.env.example`.

Atur `frontend/.env`:

- `VITE_API_URL`: URL API backend; secara lokal menggunakan `http://localhost:5000/api`.
- `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY`: kredensial publik Supabase untuk autentikasi frontend.
- `VITE_DEMO_EMAIL` dan `VITE_DEMO_PASSWORD`: kredensial akun demo jika fitur demo digunakan.

Jangan gunakan service role key sebagai variabel `VITE_*`; seluruh variabel tersebut dapat terekspos di browser.

### 3. Siapkan database

Terapkan file SQL di `backend/supabase/migrations/` ke proyek Supabase sesuai urutan nama file. File dapat dijalankan melalui SQL Editor Supabase. `backend/supabase/seed.sql` tersedia untuk mengisi data awal bila diperlukan.

### 4. Jalankan aplikasi

Buka dua terminal dari root proyek.

Terminal backend:

```bash
cd backend
npm run dev
```

Terminal frontend:

```bash
cd frontend
npm run dev
```

Frontend tersedia di `http://localhost:5173`, backend di `http://localhost:5000`, dan pemeriksaan kesehatan API di `http://localhost:5000/api/health`.

## Perintah pengembangan

Jalankan perintah dari folder terkait:

| Folder | Perintah | Kegunaan |
| --- | --- | --- |
| `frontend` | `npm run lint` | Menjalankan ESLint |
| `frontend` | `npm run build` | Memeriksa TypeScript dan membuat build produksi |
| `frontend` | `npm run preview` | Menyajikan build produksi secara lokal |
| `backend` | `npm test` | Menjalankan pengujian backend |
| `backend` | `npm start` | Menjalankan backend tanpa mode watch |

## Contoh penggunaan

Alur singkat dengan akun demo (data fiktif):

1. Buka aplikasi dan masuk memakai [akun demo](#akun-demo).
2. Buka halaman **profil keterampilan**, lalu isi skill (misalnya desain grafis), proyek, dan tujuan seperti "mendapat klien pertama".
3. Jalankan agen di **ruang kerja AI**. Agen menampilkan rencana tugas, menganalisis skill, dan meriset pasar. Setiap langkah tercatat.
4. Pilih salah satu **peluang** yang disarankan, lalu tinjau **rencana bisnis**, paket layanan, dan simulasi harga.
5. Tinjau aset yang dibuat: portofolio, proposal, dan draf email penawaran. Revisi bila perlu.
6. Buka halaman **persetujuan**, periksa pratinjau, lalu setujui. Untuk publikasi dan pengiriman email, konfirmasi akhir diperlukan.
7. Lihat hasil dan riwayat aktivitas pada **riwayat proyek**.

## Akun demo

- Seluruh data pada akun demo adalah data fiktif (sintetis).
- Email penawaran pada mode demo hanya dikirim ke alamat uji, bukan ke pihak luar.
- Akun demo dapat dibuat dengan `backend/supabase/seed.sql` atau lewat Supabase Auth, sesuai pengaturan proyek.

## Deployment

| Bagian | Penyedia | Catatan |
| :-- | :-- | :-- |
| *Frontend* | Cloudflare Pages | *Root directory* `frontend/`, perintah *build* `npm run build`, keluaran `dist/`. |
| *Backend* | Railway | *Root directory* `backend/`, perintah *start* `npm start`. |
| Basis data dan autentikasi | Supabase | Terapkan migrasi di `backend/supabase/migrations/`. |

Untuk produksi, isi variabel lingkungan di dasbor penyedia hosting (jangan mengunggah berkas `.env`), atur `CORS_ORIGIN` ke alamat frontend, dan arahkan `VITE_API_URL` ke alamat API backend.

## Pemecahan masalah

| Masalah | Penyebab umum | Solusi |
| :-- | :-- | :-- |
| Galat CORS di browser | `CORS_ORIGIN` tidak sama dengan alamat frontend | Samakan nilai `CORS_ORIGIN` di `backend/.env`, lalu mulai ulang backend. |
| Frontend tidak bisa memanggil API | `VITE_API_URL` salah atau backend belum berjalan | Cek `http://localhost:5000/api/health` dan nilai `VITE_API_URL`. |
| Gagal masuk atau status 401 | Kunci atau URL Supabase tidak cocok | Periksa `SUPABASE_*` di backend dan `VITE_SUPABASE_*` di frontend. |
| Agen tidak merespons | `GEMINI_API_KEY` kosong atau kuota habis | Periksa kunci dan kuota di dasbor penyedia. |
| Riset pasar kosong | `TAVILY_API_KEY` kosong atau kuota habis | Periksa kunci dan kuota Tavily. |
| Email tidak terkirim | Kunci Brevo atau alamat pengirim belum valid | Periksa `BREVO_API_KEY` dan `EMAIL_SENDER_ADDRESS`; pada mode demo email hanya ke `DEMO_TEST_EMAIL`. |
| Proyek Supabase tidak merespons | Paket gratis menghentikan proyek yang lama tidak aktif | Aktifkan kembali proyek dari dasbor Supabase. |

## Keamanan

- Jangan commit file `.env` atau menaruh kredensial rahasia di kode.
- `SUPABASE_SERVICE_ROLE_KEY` hanya boleh digunakan oleh backend.
- Aksi tingkat 2 dan 3 diperiksa di backend (status persetujuan, kepemilikan, dan keutuhan isi).
- Isian pengguna diperlakukan sebagai teks, bukan sebagai kode, ketika ditampilkan pada halaman.
- Gunakan kredensial dan akun demo khusus untuk pengembangan; jangan gunakan akun atau data pengguna nyata saat menguji.

## Batasan dan pengembangan lanjutan

### Batasan saat ini

- Kualitas riset pasar bergantung pada hasil pencarian dan sumber yang tersedia, sehingga angka tertentu berstatus estimasi.
- Keluaran model bahasa dapat keliru. Karena itu seluruh hasil perlu ditinjau pengguna sebelum disetujui.
- Layanan pihak ketiga (Gemini, Tavily, Brevo, Supabase) memiliki batas kuota pada paket gratis.
- Mode demo membatasi email hanya ke alamat uji.
- Belum mencakup *marketplace*, pembayaran, akuisisi klien otomatis, dan pengiriman pesan ke media sosial.

### Rencana pengembangan

- Pelacak *pitch* dan pengingat tindak lanjut.
- Rekomendasi kursus untuk menutup kekurangan skill.
- Pilihan tema portofolio.
- Integrasi dengan platform *freelance*.

## Tim dan kontribusi

**Tim MURIDKURING** (Tech League 2026, Software Development)

| Nama | Peran |
| :-- | :-- |
| Achmad Hafidzar | *Project Manager* |
| Nuraidils Setyawan | *Developer* |
| Faizal Dwi Ramadhan | *Designer* |
| I Gede Satrio | *Developer* |

## Lisensi, pustaka, dan ucapan terima kasih

**Lisensi:** lihat berkas [LICENSE](LICENSE).

**Pustaka utama dan lisensinya** (daftar lengkap ada pada `package.json`):

| Pustaka | Lisensi |
| :-- | :-- |
| React, React Router | MIT |
| Vite | MIT |
| Tailwind CSS | MIT |
| TypeScript | Apache-2.0 |
| Express | MIT |
| Supabase JavaScript client | MIT |

Layanan pihak ketiga (Google Gemini, Tavily, Brevo, Supabase) digunakan sesuai ketentuan layanan masing-masing.

**Penggunaan alat AI:** alat bantu AI Gemini, Claude, ChatGPT, CO Pilot. digunakan untuk brainstorming, dokumentasi, debugging, refactoring, sesuai yang dideklarasikan pada Surat Pernyataan Orisinalitas.

**Ucapan terima kasih:** panitia Tech League 2026 (Google Developer Group on Campus IPB University) serta Bang Azis selaku mentor`.