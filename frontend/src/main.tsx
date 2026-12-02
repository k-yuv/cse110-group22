import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { startGameSession } from './services/gameSession'

// Before anything reads the saved game: a fresh frontend start means a new game.
startGameSession()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
