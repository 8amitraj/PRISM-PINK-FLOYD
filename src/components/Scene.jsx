import { useRef, useState, useEffect, useCallback } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { OrbitControls, Stars, Environment } from '@react-three/drei'
import * as THREE from 'three'
import Prism from './Prism'
import LightSources from './LightSources'
import DispersionBeams from './DispersionBeams'
import PostProcessing from './PostProcessing'
import { AudioEngine } from '../audio/AudioEngine'

function SceneSetup() {
  const { scene } = useThree()
  useEffect(() => {
    scene.background = new THREE.Color('#000000')
    scene.fog = new THREE.FogExp2('#050505', 0.018)
    return () => { scene.fog = null }
  }, [scene])
  return null
}

function SimulationCore({ audioRef }) {
  const [lightDir] = useState(() => new THREE.Vector3(-1, 0.5, 0.4).normalize())
  const [spectrumWidth, setSpectrumWidth] = useState(0.5)
  const [tirGain, setTirGain] = useState(0)
  const tirActive = useRef(false)

  const handleRotationVelocity = useCallback((vel) => {
    audioRef.current?.onRotation(vel)
    const sw = Math.min(0.2 + vel * 0.3, 1.0)
    setSpectrumWidth(sw)
    audioRef.current?.onSpectrumChange(sw)
  }, [audioRef])

  const handleTIR = useCallback((active) => {
    if (active !== tirActive.current) {
      tirActive.current = active
      setTirGain(active ? 1.0 : 0.0)
      audioRef.current?.onTIR(active)
    }
  }, [audioRef])

  const handleRefractionHit = useCallback((angle) => {
    audioRef.current?.onRefractionHit(angle)
  }, [audioRef])

  return (
    <>
      <SceneSetup />

      {/* Stars give the glass prism something to refract and fill the void */}
      <Stars radius={80} depth={60} count={6000} factor={5} saturation={0.2} fade speed={0.4} />

      {/* Neutral environment map — makes glass IOR/transmission render correctly */}
      <Environment background={false} preset="night" />

      <ambientLight intensity={0.05} />
      <LightSources onLightDir={() => {}} onRefractionHit={handleRefractionHit} />
      <Prism onRotationVelocity={handleRotationVelocity} onTIR={handleTIR} />
      <DispersionBeams spectrumWidth={spectrumWidth} tirGain={tirGain} />
      <PostProcessing />
    </>
  )
}

export default function Scene() {
  const audioRef = useRef(null)

  useEffect(() => {
    const engine = new AudioEngine()
    audioRef.current = engine
    const initAudio = () => {
      engine.init()
      window.removeEventListener('pointerdown', initAudio)
    }
    window.addEventListener('pointerdown', initAudio)
    return () => {
      window.removeEventListener('pointerdown', initAudio)
      engine.destroy()
    }
  }, [])

  return (
    <Canvas
      camera={{ fov: 45, position: [0, 2, 10], near: 0.1, far: 200 }}
      gl={{
        antialias: true,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.4,
        outputColorSpace: THREE.SRGBColorSpace,
      }}
      shadows
      dpr={[1, 2]}
    >
      <OrbitControls
        makeDefault
        dampingFactor={0.05}
        enableDamping
        autoRotate={false}
        minDistance={3}
        maxDistance={30}
      />
      <SimulationCore audioRef={audioRef} />
    </Canvas>
  )
}
