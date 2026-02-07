/**
 * Audio Service
 *
 * Handles sound effects for trading events - creates that casino-like excitement.
 * Uses Web Audio API for low-latency playback.
 */

import { logger } from './logger';

// Audio context singleton
let audioContext: AudioContext | null = null;

// Sound effect types
export type SoundEffect =
    | 'trade-success'  // Successful trade executed
    | 'trade-fail'     // Trade failed
    | 'deposit'        // Funds deposited
    | 'withdraw'       // Funds withdrawn
    | 'bot-start'      // Bot started
    | 'bot-stop'       // Bot stopped
    | 'notification'   // General notification
    | 'coin-drop';     // Coin sound for earnings

// Sound configurations (frequency, duration, type)
const SOUND_CONFIGS: Record<SoundEffect, { freq: number; duration: number; type: OscillatorType; decay?: number }> = {
    'trade-success': { freq: 880, duration: 0.15, type: 'sine', decay: 0.1 },
    'trade-fail': { freq: 220, duration: 0.3, type: 'sawtooth', decay: 0.2 },
    'deposit': { freq: 523.25, duration: 0.2, type: 'sine', decay: 0.15 },
    'withdraw': { freq: 392, duration: 0.2, type: 'sine', decay: 0.15 },
    'bot-start': { freq: 659.25, duration: 0.1, type: 'square', decay: 0.05 },
    'bot-stop': { freq: 329.63, duration: 0.15, type: 'square', decay: 0.1 },
    'notification': { freq: 440, duration: 0.1, type: 'sine', decay: 0.08 },
    'coin-drop': { freq: 1318.51, duration: 0.08, type: 'sine', decay: 0.05 },
};

// Settings
let soundEnabled = true;
let volume = 0.3; // 0 to 1

/**
 * Gets or creates the audio context.
 */
function getAudioContext(): AudioContext | null {
    if (!audioContext) {
        try {
            audioContext = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
        } catch {
            logger.warn('audioService.ts: Web Audio API not supported');
            return null;
        }
    }
    return audioContext;
}

/**
 * Plays a synthesized sound effect.
 */
export function playSound(effect: SoundEffect): void {
    if (!soundEnabled) return;

    const ctx = getAudioContext();
    if (!ctx) return;

    // Resume context if suspended (browser autoplay policy)
    if (ctx.state === 'suspended') {
        ctx.resume();
    }

    const config = SOUND_CONFIGS[effect];
    const now = ctx.currentTime;

    // Create oscillator
    const oscillator = ctx.createOscillator();
    oscillator.type = config.type;
    oscillator.frequency.setValueAtTime(config.freq, now);

    // Create gain for volume envelope
    const gainNode = ctx.createGain();
    gainNode.gain.setValueAtTime(volume, now);
    gainNode.gain.exponentialRampToValueAtTime(0.01, now + config.duration);

    // Connect and play
    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);
    oscillator.start(now);
    oscillator.stop(now + config.duration);

    logger.log(`audioService.ts: Playing sound: ${effect}`);
}

/**
 * Plays a coin drop sequence (multiple quick sounds).
 */
export function playCoinSequence(count: number = 3): void {
    if (!soundEnabled) return;

    const delay = 80; // ms between each coin sound
    for (let i = 0; i < Math.min(count, 10); i++) {
        setTimeout(() => playSound('coin-drop'), i * delay);
    }
}

/**
 * Plays a success fanfare (ascending notes).
 */
export function playSuccessFanfare(): void {
    if (!soundEnabled) return;

    const ctx = getAudioContext();
    if (!ctx) return;

    const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
    const now = ctx.currentTime;

    notes.forEach((freq, i) => {
        const oscillator = ctx.createOscillator();
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(freq, now);

        const gainNode = ctx.createGain();
        const startTime = now + (i * 0.1);
        gainNode.gain.setValueAtTime(0, startTime);
        gainNode.gain.linearRampToValueAtTime(volume * 0.5, startTime + 0.02);
        gainNode.gain.exponentialRampToValueAtTime(0.01, startTime + 0.15);

        oscillator.connect(gainNode);
        gainNode.connect(ctx.destination);
        oscillator.start(startTime);
        oscillator.stop(startTime + 0.15);
    });
}

/**
 * Enables or disables sound.
 */
export function setSoundEnabled(enabled: boolean): void {
    soundEnabled = enabled;
    // Persist preference
    localStorage.setItem('radfi_sound_enabled', enabled ? 'true' : 'false');
    logger.log(`audioService.ts: Sound ${enabled ? 'enabled' : 'disabled'}`);
}

/**
 * Gets whether sound is enabled.
 */
export function isSoundEnabled(): boolean {
    return soundEnabled;
}

/**
 * Sets the volume level.
 */
export function setVolume(level: number): void {
    volume = Math.max(0, Math.min(1, level));
    localStorage.setItem('radfi_volume', volume.toString());
}

/**
 * Gets the current volume level.
 */
export function getVolume(): number {
    return volume;
}

/**
 * Loads sound preferences from localStorage.
 */
export function loadSoundPreferences(): void {
    const enabledPref = localStorage.getItem('radfi_sound_enabled');
    if (enabledPref !== null) {
        soundEnabled = enabledPref === 'true';
    }

    const volumePref = localStorage.getItem('radfi_volume');
    if (volumePref !== null) {
        volume = parseFloat(volumePref);
    }

    logger.log(`audioService.ts: Loaded preferences - enabled: ${soundEnabled}, volume: ${volume}`);
}

// Load preferences on module init
loadSoundPreferences();

/**
 * Plays a trade sound based on side (buy/sell).
 */
export function playTradeSound(_side: 'buy' | 'sell'): void {
    // Both sides play success for now
    playSound('trade-success');
}

/**
 * Plays a trade fail sound.
 */
export function playTradeFailSound(): void {
    playSound('trade-fail');
}
