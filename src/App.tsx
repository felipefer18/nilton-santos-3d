import { lazy, Suspense, useState } from 'react'
import { UI } from './ui/UI'

const Scene = lazy(() => import('./three/Scene'))

export default function App() {
  const [ready, setReady] = useState(false)
  return (
    <div className="app">
      <div className="stage">
        <Suspense fallback={null}>
          <Scene onReady={() => setTimeout(() => setReady(true), 120)} />
        </Suspense>
      </div>
      <div className="vignette" />
      <UI />
      <div className={`splash${ready ? ' off' : ''}`}>
        <img src="/escudo.png" alt="" />
        <b>ESTÁDIO NILTON SANTOS</b>
        <span>Montando o estádio em 3D…</span>
        <div className="bar"><i /></div>
      </div>
    </div>
  )
}
