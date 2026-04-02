import { EffectComposer, Bloom, ChromaticAberration, Vignette, Noise } from '@react-three/postprocessing'
import { BlendFunction } from 'postprocessing'
import * as THREE from 'three'

export default function PostProcessing() {
  return (
    <EffectComposer>
      <Bloom
        intensity={1.5}
        radius={0.4}
        luminanceThreshold={0.85}
        luminanceSmoothing={0.025}
        blendFunction={BlendFunction.ADD}
      />
      <ChromaticAberration
        offset={new THREE.Vector2(0.002, 0.002)}
        radialModulation={true}
        modulationOffset={0.0}
      />
      <Noise
        opacity={0.15}
        premultiplied={false}
        blendFunction={BlendFunction.SCREEN}
      />
      <Vignette
        darkness={0.5}
        offset={1.0}
        blendFunction={BlendFunction.NORMAL}
      />
    </EffectComposer>
  )
}
