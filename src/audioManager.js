/**
 * Gestor de audio preparado para futuros archivos de sonido.
 *
 * Para activar el audio cuando tengas tus archivos:
 * 1. Coloca los archivos en `public/audio/` con los nombres indicados en SOUND_MANIFEST.
 * 2. Cambia `AUDIO_ASSETS_READY` a `true`.
 */
export const AUDIO_ASSETS_READY = false;

export const SOUND_MANIFEST = {
  bgm: { src: '/audio/bgm.mp3', loop: true, volume: 0.35 },
  engineLoop: { src: '/audio/engineLoop.mp3', loop: true, volume: 0.4 },
  laneChange: { src: '/audio/laneChange.mp3', loop: false, volume: 0.45 },
  nearMiss: { src: '/audio/nearMiss.mp3', loop: false, volume: 0.65 },
  nitroStart: { src: '/audio/nitroStart.mp3', loop: false, volume: 0.7 },
  pickupRepair: { src: '/audio/pickupRepair.mp3', loop: false, volume: 0.7 },
  collisionHit: { src: '/audio/collisionHit.mp3', loop: false, volume: 0.8 },
  collisionWreck: { src: '/audio/collisionWreck.mp3', loop: false, volume: 0.9 },
  carUnlock: { src: '/audio/carUnlock.mp3', loop: false, volume: 0.75 },
  uiClick: { src: '/audio/uiClick.mp3', loop: false, volume: 0.4 },
};

export default class AudioManager {
  constructor(initialMuted = false) {
    this.muted = Boolean(initialMuted);
    this.initialized = false;
    this.tracks = new Map();
    this.enginePlaying = false;
    this.bgmPlaying = false;
  }

  init() {
    if (this.initialized) return;
    this.initialized = true;

    if (!AUDIO_ASSETS_READY) return;

    for (const [key, config] of Object.entries(SOUND_MANIFEST)) {
      const audio = new Audio(config.src);
      audio.loop = config.loop;
      audio.volume = this.muted ? 0 : config.volume;
      audio.preload = 'auto';
      this.tracks.set(key, { audio, config });
    }
  }

  play(name, { volumeScale = 1, playbackRate = 1 } = {}) {
    if (this.muted || !AUDIO_ASSETS_READY) return;
    if (!this.initialized) this.init();

    const entry = this.tracks.get(name);
    if (!entry) return;

    try {
      const instance = entry.config.loop ? entry.audio : entry.audio.cloneNode();
      instance.volume = Math.min(1, Math.max(0, entry.config.volume * volumeScale));
      instance.playbackRate = playbackRate;
      instance.currentTime = 0;
      instance.play().catch(() => {});
    } catch {
      // Ignorar bloqueos de reproducción automática
    }
  }

  startEngine() {
    this.enginePlaying = true;
    if (this.muted || !AUDIO_ASSETS_READY) return;
    if (!this.initialized) this.init();

    const entry = this.tracks.get('engineLoop');
    if (entry) {
      entry.audio.volume = entry.config.volume;
      entry.audio.play().catch(() => {});
    }
  }

  updateEngine(speedRatio = 0.5, isNitro = false) {
    if (!this.enginePlaying || this.muted || !AUDIO_ASSETS_READY) return;
    const entry = this.tracks.get('engineLoop');
    if (!entry) return;

    const clamped = Math.min(1, Math.max(0, speedRatio));
    entry.audio.playbackRate = 0.75 + clamped * 0.7 + (isNitro ? 0.25 : 0);
  }

  stopEngine() {
    this.enginePlaying = false;
    const entry = this.tracks.get('engineLoop');
    if (entry) {
      entry.audio.pause();
      entry.audio.currentTime = 0;
    }
  }

  startBgm() {
    this.bgmPlaying = true;
    if (this.muted || !AUDIO_ASSETS_READY) return;
    if (!this.initialized) this.init();

    const entry = this.tracks.get('bgm');
    if (entry) {
      entry.audio.volume = entry.config.volume;
      entry.audio.play().catch(() => {});
    }
  }

  stopBgm() {
    this.bgmPlaying = false;
    const entry = this.tracks.get('bgm');
    if (entry) {
      entry.audio.pause();
      entry.audio.currentTime = 0;
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    for (const { audio, config } of this.tracks.values()) {
      audio.volume = this.muted ? 0 : config.volume;
      if (this.muted) {
        audio.pause();
      }
    }
    if (!this.muted) {
      if (this.bgmPlaying) this.startBgm();
      if (this.enginePlaying) this.startEngine();
    }
  }

  isMuted() {
    return this.muted;
  }
}
