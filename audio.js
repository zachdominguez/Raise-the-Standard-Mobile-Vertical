// ============================================================================
// audio.js — Layered 1987 Sega System 16 FM Synth + Airport Ambience + SFX
// 100% Web Audio API + Web Speech API — Zero external audio files.
// ============================================================================

(function () {
window.APA = window.APA || {};

class ArcadeAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.bgmGain = null;
    this.menuMusicGain = null;
    this.ambienceGain = null;
    this.sfxGain = null;
    this.paGain = null;
    this.noiseBuffer = null;
    this.guitarDriveCurve = null;

    this.muted = false;
    this.volume = 0.8;
    this.initialized = false;
    this.unlocked = false;
    this._autoUnlockBound = false;

    // Gameplay BGM sequencer state
    this.bgmRunning = false;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.nextNoteTime = 0;
    this.bpm = 158;
    this.hurryMode = false;

    // Main Menu & Rank Screen Anthem state (1986 Danger Zone-inspired 80s synth-rock!)
    this.menuMusicDesired = false;
    this.menuMusicRunning = false;
    this.menuMusicTimer = null;
    this.menuStep = 0;
    this.nextMenuNoteTime = 0;
    this.menuBpm = 157;

    // Airport ambience state
    this.ambienceNodes = [];
    this.ambienceTimers = [];
    this.ambienceRunning = false;

    // Speech announcer
    this.preferredVoice = null;
    this._initVoices();
    this.bindAutoUnlock();
  }

  _initVoices() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const pick = () => {
      const voices = window.speechSynthesis.getVoices() || [];
      this.preferredVoice =
        voices.find((v) => /en[-_]US/i.test(v.lang) && /(google|david|mark|alex|daniel)/i.test(v.name)) ||
        voices.find((v) => /en[-_]US/i.test(v.lang)) ||
        voices.find((v) => /en/i.test(v.lang)) ||
        null;
    };
    pick();
    if (window.speechSynthesis.onvoiceschanged !== undefined) {
      window.speechSynthesis.onvoiceschanged = pick;
    }
  }

  bindAutoUnlock() {
    if (this._autoUnlockBound || typeof window === 'undefined') return;
    this._autoUnlockBound = true;

    const handleGesture = () => {
      this.unlock();
      if (
        this.ctx &&
        this.ctx.state === 'running' &&
        this.unlocked &&
        (!this.menuMusicDesired || this.menuMusicRunning)
      ) {
        window.removeEventListener('touchstart', handleGesture, true);
        window.removeEventListener('touchend', handleGesture, true);
        window.removeEventListener('click', handleGesture, true);
        window.removeEventListener('keydown', handleGesture, true);
      }
    };

    // Listen on pointerdown, touchstart, touchend, click, and keydown for full iOS Safari + Android Chrome reliability
    window.addEventListener('pointerdown', handleGesture, { capture: true, passive: true });
    window.addEventListener('touchstart', handleGesture, { capture: true, passive: true });
    window.addEventListener('touchend', handleGesture, { capture: true, passive: true });
    window.addEventListener('click', handleGesture, { capture: true, passive: true });
    window.addEventListener('keydown', handleGesture, { capture: true, passive: true });
  }

  isAutoplayBlocked() {
    return Boolean(this.menuMusicDesired && !this.muted && (!this.ctx || this.ctx.state !== 'running'));
  }

  unlock() {
    this.ensureInit();
    if (!this.ctx) return;

    // Play a 1-sample silent buffer synchronously inside the user gesture to unlock iOS Safari
    if (!this.unlocked) {
      try {
        const silent = this.ctx.createBuffer(1, 1, 22050);
        const src = this.ctx.createBufferSource();
        src.buffer = silent;
        src.connect(this.ctx.destination);
        src.start(0);
        this.unlocked = true;
      } catch (_) {}
    }

    if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') {
      this.ctx.resume().then(() => {
        if (this.ctx && this.ctx.state === 'running') {
          this.unlocked = true;
          if (this.menuMusicDesired && !this.menuMusicRunning) {
            this._beginMenuMusicLoop();
          }
          if (typeof this.onStateChange === 'function') this.onStateChange();
        }
      }).catch(() => {});
    }

    if (this.menuMusicDesired && !this.menuMusicRunning && this.ctx.state === 'running') {
      this._beginMenuMusicLoop();
    }
    if (typeof this.onStateChange === 'function') this.onStateChange();
  }

  suspendForBackground() {
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
  }

  resumeFromBackground() {
    if (this.ctx && !this.muted && (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted')) {
      this.ctx.resume().then(() => {
        if (this.menuMusicDesired && !this.menuMusicRunning) {
          this._beginMenuMusicLoop();
        }
        if (typeof this.onStateChange === 'function') this.onStateChange();
      }).catch(() => {});
    }
  }

  ensureInit() {
    if (this.initialized) {
      if (this.ctx && (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted')) {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.ctx.onstatechange = () => {
      if (this.ctx && this.ctx.state === 'running') {
        this.unlocked = true;
        if (this.menuMusicDesired && !this.menuMusicRunning) {
          this._beginMenuMusicLoop();
        }
      }
      if (typeof this.onStateChange === 'function') this.onStateChange();
    };

    // Master dynamics compressor so BGM + Ambience + SFX + Chimes stay crisp
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 18;
    comp.ratio.value = 4;
    comp.attack.value = 0.005;
    comp.release.value = 0.14;

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : this.volume;

    this.bgmGain = this.ctx.createGain();
    this.bgmGain.gain.value = 0.24;

    this.menuMusicGain = this.ctx.createGain();
    this.menuMusicGain.gain.value = 0.30;

    this.ambienceGain = this.ctx.createGain();
    this.ambienceGain.gain.value = 0.22;

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.68;

    this.paGain = this.ctx.createGain();
    this.paGain.gain.value = 0.42;

    this.bgmGain.connect(comp);
    this.menuMusicGain.connect(comp);
    this.ambienceGain.connect(comp);
    this.sfxGain.connect(comp);
    this.paGain.connect(comp);
    comp.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);

    // Warm analog tube-overdrive curve for the 80s anthem lead guitar synth
    const curveLen = 256;
    this.guitarDriveCurve = new Float32Array(curveLen);
    for (let i = 0; i < curveLen; i++) {
      const x = (i * 2) / curveLen - 1;
      this.guitarDriveCurve[i] = Math.tanh(x * 3.4);
    }

    // Pre-generate 2-second white/pink noise buffer for percussion, splash, whoosh, crowd
    const sr = this.ctx.sampleRate;
    const len = sr * 2;
    this.noiseBuffer = this.ctx.createBuffer(1, len, sr);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    this.initialized = true;

    if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = !!muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.02);
    }
    if (this.muted && 'speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, val));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
    }
  }

  // ==========================================================================
  // 1. 1986 "DANGER ZONE"-INSPIRED HIGH-OCTANE 80s SYNTH-ROCK BGM (GAMEPLAY)
  // ==========================================================================

  startBGM() {
    this.stopMenuMusic();
    this.ensureInit();
    if (!this.ctx || this.bgmRunning) return;
    this.bgmRunning = true;
    this.hurryMode = false;
    this.bpm = 158;
    this.bgmStep = 0;
    this.nextNoteTime = this.ctx.currentTime + 0.06;

    this.bgmTimer = setInterval(() => this._scheduleBGM(), 25);
  }

  setHurryMode(enabled) {
    this.hurryMode = !!enabled;
    this.bpm = enabled ? 172 : 158;
  }

  stopBGM() {
    this.bgmRunning = false;
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  // ==========================================================================
  // 1B. 1986 CARRIER-DECK SYNTH-ROCK ANTHEM (MAIN MENU & RANK SCREEN ONLY)
  // ==========================================================================

  startMenuMusic() {
    this.stopBGM();
    this.menuMusicDesired = true;
    this.ensureInit();
    if (!this.ctx) return;
    if (this.ctx.state === 'running') {
      this._beginMenuMusicLoop();
      if (typeof this.onStateChange === 'function') this.onStateChange();
    } else if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') {
      this.ctx.resume().then(() => {
        if (this.ctx && this.ctx.state === 'running' && this.menuMusicDesired && !this.menuMusicRunning) {
          this._beginMenuMusicLoop();
        }
        if (typeof this.onStateChange === 'function') this.onStateChange();
      }).catch(() => {});
    }
  }

  _beginMenuMusicLoop() {
    if (!this.ctx || !this.menuMusicDesired || this.menuMusicRunning) return;
    this.menuMusicRunning = true;
    this.menuStep = 0;
    this.nextMenuNoteTime = this.ctx.currentTime + 0.06;
    if (this.menuMusicGain) {
      this.menuMusicGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.menuMusicGain.gain.setTargetAtTime(0.30, this.ctx.currentTime, 0.04);
    }
    this.menuMusicTimer = setInterval(() => this._scheduleMenuMusic(), 25);
  }

  stopMenuMusic() {
    this.menuMusicDesired = false;
    this.menuMusicRunning = false;
    if (this.menuMusicTimer) {
      clearInterval(this.menuMusicTimer);
      this.menuMusicTimer = null;
    }
    if (this.menuMusicGain && this.ctx) {
      this.menuMusicGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.menuMusicGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.03);
    }
  }

  _scheduleMenuMusic() {
    if (!this.menuMusicRunning || !this.menuMusicDesired || !this.ctx) return;
    const lookahead = 0.14;
    const stepDur = (60 / this.menuBpm) / 4; // 16th-note grid at 157 BPM (Danger Zone tempo!)

    // 128-step (8-bar) 1986 "Danger Zone"-inspired driving E-minor 80s synth-rock anthem!
    // Iconic Giorgio Moroder 8th-note pulsing synth bass ostinato (E2=40, G2=43, A2=45, B2=47, C2=36, D2=38, C3=48, D3=50)
    const bassPattern = [
      // Bar 0-1: Signature relentless E2 chug with G-A-E / D-E-G rock riff turnarounds
      40, 0, 40, 0,  40, 0, 40, 0,  43, 0, 45, 0,  40, 0, 40, 0,
      40, 0, 40, 0,  40, 0, 40, 0,  38, 0, 38, 0,  40, 0, 43, 0,
      // Bar 2-3: Driving Em -> C -> D -> Em power climb
      40, 0, 40, 0,  40, 0, 52, 0,  48, 0, 48, 0,  50, 0, 50, 0,
      40, 0, 40, 0,  40, 0, 43, 0,  45, 0, 45, 0,  47, 0, 50, 0,
      // Bar 4-5: Anthem Chorus ("Highway to the Danger Zone!" Em -> D -> C -> D)
      40, 0, 40, 0,  40, 0, 40, 0,  38, 0, 38, 0,  38, 0, 38, 0,
      36, 0, 36, 0,  36, 0, 36, 0,  38, 0, 38, 0,  38, 0, 40, 0,
      // Bar 6-7: Soaring afterburner chorus climax (C -> D -> Em -> B/D turnaround)
      48, 0, 48, 0,  48, 0, 48, 0,  50, 0, 50, 0,  50, 0, 50, 0,
      40, 0, 40, 0,  43, 0, 45, 0,  47, 0, 45, 0,  43, 0, 38, 0,
    ];

    // Punchy 80s synth-brass / power-chord pad hits on key accents
    const chordStabs = {
      0:   [[52, 59, 64], 6],  // Em5
      6:   [[52, 59, 64], 4],  // Em5 syncopated punch
      12:  [[55, 62, 67], 4],  // G5
      16:  [[52, 59, 64], 6],  // Em5
      24:  [[50, 57, 62], 4],  // D5
      28:  [[52, 59, 64], 4],  // Em5
      32:  [[52, 59, 64], 6],  // Em5
      40:  [[48, 55, 60], 4],  // C5
      44:  [[50, 57, 62], 4],  // D5
      48:  [[52, 59, 64], 6],  // Em5
      56:  [[57, 64, 69], 4],  // A5
      60:  [[59, 66, 71], 4],  // B5
      64:  [[52, 59, 64], 8],  // Chorus Em5
      72:  [[50, 57, 62], 8],  // Chorus D5
      80:  [[48, 55, 60], 8],  // Chorus C5
      88:  [[50, 57, 62], 8],  // Chorus D5
      96:  [[48, 55, 60], 8],  // Climax C5
      104: [[50, 57, 62], 8],  // Climax D5
      112: [[52, 59, 64], 8],  // Climax Em5
      120: [[59, 66, 71], 4],  // Turnaround B5
      124: [[50, 57, 62], 4],  // Turnaround D5
    };

    // High-energy overdriven 80s rock guitar lead (step -> [midi, durSteps, bendFromMidi])
    const guitarLead = {
      // Bar 0-1: Signature driving E-minor guitar riff
      0:   [64, 3, 62],  // E4 scoop
      4:   [67, 2, 0],   // G4
      6:   [69, 2, 0],   // A4
      8:   [71, 3, 69],  // B4 bend punch!
      11:  [69, 2, 0],   // A4
      13:  [67, 2, 0],   // G4
      16:  [64, 4, 0],   // E4
      22:  [62, 2, 0],   // D4
      24:  [64, 3, 0],   // E4
      28:  [67, 4, 65],  // G4 lift
      // Bar 2-3: Pre-chorus climbing guitar riff
      32:  [64, 3, 0],   // E4
      36:  [67, 2, 0],   // G4
      38:  [71, 2, 0],   // B4
      40:  [72, 4, 71],  // C5
      44:  [74, 4, 72],  // D5
      48:  [76, 6, 74],  // E5 soaring bend!
      56:  [74, 4, 0],   // D5
      60:  [71, 4, 0],   // B4
      // Bar 4-5: Unmistakable syncopated "Highway to the Danger Zone!" chorus hook
      64:  [76, 3, 74],  // E5
      68:  [76, 2, 0],   // E5
      70:  [74, 2, 0],   // D5
      72:  [71, 4, 0],   // B4
      76:  [74, 2, 0],   // D5
      78:  [71, 2, 0],   // B4
      80:  [72, 4, 71],  // C5
      84:  [71, 2, 0],   // B4
      86:  [67, 2, 0],   // G4
      88:  [69, 3, 0],   // A4
      92:  [71, 4, 69],  // B4
      // Bar 6-7: Afterburner guitar solo summit & turnaround
      96:  [72, 3, 0],   // C5
      100: [74, 3, 0],   // D5
      104: [76, 4, 74],  // E5
      108: [79, 4, 76],  // G5 high rock bend!
      112: [76, 6, 0],   // E5 hold
      118: [74, 2, 0],   // D5
      120: [71, 4, 0],   // B4
      124: [69, 2, 0],   // A4
      126: [67, 2, 0],   // G4 -> back to E4
    };

    while (this.nextMenuNoteTime < this.ctx.currentTime + lookahead) {
      const s = this.menuStep % 128;
      const stepInBar = s % 16;
      const t = this.nextMenuNoteTime;

      // 1. Pounding 80s Arena Rock Drums (Kick + Gated Snare + Sizzling Hi-Hat + Crash + Tom Fill)
      if (stepInBar === 0 || stepInBar === 6 || stepInBar === 8 || stepInBar === 14) {
        this._playMenuKick(t);
      }
      if (stepInBar === 4 || stepInBar === 12) {
        this._playMenuGatedSnare(t);
      }
      if (stepInBar % 2 === 0) {
        this._playMenuHiHat(t, stepInBar % 4 === 2 ? 0.075 : 0.042);
      }
      if (s === 0 || s === 64 || s === 96) {
        this._playMenuCrash(t);
      }
      if (s === 122 || s === 124 || s === 126) {
        const tomPitch = [195, 160, 122][(s - 122) / 2];
        this._playMenuTom(t, tomPitch);
      }

      // 2. Relentless Giorgio Moroder 8th-Note Synth Bass Pulse
      const bNote = bassPattern[s];
      if (bNote > 0) {
        this._playMenuBass(t, this._midiToHz(bNote), stepDur * 1.8);
      }

      // 3. Punchy 80s Synth-Brass Power-Chord Stabs
      if (chordStabs[s]) {
        const [chord, cDur] = chordStabs[s];
        this._playMenuPad(t, chord, stepDur * cDur);
      }

      // 4. Overdriven 80s Arena Electric Guitar Lead
      if (guitarLead[s]) {
        const [gMidi, gDur, bendFrom] = guitarLead[s];
        const freq = this._midiToHz(gMidi);
        const startFreq = bendFrom ? this._midiToHz(bendFrom) : freq;
        this._playMenuGuitar(t, startFreq, freq, stepDur * gDur);
      }

      this.nextMenuNoteTime += stepDur;
      this.menuStep++;
    }
  }

  _playMenuPad(t, notes, dur) {
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(950, t);
    filter.frequency.linearRampToValueAtTime(2100, t + Math.min(0.45, dur * 0.45));
    filter.frequency.exponentialRampToValueAtTime(850, t + dur);
    filter.Q.value = 1.4;

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.11, t + 0.12);
    gain.gain.setValueAtTime(0.095, t + Math.max(0.15, dur - 0.15));
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.08);

    filter.connect(gain);
    gain.connect(this.menuMusicGain);

    for (const n of notes) {
      const freq = this._midiToHz(n);
      const o1 = this.ctx.createOscillator();
      const o2 = this.ctx.createOscillator();
      o1.type = 'sawtooth';
      o2.type = 'sawtooth';
      o1.frequency.setValueAtTime(freq, t);
      o2.frequency.setValueAtTime(freq * 1.005, t);
      o1.connect(filter);
      o2.connect(filter);
      o1.start(t);
      o2.start(t);
      o1.stop(t + dur + 0.1);
      o2.stop(t + dur + 0.1);
    }
  }

  _playMenuBell(t, freq, dur) {
    // Classic 1986 DX7 crystalline FM tubular bell chime!
    const car = this.ctx.createOscillator();
    const mod = this.ctx.createOscillator();
    const modGain = this.ctx.createGain();
    const outGain = this.ctx.createGain();

    car.type = 'sine';
    car.frequency.setValueAtTime(freq, t);
    mod.type = 'sine';
    mod.frequency.setValueAtTime(freq * 3.5, t);

    modGain.gain.setValueAtTime(freq * 2.1, t);
    modGain.gain.exponentialRampToValueAtTime(6, t + Math.min(0.55, dur * 0.7));

    outGain.gain.setValueAtTime(0.001, t);
    outGain.gain.linearRampToValueAtTime(0.22, t + 0.008);
    outGain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    mod.connect(modGain);
    modGain.connect(car.frequency);
    car.connect(outGain);
    outGain.connect(this.menuMusicGain);

    car.start(t);
    mod.start(t);
    car.stop(t + dur + 0.04);
    mod.stop(t + dur + 0.04);
  }

  _playMenuGuitar(t, startFreq, targetFreq, dur) {
    // Singing 80s overdriven arena lead synth-guitar with pitch bend & vibrato!
    const o1 = this.ctx.createOscillator();
    const o2 = this.ctx.createOscillator();
    const vib = this.ctx.createOscillator();
    const vibGain = this.ctx.createGain();
    const shaper = this.ctx.createWaveShaper();
    const cabFilter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    o1.type = 'sawtooth';
    o2.type = 'square';
    o1.frequency.setValueAtTime(startFreq, t);
    o2.frequency.setValueAtTime(startFreq * 0.997, t);
    if (startFreq !== targetFreq) {
      o1.frequency.exponentialRampToValueAtTime(targetFreq, t + 0.09);
      o2.frequency.exponentialRampToValueAtTime(targetFreq * 0.997, t + 0.09);
    }

    // Expressive delayed guitar vibrato
    vib.type = 'sine';
    vib.frequency.setValueAtTime(5.6, t);
    vibGain.gain.setValueAtTime(0, t);
    vibGain.gain.linearRampToValueAtTime(targetFreq * 0.012, t + Math.min(0.26, dur * 0.45));
    vib.connect(vibGain);
    vibGain.connect(o1.frequency);
    vibGain.connect(o2.frequency);

    shaper.curve = this.guitarDriveCurve;
    shaper.oversample = '2x';

    cabFilter.type = 'lowpass';
    cabFilter.frequency.setValueAtTime(2900, t);
    cabFilter.frequency.exponentialRampToValueAtTime(1650, t + dur);
    cabFilter.Q.value = 2.6;

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.18, t + 0.02);
    gain.gain.setValueAtTime(0.15, t + Math.max(0.05, dur - 0.1));
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.06);

    o1.connect(shaper);
    o2.connect(shaper);
    shaper.connect(cabFilter);
    cabFilter.connect(gain);
    gain.connect(this.menuMusicGain);

    o1.start(t);
    o2.start(t);
    vib.start(t);
    o1.stop(t + dur + 0.08);
    o2.stop(t + dur + 0.08);
    vib.stop(t + dur + 0.08);
  }

  _playMenuBass(t, freq, dur) {
    const o = this.ctx.createOscillator();
    const f = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(freq, t);
    f.type = 'lowpass';
    f.frequency.setValueAtTime(620, t);
    f.frequency.exponentialRampToValueAtTime(220, t + dur);
    f.Q.value = 1.8;
    g.gain.setValueAtTime(0.30, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(f);
    f.connect(g);
    g.connect(this.menuMusicGain);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  _playMenuKick(t) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(145, t);
    o.frequency.exponentialRampToValueAtTime(40, t + 0.09);
    g.gain.setValueAtTime(0.56, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    o.connect(g);
    g.connect(this.menuMusicGain);
    o.start(t);
    o.stop(t + 0.18);
  }

  _playMenuGatedSnare(t) {
    // Classic 80s gated-reverb snare punch (body tone + thick gated noise burst!)
    const body = this.ctx.createOscillator();
    const bg = this.ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(205, t);
    body.frequency.exponentialRampToValueAtTime(115, t + 0.08);
    bg.gain.setValueAtTime(0.28, t);
    bg.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    body.connect(bg);
    bg.connect(this.menuMusicGain);
    body.start(t);
    body.stop(t + 0.12);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(1650, t);
    f.Q.value = 0.65;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.32, t);
    g.gain.setValueAtTime(0.24, t + 0.11);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
    src.connect(f);
    f.connect(g);
    g.connect(this.menuMusicGain);
    src.start(t);
    src.stop(t + 0.18);
  }

  _playMenuHiHat(t, vol = 0.05) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.setValueAtTime(7800, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
    src.connect(f);
    f.connect(g);
    g.connect(this.menuMusicGain);
    src.start(t);
    src.stop(t + 0.05);
  }

  _playMenuCrash(t) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.setValueAtTime(4800, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
    src.connect(f);
    f.connect(g);
    g.connect(this.menuMusicGain);
    src.start(t);
    src.stop(t + 0.68);
  }

  _playMenuTom(t, startHz) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(startHz, t);
    o.frequency.exponentialRampToValueAtTime(startHz * 0.56, t + 0.14);
    g.gain.setValueAtTime(0.34, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
    o.connect(g);
    g.connect(this.menuMusicGain);
    o.start(t);
    o.stop(t + 0.18);
  }

  _midiToHz(note) {
    return 440 * Math.pow(2, (note - 69) / 12);
  }

  _scheduleBGM() {
    if (!this.bgmRunning || !this.ctx) return;
    const lookahead = 0.12;
    const stepDur = (60 / this.bpm) / 4; // 16th-note grid (16 steps = 1 bar)

    // 128-step (8-bar) 1986 Jet-Fighter Synth-Rock Anthem in E Minor (Danger Zone vibe!)
    // Relentless driving 8th-note pulsing bassline (E2=40, G2=43, A2=45, B2=47, C2=36, D2=38, C3=48, D3=50)
    const bassPattern = [
      // Bar 1-2: Iconic pounding E2 driving pulse with octave/rock turnarounds
      40, 0, 40, 0,  40, 0, 40, 0,  40, 0, 40, 0,  43, 0, 45, 0,
      40, 0, 40, 0,  40, 0, 40, 0,  38, 0, 38, 0,  40, 0, 43, 0,
      // Bar 3-4: Driving Em -> C -> D -> Em power lift
      40, 0, 40, 0,  40, 0, 52, 0,  48, 0, 48, 0,  50, 0, 50, 0,
      40, 0, 40, 0,  40, 0, 43, 0,  45, 0, 45, 0,  47, 0, 50, 0,
      // Bar 5-6: Chorus ("Highway to the Danger Zone!" driving progression: Em -> D -> C -> D)
      40, 0, 40, 0,  40, 0, 40, 0,  38, 0, 38, 0,  38, 0, 38, 0,
      36, 0, 36, 0,  36, 0, 36, 0,  38, 0, 38, 0,  38, 0, 40, 0,
      // Bar 7-8: Soaring climax & afterburner turnaround (C -> D -> Em -> B7/D)
      48, 0, 48, 0,  48, 0, 48, 0,  50, 0, 50, 0,  50, 0, 50, 0,
      40, 0, 40, 0,  43, 0, 45, 0,  47, 0, 45, 0,  43, 0, 38, 0,
    ];

    // Soaring 80s Arena Synth-Guitar Lead Hook (MIDI notes, 0 = rest)
    const leadPattern = [
      // Bar 1-2: Signature punchy E-minor syncopated guitar/synth riff
      64, 0, 0, 64,   67, 0, 69, 0,  71, 0, 69, 67,  64, 0, 0, 0,
      64, 0, 62, 64,  67, 0, 64, 0,  62, 0, 64, 0,   59, 0, 62, 0,
      // Bar 3-4: Pre-chorus climbing tension
      64, 0, 0, 67,   71, 0, 69, 0,  72, 0, 71, 67,  69, 0, 0, 0,
      67, 0, 69, 0,   71, 0, 74, 0,  76, 0, 74, 0,   71, 0, 69, 0,
      // Bar 5-6: High-energy anthem chorus hook
      76, 0, 0, 76,   74, 0, 71, 0,  74, 0, 71, 69,  67, 0, 64, 0,
      72, 0, 0, 72,   71, 0, 67, 0,  69, 0, 71, 74,  76, 0, 0, 0,
      // Bar 7-8: Afterburner guitar climax back into Bar 1
      72, 0, 74, 0,   76, 0, 79, 0,  76, 0, 74, 0,   71, 0, 74, 0,
      76, 0, 76, 0,   74, 0, 71, 0,  69, 0, 67, 64,  62, 0, 64, 0,
    ];

    // Syncopated 80s DX7 Synth-Brass / Power-Chord Guitar Stabs
    const stabSteps = {
      0:   [52, 59, 64], // Em5
      6:   [52, 59, 64], // Em5 punch
      12:  [55, 62, 67], // G5
      16:  [52, 59, 64], // Em5
      24:  [50, 57, 62], // D5
      28:  [52, 59, 64], // Em5
      32:  [52, 59, 64], // Em5
      40:  [48, 55, 60], // C5
      44:  [50, 57, 62], // D5
      48:  [52, 59, 64], // Em5
      56:  [57, 64, 69], // A5
      60:  [59, 66, 71], // B5
      64:  [52, 59, 64], // Chorus Em5
      70:  [52, 59, 64], // Chorus Em5 syncopated
      72:  [50, 57, 62], // Chorus D5
      80:  [48, 55, 60], // Chorus C5
      86:  [48, 55, 60], // Chorus C5 syncopated
      88:  [50, 57, 62], // Chorus D5
      96:  [48, 55, 60], // Climax C5
      104: [50, 57, 62], // Climax D5
      112: [52, 59, 64], // Climax Em5
      120: [59, 66, 71], // Turnaround B5
      124: [50, 57, 62], // Turnaround D5
    };

    while (this.nextNoteTime < this.ctx.currentTime + lookahead) {
      const s = this.bgmStep % 128;
      const barStep = s % 16;
      const t = this.nextNoteTime;

      // Driving 80s Arena Rock Kick: Beats 1, 3, plus propulsive "and-of-2" / pickup syncopation
      if (barStep === 0 || barStep === 6 || barStep === 8 || barStep === 14) {
        this._playDrumKick(t);
      }
      // Big 80s Gated Rock Snare on beats 2 & 4 (plus fill roll on last beat of Bar 8!)
      if (barStep === 4 || barStep === 12 || (s >= 124 && s % 2 === 0)) {
        this._playDrumSnare(t);
      }
      // Sizzling 8th-note rock hi-hats (extra crisp open accent on bar starts)
      if (barStep % 2 === 0) {
        const isCrash = s === 0 || s === 64 || s === 96;
        this._playHiHat(t, isCrash ? 0.09 : barStep % 4 === 2 ? 0.055 : 0.032, isCrash ? 0.16 : 0.038);
      }

      // Driving 8th-note Synth Bass Pulse
      const bNote = bassPattern[s];
      if (bNote > 0) {
        this._playFMBass(t, this._midiToHz(bNote), stepDur * 1.75);
      }

      // Soaring Overdriven Synth-Guitar Lead Hook
      const lNote = leadPattern[s];
      if (lNote > 0) {
        this._playFMLead(t, this._midiToHz(lNote), stepDur * 2.1);
      }

      // Iconic 80s Power-Chord Synth Brass Stabs
      if (stabSteps[s]) {
        this._playBrassStab(t, stabSteps[s], stepDur * 2.6);
      }

      this.nextNoteTime += stepDur;
      this.bgmStep++;
    }
  }

  _playFMBass(t, freq, dur) {
    const car = this.ctx.createOscillator();
    const sub = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const outGain = this.ctx.createGain();

    car.type = 'sawtooth';
    car.frequency.setValueAtTime(freq, t);
    sub.type = 'square';
    sub.frequency.setValueAtTime(freq * 0.5, t);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1450, t);
    filter.frequency.exponentialRampToValueAtTime(340, t + Math.min(0.14, dur));
    filter.Q.value = 3.2;

    outGain.gain.setValueAtTime(0.36, t);
    outGain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    car.connect(filter);
    sub.connect(filter);
    filter.connect(outGain);
    outGain.connect(this.bgmGain);

    car.start(t);
    sub.start(t);
    car.stop(t + dur + 0.02);
    sub.stop(t + dur + 0.02);
  }

  _playFMLead(t, freq, dur) {
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const shaper = this.ctx.createWaveShaper();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc1.type = 'sawtooth';
    osc2.type = 'sawtooth';
    osc1.frequency.setValueAtTime(freq, t);
    osc2.frequency.setValueAtTime(freq * 1.006, t); // 80s arena rock guitar chorus detune

    if (this.guitarDriveCurve) {
      shaper.curve = this.guitarDriveCurve;
      shaper.oversample = '2x';
    }

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3800, t);
    filter.frequency.exponentialRampToValueAtTime(1450, t + dur);
    filter.Q.value = 2.4;

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.14, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    osc1.connect(shaper);
    osc2.connect(shaper);
    shaper.connect(filter);
    filter.connect(gain);
    gain.connect(this.bgmGain);

    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + dur + 0.02);
    osc2.stop(t + dur + 0.02);
  }

  _playBrassStab(t, notes, dur) {
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3100, t);
    filter.frequency.exponentialRampToValueAtTime(780, t + dur);
    filter.Q.value = 1.6;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.10, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    filter.connect(gain);
    gain.connect(this.bgmGain);

    for (const n of notes) {
      const o = this.ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(this._midiToHz(n), t);
      o.connect(filter);
      o.start(t);
      o.stop(t + dur + 0.02);
    }
  }

  _playDrumKick(t) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(165, t);
    o.frequency.exponentialRampToValueAtTime(44, t + 0.075);
    g.gain.setValueAtTime(0.58, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    o.connect(g);
    g.connect(this.bgmGain);
    o.start(t);
    o.stop(t + 0.12);
  }

  _playDrumSnare(t) {
    // Punchy 80s gated-reverb rock snare (noise burst + crisp body tone)
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(1750, t);
    f.Q.value = 0.65;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.32, t);
    g.gain.setValueAtTime(0.24, t + 0.06);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    src.connect(f);
    f.connect(g);
    g.connect(this.bgmGain);
    src.start(t);
    src.stop(t + 0.15);

    const body = this.ctx.createOscillator();
    const bg = this.ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(210, t);
    body.frequency.exponentialRampToValueAtTime(115, t + 0.06);
    bg.gain.setValueAtTime(0.22, t);
    bg.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    body.connect(bg);
    bg.connect(this.bgmGain);
    body.start(t);
    body.stop(t + 0.08);
  }

  _playHiHat(t, vol = 0.04, dur = 0.036) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.setValueAtTime(dur > 0.08 ? 5200 : 7600, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.bgmGain);
    src.start(t);
    src.stop(t + dur + 0.01);
  }

  // ==========================================================================
  // 2. LAYERED AIRPORT TERMINAL AMBIENCE (Crowd Hum, PA Chimes, Suitcase, Jet)
  // ==========================================================================

  startAirportAmbience() {
    this.ensureInit();
    if (!this.ctx || this.ambienceRunning) return;
    this.ambienceRunning = true;

    // A. Continuous filtered pink/brown noise bed (terminal crowd murmur)
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 620;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 420;
    bp.Q.value = 0.65;

    const bedGain = this.ctx.createGain();
    bedGain.gain.value = 0.28;

    // Subtle slow breathing LFO on crowd murmur
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.22;
    lfoGain.gain.value = 0.06;
    lfo.connect(lfoGain);
    lfoGain.connect(bedGain.gain);

    src.connect(lp);
    lp.connect(bp);
    bp.connect(bedGain);
    bedGain.connect(this.ambienceGain);

    src.start();
    lfo.start();
    this.ambienceNodes.push(src, lfo);

    // B. Periodic Rolling Suitcase Clacks on concourse floor tiles
    const rollTimer = setInterval(() => {
      if (this.ambienceRunning && !this.muted) {
        this._playRollingSuitcaseClacks();
      }
    }, 3600);
    this.ambienceTimers.push(rollTimer);

    // C. Occasional Distant Muffled Jet Turbine Hum outside terminal windows
    const jetTimer = setInterval(() => {
      if (this.ambienceRunning && !this.muted) {
        this._playDistantJetHum();
      }
    }, 9500);
    this.ambienceTimers.push(jetTimer);

    // D. Periodic Airport PA Intercom Chime + soft boarding flavor
    const paLines = [
      'Now boarding Gate B 7',
      'Flight 19 87 to Dallas now boarding',
      'Now boarding Gate C 12',
    ];
    let paIdx = 0;
    const paTimer = setInterval(() => {
      if (this.ambienceRunning && !this.muted) {
        this.playPAChime(false);
        const line = paLines[paIdx % paLines.length];
        paIdx++;
        // Only speak subtle PA flavor if nothing urgent is speaking
        setTimeout(() => {
          if (this.ambienceRunning && !this.muted && 'speechSynthesis' in window && !window.speechSynthesis.speaking) {
            this.speak(line, { rate: 1.05, pitch: 0.96, volume: 0.45, priority: false });
          }
        }, 620);
      }
    }, 11500);
    this.ambienceTimers.push(paTimer);
  }

  stopAirportAmbience() {
    this.ambienceRunning = false;
    for (const n of this.ambienceNodes) {
      try { n.stop(); } catch (_) {}
    }
    this.ambienceNodes = [];
    for (const id of this.ambienceTimers) {
      clearInterval(id);
    }
    this.ambienceTimers = [];
  }

  playPAChime(urgent = false) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    // Classic warm 3-note or 4-note Airport PA Bell Chime with subtle echo tail
    const notes = urgent ? [523.25, 659.25, 783.99, 1046.5] : [659.25, 523.25, 783.99];
    const spacing = urgent ? 0.14 : 0.21;

    // Simple delay line for concourse PA reverb feel
    const delay = this.ctx.createDelay(0.4);
    delay.delayTime.value = 0.19;
    const fb = this.ctx.createGain();
    fb.gain.value = 0.28;
    delay.connect(fb);
    fb.connect(delay);
    delay.connect(this.paGain);

    notes.forEach((freq, i) => {
      const t = now + i * spacing;
      const o1 = this.ctx.createOscillator();
      const o2 = this.ctx.createOscillator();
      const g = this.ctx.createGain();

      o1.type = 'sine';
      o2.type = 'triangle';
      o1.frequency.setValueAtTime(freq, t);
      o2.frequency.setValueAtTime(freq * 2.0, t); // warm bell harmonic

      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.32, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.65);

      const g2 = this.ctx.createGain();
      g2.gain.value = 0.15;

      o1.connect(g);
      o2.connect(g2);
      g2.connect(g);
      g.connect(this.paGain);
      g.connect(delay);

      o1.start(t);
      o2.start(t);
      o1.stop(t + 0.7);
      o2.stop(t + 0.7);
    });
  }

  _playRollingSuitcaseClacks() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    // 5 subtle rhythmic tile-seam clacks
    for (let i = 0; i < 5; i++) {
      const t = now + i * 0.16;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(480 + (i % 2) * 140, t);
      bp.Q.value = 3.0;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.032);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.ambienceGain);
      src.start(t);
      src.stop(t + 0.04);
    }
  }

  _playDistantJetHum() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(160, now);
    lp.frequency.linearRampToValueAtTime(340, now + 1.5);
    lp.frequency.linearRampToValueAtTime(130, now + 3.4);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 1.4);
    g.gain.exponentialRampToValueAtTime(0.001, now + 3.5);

    src.connect(lp);
    lp.connect(g);
    g.connect(this.ambienceGain);
    src.start(now);
    src.stop(now + 3.6);
  }

  // ==========================================================================
  // 3. THROWING, MISS, UI & COUNTDOWN SFX
  // ==========================================================================

  playThrow() {
    this.ensureInit();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // Snappy fabric whip / whoosh
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2200, now);
    bp.frequency.exponentialRampToValueAtTime(420, now + 0.13);
    bp.Q.value = 1.6;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.45, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.15);

    // Subtle crisp buckle whip-snap
    const o = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(720, now);
    o.frequency.exponentialRampToValueAtTime(210, now + 0.055);
    og.gain.setValueAtTime(0.2, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    o.connect(og);
    og.connect(this.sfxGain);
    o.start(now);
    o.stop(now + 0.065);
  }

  playMiss() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(140, now);
    o.frequency.exponentialRampToValueAtTime(60, now + 0.07);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    o.connect(g);
    g.connect(this.sfxGain);
    o.start(now);
    o.stop(now + 0.085);
  }

  playCountdownBeep(finalSecond = false) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'square';
    o.frequency.setValueAtTime(finalSecond ? 1320 : 880, now);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    o.connect(g);
    g.connect(this.sfxGain);
    o.start(now);
    o.stop(now + 0.14);
  }

  playStartCoin() {
    this.ensureInit();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    // Iconic 1987 Sega coin / start double chime (B5 -> E6)
    [987.77, 1318.51].forEach((freq, i) => {
      const t = now + i * 0.08;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'square';
      o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.25, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      o.connect(g);
      g.connect(this.sfxGain);
      o.start(t);
      o.stop(t + 0.26);
    });
  }

  playTimeUp() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    // Arcade round-end horn / gong cadence
    [659.25, 587.33, 523.25, 392.0].forEach((freq, i) => {
      const t = now + i * 0.11;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.28, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + (i === 3 ? 0.45 : 0.12));
      o.connect(g);
      g.connect(this.sfxGain);
      o.start(t);
      o.stop(t + 0.48);
    });
  }

  playTallyTick() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'square';
    o.frequency.setValueAtTime(1046.5, now);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    o.connect(g);
    g.connect(this.sfxGain);
    o.start(now);
    o.stop(now + 0.05);
  }

  // ==========================================================================
  // 4. DISTINCT CHARACTER HIT SFX (Pilot + All 5 Unique Traveler Reactions!)
  // ==========================================================================

  playPilotHit(streakCount = 1) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // 1. Crisp lanyard snap/click around the pilot's neck
    const snap = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    snap.type = 'triangle';
    snap.frequency.setValueAtTime(1600, now);
    snap.frequency.exponentialRampToValueAtTime(420, now + 0.03);
    sg.gain.setValueAtTime(0.35, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    snap.connect(sg);
    sg.connect(this.sfxGain);
    snap.start(now);
    snap.stop(now + 0.04);

    // 2. Bright 16-bit rising power-up chime (shifts up across the 7-pilot streak!)
    const baseShift = Math.min(6, (streakCount - 1) % 7);
    const semitones = [0, 4, 7, 12];
    const baseMidi = 72 + baseShift;
    semitones.forEach((st, idx) => {
      const t = now + 0.02 + idx * 0.042;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = idx === 3 ? 'square' : 'triangle';
      o.frequency.setValueAtTime(this._midiToHz(baseMidi + st), t);
      g.gain.setValueAtTime(0.26, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      o.connect(g);
      g.connect(this.sfxGain);
      o.start(t);
      o.stop(t + 0.2);
    });
  }

  playRaiseTheStandardFanfare() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    // Triumphant 1987 Sega System 16 Brass + Chime Streak Fanfare!
    const chords = [
      { t: 0.00, notes: [65, 69, 72, 77], dur: 0.14 },
      { t: 0.13, notes: [67, 71, 74, 79], dur: 0.14 },
      { t: 0.26, notes: [72, 76, 79, 84], dur: 0.42 },
    ];
    for (const c of chords) {
      for (const n of c.notes) {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(this._midiToHz(n), now + c.t);
        const f = this.ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.setValueAtTime(3600, now + c.t);
        f.frequency.exponentialRampToValueAtTime(1400, now + c.t + c.dur);
        g.gain.setValueAtTime(0.14, now + c.t);
        g.gain.exponentialRampToValueAtTime(0.001, now + c.t + c.dur);
        o.connect(f);
        f.connect(g);
        g.connect(this.sfxGain);
        o.start(now + c.t);
        o.stop(now + c.t + c.dur + 0.02);
      }
    }
  }

  playTravelerHit(type) {
    if (!this.ctx) return;
    switch (type) {
      case 'coffee':   this._sfxCoffeeSplash(); break;
      case 'stroller': this._sfxBabyCry(); break;
      case 'suitcase': this._sfxSuitcaseTumble(); break;
      case 'tourist':    this._sfxTouristBoing(); break;
      case 'phone':      this._sfxPhoneFumble(); break;
      case 'wheelchair': this._sfxWheelchairHit(); break;
      default:           this._playPenaltyBuzzer(this.ctx.currentTime); break;
    }
  }

  // Background Potted Plant Hit: crisp ceramic/planter shatter + leafy rustle + floor thud (no penalty buzzer!)
  playPlantBreak() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // 1. Crisp ceramic/metal planter crack burst (highpass noise)
    const crack = this.ctx.createBufferSource();
    crack.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(2400, now);
    hp.frequency.exponentialRampToValueAtTime(900, now + 0.16);
    hp.Q.value = 1.6;
    const cg = this.ctx.createGain();
    cg.gain.setValueAtTime(0.45, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    crack.connect(hp);
    hp.connect(cg);
    cg.connect(this.sfxGain);
    crack.start(now);
    crack.stop(now + 0.19);

    // 2. Clattering pot shards (3 short metallic/ceramic pings)
    [0.02, 0.09, 0.17].forEach((dt, i) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      const base = 1350 - i * 240;
      o.frequency.setValueAtTime(base, now + dt);
      o.frequency.exponentialRampToValueAtTime(base * 0.52, now + dt + 0.06);
      g.gain.setValueAtTime(0.18, now + dt);
      g.gain.exponentialRampToValueAtTime(0.001, now + dt + 0.07);
      o.connect(g);
      g.connect(this.sfxGain);
      o.start(now + dt);
      o.stop(now + dt + 0.08);
    });

    // 3. Dull topple thud when plant hits the concourse floor
    const thud = this.ctx.createOscillator();
    const tg = this.ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(145, now + 0.24);
    thud.frequency.exponentialRampToValueAtTime(52, now + 0.36);
    tg.gain.setValueAtTime(0.28, now + 0.24);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    thud.connect(tg);
    tg.connect(this.sfxGain);
    thud.start(now + 0.24);
    thud.stop(now + 0.40);
  }

  // JET COFFEE Sign Hit: bracket snap + tumbling wooden sign clatter on concourse floor!
  playSignFall() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // 1. Metallic bracket snap
    const snap = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    snap.type = 'square';
    snap.frequency.setValueAtTime(920, now);
    snap.frequency.exponentialRampToValueAtTime(280, now + 0.08);
    sg.gain.setValueAtTime(0.22, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    snap.connect(sg);
    sg.connect(this.sfxGain);
    snap.start(now);
    snap.stop(now + 0.10);

    // 2. Heavy wooden sign crash + bounce clatter when it hits the floor (~0.24s and ~0.37s)
    [0.24, 0.37].forEach((dt, idx) => {
      const t = now + dt;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(idx === 0 ? 640 : 880, t);
      bp.Q.value = 1.8;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(idx === 0 ? 0.46 : 0.24, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.sfxGain);
      src.start(t);
      src.stop(t + 0.13);

      const th = this.ctx.createOscillator();
      const tg = this.ctx.createGain();
      th.type = 'triangle';
      th.frequency.setValueAtTime(idx === 0 ? 185 : 230, t);
      th.frequency.exponentialRampToValueAtTime(62, t + 0.11);
      tg.gain.setValueAtTime(idx === 0 ? 0.32 : 0.16, t);
      tg.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      th.connect(tg);
      tg.connect(this.sfxGain);
      th.start(t);
      th.stop(t + 0.13);
    });
  }

  // Airport Trash Can Hit: hollow metallic bin clang + rattling spilled cans/trash!
  playTrashHit() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // 1. Hollow metallic bin clang (dual detuned triangle/square rings)
    [420, 615].forEach((freq, i) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = i === 0 ? 'triangle' : 'square';
      o.frequency.setValueAtTime(freq, now);
      o.frequency.exponentialRampToValueAtTime(freq * 0.72, now + 0.18);
      g.gain.setValueAtTime(i === 0 ? 0.28 : 0.11, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.20);
      o.connect(g);
      g.connect(this.sfxGain);
      o.start(now);
      o.stop(now + 0.22);
    });

    // 2. Rattling tin can & paper trash spilling onto the floor
    [0.08, 0.16, 0.23, 0.31].forEach((dt, i) => {
      const t = now + dt;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      const f = 1480 - i * 210 + (i % 2) * 190;
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 0.55, t + 0.05);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      o.connect(g);
      g.connect(this.sfxGain);
      o.start(t);
      o.stop(t + 0.07);
    });
  }

  // Terminal Window Shatter: crisp high-frequency glass burst + cascading crystalline shards!
  playGlassBreak() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // 1. Sharp glass crash burst (high-passed white noise)
    const burst = this.ctx.createBufferSource();
    burst.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(2600, now);
    const bg = this.ctx.createGain();
    bg.gain.setValueAtTime(0.38, now);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    burst.connect(hp);
    hp.connect(bg);
    bg.connect(this.sfxGain);
    burst.start(now);
    burst.stop(now + 0.24);

    // 2. Sparkling falling glass shard tinkles
    const freqs = [3120, 2640, 3880, 2240, 3420, 1980, 2940];
    freqs.forEach((f, i) => {
      const t = now + 0.02 + i * 0.032;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = i % 2 === 0 ? 'triangle' : 'sine';
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 0.82, t + 0.055);
      g.gain.setValueAtTime(0.14 * (1 - i * 0.09), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      o.connect(g);
      g.connect(this.sfxGain);
      o.start(t);
      o.stop(t + 0.065);
    });
  }

  _playPenaltyBuzzer(t, delay = 0.08) {
    const start = t + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(195, start);
    o.frequency.linearRampToValueAtTime(125, start + 0.22);
    g.gain.setValueAtTime(0.22, start);
    g.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
    o.connect(g);
    g.connect(this.sfxGain);
    o.start(start);
    o.stop(start + 0.26);
  }

  // 1. Coffee Commuter: scalding espresso steam hiss + massive wet splash + glug drops + cup bounce + startled "HOT!" yelp
  _sfxCoffeeSplash() {
    const now = this.ctx.currentTime;

    // A. Scalding hot steam hiss ("PSSSSHHHT!")
    const steam = this.ctx.createBufferSource();
    steam.buffer = this.noiseBuffer;
    const shp = this.ctx.createBiquadFilter();
    shp.type = 'highpass';
    shp.frequency.setValueAtTime(3200, now);
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.42, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    steam.connect(shp);
    shp.connect(sg);
    sg.connect(this.sfxGain);
    steam.start(now);
    steam.stop(now + 0.26);

    // B. Massive wet coffee SPLASH (two layered sweeping liquid noise bursts!)
    [0.0, 0.05].forEach((dt, idx) => {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(idx === 0 ? 2100 : 1200, now + dt);
      bp.frequency.exponentialRampToValueAtTime(240, now + dt + 0.28);
      bp.Q.value = 1.2;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(idx === 0 ? 0.72 : 0.48, now + dt);
      g.gain.exponentialRampToValueAtTime(0.001, now + dt + 0.30);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.sfxGain);
      src.start(now + dt);
      src.stop(now + dt + 0.32);
    });

    // C. Comedic wet liquid "bloop-bloop!" splatter drops
    [0.08, 0.17].forEach((dt, i) => {
      const b = this.ctx.createOscillator();
      const bg = this.ctx.createGain();
      b.type = 'sine';
      b.frequency.setValueAtTime(320 + i * 110, now + dt);
      b.frequency.exponentialRampToValueAtTime(860 + i * 160, now + dt + 0.065);
      bg.gain.setValueAtTime(0.30, now + dt);
      bg.gain.exponentialRampToValueAtTime(0.001, now + dt + 0.075);
      b.connect(bg);
      bg.connect(this.sfxGain);
      b.start(now + dt);
      b.stop(now + dt + 0.08);
    });

    // D. Hollow plastic cup tumbling clatter (4 rapid bounces)
    [0.07, 0.16, 0.24, 0.30].forEach((dt, i) => {
      const o = this.ctx.createOscillator();
      const cg = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(760 + i * 105, now + dt);
      o.frequency.exponentialRampToValueAtTime(260, now + dt + 0.055);
      cg.gain.setValueAtTime(0.34 / (1 + i * 0.45), now + dt);
      cg.gain.exponentialRampToValueAtTime(0.001, now + dt + 0.06);
      o.connect(cg);
      cg.connect(this.sfxGain);
      o.start(now + dt);
      o.stop(now + dt + 0.065);
    });

    // E. Startled "WHOA—HOT!" cartoon pitch yelp + buzzer
    const yelp = this.ctx.createOscillator();
    const yg = this.ctx.createGain();
    yelp.type = 'sawtooth';
    yelp.frequency.setValueAtTime(360, now + 0.04);
    yelp.frequency.exponentialRampToValueAtTime(780, now + 0.14);
    yelp.frequency.exponentialRampToValueAtTime(290, now + 0.28);
    yg.gain.setValueAtTime(0.24, now + 0.04);
    yg.gain.exponentialRampToValueAtTime(0.001, now + 0.30);
    yelp.connect(yg);
    yg.connect(this.sfxGain);
    yelp.start(now + 0.04);
    yelp.stop(now + 0.32);

    this._playPenaltyBuzzer(now, 0.22);
  }

  // 2. Parent with Stroller/Baby: sharp stroller brake squeal + huge 4-beat dramatic "WAAAAH! WAAAAH! WAAAAH!" baby wail!
  _sfxBabyCry() {
    const now = this.ctx.currentTime;

    // A. Sudden stroller wheel brake screech
    const sk = this.ctx.createOscillator();
    const skg = this.ctx.createGain();
    sk.type = 'sawtooth';
    sk.frequency.setValueAtTime(2200, now);
    sk.frequency.exponentialRampToValueAtTime(1450, now + 0.09);
    skg.gain.setValueAtTime(0.18, now);
    skg.gain.exponentialRampToValueAtTime(0.001, now + 0.10);
    sk.connect(skg);
    skg.connect(this.sfxGain);
    sk.start(now);
    sk.stop(now + 0.11);

    // B. Exaggerated 4-beat retro baby wail ("WAAAAH! WAAAAH! WAAAAH! WAH!")
    const wails = [
      { dt: 0.04, dur: 0.22, startF: 680, peakF: 1080, endF: 520, vol: 0.56 },
      { dt: 0.29, dur: 0.24, startF: 720, peakF: 1140, endF: 500, vol: 0.58 },
      { dt: 0.56, dur: 0.24, startF: 690, peakF: 1060, endF: 470, vol: 0.54 },
      { dt: 0.83, dur: 0.18, startF: 640, peakF: 940,  endF: 430, vol: 0.42 },
    ];
    wails.forEach((w) => {
      const t = now + w.dt;
      const o = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lfoG = this.ctx.createGain();
      const bp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();

      o.type = 'sawtooth';
      o.frequency.setValueAtTime(w.startF, t);
      o.frequency.linearRampToValueAtTime(w.peakF, t + 0.055);
      o.frequency.exponentialRampToValueAtTime(w.endF, t + w.dur);

      // Intense crying vibrato wobble!
      lfo.frequency.value = 22;
      lfoG.gain.value = 38;
      lfo.connect(lfoG);
      lfoG.connect(o.frequency);

      // Piercing baby nasal formant filter
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1450, t);
      bp.Q.value = 2.1;

      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(w.vol, t + 0.025);
      g.gain.setValueAtTime(w.vol * 0.88, t + w.dur * 0.65);
      g.gain.exponentialRampToValueAtTime(0.001, t + w.dur);

      o.connect(bp);
      bp.connect(g);
      g.connect(this.sfxGain);
      o.start(t);
      lfo.start(t);
      o.stop(t + w.dur + 0.02);
      lfo.stop(t + w.dur + 0.02);
    });

    this._playPenaltyBuzzer(now, 0.04);
  }

  // 3. Rushing Suitcase Traveler: cartoon slip-whistle + luggage latch POP! + heavy crash thud + frantic wheel spin + "OOOOF!"
  _sfxSuitcaseTumble() {
    const now = this.ctx.currentTime;

    // A. Classic cartoon slip-whistle swoop!
    const slip = this.ctx.createOscillator();
    const slg = this.ctx.createGain();
    slip.type = 'sine';
    slip.frequency.setValueAtTime(420, now);
    slip.frequency.exponentialRampToValueAtTime(1680, now + 0.11);
    slip.frequency.exponentialRampToValueAtTime(220, now + 0.24);
    slg.gain.setValueAtTime(0.36, now);
    slg.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    slip.connect(slg);
    slg.connect(this.sfxGain);
    slip.start(now);
    slip.stop(now + 0.28);

    // B. Heavy suitcase SLAM + double crash thud!
    [0.10, 0.24].forEach((dt, idx) => {
      const thud = this.ctx.createOscillator();
      const tg = this.ctx.createGain();
      thud.type = 'sine';
      thud.frequency.setValueAtTime(idx === 0 ? 190 : 140, now + dt);
      thud.frequency.exponentialRampToValueAtTime(36, now + dt + 0.16);
      tg.gain.setValueAtTime(idx === 0 ? 0.68 : 0.44, now + dt);
      tg.gain.exponentialRampToValueAtTime(0.001, now + dt + 0.18);
      thud.connect(tg);
      tg.connect(this.sfxGain);
      thud.start(now + dt);
      thud.stop(now + dt + 0.19);
    });

    // C. Suitcase spring-latch POP-BURST! (clothes bursting out!)
    const pop = this.ctx.createOscillator();
    const pg = this.ctx.createGain();
    pop.type = 'triangle';
    pop.frequency.setValueAtTime(260, now + 0.12);
    pop.frequency.exponentialRampToValueAtTime(1180, now + 0.17);
    pg.gain.setValueAtTime(0.42, now + 0.12);
    pg.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    pop.connect(pg);
    pg.connect(this.sfxGain);
    pop.start(now + 0.12);
    pop.stop(now + 0.20);

    // D. Rapid frantic 8-click tumbling luggage wheel spin-out!
    for (let i = 0; i < 8; i++) {
      const t = now + 0.12 + i * 0.036;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(1250 - i * 85, t);
      f.Q.value = 2.8;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.36, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
      src.connect(f);
      f.connect(g);
      g.connect(this.sfxGain);
      src.start(t);
      src.stop(t + 0.034);
    }

    // E. Deep comedic "OOOOF!" downward belly-flop groan
    const slide = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    slide.type = 'sawtooth';
    slide.frequency.setValueAtTime(310, now + 0.18);
    slide.frequency.exponentialRampToValueAtTime(84, now + 0.44);
    sg.gain.setValueAtTime(0.28, now + 0.18);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
    slide.connect(sg);
    sg.connect(this.sfxGain);
    slide.start(now + 0.18);
    slide.stop(now + 0.48);
  }

  // 4. Vacation Tourist: DSLR camera shutter KA-CHICK! + flash whine + huge elastic spring BOIOIOIOING! + grumpy "#!@%!" mutter
  _sfxTouristBoing() {
    const now = this.ctx.currentTime;

    // A. Crisp Tourist Camera Shutter "KA-CHICK!" (double mechanical click)
    [0.0, 0.045].forEach((dt, idx) => {
      const clk = this.ctx.createBufferSource();
      clk.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(idx === 0 ? 3400 : 2600, now + dt);
      hp.Q.value = 2.4;
      const cg = this.ctx.createGain();
      cg.gain.setValueAtTime(0.52, now + dt);
      cg.gain.exponentialRampToValueAtTime(0.001, now + dt + 0.032);
      clk.connect(hp);
      hp.connect(cg);
      cg.connect(this.sfxGain);
      clk.start(now + dt);
      clk.stop(now + dt + 0.036);
    });

    // B. Rising camera flash-bulb capacitor whine ("zeeeee-PING!")
    const flash = this.ctx.createOscillator();
    const fg = this.ctx.createGain();
    flash.type = 'sine';
    flash.frequency.setValueAtTime(1400, now + 0.05);
    flash.frequency.exponentialRampToValueAtTime(3600, now + 0.24);
    fg.gain.setValueAtTime(0.14, now + 0.05);
    fg.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    flash.connect(fg);
    fg.connect(this.sfxGain);
    flash.start(now + 0.05);
    flash.stop(now + 0.27);

    // C. GIANT Exaggerated Elastic Cartoon Spring "BOIOIOIOING!!" (sunhat bouncing off-kilter!)
    const boing = this.ctx.createOscillator();
    const bLfo = this.ctx.createOscillator();
    const bLfoG = this.ctx.createGain();
    const bg = this.ctx.createGain();
    boing.type = 'triangle';
    boing.frequency.setValueAtTime(175, now + 0.03);
    boing.frequency.exponentialRampToValueAtTime(740, now + 0.13);
    boing.frequency.exponentialRampToValueAtTime(240, now + 0.38);
    bLfo.frequency.value = 26;
    bLfoG.gain.value = 85;
    bLfo.connect(bLfoG);
    bLfoG.connect(boing.frequency);
    bg.gain.setValueAtTime(0.54, now + 0.03);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.40);
    boing.connect(bg);
    bg.connect(this.sfxGain);
    boing.start(now + 0.03);
    bLfo.start(now + 0.03);
    boing.stop(now + 0.42);
    bLfo.stop(now + 0.42);

    // D. Grumpy 4-syllable cartoon tourist mutter ("#!@%!")
    [0.22, 0.30, 0.38, 0.46].forEach((dt, i) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sawtooth';
      const freqs = [210, 155, 240, 138];
      o.frequency.setValueAtTime(freqs[i], now + dt);
      o.frequency.linearRampToValueAtTime(freqs[i] * 0.82, now + dt + 0.065);
      g.gain.setValueAtTime(0.28, now + dt);
      g.gain.exponentialRampToValueAtTime(0.001, now + dt + 0.07);
      o.connect(g);
      g.connect(this.sfxGain);
      o.start(now + dt);
      o.stop(now + dt + 0.075);
    });
  }

  // 5. Headphones / Phone Walker: DJ record-scratch headphone rip + phone DING-BLOOP! + huge flying BWOOOOP! + double juggle catch!
  _sfxPhoneFumble() {
    const now = this.ctx.currentTime;

    // A. DJ Record-Scratch / Headphone Rip-Out ("ZRRRT-CHIRP!")
    const scr = this.ctx.createOscillator();
    const scg = this.ctx.createGain();
    scr.type = 'sawtooth';
    scr.frequency.setValueAtTime(980, now);
    scr.frequency.exponentialRampToValueAtTime(180, now + 0.055);
    scr.frequency.exponentialRampToValueAtTime(1240, now + 0.10);
    scg.gain.setValueAtTime(0.32, now);
    scg.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    scr.connect(scg);
    scg.connect(this.sfxGain);
    scr.start(now);
    scr.stop(now + 0.12);

    // B. Crisp Smartphone Notification "DING-BLOOP!" chime
    [
      { dt: 0.05, f: 1174.66 }, // D6
      { dt: 0.12, f: 1567.98 }, // G6
    ].forEach((n) => {
      const d = this.ctx.createOscillator();
      const dg = this.ctx.createGain();
      d.type = 'sine';
      d.frequency.setValueAtTime(n.f, now + n.dt);
      dg.gain.setValueAtTime(0.28, now + n.dt);
      dg.gain.exponentialRampToValueAtTime(0.001, now + n.dt + 0.11);
      d.connect(dg);
      dg.connect(this.sfxGain);
      d.start(now + n.dt);
      d.stop(now + n.dt + 0.12);
    });

    // C. Giant comedic skyward phone launch "BWOOOOOOP!"
    const bw = this.ctx.createOscillator();
    const bg = this.ctx.createGain();
    bw.type = 'sine';
    bw.frequency.setValueAtTime(290, now + 0.08);
    bw.frequency.exponentialRampToValueAtTime(1920, now + 0.26);
    bg.gain.setValueAtTime(0.42, now + 0.08);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    bw.connect(bg);
    bg.connect(this.sfxGain);
    bw.start(now + 0.08);
    bw.stop(now + 0.29);

    // D. Double panic juggle catch ("BOP-POP!")
    [0.27, 0.35].forEach((dt, idx) => {
      const pop = this.ctx.createOscillator();
      const pg = this.ctx.createGain();
      pop.type = 'triangle';
      pop.frequency.setValueAtTime(idx === 0 ? 780 : 1080, now + dt);
      pop.frequency.exponentialRampToValueAtTime(260, now + dt + 0.055);
      pg.gain.setValueAtTime(0.40, now + dt);
      pg.gain.exponentialRampToValueAtTime(0.001, now + dt + 0.06);
      pop.connect(pg);
      pg.connect(this.sfxGain);
      pop.start(now + dt);
      pop.stop(now + dt + 0.065);
    });

    this._playPenaltyBuzzer(now, 0.32);
  }

  // 6. Airport Worker + Wheelchair: squeaky wheel brake spin ("EEK-EEK-EEK!") + mobility horn ("HONK-HONK!") + startled grandma "OH MYYYY!" + wheelie CLANK!
  _sfxWheelchairHit() {
    const now = this.ctx.currentTime;

    // A. Exaggerated rapid squeaky wheelchair wheel spin ("EEK-EEK-EEK!")
    [0.0, 0.11, 0.22].forEach((dt, idx) => {
      const t = now + dt;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(1280 + idx * 140, t);
      o.frequency.exponentialRampToValueAtTime(2150 + idx * 120, t + 0.048);
      o.frequency.exponentialRampToValueAtTime(1020, t + 0.095);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.36, t + 0.014);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.105);
      o.connect(g);
      g.connect(this.sfxGain);
      o.start(t);
      o.stop(t + 0.115);
    });

    // B. Comedic classic mobility/bulb horn double honk ("HONK-HONK!")
    [0.05, 0.19].forEach((dt) => {
      const t = now + dt;
      const h = this.ctx.createOscillator();
      const bp = this.ctx.createBiquadFilter();
      const hg = this.ctx.createGain();
      h.type = 'sawtooth';
      h.frequency.setValueAtTime(415, t);
      h.frequency.linearRampToValueAtTime(385, t + 0.10);
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(920, t);
      bp.Q.value = 3.2;
      hg.gain.setValueAtTime(0.46, t);
      hg.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      h.connect(bp);
      bp.connect(hg);
      hg.connect(this.sfxGain);
      h.start(t);
      h.stop(t + 0.12);
    });

    // C. Dramatic startled grandma "OH MYYYYY!" warbling pitch-swoop!
    const gasp = this.ctx.createOscillator();
    const gLfo = this.ctx.createOscillator();
    const gLfoG = this.ctx.createGain();
    const gg = this.ctx.createGain();
    gasp.type = 'sine';
    gasp.frequency.setValueAtTime(540, now + 0.14);
    gasp.frequency.exponentialRampToValueAtTime(980, now + 0.25);
    gasp.frequency.exponentialRampToValueAtTime(510, now + 0.44);
    gLfo.frequency.value = 17;
    gLfoG.gain.value = 28;
    gLfo.connect(gLfoG);
    gLfoG.connect(gasp.frequency);
    gg.gain.setValueAtTime(0.36, now + 0.14);
    gg.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
    gasp.connect(gg);
    gg.connect(this.sfxGain);
    gasp.start(now + 0.14);
    gLfo.start(now + 0.14);
    gasp.stop(now + 0.48);
    gLfo.stop(now + 0.48);

    // D. Metallic wheelchair wheelie landing CLANK + penalty buzz
    const clank = this.ctx.createOscillator();
    const clg = this.ctx.createGain();
    clank.type = 'square';
    clank.frequency.setValueAtTime(310, now + 0.36);
    clank.frequency.exponentialRampToValueAtTime(130, now + 0.45);
    clg.gain.setValueAtTime(0.24, now + 0.36);
    clg.gain.exponentialRampToValueAtTime(0.001, now + 0.47);
    clank.connect(clg);
    clg.connect(this.sfxGain);
    clank.start(now + 0.36);
    clank.stop(now + 0.48);

    this._playPenaltyBuzzer(now, 0.34);
  }

  // Wheelchair 2nd Hit: tumbling slide-whistle + metallic chair clatter + indignant scolding "HMPH-HMPH!" + penalty buzz
  playWheelchairSecondHit() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // 1. Comedic cartoon tumble slide-whistle ("WHOOOA-BUMP!")
    const sw = this.ctx.createOscillator();
    const swg = this.ctx.createGain();
    sw.type = 'triangle';
    sw.frequency.setValueAtTime(1180, now);
    sw.frequency.exponentialRampToValueAtTime(290, now + 0.24);
    swg.gain.setValueAtTime(0.32, now);
    swg.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    sw.connect(swg);
    swg.connect(this.sfxGain);
    sw.start(now);
    sw.stop(now + 0.28);

    // 2. Tipped empty wheelchair metallic floor crash
    [0.20, 0.29].forEach((dt, idx) => {
      const t = now + dt;
      const cl = this.ctx.createOscillator();
      const clg = this.ctx.createGain();
      cl.type = 'square';
      cl.frequency.setValueAtTime(idx === 0 ? 340 : 240, t);
      cl.frequency.exponentialRampToValueAtTime(110, t + 0.11);
      clg.gain.setValueAtTime(idx === 0 ? 0.24 : 0.16, t);
      clg.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      cl.connect(clg);
      clg.connect(this.sfxGain);
      cl.start(t);
      cl.stop(t + 0.14);
    });

    // 3. Indignant scolding fist-shake chirps ("WHY I OUGHTA!")
    [0.44, 0.60, 0.76].forEach((dt, i) => {
      const t = now + dt;
      const sc = this.ctx.createOscillator();
      const scg = this.ctx.createGain();
      sc.type = 'sawtooth';
      const base = 520 + i * 75;
      sc.frequency.setValueAtTime(base, t);
      sc.frequency.exponentialRampToValueAtTime(base * 1.24, t + 0.06);
      sc.frequency.exponentialRampToValueAtTime(base * 0.88, t + 0.11);
      scg.gain.setValueAtTime(0.14, t);
      scg.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      sc.connect(scg);
      scg.connect(this.sfxGain);
      sc.start(t);
      sc.stop(t + 0.13);
    });

    this._playPenaltyBuzzer(now, 0.26);
  }

  // Special celebratory exclamation sound when hitting a furthest-row +175 pilot!
  playFarShotExclamation() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // 1. Energetic rising arcade exclamation flourish ("WHOA-DING! YEAH!")
    const notes = [
      { f: 587.33, t: 0.00, d: 0.08, type: 'triangle', v: 0.30 }, // D5
      { f: 880.00, t: 0.055, d: 0.09, type: 'triangle', v: 0.32 }, // A5
      { f: 1174.66, t: 0.11, d: 0.12, type: 'square', v: 0.22 },   // D6
      { f: 1479.98, t: 0.165, d: 0.22, type: 'triangle', v: 0.34 }, // F#6
      { f: 1760.00, t: 0.22, d: 0.32, type: 'sine', v: 0.36 },     // A6 sparkle bell
    ];
    for (const n of notes) {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = n.type;
      o.frequency.setValueAtTime(n.f, now + n.t);
      o.frequency.exponentialRampToValueAtTime(n.f * 1.015, now + n.t + n.d);
      g.gain.setValueAtTime(0.001, now + n.t);
      g.gain.linearRampToValueAtTime(n.v, now + n.t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.d);
      o.connect(g);
      g.connect(this.sfxGain);
      o.start(now + n.t);
      o.stop(now + n.t + n.d + 0.02);
    }

    // 2. Exclamation pitch-up "WOO!" formant sweep
    const swoop = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    swoop.type = 'sine';
    swoop.frequency.setValueAtTime(520, now + 0.02);
    swoop.frequency.exponentialRampToValueAtTime(1320, now + 0.18);
    swoop.frequency.exponentialRampToValueAtTime(1560, now + 0.28);
    sg.gain.setValueAtTime(0.001, now + 0.02);
    sg.gain.linearRampToValueAtTime(0.24, now + 0.06);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.30);
    swoop.connect(sg);
    sg.connect(this.sfxGain);
    swoop.start(now + 0.02);
    swoop.stop(now + 0.32);
  }

  // Illuminated APA lightbox sign power-on click + fluorescent hum chime!
  playSignLightOn() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // 1. Crisp switch/ballast click
    const click = this.ctx.createBufferSource();
    click.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2800, now);
    bp.Q.value = 2.0;
    const cg = this.ctx.createGain();
    cg.gain.setValueAtTime(0.24, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    click.connect(bp);
    bp.connect(cg);
    cg.connect(this.sfxGain);
    click.start(now);
    click.stop(now + 0.04);

    // 2. Warm fluorescent lamp glow-up chord
    [440, 659.25, 880, 1318.5].forEach((freq, idx) => {
      const t = now + 0.03 + idx * 0.03;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = idx < 2 ? 'sine' : 'triangle';
      o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(idx < 2 ? 0.18 : 0.14, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      o.connect(g);
      g.connect(this.sfxGain);
      o.start(t);
      o.stop(t + 0.40);
    });
  }

  // ==========================================================================
  // 5. VOICE ANNOUNCER (Web Speech API)
  // ==========================================================================

  speak(text, opts = {}) {
    if (this.muted) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const {
      rate = 1.18,
      pitch = 1.08,
      volume = 0.92,
      priority = true,
    } = opts;

    try {
      if (priority) {
        window.speechSynthesis.cancel();
      }
      const utt = new SpeechSynthesisUtterance(text);
      if (this.preferredVoice) utt.voice = this.preferredVoice;
      utt.rate = rate;
      utt.pitch = pitch;
      utt.volume = Math.max(0, Math.min(1, volume * this.volume));
      window.speechSynthesis.speak(utt);
    } catch (_) {
      // Gracefully ignore if browser blocks speech
    }
  }
}

window.APA.ArcadeAudio = ArcadeAudio;
})();
