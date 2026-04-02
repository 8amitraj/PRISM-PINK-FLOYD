import { useRef, useState, useEffect, useCallback } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import Prism from './Prism'
import LightSources from './LightSources'
import DispersionBeams from './DispersionBeams'
import PostProcessing from './PostProcessing'
import { AudioEngine } from '../audio/AudioEngine'

// Fog + environment inside canvas
function Environment() {
  const { scene } = useThree()
  useEffect(() => {
    scene.background = new THREE.Color('#000000')
    scene.fog = new THREE.FogExp2('#050505', 0.02)
    return () => { scene.fog = null }
  }, [scene])
  return null
}

// Inner component — has access to R3F context
function SimulationCore({ audioRef }) {
  const [lightDir, setLightDir] = useState(() => new THREE.Vector3(-1, 0.5, 0.4).normalize())
  const [spectrumWidth, setSpectrumWidth] = useState(0.5)
  const [tirGain, setTirGain] = useState(0)
  const tirActive = useRef(false)

  const handleRotationVelocity = useCallback((vel) => {
    audioRef.current?.onRotation(vel)
    // Spectrum width grows with spin speed
    setSpectrumWidth(Math.min(0.2 + vel * 0.3, 1.0))
    audioRef.current?.onSpectrumChange(Math.min(0.2 + vel * 0.3, 1.0))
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

  const handleLightDir = useCallback((dir) => {
    setLightDir(dir.clone())
  }, [])

  return (
    <>
      <Environment />
      <ambientLight intensity={0.02} />
      <LightSources onLightDir={handleLightDir} onRefractionHit={handleRefractionHit} />
      <Prism onRotationVelocity={handleRotationVelocity} onTIR={handleTIR} />
      <DispersionBeams
        lightDir={lightDir}
        spectrumWidth={spectrumWidth}
        tirGain={tirGain}
      />
      <PostProcessing />
    </>
  )
}

export default function Scene() {
  const audioRef = useRef(null)

  // Init audio on first user interaction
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
      camera={{ fov: 45, position: [0, 2, 10], near: 0.1, far: 100 }}
      gl={{
        antialias: true,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.2,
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
        maxDistance={20}
      />
      <SimulationCore audioRef={audioRef} />
    </Canvas>
  )
}
