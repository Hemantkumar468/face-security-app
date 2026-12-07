/**
 * Web Audio API police siren synthesizer.
 * Works out of the box without requiring an external MP3 file,
 * respects browser autoplay rules (unlock on user click), and supports mute/stop.
 */
export const createPoliceSiren = () => {
  let audioCtx = null;
  let oscillator = null;
  let gainNode = null;
  let sweepInterval = null;
  let playing = false;
  let muted = false;

  const ensureContext = () => {
    if (!audioCtx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        audioCtx = new AudioCtx();
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  };

  // Unlock AudioContext on user gesture (e.g. clicking "Start Camera")
  const unlock = () => {
    ensureContext();
  };

  const start = () => {
    if (playing || muted) return;

    const ctx = ensureContext();
    if (!ctx) return;

    oscillator = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    gainNode = ctx.createGain();

    oscillator.type = 'sawtooth';
    oscillator.frequency.setValueAtTime(650, ctx.currentTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2200, ctx.currentTime);

    gainNode.gain.setValueAtTime(0.22, ctx.currentTime);

    oscillator.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(ctx.destination);

    oscillator.start();
    playing = true;

    // Sweep frequency up and down continuously like a police siren
    let goingUp = true;
    const sweep = () => {
      if (!oscillator || !ctx) return;
      const targetFreq = goingUp ? 1350 : 650;
      oscillator.frequency.exponentialRampToValueAtTime(targetFreq, ctx.currentTime + 0.55);
      goingUp = !goingUp;
    };

    sweep();
    sweepInterval = setInterval(sweep, 600);
  };

  const stop = () => {
    if (sweepInterval) {
      clearInterval(sweepInterval);
      sweepInterval = null;
    }

    if (oscillator) {
      try {
        oscillator.stop();
        oscillator.disconnect();
      } catch {
        // Ignore if already stopped
      }
      oscillator = null;
    }

    if (gainNode) {
      try {
        gainNode.disconnect();
      } catch {
        // Ignore
      }
      gainNode = null;
    }

    playing = false;
  };

  const setMuted = (value) => {
    muted = Boolean(value);
    if (muted) {
      stop();
    }
  };

  const isPlaying = () => playing;

  const destroy = () => {
    stop();
    if (audioCtx) {
      audioCtx.close().catch(() => {});
      audioCtx = null;
    }
  };

  return { unlock, start, stop, setMuted, isPlaying, destroy };
};
