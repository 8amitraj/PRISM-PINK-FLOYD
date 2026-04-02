import { Suspense } from 'react'
import Scene from './components/Scene'

export default function App() {
  return (
    <div style={{ width: '100vw', height: '100vh', background: '#000' }}>
      <Suspense fallback={null}>
        <Scene />
      </Suspense>
    </div>
  )
}
