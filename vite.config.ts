import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  test: {
    // unit tests only; browser tests in e2e/ run with Playwright
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
