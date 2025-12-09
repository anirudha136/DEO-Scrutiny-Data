import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  base: 'DEO-Scrutiny-Data',
  plugins: [react()],
  build:{
    outDir:'docs',
  },
})
