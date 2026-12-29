// Call Bridge audio engine: SFX samples (bundled binary mp3s) and theme music (fetched from ./music/<pack>/).
// Gracefully no-ops in environments without AudioContext or when muted.

import cardDownBytes from './samples/card-down.mp3';
import cardPickupBytes from './samples/card-pickup.mp3';
import shuffleBytes from './samples/shuffle.mp3';
import slapBytes from './samples/slap.mp3';
import perfectBytes from './samples/sf-perfect.mp3';
import loseBytes from './samples/sf-you-lose.mp3';

export type SfxName = 'cardPlay' | 'cardSelect' | 'shuffle' | 'trickWin' | 'perfect' | 'lose';
export type MusicCue = 'menu' | 'play' | 'results' | 'ultimate';
export type MusicPack = 'fireside' | '80s' | 'rock' | 'synth' | 'techno';

export const MUSIC_PACKS: readonly MusicPack[] = ['fireside', '80s', 'rock', 'synth', 'techno'];

const SFX_BYTES: Record<SfxName, Uint8Array> = {
  cardPlay: cardDownBytes,
  cardSelect: cardPickupBytes,
  shuffle: shuffleBytes,
  trickWin: slapBytes,
  perfect: perfectBytes,
  lose: loseBytes,
};

const SFX_VOLUME: Record<SfxName, number> = {
  cardPlay: 0.65,
  cardSelect: 0.45,
  shuffle: 0.55,
  trickWin: 0.42,
  perfect: 0.5,
  lose: 0.5,
};

export interface AudioSettings {
  sfxEnabled: boolean;
  musicEnabled: boolean;
  musicPack: MusicPack;
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private buffers = new Map<SfxName, AudioBuffer>();
  private loadingBuffers = new Map<SfxName, Promise<AudioBuffer | null>>();
  private musicEl: HTMLAudioElement | null = null;
  private activeCue: MusicCue | null = null;
  private activePack: MusicPack = 'fireside';
  private settings: AudioSettings = {
    sfxEnabled: true,
    musicEnabled: false,
    musicPack: 'fireside',
  };

  configure(next: Partial<AudioSettings>): void {
    const prevPack = this.settings.musicPack;
    const prevMusic = this.settings.musicEnabled;
    this.settings = { ...this.settings, ...next };

    if (!this.settings.musicEnabled) {
      this.stopMusic();
      return;
    }

    if ((!prevMusic || prevPack !== this.settings.musicPack) && this.activeCue !== null) {
      this.playMusic(this.activeCue);
    }
  }

  /** Must be called from a user gesture on mobile browsers to unlock Web Audio. */
  unlock(): void {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    if (this.settings.musicEnabled && this.activeCue !== null && this.musicEl?.paused) {
      void this.musicEl.play().catch(() => {});
    }
  }

  playSfx(name: SfxName): void {
    if (!this.settings.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    const cached = this.buffers.get(name);
    if (cached) {
      this.triggerBuffer(ctx, cached, SFX_VOLUME[name]);
      return;
    }

    void this.decodeSfx(ctx, name).then((buf) => {
      if (buf && this.settings.sfxEnabled) {
        this.triggerBuffer(ctx, buf, SFX_VOLUME[name]);
      }
    });
  }

  playMusic(cue: MusicCue): void {
    this.activeCue = cue;
    if (!this.settings.musicEnabled) return;
    if (typeof Audio === 'undefined') return;

    const targetUrl = `./music/${this.settings.musicPack}/${cue}.mp3`;
    if (this.musicEl && this.activePack === this.settings.musicPack && this.musicEl.dataset.cue === cue) {
      if (this.musicEl.paused) {
        void this.musicEl.play().catch(() => {});
      }
      return;
    }

    this.stopMusic();
    const audio = new Audio(targetUrl);
    audio.loop = cue !== 'results';
    audio.volume = 0.28;
    audio.dataset.cue = cue;
    this.activePack = this.settings.musicPack;
    this.musicEl = audio;
    void audio.play().catch(() => {});
  }

  stopMusic(): void {
    if (!this.musicEl) return;
    this.musicEl.pause();
    this.musicEl.currentTime = 0;
    this.musicEl = null;
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    if (typeof window === 'undefined') return null;
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      this.ctx = new Ctor();
    } catch {
      return null;
    }
    return this.ctx;
  }

  private decodeSfx(ctx: AudioContext, name: SfxName): Promise<AudioBuffer | null> {
    const existing = this.loadingBuffers.get(name);
    if (existing) return existing;

    const bytes = SFX_BYTES[name];
    const copy = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    const promise = ctx
      .decodeAudioData(copy)
      .then((buf) => {
        this.buffers.set(name, buf);
        this.loadingBuffers.delete(name);
        return buf;
      })
      .catch(() => {
        this.loadingBuffers.delete(name);
        return null;
      });
    this.loadingBuffers.set(name, promise);
    return promise;
  }

  private triggerBuffer(ctx: AudioContext, buffer: AudioBuffer, volume: number): void {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    src.connect(gain);
    gain.connect(ctx.destination);
    src.start(0);
  }
}

export const sound = new SoundEngine();
