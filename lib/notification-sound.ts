export type NotificationSoundKind = "new" | "alert";

export const NOTIFICATION_SOUND_ENABLED_KEY = "atelier_agenda_notification_sound";
export const NOTIFICATION_SOUND_VOLUME_KEY = "atelier_agenda_notification_volume";
export const NOTIFICATION_SOUND_CHANGE_EVENT = "atelier:notification-sound-change";

let audioContext: AudioContext | null = null;
let interactionListenersInstalled = false;
let lastPlayedAt = 0;

export function readNotificationSoundEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(NOTIFICATION_SOUND_ENABLED_KEY) !== "false";
  } catch {
    return true;
  }
}

export function readNotificationSoundVolume(): number {
  if (typeof window === "undefined") return 60;
  try {
    const stored = window.localStorage.getItem(NOTIFICATION_SOUND_VOLUME_KEY);
    if (stored === null) return 60;
    const value = Number(stored);
    return Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 60;
  } catch {
    return 60;
  }
}

export function setNotificationSoundPreferences(enabled: boolean, volume: number): void {
  try {
    window.localStorage.setItem(NOTIFICATION_SOUND_ENABLED_KEY, String(enabled));
    window.localStorage.setItem(NOTIFICATION_SOUND_VOLUME_KEY, String(Math.min(100, Math.max(0, volume))));
  } catch {
    // Preferências locais são opcionais.
  }
  window.dispatchEvent(new CustomEvent(NOTIFICATION_SOUND_CHANGE_EVENT));
}

function getOrCreateContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    const Constructor = window.AudioContext;
    if (!Constructor) return null;
    audioContext ??= new Constructor();
    return audioContext;
  } catch {
    return null;
  }
}

export function initializeNotificationAudio(): void {
  const context = getOrCreateContext();
  if (context?.state === "suspended") void context.resume().catch(() => undefined);
}

export function installNotificationAudioUnlock(): void {
  if (typeof document === "undefined" || interactionListenersInstalled) return;
  interactionListenersInstalled = true;
  const unlock = () => {
    initializeNotificationAudio();
    document.removeEventListener("pointerdown", unlock);
    document.removeEventListener("keydown", unlock);
  };
  document.addEventListener("pointerdown", unlock, { once: true });
  document.addEventListener("keydown", unlock, { once: true });
}

function tone(context: AudioContext, frequency: number, startAt: number, duration: number, peak: number) {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  const filter = context.createBiquadFilter();
  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(frequency, startAt);
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(4000, startAt);
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), startAt + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
  oscillator.connect(filter);
  filter.connect(gain);
  gain.connect(context.destination);
  oscillator.start(startAt);
  oscillator.stop(startAt + duration + 0.01);
}

export function playNotificationSound(kind: NotificationSoundKind, volume = readNotificationSoundVolume()): boolean {
  const now = Date.now();
  if (now - lastPlayedAt < 5000) return false;
  const context = audioContext;
  if (!context || context.state !== "running" || volume <= 0) return false;
  lastPlayedAt = now;
  const scale = Math.min(100, Math.max(0, volume)) / 100;
  const start = context.currentTime + 0.015;
  try {
    if (kind === "new") {
      tone(context, 880, start, 0.36, 0.1 * scale);
      tone(context, 1318.5, start + 0.11, 0.36, 0.085 * scale);
    } else {
      tone(context, 587, start, 0.24, 0.09 * scale);
    }
  } catch {
    // Som opcional: falhas do Web Audio não devem interromper a interface.
    return false;
  }
  return true;
}

export function testNotificationSound(volume = readNotificationSoundVolume()): void {
  const context = getOrCreateContext();
  if (!context) return;
  const play = () => {
    // O teste parte de um gesto explícito e pode tocar sem esperar o próximo polling.
    lastPlayedAt = 0;
    playNotificationSound("new", volume);
  };
  if (context.state === "running") play();
  else void context.resume().then(play).catch(() => undefined);
}

