import { useRef, useState, useCallback } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'

function VolumetricBeam({ from, to, color = '#ffffff' }) {
  const matRef = useRef()
  const dir = new THREE.Vector3().subVectors(to, from)
  const length = dir.length()
  const mid = new THREE.Vector3().addVectors(from, dir.clone().multiplyScalar(0.5))
  const quaternion = new THREE.Quaternion()
  quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize())

  useFrame(({ clock }) => {
    if (matRef.current) {
      matRef.current.opacity = 0.08 + Math.sin(clock.elapsedTime * 0.7) * 0.02
    }
  })

  return (
    <mesh position={mid} quaternion={quaternion}>
      <cylinderGeometry args={[0.03, 0.08, length, 8, 1, true]} />
      <meshBasicMaterial
        ref={matRef}
        color={color}
        transparent
        opacity={0.1}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        side={THREE.DoubleSide}
      />
    </mesh>
  )
}

export default function LightSources({ onLightDir, onRefractionHit }) {
  const { camera, raycaster, gl } = useThree()
  const [userEmitters, setUserEmitters] = useState([])
  const prismTarget = new THREE.Vector3(0, 0, 0)

  // Default spotlight from upper-left
  const defaultFrom = new THREE.Vector3(-5, 3, 2)

  useFrame(() => {
    const dir = new THREE.Vector3().subVectors(prismTarget, defaultFrom).normalize()
    if (onLightDir) onLightDir(dir)
  })

  const handleClick = useCallback((e) => {
    // Spawn emitter at click position in world space
    const rect = gl.domElement.getBoundingClientRect()
    const x = ((e.clientX - rect.left) / rect.width) * 2 - 1
    const y = -((e.clientY - rect.top) / rect.height) * 2 + 1
    const ndc = new THREE.Vector3(x, y, 0.5).unproject(camera)
    const dir = ndc.sub(camera.position).normalize()
    const emitterPos = camera.position.clone().add(dir.multiplyScalar(6))

    setUserEmitters(prev => [...prev.slice(-3), emitterPos]) // max 4 emitters

    // Approximate angle of incidence for audio
    const incidentDir = new THREE.Vector3().subVectors(prismTarget, emitterPos).normalize()
    const faceNormal = new THREE.Vector3(0, 0, 1)
    const angle = Math.acos(Math.abs(incidentDir.dot(faceNormal)))
    if (onRefractionHit) onRefractionHit(angle)
  }, [camera, gl, onRefractionHit])

  return (
    <>
      {/* Default primary light */}
      <rectAreaLight
        position={defaultFrom.toArray()}
        intensity={20}
        width={1}
        height={1}
        color="#ffffff"
        lookAt={[0, 0, 0]}
      />
      <spotLight
        position={defaultFrom.toArray()}
        intensity={30}
        angle={0.3}
        penumbra={0.5}
        color="#ffffff"
        castShadow
      />
      <VolumetricBeam from={defaultFrom} to={prismTarget} />

      {/* User-spawned emitters */}
      {userEmitters.map((pos, i) => (
        <group key={i}>
          <pointLight position={pos.toArray()} intensity={15} color="#ffffff" />
          <VolumetricBeam from={pos} to={prismTarget} color="#88aaff" />
        </group>
      ))}

      {/* Invisible click plane for spawning emitters */}
      <mesh visible={false} onClick={handleClick}>
        <sphereGeometry args={[12, 16, 16]} />
        <meshBasicMaterial side={THREE.BackSide} />
      </mesh>
    </>
  )
}
