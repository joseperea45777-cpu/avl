/**
 * Módulo de alerta sonora nativa continua (Web Audio API)
 * Reproduce un tono de notificación en bucle continuo mientras haya un estado WAITING,
 * sin dependencias de archivos externos ni librerías pesadas.
 */

let audioCtx: AudioContext | null = null;
let soundIntervalId: NodeJS.Timeout | null = null;
let isPlaying = false;

function unlockAudio(): void {
  if (audioCtx && audioCtx.state === "suspended") {
    void audioCtx.resume();
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("click", unlockAudio, { passive: true });
  window.addEventListener("keydown", unlockAudio, { passive: true });
  window.addEventListener("touchstart", unlockAudio, { passive: true });
}

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === "suspended") {
    void audioCtx.resume();
  }
  return audioCtx;
}

/**
 * Emite un doble tono de atención bancaria limpio (750 Hz -> 950 Hz).
 */
export function playAlertBeep(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // Tono 1 (750 Hz)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = "sine";
    osc1.frequency.setValueAtTime(750, now);
    gain1.gain.setValueAtTime(0.18, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.15);

    // Tono 2 (980 Hz) con ligero delay
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = "sine";
    osc2.frequency.setValueAtTime(980, now + 0.16);
    gain2.gain.setValueAtTime(0.22, now + 0.16);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.16);
    osc2.stop(now + 0.33);
  } catch {
    // Si el navegador bloquea audio por falta de interacción, se reintentará en el próximo ciclo
  }
}

/**
 * Inicia el loop de sonido continuo.
 * No se detendrá hasta llamar a stopWaitingSound().
 */
export function startWaitingSound(): void {
  if (isPlaying) return;
  isPlaying = true;

  // Reproducir inmediatamente el primer tono
  playAlertBeep();

  // Y repetir cada 1800 ms
  if (soundIntervalId) clearInterval(soundIntervalId);
  soundIntervalId = setInterval(() => {
    if (!isPlaying) {
      if (soundIntervalId) clearInterval(soundIntervalId);
      return;
    }
    playAlertBeep();
  }, 1800);
}

/**
 * Detiene de inmediato el loop de sonido continuo.
 */
export function stopWaitingSound(): void {
  isPlaying = false;
  if (soundIntervalId) {
    clearInterval(soundIntervalId);
    soundIntervalId = null;
  }
}
