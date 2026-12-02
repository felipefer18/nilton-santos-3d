import './lib/assets'
import { createRoot } from 'react-dom/client'
import App from './App'
import { initRemote } from './lib/remote'
import './styles.css'

initRemote()
createRoot(document.getElementById('root')!).render(<App />)
