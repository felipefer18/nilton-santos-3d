import { lazy, Suspense, useState } from 'react'
import { UI } from './ui/UI'
import { Welcome } from './ui/Welcome'
import { asset } from './lib/assets'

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
      <Welcome />
      <div className={`splash${ready ? ' off' : ''}`}>
        <img src={asset('/escudo.png')} alt="" />
        <b>ESTÁDIO NILTON SANTOS</b>
        <span>Montando o estádio em 3D…</span>
        <div className="bar"><i /></div>
      </div>
    </div>
  )
}
