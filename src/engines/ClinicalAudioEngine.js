/**
 * src/engines/ClinicalAudioEngine.js
 * מנוע שמע רפואי מרכזי (Singleton Web Audio API):
 * - ביפ מוניטור SpO2 דינמי לפי סטורציה
 * - התראות קליניות (אזעקת הלם / היפוקסיה / דום לב)
 * - מטרונום CPR מדויק מבוסס שעון AudioContext (ללא סחיפת setInterval)
 * - משוב קולי ל-AED בעברית (Web Speech API עם fallback שקט)
 * - סינתזת קולות האזנה בסטטוסקופ (נשימה תקינה, צפצופים, חרחורים, סטרידור, העדר כניסת אוויר, קולות לב S1/S2)
 */

class ClinicalAudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.masterVolume = 0.7;
    this.activeLoops = new Map();
  }

  ensureContext() {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx || this.ctx.state === 'closed') {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.muted) {
      this.stopAllLoops();
    }
  }

  isMuted() {
    return this.muted;
  }

  setMasterVolume(vol) {
    this.masterVolume = Math.max(0, Math.min(1, Number(vol) || 0.7));
  }

  playTone(freq = 520, durationMs = 90, peakGain = 0.06, wave = 'sine') {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, now);
      const effectiveGain = Math.max(0.0005, peakGain * this.masterVolume);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(effectiveGain, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationMs / 1000);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + durationMs / 1000 + 0.015);
    } catch {
      // Ignore Web Audio autoplay blocks cleanly
    }
  }

  playMonitorBeep(spo2 = 98) {
    const clamped = Math.max(72, Math.min(100, spo2));
    const freq = 420 + (clamped - 75) * 18.5;
    this.playTone(freq, 95, 0.055, 'sine');
  }

  playCriticalAlarm(level = 'warn') {
    if (this.muted) return;
    if (level === 'asystole') {
      this.playTone(360, 650, 0.055, 'sawtooth');
      return;
    }
    if (level === 'critical') {
      this.playTone(880, 110, 0.06, 'triangle');
      setTimeout(() => this.playTone(660, 110, 0.06, 'triangle'), 140);
      setTimeout(() => this.playTone(880, 140, 0.06, 'triangle'), 280);
      return;
    }
    this.playTone(720, 100, 0.045, 'triangle');
    setTimeout(() => this.playTone(720, 100, 0.045, 'triangle'), 150);
  }

  /**
   * מטרונום מדויק מבוסס Lookahead על שעון Web Audio
   */
  startMetronome(id, bpm = 110, onBeat = null) {
    this.stopLoop(id);
    const ctx = this.ensureContext();
    const intervalSec = 60 / Math.max(60, Math.min(150, bpm));
    let nextNoteTime = ctx ? ctx.currentTime + 0.05 : 0;
    let beatIndex = 0;

    const timer = setInterval(() => {
      if (this.muted) return;
      const c = this.ensureContext();
      if (!c) {
        if (onBeat) onBeat(beatIndex++);
        return;
      }
      while (nextNoteTime < c.currentTime + 0.12) {
        const isAccent = beatIndex % 30 === 0;
        const freq = isAccent ? 980 : 760;
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, nextNoteTime);
        gain.gain.setValueAtTime(0.0001, nextNoteTime);
        gain.gain.linearRampToValueAtTime(0.055 * this.masterVolume, nextNoteTime + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, nextNoteTime + 0.065);
        osc.connect(gain);
        gain.connect(c.destination);
        osc.start(nextNoteTime);
        osc.stop(nextNoteTime + 0.075);
        if (onBeat) onBeat(beatIndex);
        beatIndex += 1;
        nextNoteTime += intervalSec;
      }
    }, 25);

    this.activeLoops.set(id, () => clearInterval(timer));
  }

  stopLoop(id) {
    const cancel = this.activeLoops.get(id);
    if (cancel) {
      cancel();
      this.activeLoops.delete(id);
    }
  }

  stopAllLoops() {
    for (const cancel of this.activeLoops.values()) {
      cancel();
    }
    this.activeLoops.clear();
  }

  /**
   * סינתזת קולות סטטוסקופ ריאליסטיים ללא קובצי שמע חיצוניים
   * @param {'normal_lung'|'wheezing'|'crackles'|'stridor'|'absent_lung'|'heart_normal'|'heart_tachy'|'heart_muffled'} pattern
   */
  playStethoscopeSound(pattern = 'normal_lung') {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    if (pattern === 'heart_normal' || pattern === 'heart_tachy' || pattern === 'heart_muffled') {
      const rateSec = pattern === 'heart_tachy' ? 0.44 : 0.82;
      const gainBase = pattern === 'heart_muffled' ? 0.045 : 0.13;
      const beats = pattern === 'heart_tachy' ? 4 : 3;
      for (let i = 0; i < beats; i++) {
        const t = now + i * rateSec;
        // S1 ("Lub")
        this._scheduleHeartBeat(ctx, t, 62, 0.09, gainBase * this.masterVolume);
        // S2 ("Dub")
        this._scheduleHeartBeat(ctx, t + rateSec * 0.34, 88, 0.075, gainBase * 0.82 * this.masterVolume);
      }
      return;
    }

    // Filtered noise breath cycle (~2.4 seconds)
    const duration = 2.4;
    const sampleRate = ctx.sampleRate;
    const buffer = ctx.createBuffer(1, Math.floor(sampleRate * duration), sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    if (pattern === 'absent_lung') {
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(160, now);
      gain.gain.setValueAtTime(0.006 * this.masterVolume, now);
      gain.gain.linearRampToValueAtTime(0.004 * this.masterVolume, now + duration);
    } else {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(pattern === 'stridor' ? 920 : 340, now);
      filter.Q.setValueAtTime(pattern === 'stridor' ? 4.5 : 1.3, now);
      gain.gain.setValueAtTime(0.0001, now);
      // Inspiration peak
      gain.gain.linearRampToValueAtTime(0.09 * this.masterVolume, now + 0.55);
      gain.gain.linearRampToValueAtTime(0.015 * this.masterVolume, now + 1.05);
      // Expiration
      gain.gain.linearRampToValueAtTime(0.065 * this.masterVolume, now + 1.45);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    }

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + duration);

    // Expiratory high-pitched musical wheeze (Asthma / Anaphylaxis)
    if (pattern === 'wheezing') {
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const wGain = ctx.createGain();
      osc.type = 'sine';
      osc2.type = 'sine';
      osc.frequency.setValueAtTime(580, now + 1.05);
      osc.frequency.exponentialRampToValueAtTime(430, now + 2.25);
      osc2.frequency.setValueAtTime(860, now + 1.05);
      osc2.frequency.exponentialRampToValueAtTime(640, now + 2.25);
      wGain.gain.setValueAtTime(0.0001, now + 1.0);
      wGain.gain.linearRampToValueAtTime(0.04 * this.masterVolume, now + 1.25);
      wGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.3);
      osc.connect(wGain);
      osc2.connect(wGain);
      wGain.connect(ctx.destination);
      osc.start(now + 1.0);
      osc2.start(now + 1.0);
      osc.stop(now + 2.35);
      osc2.stop(now + 2.35);
    }

    // Inspiratory stridor (Upper airway / Anaphylaxis / Croup)
    if (pattern === 'stridor') {
      const osc = ctx.createOscillator();
      const sGain = ctx.createGain();
      osc.type = 'sawtooth';
      const sFilter = ctx.createBiquadFilter();
      sFilter.type = 'bandpass';
      sFilter.frequency.setValueAtTime(780, now);
      sFilter.Q.setValueAtTime(6, now);
      osc.frequency.setValueAtTime(690, now + 0.15);
      osc.frequency.linearRampToValueAtTime(760, now + 0.85);
      sGain.gain.setValueAtTime(0.0001, now + 0.1);
      sGain.gain.linearRampToValueAtTime(0.055 * this.masterVolume, now + 0.45);
      sGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.0);
      osc.connect(sFilter);
      sFilter.connect(sGain);
      sGain.connect(ctx.destination);
      osc.start(now + 0.1);
      osc.stop(now + 1.05);
    }

    // Fine inspiratory crackles / rales (Pulmonary Edema / Drowning)
    if (pattern === 'crackles') {
      for (let i = 0; i < 14; i++) {
        const t = now + 0.25 + i * 0.055 + (i % 3) * 0.012;
        const cOsc = ctx.createOscillator();
        const cGain = ctx.createGain();
        cOsc.type = 'triangle';
        cOsc.frequency.setValueAtTime(1100 + (i % 5) * 240, t);
        cGain.gain.setValueAtTime(0.0001, t);
        cGain.gain.linearRampToValueAtTime(0.045 * this.masterVolume, t + 0.004);
        cGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.02);
        cOsc.connect(cGain);
        cGain.connect(ctx.destination);
        cOsc.start(t);
        cOsc.stop(t + 0.025);
      }
    }
  }

  _scheduleHeartBeat(ctx, time, freq, dur, amp) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.55, time + dur);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(amp, time + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(time);
    osc.stop(time + dur + 0.01);
  }

  speakAedPrompt(textHe) {
    if (this.muted || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(textHe);
      utter.lang = 'he-IL';
      utter.rate = 1.05;
      utter.volume = this.masterVolume;
      window.speechSynthesis.speak(utter);
    } catch {
      // Speech synthesis optional
    }
  }

  dispose() {
    this.stopAllLoops();
    if (this.ctx && this.ctx.state !== 'closed') {
      this.ctx.close().catch(() => {});
    }
    this.ctx = null;
  }
}

export const clinicalAudio = new ClinicalAudioEngine();
export default clinicalAudio;
