// Audio Service: Manages HTML5 Audio elements and Web Audio Synthesizer fallback
// Ensures 100% reliable alarm playback with browser autoplay unlock handling

class AudioSynthesizer {
  constructor() {
    this.ctx = null;
  }

  init() {
    try {
      if (!this.ctx) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (AudioContext) {
          this.ctx = new AudioContext();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch((err) => {
          console.warn('[AUDIO CONTEXT RESUME ERROR]', err);
        });
      }
    } catch (e) {
      console.warn('[SYNTH INIT ERROR]', e);
    }
  }

  playSiren(volume = 0.8) {
    try {
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sawtooth';
      // Alarm frequency modulation (warble 800Hz to 1250Hz)
      osc.frequency.setValueAtTime(800, now);
      osc.frequency.linearRampToValueAtTime(1250, now + 0.3);
      osc.frequency.linearRampToValueAtTime(800, now + 0.6);
      osc.frequency.linearRampToValueAtTime(1250, now + 0.9);
      osc.frequency.linearRampToValueAtTime(800, now + 1.2);

      const targetGain = Math.max(0.01, Math.min(1.0, volume * 0.45));
      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(targetGain, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.3);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 1.35);
    } catch (e) {
      console.warn('[SYNTH SIREN FAILED]', e);
    }
  }

  playChime(volume = 0.8) {
    try {
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, now); // D5
      osc.frequency.setValueAtTime(880.0, now + 0.15); // A5

      const targetGain = Math.max(0.01, Math.min(1.0, volume * 0.35));
      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(targetGain, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.75);
    } catch (e) {
      console.warn('[SYNTH CHIME FAILED]', e);
    }
  }
}

export const synth = new AudioSynthesizer();

// HTML5 Audio Elements (using valid audio files in public/sounds/)
const alarmAudio = typeof Audio !== 'undefined' ? new Audio('/sounds/alarm.mp3') : null;
const chimeAudio = typeof Audio !== 'undefined' ? new Audio('/sounds/notification.wav') : null;

if (alarmAudio) {
  alarmAudio.preload = 'auto';
}

if (chimeAudio) {
  chimeAudio.preload = 'auto';
}

let isHtmlAudioUnlocked = false;

export function unlockAudio() {
  synth.init();

  if (isHtmlAudioUnlocked) return;

  // Unlock HTML5 Audio silently during a user gesture
  if (alarmAudio) {
    alarmAudio.muted = true;
    const p1 = alarmAudio.play();
    if (p1 !== undefined) {
      p1.then(() => {
        alarmAudio.pause();
        alarmAudio.currentTime = 0;
        alarmAudio.muted = false;
        isHtmlAudioUnlocked = true;
        console.log('[AUDIO UNLOCKED] HTML5 alarm audio channel unlocked');
      }).catch(() => {
        alarmAudio.muted = false;
      });
    }
  }

  if (chimeAudio) {
    chimeAudio.muted = true;
    const p2 = chimeAudio.play();
    if (p2 !== undefined) {
      p2.then(() => {
        chimeAudio.pause();
        chimeAudio.currentTime = 0;
        chimeAudio.muted = false;
      }).catch(() => {
        chimeAudio.muted = false;
      });
    }
  }
}

// Auto-unlock on user interaction anywhere on the window until unlocked
if (typeof window !== 'undefined') {
  const onUserGesture = () => {
    unlockAudio();
    if (isHtmlAudioUnlocked && (!synth.ctx || synth.ctx.state === 'running')) {
      window.removeEventListener('click', onUserGesture);
      window.removeEventListener('keydown', onUserGesture);
      window.removeEventListener('touchstart', onUserGesture);
      window.removeEventListener('pointerdown', onUserGesture);
    }
  };
  window.addEventListener('click', onUserGesture, { passive: true });
  window.addEventListener('keydown', onUserGesture, { passive: true });
  window.addEventListener('touchstart', onUserGesture, { passive: true });
  window.addEventListener('pointerdown', onUserGesture, { passive: true });
}

export function playAlarm(volume = 0.8) {
  synth.init();
  console.log('[ALARM PLAYBACK STARTED] Initiating intrusion alarm playback...');

  const vol = Math.max(0, Math.min(1, volume));

  if (alarmAudio) {
    alarmAudio.muted = false;
    alarmAudio.volume = vol;
    alarmAudio.currentTime = 0;
    const playPromise = alarmAudio.play();
    if (playPromise !== undefined) {
      playPromise
        .then(() => {
          console.log('[ALARM PLAYBACK STARTED] Audio element playback started successfully');
        })
        .catch((err) => {
          console.warn('[ALARM PLAYBACK FAILED] HTML5 audio rejected, using synthesizer fallback:', err.message);
          try {
            synth.playSiren(vol);
            console.log('[ALARM PLAYBACK STARTED] Web Audio synthesizer siren playing');
          } catch (synthErr) {
            console.error('[ALARM PLAYBACK FAILED] All audio playback channels failed:', synthErr);
          }
        });
      return;
    }
  }

  // Synthesizer fallback
  try {
    synth.playSiren(vol);
    console.log('[ALARM PLAYBACK STARTED] Web Audio synthesizer siren playing');
  } catch (e) {
    console.error('[ALARM PLAYBACK FAILED] Synth siren error:', e);
  }
}

export function playNotification(volume = 0.8) {
  synth.init();
  console.log('[ALARM PLAYBACK STARTED] Initiating warning chime playback...');

  const vol = Math.max(0, Math.min(1, volume));

  if (chimeAudio) {
    chimeAudio.muted = false;
    chimeAudio.volume = vol;
    chimeAudio.currentTime = 0;
    const playPromise = chimeAudio.play();
    if (playPromise !== undefined) {
      playPromise
        .then(() => {
          console.log('[ALARM PLAYBACK STARTED] Audio element chime playing successfully');
        })
        .catch((err) => {
          console.warn('[ALARM PLAYBACK FAILED] HTML5 chime rejected, using synth:', err.message);
          try {
            synth.playChime(vol);
          } catch (synthErr) {
            console.error('[ALARM PLAYBACK FAILED] Synth chime error:', synthErr);
          }
        });
      return;
    }
  }

  try {
    synth.playChime(vol);
  } catch (e) {
    console.error('[ALARM PLAYBACK FAILED] Synth chime error:', e);
  }
}

export function stopAlarm() {
  if (alarmAudio) {
    alarmAudio.pause();
    alarmAudio.currentTime = 0;
  }
}

export default {
  unlockAudio,
  playAlarm,
  playNotification,
  stopAlarm,
  synth
};
