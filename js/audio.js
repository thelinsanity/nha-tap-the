// Procedural Web Audio Soundscape for Nhà Tập Thể — Full Expansion (Floor 3 & Floor 4)
(function(global) {
  class HorrorAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.muffleFilter = null;
      this.ambientGain = null;
      this.humGain = null;
      this.radioGain = null;
      this.ghostBreathGain = null;
      this.started = false;
      this.muted = false;
      this._adPaused = false;
      try {
        if (global.localStorage && global.localStorage.getItem("nha_tap_the_muted") === "1") {
          this.muted = true;
        }
      } catch (_) {}
    }

    init() {
      if (this.started) {
        if (this.ctx && this.ctx.state === "suspended" && !this._adPaused) this.ctx.resume();
        return;
      }
      const AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.muffleFilter = this.ctx.createBiquadFilter();
      this.muffleFilter.type = "lowpass";
      this.muffleFilter.frequency.value = 18000;

      this.master = this.ctx.createGain();
      this.master.gain.value = (this.muted || this._adPaused) ? 0.0 : 0.80;
      this.muffleFilter.connect(this.master);
      this.master.connect(this.ctx.destination);
      this.started = true;
      this._startAmbience();
    }

    _noiseBuffer(seconds = 3) {
      const sr = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, Math.floor(sr * seconds), sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      return buf;
    }

    _startAmbience() {
      const ctx = this.ctx;
      const nBuf = this._noiseBuffer(4);

      // 1. Soft Hanoi night rain / breeze outside open corridor
      const rain = ctx.createBufferSource();
      rain.buffer = nBuf;
      rain.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass"; bp.frequency.value = 880; bp.Q.value = 0.6;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass"; lp.frequency.value = 1750;
      this.ambientGain = ctx.createGain();
      this.ambientGain.gain.value = 0.06;
      rain.connect(bp); bp.connect(lp); lp.connect(this.ambientGain);
      this.ambientGain.connect(this.muffleFilter);
      rain.start();

      // 2. Deep concrete building drone
      const drone = ctx.createOscillator();
      drone.type = "sine"; drone.frequency.value = 44;
      const drone2 = ctx.createOscillator();
      drone2.type = "triangle"; drone2.frequency.value = 66.5;
      const dg = ctx.createGain(); dg.gain.value = 0.048;
      const dlp = ctx.createBiquadFilter(); dlp.type = "lowpass"; dlp.frequency.value = 115;
      drone.connect(dlp); drone2.connect(dlp); dlp.connect(dg); dg.connect(this.muffleFilter);
      drone.start(); drone2.start();

      // 3. 50Hz fluorescent / bare-bulb ballast hum
      const hum = ctx.createOscillator();
      hum.type = "sawtooth"; hum.frequency.value = 100;
      const hbp = ctx.createBiquadFilter();
      hbp.type = "bandpass"; hbp.frequency.value = 190; hbp.Q.value = 3.6;
      this.humGain = ctx.createGain();
      this.humGain.gain.value = 0.012;
      hum.connect(hbp); hbp.connect(this.humGain); this.humGain.connect(this.muffleFilter);
      hum.start();

      // 4. Room 404 vintage radio static bed
      const rad = ctx.createBufferSource();
      rad.buffer = nBuf; rad.loop = true;
      const rbp = ctx.createBiquadFilter();
      rbp.type = "bandpass"; rbp.frequency.value = 1650; rbp.Q.value = 2.4;
      this.radioGain = ctx.createGain(); this.radioGain.gain.value = 0.0;
      rad.connect(rbp); rbp.connect(this.radioGain); this.radioGain.connect(this.muffleFilter);
      rad.start();

      // 5. Eerie raspy ghost breath / whispered formant hiss (proximity-driven)
      const breath = ctx.createBufferSource();
      breath.buffer = nBuf; breath.loop = true;
      const f1 = ctx.createBiquadFilter();
      f1.type = "bandpass"; f1.frequency.value = 740; f1.Q.value = 4.2;
      const lfo = ctx.createOscillator();
      lfo.type = "sine"; lfo.frequency.value = 0.42;
      const lfoGain = ctx.createGain(); lfoGain.gain.value = 260;
      lfo.connect(lfoGain); lfoGain.connect(f1.frequency);
      this.ghostBreathGain = ctx.createGain();
      this.ghostBreathGain.gain.value = 0.0;
      breath.connect(f1); f1.connect(this.ghostBreathGain);
      this.ghostBreathGain.connect(this.muffleFilter);
      breath.start(); lfo.start();
    }

    setHidingAudio(isHiding) {
      if (!this.started || !this.muffleFilter) return;
      const t = this.ctx.currentTime;
      this.muffleFilter.frequency.setTargetAtTime(isHiding ? 680 : 18000, t, 0.15);
    }

    setRadioProximity(level) {
      if (!this.started || !this.radioGain) return;
      this.radioGain.gain.setTargetAtTime(Math.max(0, Math.min(0.14, level)), this.ctx.currentTime, 0.12);
    }

    setGhostProximity(level) {
      if (!this.started || !this.ghostBreathGain) return;
      this.ghostBreathGain.gain.setTargetAtTime(Math.max(0, Math.min(0.24, level)), this.ctx.currentTime, 0.15);
    }

    setHumIntensity(level) {
      if (!this.started || !this.humGain) return;
      this.humGain.gain.setTargetAtTime(Math.max(0.002, Math.min(0.06, level)), this.ctx.currentTime, 0.1);
    }

    playFootstep(sprinting = false, onTile = true) {
      if (!this.started || this.muted) return;
      const ctx = this.ctx; const now = ctx.currentTime;
      const src = ctx.createBufferSource(); src.buffer = this._noiseBuffer(0.16);
      const filt = ctx.createBiquadFilter();
      filt.type = "bandpass";
      filt.frequency.value = (onTile ? 430 : 250) + Math.random() * 130;
      filt.Q.value = onTile ? 2.2 : 1.4;
      const g = ctx.createGain();
      const vol = sprinting ? 0.19 : 0.105;
      g.gain.setValueAtTime(0.001, now);
      g.gain.exponentialRampToValueAtTime(vol, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.13);
      src.connect(filt); filt.connect(g); g.connect(this.muffleFilter);
      src.start(now); src.stop(now + 0.15);

      const osc = ctx.createOscillator(); osc.type = "sine";
      osc.frequency.setValueAtTime(onTile ? 115 : 84, now);
      osc.frequency.exponentialRampToValueAtTime(40, now + 0.07);
      const og = ctx.createGain();
      og.gain.setValueAtTime(vol * 0.85, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(og); og.connect(this.muffleFilter);
      osc.start(now); osc.stop(now + 0.1);
    }

    playGhostStep(dist) {
      if (!this.started || this.muted || dist > 18) return;
      const ctx = this.ctx; const now = ctx.currentTime;
      const att = Math.max(0.02, Math.min(1.0, 1.0 - dist / 18));
      const osc = ctx.createOscillator(); osc.type = "sine";
      osc.frequency.setValueAtTime(74 + Math.random() * 12, now);
      osc.frequency.exponentialRampToValueAtTime(28, now + 0.14);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.24 * att, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(g); g.connect(this.muffleFilter);
      osc.start(now); osc.stop(now + 0.18);
    }

    playFlashlightClick() {
      if (!this.started || this.muted) return;
      const ctx = this.ctx; const now = ctx.currentTime;
      const src = ctx.createBufferSource(); src.buffer = this._noiseBuffer(0.05);
      const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 1850;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.22, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
      src.connect(hp); hp.connect(g); g.connect(this.master);
      src.start(now); src.stop(now + 0.04);
    }

    playIronGateSlam() {
      if (!this.started || this.muted) return;
      const ctx = this.ctx; const now = ctx.currentTime;
      [142, 238, 412, 680].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        osc.type = i % 2 ? "sawtooth" : "triangle";
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.86, now + 0.9);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.16 / (i + 1), now);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.95);
        osc.connect(g); g.connect(this.muffleFilter);
        osc.start(now); osc.stop(now + 1.0);
      });
      const sub = ctx.createOscillator(); sub.type = "sine";
      sub.frequency.setValueAtTime(95, now); sub.frequency.exponentialRampToValueAtTime(28, now + 0.45);
      const sg = ctx.createGain(); sg.gain.setValueAtTime(0.42, now); sg.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
      sub.connect(sg); sg.connect(this.muffleFilter);
      sub.start(now); sub.stop(now + 0.52);
    }

    playBreakerRestore() {
      if (!this.started || this.muted) return;
      const ctx = this.ctx; const now = ctx.currentTime;
      // Heavy mechanical clunk
      const clunk = ctx.createOscillator(); clunk.type = "square";
      clunk.frequency.setValueAtTime(160, now); clunk.frequency.exponentialRampToValueAtTime(48, now + 0.12);
      const cg = ctx.createGain(); cg.gain.setValueAtTime(0.28, now); cg.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      clunk.connect(cg); cg.connect(this.master); clunk.start(now); clunk.stop(now + 0.15);

      // Rising electrical transformer surge hum
      const surge = ctx.createOscillator(); surge.type = "sawtooth";
      surge.frequency.setValueAtTime(55, now + 0.08); surge.frequency.linearRampToValueAtTime(120, now + 0.9);
      const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 340;
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.001, now + 0.08);
      sg.gain.linearRampToValueAtTime(0.22, now + 0.25);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 1.3);
      surge.connect(lp); lp.connect(sg); sg.connect(this.master);
      surge.start(now + 0.08); surge.stop(now + 1.35);
    }

    playWoodKnock(count = 3, heavy = false) {
      if (!this.started || this.muted) return;
      const ctx = this.ctx;
      for (let i = 0; i < count; i++) {
        const t = ctx.currentTime + i * (heavy ? 0.32 : 0.44);
        const osc = ctx.createOscillator(); osc.type = "triangle";
        osc.frequency.setValueAtTime(heavy ? 120 : 165, t);
        osc.frequency.exponentialRampToValueAtTime(heavy ? 45 : 68, t + 0.11);
        const g = ctx.createGain(); g.gain.setValueAtTime(heavy ? 0.44 : 0.28, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
        osc.connect(g); g.connect(this.muffleFilter); osc.start(t); osc.stop(t + 0.16);
      }
    }

    playPaperRustle() {
      if (!this.started || this.muted) return;
      const ctx = this.ctx; const now = ctx.currentTime;
      [0, 0.085].forEach((off, idx) => {
        const src = ctx.createBufferSource(); src.buffer = this._noiseBuffer(0.18);
        const bp = ctx.createBiquadFilter(); bp.type = "bandpass";
        bp.frequency.setValueAtTime(idx === 0 ? 1950 : 2650, now + off);
        bp.frequency.exponentialRampToValueAtTime(980, now + off + 0.14);
        bp.Q.value = 1.6;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now + off);
        g.gain.linearRampToValueAtTime(idx === 0 ? 0.11 : 0.08, now + off + 0.025);
        g.gain.exponentialRampToValueAtTime(0.001, now + off + 0.15);
        src.connect(bp); bp.connect(g); g.connect(this.master);
        src.start(now + off); src.stop(now + off + 0.17);
      });
    }

    playWardrobeLatch(entering = true) {
      if (!this.started || this.muted) return;
      this.playDoorCreak();
      const ctx = this.ctx; const now = ctx.currentTime;
      // Hollow wood panel thud + brass latch click
      const thud = ctx.createOscillator(); thud.type = "triangle";
      thud.frequency.setValueAtTime(entering ? 105 : 130, now + 0.12);
      thud.frequency.exponentialRampToValueAtTime(42, now + 0.30);
      const tg = ctx.createGain();
      tg.gain.setValueAtTime(0.001, now + 0.12);
      tg.gain.linearRampToValueAtTime(0.18, now + 0.14);
      tg.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      thud.connect(tg); tg.connect(this.master);
      thud.start(now + 0.12); thud.stop(now + 0.34);

      const cl = ctx.createBufferSource(); cl.buffer = this._noiseBuffer(0.05);
      const hp = ctx.createBiquadFilter(); hp.type = "bandpass"; hp.frequency.value = 3100; hp.Q.value = 4.2;
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(0.14, now + 0.20);
      cg.gain.exponentialRampToValueAtTime(0.001, now + 0.245);
      cl.connect(hp); hp.connect(cg); cg.connect(this.master);
      cl.start(now + 0.20); cl.stop(now + 0.25);
    }

    playDoorCreak() {
      if (!this.started || this.muted) return;
      const ctx = this.ctx; const now = ctx.currentTime;
      const osc = ctx.createOscillator(); osc.type = "sawtooth";
      osc.frequency.setValueAtTime(215, now);
      osc.frequency.linearRampToValueAtTime(355, now + 0.32);
      osc.frequency.linearRampToValueAtTime(165, now + 0.75);
      const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 640; bp.Q.value = 5;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.001, now); g.gain.linearRampToValueAtTime(0.11, now + 0.12); g.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
      osc.connect(bp); bp.connect(g); g.connect(this.muffleFilter);
      osc.start(now); osc.stop(now + 0.85);
    }

    playKeyPickup() {
      if (!this.started || this.muted) return;
      const ctx = this.ctx; const now = ctx.currentTime;
      [1850, 2420, 3180].forEach((f, i) => {
        const osc = ctx.createOscillator(); osc.type = "sine"; osc.frequency.value = f;
        const g = ctx.createGain(); g.gain.setValueAtTime(0.09, now + i * 0.045); g.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.045 + 0.25);
        osc.connect(g); g.connect(this.master); osc.start(now + i * 0.045); osc.stop(now + i * 0.045 + 0.28);
      });
    }

    playBulbPop() {
      if (!this.started || this.muted) return;
      const ctx = this.ctx; const now = ctx.currentTime;
      const n = ctx.createBufferSource(); n.buffer = this._noiseBuffer(0.08);
      const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 2600;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.28, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      n.connect(bp); bp.connect(g); g.connect(this.muffleFilter); n.start(now); n.stop(now + 0.08);
    }

    playPeekGasp() {
      if (!this.started || this.muted) return;
      const ctx = this.ctx; const now = ctx.currentTime;
      const n = ctx.createBufferSource(); n.buffer = this._noiseBuffer(0.55);
      const bp = ctx.createBiquadFilter(); bp.type = "bandpass";
      bp.frequency.setValueAtTime(1100, now); bp.frequency.exponentialRampToValueAtTime(420, now + 0.45);
      bp.Q.value = 3.8;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now); g.gain.linearRampToValueAtTime(0.32, now + 0.05); g.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
      n.connect(bp); bp.connect(g); g.connect(this.master); n.start(now); n.stop(now + 0.52);
    }

    playStinger(intense = false) {
      if (!this.started || this.muted) return;
      const ctx = this.ctx; const now = ctx.currentTime;
      const sub = ctx.createOscillator(); sub.type = "sine";
      sub.frequency.setValueAtTime(intense ? 78 : 62, now);
      sub.frequency.exponentialRampToValueAtTime(24, now + (intense ? 1.8 : 1.1));
      const sg = ctx.createGain(); sg.gain.setValueAtTime(intense ? 0.45 : 0.28, now); sg.gain.exponentialRampToValueAtTime(0.001, now + (intense ? 1.9 : 1.2));
      sub.connect(sg); sg.connect(this.master); sub.start(now); sub.stop(now + 2.0);

      const screech = ctx.createOscillator(); screech.type = "sawtooth";
      screech.frequency.setValueAtTime(intense ? 540 : 390, now);
      screech.frequency.exponentialRampToValueAtTime(intense ? 495 : 370, now + 1.2);
      const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = intense ? 1150 : 780; bp.Q.value = 7;
      const bg = ctx.createGain(); bg.gain.setValueAtTime(0.001, now); bg.gain.linearRampToValueAtTime(intense ? 0.14 : 0.06, now + 0.08); bg.gain.exponentialRampToValueAtTime(0.0008, now + 1.4);
      screech.connect(bp); bp.connect(bg); bg.connect(this.master); screech.start(now); screech.stop(now + 1.5);
    }

    playJumpscare() {
      if (!this.started || this.muted) return;
      const ctx = this.ctx; const now = ctx.currentTime;
      // Massive sub-bass impact
      const sub = ctx.createOscillator(); sub.type = "sine";
      sub.frequency.setValueAtTime(110, now); sub.frequency.exponentialRampToValueAtTime(22, now + 1.4);
      const sg = ctx.createGain(); sg.gain.setValueAtTime(0.75, now); sg.gain.exponentialRampToValueAtTime(0.001, now + 1.5);
      sub.connect(sg); sg.connect(this.master); sub.start(now); sub.stop(now + 1.55);

      // Multi-layered dissonant distorted screech
      [620, 667, 945, 1380].forEach((freq, i) => {
        const osc = ctx.createOscillator(); osc.type = "sawtooth";
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.linearRampToValueAtTime(freq * (i % 2 ? 1.18 : 0.84), now + 1.1);
        const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = freq * 1.3; bp.Q.value = 3.2;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.24, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 1.35);
        osc.connect(bp); bp.connect(g); g.connect(this.master);
        osc.start(now); osc.stop(now + 1.4);
      });

      // Harsh white-noise shriek burst
      const n = ctx.createBufferSource(); n.buffer = this._noiseBuffer(1.3);
      const hp = ctx.createBiquadFilter(); hp.type = "bandpass"; hp.frequency.value = 2100; hp.Q.value = 1.4;
      const ng = ctx.createGain(); ng.gain.setValueAtTime(0.45, now); ng.gain.exponentialRampToValueAtTime(0.001, now + 1.25);
      n.connect(hp); hp.connect(ng); ng.connect(this.master); n.start(now); n.stop(now + 1.3);
    }

    playHeartbeat(loud = false) {
      if (!this.started || this.muted) return;
      const ctx = this.ctx;
      [0, 0.21].forEach((offset, i) => {
        const t = ctx.currentTime + offset;
        const osc = ctx.createOscillator(); osc.type = "sine";
        osc.frequency.setValueAtTime(i === 0 ? 58 : 48, t);
        osc.frequency.exponentialRampToValueAtTime(26, t + 0.16);
        const g = ctx.createGain();
        const v = loud ? 0.34 : 0.22;
        g.gain.setValueAtTime(i === 0 ? v : v * 0.72, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
        osc.connect(g); g.connect(this.master); osc.start(t); osc.stop(t + 0.2);
      });
    }

    setMuted(muted) {
      this.muted = !!muted;
      try {
        if (global.localStorage) global.localStorage.setItem("nha_tap_the_muted", this.muted ? "1" : "0");
      } catch (_) {}
      if (this.started && this.master && this.ctx) {
        const target = (this.muted || this._adPaused) ? 0.0 : 0.80;
        try {
          this.master.gain.setTargetAtTime(target, this.ctx.currentTime, 0.03);
        } catch (_) {
          this.master.gain.value = target;
        }
      }
      return this.muted;
    }

    toggleMute() {
      return this.setMuted(!this.muted);
    }

    isMuted() {
      return !!this.muted;
    }

    pauseForAd() {
      this._adPaused = true;
      if (this.started && this.master && this.ctx) {
        try { this.master.gain.setValueAtTime(0.0, this.ctx.currentTime); } catch (_) { this.master.gain.value = 0.0; }
        try { if (this.ctx.state === "running") this.ctx.suspend(); } catch (_) {}
      }
    }

    resumeAfterAd() {
      this._adPaused = false;
      if (this.started && this.master && this.ctx) {
        const target = this.muted ? 0.0 : 0.80;
        try { if (this.ctx.state === "suspended") this.ctx.resume(); } catch (_) {}
        try { this.master.gain.setTargetAtTime(target, this.ctx.currentTime, 0.05); } catch (_) { this.master.gain.value = target; }
      }
    }
  }

  global.HorrorAudio = HorrorAudio;
})(window);
