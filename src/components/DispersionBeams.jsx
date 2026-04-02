import { useRef, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ribbonVertexShader, ribbonFragmentShader } from '../shaders/dispersion.glsl.js'

// VIBGYOR bands: wavelength, sRGB color, IOR offset (Cauchy approximation)
const BANDS = [
  { nm: 650, hex: '#ff1a00', iorOffset: -0.020 }, // red    — least refracted → top
  { nm: 600, hex: '#ff7700', iorOffset: -0.010 }, // orange
  { nm: 580, hex: '#ffee00', iorOffset: -0.005 }, // yellow
  { nm: 530, hex: '#00ff44', iorOffset:  0.000 }, // green  — reference
  { nm: 470, hex: '#0044ff', iorOffset:  0.010 }, // blue
  { nm: 440, hex: '#4400cc', iorOffset:  0.015 }, // indigo
  { nm: 400, hex: '#9900ff', iorOffset:  0.020 }, // violet — most refracted → bottom
]

// Prism exit-face position (CylinderGeometry r=1.5, 3 segments → face at x ≈ 1.3)
const PRISM_FACE_X = 1.32

// Base fan angle range (degrees). Red at top (+), violet at bottom (−).
const FAN_HALF_DEG = 16

function Ribbon({ color, iorOffset, bandIndex, spectrumWidth, tirGain }) {
  const matRef = useRef()
  const meshRef = useRef()

  // Fan angle: maps band index 0 (red) → +FAN_HALF, 6 (violet) → −FAN_HALF
  const baseFanAngle = useMemo(() => {
    const t = bandIndex / (BANDS.length - 1) // 0..1
    return THREE.MathUtils.degToRad(FAN_HALF_DEG - t * FAN_HALF_DEG * 2)
  }, [bandIndex])

  // Ribbon geometry: width=0.28, length=7, UV y=0 at prism, y=1 at far end
  const geometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(0.28, 7, 1, 32)
    // Shift origin so y=0 is at prism face, y=7 is far end
    geo.translate(0, 3.5, 0)
    return geo
  }, [])

  const uniforms = useMemo(() => ({
    uColor:      { value: new THREE.Color(color) },
    uBrightness: { value: 2.8 },
    uTime:       { value: 0 },
    uTirGain:    { value: 0 },
  }), [color])

  useFrame(({ clock }) => {
    if (!matRef.current) return
    matRef.current.uniforms.uTime.value = clock.elapsedTime
    matRef.current.uniforms.uTirGain.value = tirGain

    // Fan spread driven by spectrumWidth
    if (meshRef.current) {
      const angle = baseFanAngle * (0.3 + spectrumWidth * 1.4)
      meshRef.current.rotation.z = -(Math.PI / 2) - angle
    }
  })

  const initialAngle = baseFanAngle * (0.3 + 0.5 * 1.4)

  return (
    <mesh
      ref={meshRef}
      position={[PRISM_FACE_X, 0, 0]}
      rotation={[0, 0, -(Math.PI / 2) - initialAngle]}
    >
      <primitive object={geometry} attach="geometry" />
      <shaderMaterial
        ref={matRef}
        vertexShader={ribbonVertexShader}
        fragmentShader={ribbonFragmentShader}
        uniforms={uniforms}
        transparent
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        side={THREE.DoubleSide}
      />
    </mesh>
  )
}

// Incident white beam — enters from the left, hits prism center
function IncidentBeam() {
  const matRef = useRef()
  const geometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(0.18, 5, 1, 16)
    geo.translate(0, 2.5, 0)
    return geo
  }, [])
  const uniforms = useMemo(() => ({
    uColor:      { value: new THREE.Color('#ffffff') },
    uBrightness: { value: 1.4 },
    uTime:       { value: 0 },
    uTirGain:    { value: 0 },
  }), [])

  useFrame(({ clock }) => {
    if (matRef.current) matRef.current.uniforms.uTime.value = clock.elapsedTime
  })

  return (
    <mesh position={[-PRISM_FACE_X, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
      <primitive object={geometry} attach="geometry" />
      <shaderMaterial
        ref={matRef}
        vertexShader={ribbonVertexShader}
        fragmentShader={ribbonFragmentShader}
        uniforms={uniforms}
        transparent
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        side={THREE.DoubleSide}
      />
    </mesh>
  )
}

export default function DispersionBeams({ spectrumWidth = 0.5, tirGain = 0 }) {
  return (
    <group>
      <IncidentBeam />
      {BANDS.map((band, i) => (
        <Ribbon
          key={band.nm}
          color={band.hex}
          iorOffset={band.iorOffset}
          bandIndex={i}
          spectrumWidth={spectrumWidth}
          tirGain={tirGain}
        />
      ))}
    </group>
  )
}
