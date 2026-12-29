import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './hooks/useInstall.js'
import { AuthProvider } from './AuthContext.jsx'
import '@fontsource/schibsted-grotesk/latin-400.css'
import '@fontsource/schibsted-grotesk/latin-500.css'
import '@fontsource/schibsted-grotesk/latin-600.css'
import '@fontsource/schibsted-grotesk/latin-700.css'
import '@fontsource/schibsted-grotesk/latin-ext-400.css'
import '@fontsource/schibsted-grotesk/latin-ext-500.css'
import '@fontsource/schibsted-grotesk/latin-ext-600.css'
import '@fontsource/schibsted-grotesk/latin-ext-700.css'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AuthProvider><App /></AuthProvider>
  </React.StrictMode>,
)

// Only in the built app: during development it would keep serving old files.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}) })
}
