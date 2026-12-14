import { createRoot } from 'react-dom/client'
import App from './App'
import './styles/base.css'
import './styles/layout.css'
import './styles/views.css'
import { installErrorReporting } from './lib/errors'

const container = document.getElementById('root')
if (!container) throw new Error('Root container is missing from index.html')

installErrorReporting()

// StrictMode is intentionally not used: the media element and download listeners
// are side-effectful singletons that must not be created twice.
createRoot(container).render(<App />)
