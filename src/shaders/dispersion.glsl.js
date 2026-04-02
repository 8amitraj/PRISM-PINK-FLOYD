// Dispersion shader — Snell's Law per wavelength using Cauchy's Equation approximation

export const dispersionVertexShader = /* glsl */`
  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`

export const dispersionFragmentShader = /* glsl */`
  uniform float time;
  uniform float iorBase;       // base IOR ~1.52
  uniform float spectrumWidth; // 0..1, controls ribbon spread
  uniform float lightIntensity;
  uniform vec3  lightDir;      // incident light direction (normalized)
  uniform float tirGain;       // sub-bass gain boost from TIR

  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  // Wavelength to approximate sRGB (simple fit)
  vec3 wavelengthToRGB(float wl) {
    // wl in 400-700 nm
    float t = (wl - 400.0) / 300.0; // 0=violet, 1=red
    vec3 c;
    // Red
    c.r = smoothstep(0.50, 0.75, t) + smoothstep(0.0, 0.1, 1.0 - t) * 0.3;
    // Green
    c.g = smoothstep(0.15, 0.45, t) * smoothstep(0.85, 0.55, t);
    // Blue
    c.b = smoothstep(0.70, 0.35, t);
    return clamp(c, 0.0, 1.0);
  }

  // Cauchy IOR offset for a given wavelength (nm)
  float cauchyIOR(float wl, float iorRef) {
    // B coefficient approx: gives ~0.02 spread across visible
    float B = 3500.0;
    float refWl = 530.0; // green reference
    return iorRef + B * (1.0/(wl*wl) - 1.0/(refWl*refWl)) * 1e6;
  }

  // Fresnel reflectance (Schlick)
  float fresnel(float cosTheta, float ior) {
    float r0 = pow((1.0 - ior) / (1.0 + ior), 2.0);
    return r0 + (1.0 - r0) * pow(1.0 - cosTheta, 5.0);
  }

  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(vViewDir);
    vec3 L = normalize(-lightDir);

    float NdotL = max(dot(N, L), 0.0);
    float NdotV = max(dot(N, V), 0.0);

    // Accumulate 7 wavelength channels
    vec3 color = vec3(0.0);
    float wavelengths[7];
    wavelengths[0] = 650.0; // red
    wavelengths[1] = 600.0; // orange
    wavelengths[2] = 580.0; // yellow
    wavelengths[3] = 530.0; // green
    wavelengths[4] = 470.0; // blue
    wavelengths[5] = 440.0; // indigo
    wavelengths[6] = 400.0; // violet

    for (int i = 0; i < 7; i++) {
      float wl  = wavelengths[i];
      float ior = cauchyIOR(wl, iorBase);

      // Snell's Law: refract incident ray through surface
      vec3 refracted = refract(-L, N, 1.0 / ior);
      float refrAngle = dot(refracted, -N);

      // Total Internal Reflection check
      bool tir = (length(refracted) < 0.001);

      // Intensity with angular spread controlled by spectrumWidth
      float spread = spectrumWidth * (float(i) - 3.0) * 0.04;
      float angle  = max(dot(refracted + vec3(spread, 0.0, spread), V), 0.0);
      float ribbon = pow(angle, 8.0) * NdotL;

      // Fresnel attenuation
      float fr = 1.0 - fresnel(NdotV, ior);
      ribbon *= fr;

      // TIR boost (pulses sub-bass-style)
      if (tir) ribbon *= 1.0 + tirGain * abs(sin(time * 1.0));

      vec3 wlColor = wavelengthToRGB(wl);
      color += wlColor * ribbon * lightIntensity;
    }

    // Additive blend — no alpha clamp needed for bloom
    gl_FragColor = vec4(color, 1.0);
  }
`
