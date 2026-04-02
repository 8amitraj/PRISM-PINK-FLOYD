import { useRef, useMemo, useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

// Quaternion-based smooth rotation with momentum/friction
export default function Prism({ onRotationVelocity, onTIR }) {
  const meshRef = useRef()
  const angularVel = useRef(new THREE.Vector2(0, 0))
  const isDragging = useRef(false)
  const lastPointer = useRef(new THREE.Vector2(0, 0))
  const autoRotate = useRef(true)

  const material = useMemo(() => new THREE.MeshPhysicalMaterial({
    transmission: 1.0,
    opacity: 1.0,
    ior: 1.52,
    thickness: 1.0,
    roughness: 0.02,
    metalness: 0,
    specularIntensity: 1.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    attenuationColor: new THREE.Color('#ffffff'),
    attenuationDistance: 0.5,
    side: THREE.DoubleSide,
    transparent: true,
  }), [])

  useEffect(() => {
    const handlePointerDown = (e) => {
      isDragging.current = true
      autoRotate.current = false
      lastPointer.current.set(e.clientX, e.clientY)
    }
    const handlePointerMove = (e) => {
      if (!isDragging.current) return
      const dx = (e.clientX - lastPointer.current.x) * 0.005
      const dy = (e.clientY - lastPointer.current.y) * 0.005
      angularVel.current.x += dy
      angularVel.current.y += dx
      lastPointer.current.set(e.clientX, e.clientY)
    }
    const handlePointerUp = () => {
      isDragging.current = false
    }
    window.addEventListener('pointerdown', handlePointerDown)
    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerup', handlePointerUp)
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown)
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', handlePointerUp)
    }
  }, [])

  useFrame((state, delta) => {
    if (!meshRef.current) return

    // Auto-rotate when idle
    if (autoRotate.current) {
      angularVel.current.y += 0.003
    }

    // Apply angular velocity via quaternion
    const speed = angularVel.current.length()
    if (speed > 0.0001) {
      const axis = new THREE.Vector3(-angularVel.current.x, angularVel.current.y, 0).normalize()
      const q = new THREE.Quaternion().setFromAxisAngle(axis, speed)
      meshRef.current.quaternion.premultiply(q)
    }

    // Friction
    angularVel.current.multiplyScalar(0.94)

    // Report velocity for audio
    if (onRotationVelocity) onRotationVelocity(speed)

    // TIR detection: check if prism normal is near perpendicular to camera
    if (onTIR) {
      const worldNormal = new THREE.Vector3(0, 0, 1).applyQuaternion(meshRef.current.quaternion)
      const cameraDir = new THREE.Vector3().subVectors(state.camera.position, meshRef.current.position).normalize()
      const dot = Math.abs(worldNormal.dot(cameraDir))
      // Critical angle for glass (~41°) -> dot < cos(41°) ≈ 0.75
      onTIR(dot < 0.75)
    }
  })

  return (
    <mesh ref={meshRef} position={[0, 0, 0]} castShadow receiveShadow>
      {/* Triangle prism: CylinderGeometry with 3 radial segments */}
      <cylinderGeometry args={[1.5, 1.5, 2, 3, 1, false]} />
      <primitive object={material} attach="material" />
    </mesh>
  )
}
