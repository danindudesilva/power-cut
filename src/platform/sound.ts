// Every sound is made here from oscillators and noise.
import type { Cue } from "../core/cues";

export function createSound(muted: boolean) {
  let audio: { ctx: AudioContext; out: GainNode } | null = null;
  return {
    /** Browsers only allow sound after a tap, so call this from one. */
    unlock() {
      try {
        if (!audio) {
          const ctx = new AudioContext();
          const out = ctx.createGain();
          out.gain.value = muted ? 0 : 1;
          out.connect(ctx.destination);
          audio = { ctx, out };
          hiss(ctx);
        }
        if (audio.ctx.state !== "running") void audio.ctx.resume().catch(() => {});
      } catch {
        // No WebAudio: play silently.
      }
    },
    setMuted(value: boolean) {
      muted = value;
      audio?.out.gain.setTargetAtTime(value ? 0 : 1, audio.ctx.currentTime, 0.01);
    },
    play(cue: Cue) {
      if (!muted && audio?.ctx.state === "running")
        schedule(audio.ctx, audio.out, cue, audio.ctx.currentTime);
    },
  };
}

/** Works on an OfflineAudioContext too, so levels can be checked without speakers. */
export function schedule(ctx: BaseAudioContext, out: AudioNode, cue: Cue, t: number) {
  switch (cue.type) {
    case "switch":
      noise(ctx, out, t, 0.02, 0.5, "highpass", 1800);
      noise(ctx, out, t + 0.035, 0.03, 0.35, "bandpass", 900);
      return;
    case "powerOut":
      noise(ctx, out, t, 0.02, 0.5, "highpass", 1800);
      // The ceiling fan slows down.
      tone(ctx, out, "triangle", t, 2.6, 0.24, 210, 45);
      tone(ctx, out, "sine", t, 2.2, 0.16, 420, 80);
      noise(ctx, out, t, 2, 0.12, "lowpass", 700);
      return;
    case "thud": {
      // Bigger things sound lower. The knock is what small phone speakers can play.
      const pitch = 250 - 22 * Math.min(cue.item.w * cue.item.h, 6);
      tone(ctx, out, "sine", t, 0.26, 0.75, pitch, 50);
      tone(ctx, out, "triangle", t, 0.09, 0.35, pitch * 2, pitch);
      noise(ctx, out, t, 0.07, 0.5, "lowpass", 900);
      return;
    }
    case "chime":
      [880, 1109, 1319, 1760].forEach((f, i) =>
        tone(ctx, out, "sine", t + i * 0.09, 1.1, 0.17, f, f),
      );
      return;
    case "newBest":
      // A party popper, then a small fanfare that ends on a chord.
      noise(ctx, out, t, 0.05, 0.4, "highpass", 1500);
      [523, 659, 784].forEach((f, i) => tone(ctx, out, "triangle", t + 0.08 + i * 0.12, 0.22, 0.3, f, f));
      [784, 1047, 1319].forEach((f) => tone(ctx, out, "triangle", t + 0.46, 1.1, 0.2, f, f));
  }
}

function envelope(ctx: BaseAudioContext, out: AudioNode, t: number, length: number, volume: number) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  gain.connect(out);
  return gain;
}

function tone(
  ctx: BaseAudioContext,
  out: AudioNode,
  type: OscillatorType,
  t: number,
  length: number,
  volume: number,
  from: number,
  to: number,
) {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + length);
  osc.connect(envelope(ctx, out, t, length, volume));
  osc.start(t);
  osc.stop(t + length);
}

function noise(
  ctx: BaseAudioContext,
  out: AudioNode,
  t: number,
  length: number,
  volume: number,
  type: BiquadFilterType,
  frequency: number,
) {
  const source = ctx.createBufferSource();
  source.buffer = hiss(ctx);
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = frequency;
  source.connect(filter).connect(envelope(ctx, out, t, length, volume));
  source.start(t);
  source.stop(t + length);
}

/** Half a second of noise, made once: making it during the fade to dark would drop frames. */
const hisses = new WeakMap<BaseAudioContext, AudioBuffer>();
function hiss(ctx: BaseAudioContext): AudioBuffer {
  let buffer = hisses.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    hisses.set(ctx, buffer);
  }
  return buffer;
}
