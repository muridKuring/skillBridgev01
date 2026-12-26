# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  # SkillBridge Frontend

  Frontend SkillBridge menggunakan React, TypeScript, Vite, dan Tailwind CSS.

  ## Struktur sumber

  ```text
  src/
  ├── App.tsx                 # Komposisi aplikasi
  ├── main.tsx                # Bootstrap React
  ├── index.css               # Gaya global dan token desain
  ├── components/
  │   ├── layout/             # Kerangka dan navigasi area aplikasi
  │   └── ui/                 # Komponen antarmuka yang dapat digunakan ulang
  ├── pages/
  │   ├── public/             # Halaman publik, termasuk landing page
  │   └── app/                # Halaman area aplikasi
  ├── services/               # Integrasi API dan data
  └── assets/                 # Aset yang diimpor dari kode sumber
  ```

  Komponen bagian landing page berada di `src/components/`, sedangkan halaman yang merangkainya berada di `src/pages/public/`. `App.tsx` menjadi titik komposisi tingkat aplikasi; `main.tsx` hanya menangani bootstrap dan stylesheet global.

  ## Menjalankan proyek

  - `npm run dev` — menjalankan server pengembangan.
  - `npm run lint` — menjalankan ESLint.
  - `npm run build` — memeriksa TypeScript lalu membuat build produksi.
  - `npm run preview` — melihat hasil build produksi secara lokal.
```js
