import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import { legacyRedirect } from './lib/routes'

// Visits to an old address move to the same page at the new one.
const target = legacyRedirect(window.location.href)
if (target) {
  window.location.replace(target)
} else {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </StrictMode>,
  )
}
