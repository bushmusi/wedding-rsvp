import React from 'react'
import ReactDOM from 'react-dom/client'
import './i18n'
import './index.css'
import App from './App'
import { GuestProvider } from './guest'

const Admin = React.lazy(() => import('./admin/Admin'))
const isAdmin = window.location.pathname.replace(/\/+$/, '') === '/admin'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {isAdmin ? (
      <React.Suspense fallback={null}>
        <Admin />
      </React.Suspense>
    ) : (
      <GuestProvider>
        <App />
      </GuestProvider>
    )}
  </React.StrictMode>,
)
