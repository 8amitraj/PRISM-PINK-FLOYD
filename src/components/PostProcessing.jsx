import { EffectComposer, Bloom, ChromaticAberration, Vignette, Noise } from '@react-three/postprocessing'
import { BlendFunction } from 'postprocessing'
import * as THREE from 'three'

export default function PostProcessing() {
  return (
    <EffectComposer>
      <Bloom
        intensity={2.0}
        radius={0.6}
        luminanceThreshold={0.15}
        luminanceSmoothing={0.05}
        blendFunction={BlendFunction.ADD}
      />
      <ChromaticAberration
        offset={new THREE.Vector2(0.002, 0.002)}
        radialModulation={true}
        modulationOffset={0.15}
      />
      <Noise
        opacity={0.12}
        premultiplied={false}
        blendFunction={BlendFunction.SCREEN}
      />
      <Vignette
        darkness={0.55}
        offset={0.9}
        blendFunction={BlendFunction.NORMAL}
      />
    </EffectComposer>
  )
}
