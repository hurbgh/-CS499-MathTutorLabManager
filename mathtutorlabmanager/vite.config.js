import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: '/-CS499-MathTutorLabManager/',
  server: {
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
});