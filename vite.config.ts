import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { viteStaticCopy } from 'vite-plugin-static-copy';


// https://vite.dev/config/
export default defineConfig({
  plugins: [react(),
          tailwindcss(),
          viteStaticCopy({
      targets: [
        {
          src: 'public/manifest.json',
          dest: '.',
        }
      ],
    }),

  ],
  build: {
    outDir: 'build',
    rollupOptions: {
      input: {
        main: './index.html',
        fullpage: './fullpage.html',
        voicechat: './voicechat.html',
        background: './src/background.ts',
        content: './src/content.ts'
      },
      output: {
        entryFileNames: (chunkInfo) => {
          if (chunkInfo.name === 'background' || chunkInfo.name === 'content') {
            return '[name].js';
          }
          return 'assets/[name]-[hash].js';
        }
      }
    },
  },



})
