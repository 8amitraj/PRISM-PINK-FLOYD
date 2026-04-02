// Ribbon beam shader — simple Gaussian cross-section + length fade
// Used by DispersionBeams; physics IOR offsets position the ribbons geometrically

export const ribbonVertexShader = /* glsl */`
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

export const ribbonFragmentShader = /* glsl */`
  uniform vec3  uColor;
  uniform float uBrightness;
  uniform float uTime;
  uniform float uTirGain;

  varying vec2 vUv;

  void main() {
    // Gaussian cross-beam profile (U axis, center at 0.5)
    float x = (vUv.x - 0.5) * 2.0;
    float beam = exp(-x * x * 10.0);

    // Fade along beam length: bright at prism exit (vUv.y=0), dims toward end
    float fade = exp(-vUv.y * 1.8) * pow(1.0 - vUv.y * 0.7, 2.0);

    // TIR pulse — brightness surges at 60 BPM when total internal reflection occurs
    float tirPulse = 1.0 + uTirGain * (sin(uTime * 6.2831) * 0.5 + 0.5) * 0.9;

    float intensity = beam * fade * uBrightness * tirPulse;
    gl_FragColor = vec4(uColor * intensity, intensity * 0.9);
  }
`

// Cauchy's Equation: approximate IOR per wavelength
// Returns IOR offset relative to green (530 nm) reference
export function cauchyIOROffset(wavelengthNm) {
  const B = 3500
  const refWl = 530
  return B * (1 / (wavelengthNm * wavelengthNm) - 1 / (refWl * refWl)) * 1e6
}

// Snell's Law: compute exit angle (radians) for a given IOR and incidence angle
export function snellExitAngle(incidenceRad, ior) {
  const sinT = Math.sin(incidenceRad) / ior
  if (Math.abs(sinT) > 1) return null // TIR
  return Math.asin(sinT)
}
