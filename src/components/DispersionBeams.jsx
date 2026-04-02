import { useRef, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { dispersionVertexShader, dispersionFragmentShader } from '../shaders/dispersion.glsl.js'

const WAVELENGTHS = [
  { nm: 650, color: [1.0, 0.1, 0.05] },   // red
  { nm: 600, color: [1.0, 0.5, 0.0] },    // orange
  { nm: 580, color: [1.0, 0.95, 0.0] },   // yellow
  { nm: 530, color: [0.1, 1.0, 0.1] },    // green
  { nm: 470, color: [0.1, 0.3, 1.0] },    // blue
  { nm: 440, color: [0.3, 0.0, 0.8] },    // indigo
  { nm: 400, color: [0.6, 0.0, 1.0] },    // violet
]

function DispersionRibbon({ wavelength, iorOffset, lightDir, spectrumWidth, tirGain }) {
  const meshRef = useRef()
  const matRef = useRef()

  const geometry = useMemo(() => {
    // A ribbon = elongated plane pointing away from prism face
    const geo = new THREE.PlaneGeometry(0.08, 4, 1, 20)
    // Shift so it starts at prism center and fans out
    geo.translate(0, 2, 0)
    return geo
  }, [])

  const uniforms = useMemo(() => ({
    time:          { value: 0 },
    iorBase:       { value: 1.52 + iorOffset },
    spectrumWidth: { value: spectrumWidth },
    lightIntensity:{ value: 20 },
    lightDir:      { value: lightDir.clone() },
    tirGain:       { value: tirGain },
  }), [iorOffset, spectrumWidth, lightDir, tirGain])

  // Compute refraction angle from Snell's law to orient ribbon
  const baseAngle = useMemo(() => {
    const ior = 1.52 + iorOffset
    // incident ray hits prism face at ~45 deg
    const sinTheta1 = Math.sin(Math.PI / 4)
    const sinTheta2 = sinTheta1 / ior
    return Math.asin(Math.min(sinTheta2, 1))
  }, [iorOffset])

  // Rotate ribbon so each wavelength fans out at its refraction angle
  const spreadAngle = useMemo(() => {
    const idx = WAVELENGTHS.findIndex(w => w.nm === wavelength.nm)
    // center index is 3 (green), spread ±3
    return (idx - 3) * 0.06 * spectrumWidth
  }, [wavelength.nm, spectrumWidth])

  useFrame(({ clock }) => {
    if (matRef.current) {
      matRef.current.uniforms.time.value = clock.elapsedTime
      matRef.current.uniforms.spectrumWidth.value = spectrumWidth
      matRef.current.uniforms.tirGain.value = tirGain
      matRef.current.uniforms.lightDir.value.copy(lightDir)
    }
    if (meshRef.current) {
      // Orient ribbon along refraction direction from prism
      meshRef.current.rotation.z = spreadAngle
    }
  })

  return (
    <mesh
      ref={meshRef}
      position={[1.2, 0, 0]}
      rotation={[0, 0, -Math.PI / 2 + spreadAngle]}
    >
      <primitive object={geometry} attach="geometry" />
      <shaderMaterial
        ref={matRef}
        vertexShader={dispersionVertexShader}
        fragmentShader={dispersionFragmentShader}
        uniforms={uniforms}
        transparent
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        side={THREE.DoubleSide}
      />
    </mesh>
  )
}

export default function DispersionBeams({ lightDir, spectrumWidth = 0.5, tirGain = 0 }) {
  return (
    <group>
      {WAVELENGTHS.map((wl, i) => (
        <DispersionRibbon
          key={wl.nm}
          wavelength={wl}
          iorOffset={[-0.02, -0.01, -0.005, 0, 0.01, 0.015, 0.02][i]}
          lightDir={lightDir}
          spectrumWidth={spectrumWidth}
          tirGain={tirGain}
        />
      ))}
    </group>
  )
}
