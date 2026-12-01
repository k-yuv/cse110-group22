import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// A new id every time the frontend starts (npm run dev, or a build). The game
// compares it with the one saved in the browser and starts a new game when they
// differ, so restarting the frontend resets the player's progress. Reloading
// the page keeps it. See src/services/gameSession.ts.
const GAME_SESSION_ID = String(Date.now());

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  define: {
    __GAME_SESSION_ID__: JSON.stringify(GAME_SESSION_ID),
  },
  server: {
    // Forwards requests like fetch('/api/notes') to the backend on port 3000,
    // so the frontend doesn't need the backend's URL and CORS never comes up.
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/tests/setup.ts',
    clearMocks: true,
    restoreMocks: true,
    coverage: {
      // List every file (even 100% ones) in a table wide enough that
      // file names and uncovered line numbers aren't cut off with "...".
      reporter: [['text', { skipFull: false, maxCols: 200 }]],
    },
  },
})
