/**
 * Web Audio API synthesizer for instant tactile POS sound feedback
 * No external audio files or network requests required.
 */

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

let activeSirenInterval: number | null = null;
let activeSirenTimeout: number | null = null;

export const stopSecuritySiren = () => {
  if (activeSirenInterval !== null && typeof window !== 'undefined') {
    window.clearInterval(activeSirenInterval);
    activeSirenInterval = null;
  }
  if (activeSirenTimeout !== null && typeof window !== 'undefined') {
    window.clearTimeout(activeSirenTimeout);
    activeSirenTimeout = null;
  }
};

let orderAudioUnlocked = false;
let activeOrderRingInterval: number | null = null;

export const isOrderAudioUnlocked = (): boolean => orderAudioUnlocked;

export const unlockOrderAudio = async (): Promise<boolean> => {
  try {
    const ctx = getAudioContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    orderAudioUnlocked = ctx.state === 'running';
    if (orderAudioUnlocked) {
      playSound('success');
    }
    return orderAudioUnlocked;
  } catch {
    return false;
  }
};

export const stopOrderRingLoop = () => {
  if (activeOrderRingInterval !== null && typeof window !== 'undefined') {
    window.clearInterval(activeOrderRingInterval);
    activeOrderRingInterval = null;
  }
};

export const playSound = (
  type: 'beep' | 'success' | 'drawer' | 'error' | 'click' | 'alert' | 'siren' | 'order_ring'
) => {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    switch (type) {
      case 'beep': {
        // High crisp barcode scanner beep
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1760, now); // A6
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.08);
        break;
      }

      case 'success': {
        // Melodic cash register payment chime (Two harmonious ascending tones)
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();

        osc1.type = 'triangle';
        osc2.type = 'sine';

        osc1.frequency.setValueAtTime(523.25, now); // C5
        osc1.frequency.setValueAtTime(659.25, now + 0.1); // E5
        osc1.frequency.setValueAtTime(1046.5, now + 0.2); // C6

        osc2.frequency.setValueAtTime(659.25, now);
        osc2.frequency.setValueAtTime(783.99, now + 0.1);
        osc2.frequency.setValueAtTime(1318.5, now + 0.2);

        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(ctx.destination);

        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 0.55);
        osc2.stop(now + 0.55);
        break;
      }

      case 'drawer': {
        // Cash drawer mechanical pop & bell
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.15);

        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.2);
        break;
      }

      case 'click': {
        // Soft click for UI buttons
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(800, now);
        gain.gain.setValueAtTime(0.05, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.03);
        break;
      }

      case 'alert': {
        // Two-note amber warning chime for low-stock notifications
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(880, now);
        osc.frequency.setValueAtTime(660, now + 0.12);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.35);
        break;
      }

      case 'siren': {
        // Urgent alternating anti-theft alarm siren pulse
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(920, now);
        osc.frequency.setValueAtTime(640, now + 0.18);
        osc.frequency.setValueAtTime(920, now + 0.36);
        osc.frequency.setValueAtTime(640, now + 0.54);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.74);
        break;
      }

      case 'order_ring': {
        // Distinct melodic repeating doorbell chime for incoming website orders
        const chimeNotes = [
          { freq: 880, offset: 0, dur: 0.22 }, // A5
          { freq: 1174.66, offset: 0.18, dur: 0.24 }, // D6
          { freq: 1318.51, offset: 0.38, dur: 0.32 }, // E6
          { freq: 1760, offset: 0.58, dur: 0.42 } // A6
        ];
        chimeNotes.forEach((note) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(note.freq, now + note.offset);
          gain.gain.setValueAtTime(0.001, now + note.offset);
          gain.gain.linearRampToValueAtTime(0.24, now + note.offset + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0008, now + note.offset + note.dur);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + note.offset);
          osc.stop(now + note.offset + note.dur + 0.02);
        });
        break;
      }

      case 'error': {
        // Low buzzy error tone
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(150, now);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.25);
        break;
      }
    }
  } catch {
    // Ignore audio permission or playback errors
  }
};

export const startOrderRingLoop = (intervalMs = 2600) => {
  if (typeof window === 'undefined') return;
  if (activeOrderRingInterval !== null) return;
  playSound('order_ring');
  activeOrderRingInterval = window.setInterval(() => {
    playSound('order_ring');
  }, intervalMs);
};

export const startSecuritySiren = (durationMs = 10000, onAutoStop?: () => void) => {
  if (typeof window === 'undefined') return;
  stopSecuritySiren();
  playSound('siren');
  activeSirenInterval = window.setInterval(() => {
    playSound('siren');
  }, 850);
  activeSirenTimeout = window.setTimeout(() => {
    stopSecuritySiren();
    if (onAutoStop) onAutoStop();
  }, durationMs);
};


