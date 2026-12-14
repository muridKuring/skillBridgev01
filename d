[1mdiff --cc frontend/vite.config.ts[m
[1mindex 0592e00,565f8fe..0000000[m
[1m--- a/frontend/vite.config.ts[m
[1m+++ b/frontend/vite.config.ts[m
[36m@@@ -1,10 -1,14 +1,24 @@@[m
  import { defineConfig } from 'vite'[m
  import react from '@vitejs/plugin-react'[m
  import tailwindcss from '@tailwindcss/vite'[m
[32m++<<<<<<< HEAD[m
[32m +[m
[32m +export default defineConfig({[m
[32m +  plugins: [react(), tailwindcss()],[m
[32m +  css: {[m
[32m +    postcss: {},[m
[32m +  },[m
[31m- })[m
[32m++})[m
[32m++=======[m
[32m+ import path from 'node:path'[m
[32m+ [m
[32m+ export default defineConfig({[m
[32m+   plugins: [react(), tailwindcss()],[m
[32m+   resolve: {[m
[32m+     alias: { '@': path.resolve(import.meta.dirname, './src') },[m
[32m+   },[m
[32m+   server: {[m
[32m+     port: 5173,[m
[32m+   },[m
[32m+ })[m
[32m++>>>>>>> 414025d (feat(frontend): update frontend implementation)[m
