// Web Audio API — Subtractive Synthesis + Reverb
// Maps simulation events to VCS3-style synthesis

export class AudioEngine {
  constructor() {
    this._ctx = null
    this._masterGain = null
    this._reverbNode = null
    this._lfoOsc = null
    this._lfoGain = null
    this._filterNode = null
    this._tirOsc = null
    this._padOsc = null
    this._sonarTimeout = null
    this._initialized = false
  }

  async init() {
    if (this._initialized) return
    this._ctx = new (window.AudioContext || window.webkitAudioContext)()
    await this._ctx.resume()

    // Master gain
    this._masterGain = this._ctx.createGain()
    this._masterGain.gain.value = 0.4
    this._masterGain.connect(this._ctx.destination)

    // Reverb (convolver via impulse)
    this._reverbNode = this._ctx.createConvolver()
    const impulse = this._buildImpulse(5.0, 3.0)
    this._reverbNode.buffer = impulse
    this._reverbNode.connect(this._masterGain)

    // LFO -> filter for rotation
    this._lfoOsc = this._ctx.createOscillator()
    this._lfoOsc.type = 'sine'
    this._lfoOsc.frequency.value = 0.5
    this._lfoGain = this._ctx.createGain()
    this._lfoGain.gain.value = 400
    this._lfoOsc.connect(this._lfoGain)

    this._filterNode = this._ctx.createBiquadFilter()
    this._filterNode.type = 'lowpass'
    this._filterNode.frequency.value = 800
    this._filterNode.Q.value = 3.0
    this._lfoGain.connect(this._filterNode.frequency)

    // Rotation drone — square wave through filter
    const droneOsc = this._ctx.createOscillator()
    droneOsc.type = 'square'
    droneOsc.frequency.value = 110
    const droneGain = this._ctx.createGain()
    droneGain.gain.value = 0.12
    droneOsc.connect(this._filterNode)
    this._filterNode.connect(droneGain)
    droneGain.connect(this._reverbNode)
    droneOsc.start()
    this._lfoOsc.start()

    // Ethereal pad (Breathe-inspired) — two detuned sines
    this._padOsc = this._buildPad()

    // Sub-bass heartbeat (TIR)
    this._tirOsc = this._ctx.createOscillator()
    this._tirOsc.type = 'sine'
    this._tirOsc.frequency.value = 40
    this._tirGain = this._ctx.createGain()
    this._tirGain.gain.value = 0
    this._tirOsc.connect(this._tirGain)
    this._tirGain.connect(this._masterGain)
    this._tirOsc.start()

    this._initialized = true
  }

  // Called each frame with rotation velocity (0..~5 rad/s)
  onRotation(velocity) {
    if (!this._initialized) return
    const clamped = Math.min(Math.abs(velocity), 5)
    // LFO freq follows velocity
    this._lfoOsc.frequency.setTargetAtTime(0.3 + clamped * 2.5, this._ctx.currentTime, 0.1)
    // Filter cutoff rises with speed
    this._filterNode.frequency.setTargetAtTime(400 + clamped * 300, this._ctx.currentTime, 0.1)
  }

  // Called when refraction hit detected — sonar ping
  onRefractionHit(angleOfIncidence) {
    if (!this._initialized) return
    if (this._sonarTimeout) clearTimeout(this._sonarTimeout)
    const resonance = 0.5 + Math.abs(angleOfIncidence) * 3.0
    const ping = this._ctx.createOscillator()
    ping.type = 'sine'
    ping.frequency.value = 3000
    const env = this._ctx.createGain()
    env.gain.setValueAtTime(0.3 * resonance, this._ctx.currentTime)
    env.gain.exponentialRampToValueAtTime(0.001, this._ctx.currentTime + 1.2)
    ping.connect(env)

    const pingReverb = this._ctx.createConvolver()
    pingReverb.buffer = this._buildImpulse(2.0, 2.0)
    env.connect(pingReverb)
    pingReverb.connect(this._masterGain)

    ping.start()
    ping.stop(this._ctx.currentTime + 1.5)
    this._sonarTimeout = setTimeout(() => {}, 1500)
  }

  // Called with spectrum width 0..1
  onSpectrumChange(width) {
    if (!this._initialized || !this._padOsc) return
    // Harmonic brightness — detune the pad oscillators
    const detune = width * 12
    this._padOsc.osc1.detune.setTargetAtTime(detune, this._ctx.currentTime, 0.3)
    this._padOsc.osc2.detune.setTargetAtTime(-detune, this._ctx.currentTime, 0.3)
    this._padOsc.gainNode.gain.setTargetAtTime(0.08 + width * 0.12, this._ctx.currentTime, 0.5)
  }

  // Called when TIR detected — sub-bass heartbeat
  onTIR(active) {
    if (!this._initialized) return
    const target = active ? 0.5 : 0
    this._tirGain.gain.setTargetAtTime(target, this._ctx.currentTime, 0.05)
    if (active) {
      this._scheduleTIRPulse()
    }
  }

  _scheduleTIRPulse() {
    const bpm = 60
    const interval = 60000 / bpm
    if (this._tirPulseTimer) clearInterval(this._tirPulseTimer)
    this._tirPulseTimer = setInterval(() => {
      if (!this._initialized) return
      this._tirGain.gain.setValueAtTime(0.5, this._ctx.currentTime)
      this._tirGain.gain.exponentialRampToValueAtTime(0.001, this._ctx.currentTime + 0.4)
    }, interval)
  }

  _buildPad() {
    const osc1 = this._ctx.createOscillator()
    const osc2 = this._ctx.createOscillator()
    osc1.type = 'sine'
    osc2.type = 'sine'
    osc1.frequency.value = 220
    osc2.frequency.value = 221
    const gainNode = this._ctx.createGain()
    gainNode.gain.value = 0.08
    osc1.connect(gainNode)
    osc2.connect(gainNode)
    gainNode.connect(this._reverbNode)
    osc1.start()
    osc2.start()
    return { osc1, osc2, gainNode }
  }

  _buildImpulse(duration, decay) {
    const sampleRate = this._ctx.sampleRate
    const length = sampleRate * duration
    const impulse = this._ctx.createBuffer(2, length, sampleRate)
    for (let ch = 0; ch < 2; ch++) {
      const channel = impulse.getChannelData(ch)
      for (let i = 0; i < length; i++) {
        channel[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay)
      }
    }
    return impulse
  }

  destroy() {
    if (this._ctx) this._ctx.close()
    if (this._tirPulseTimer) clearInterval(this._tirPulseTimer)
    this._initialized = false
  }
}
