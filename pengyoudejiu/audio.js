const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
// BV1hXbN6VEKV: 45–180 Hz onset fits at 0s, 80s and 160s confirm 130 BPM.
const beatDuration = 60 / 130;
const beatOffset = 0.076;
const rhythmSteps = ['动', '次', '打', '次'];
// BV1kFar6KE4t supplies the shape; its timing is retimed to the local music.
// Normalized silhouette heights from 35 cycles aligned at the flattest pose.
const motionRiseFrames = [
  0, 0.0094, 0.0776, 0.4842, 0.8712, 0.9045, 0.9177, 0.9382,
  1, 0.9134, 0.7325, 0.3751, 0.1205, 0.0392, 0.0065, 0
];
const motionSlopes = motionRiseFrames.map((value, index, frames) => {
  if (index === 0 || index === frames.length - 1) return 0;
  const before = value - frames[index - 1];
  const after = frames[index + 1] - value;
  return before * after > 0 ? 2 * before * after / (before + after) : 0;
});

function sampleMotionRise(phase) {
  const position = phase * (motionRiseFrames.length - 1);
  const index = Math.min(Math.floor(position), motionRiseFrames.length - 2);
  const t = position - index;
  const t2 = t * t;
  const t3 = t2 * t;
  // Monotone cubic interpolation preserves the measured snap and smooth joins.
  return (2 * t3 - 3 * t2 + 1) * motionRiseFrames[index]
    + (t3 - 2 * t2 + t) * motionSlopes[index]
    + (-2 * t3 + 3 * t2) * motionRiseFrames[index + 1]
    + (t3 - t2) * motionSlopes[index + 1];
}

export async function loadSoundtrack({ startTime = 0, muted = false, audioData, rhythmData } = {}) {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) throw new Error('此浏览器不支持音频播放，请换用现代浏览器。');
  const context = new AudioContextClass({ latencyHint: 'interactive' });
  try {
    if (audioData && rhythmData) {
      const buffer = await context.decodeAudioData(audioData.slice(0));
      return new Soundtrack(context, buffer, rhythmData, startTime, muted);
    }
    const [audioResponse, rhythmResponse] = await Promise.all([
      fetch(new URL('./assets/audio/pengyou-de-jiu-dj.m4a', import.meta.url)),
      fetch(new URL('./assets/audio/rhythm.json', import.meta.url))
    ]);
    if (!audioResponse.ok || !rhythmResponse.ok) throw new Error('音频资源加载失败，请重新加载。');
    const [buffer, rhythm] = await Promise.all([
      audioResponse.arrayBuffer().then(bytes => context.decodeAudioData(bytes)),
      rhythmResponse.json()
    ]);
    return new Soundtrack(context, buffer, rhythm, startTime, muted);
  } catch (error) {
    await context.close();
    throw error;
  }
}

class Soundtrack {
  constructor(context, buffer, rhythm, startTime, muted) {
    this.context = context;
    this.sourceDuration = buffer.duration;
    // Keep every original sample. The short silent tail completes a whole bar
    // so each music repeat starts on the same beat, without resetting motion.
    const barDuration = beatDuration * rhythmSteps.length;
    const loopDuration = Math.ceil(buffer.duration / barDuration) * barDuration;
    const loopLength = Math.max(buffer.length, Math.round(loopDuration * buffer.sampleRate));
    this.buffer = context.createBuffer(buffer.numberOfChannels, loopLength, buffer.sampleRate);
    for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
      this.buffer.copyToChannel(buffer.getChannelData(channel), channel);
    }
    this.rhythm = rhythm;
    this.offset = startTime;
    this.startedAt = 0;
    this.source = null;
    this.error = null;
    this.onStateChange = () => {};
    this.gain = context.createGain();
    this.gain.gain.value = muted ? 0 : 0.75;
    this.gain.connect(context.destination);
    context.addEventListener('statechange', () => this.onStateChange());
  }

  get duration() { return this.buffer.duration; }
  get elapsed() { return this.offset + (this.source ? this.context.currentTime - this.startedAt : 0); }
  get time() { return this.elapsed % this.duration; }
  get playing() { return Boolean(this.source) && this.context.state === 'running'; }
  get state() { return this.error ? 'error' : this.playing ? 'playing' : this.source ? 'blocked' : 'paused'; }

  play() {
    // Call resume directly in the click/Space handler; browsers may require a gesture.
    if (!this.source) {
      this.source = this.context.createBufferSource();
      this.source.buffer = this.buffer;
      this.source.loop = true;
      this.source.connect(this.gain);
      this.startedAt = this.context.currentTime;
      this.source.start(0, this.offset % this.duration);
    }
    this.context.resume().catch(error => {
      if (error.name === 'NotAllowedError') return;
      this.error = error;
      this.pause();
      this.onStateChange();
    });
  }

  pause() {
    if (this.source) {
      this.offset = this.elapsed;
      this.source.stop();
      this.source.disconnect();
      this.source = null;
    }
    this.context.suspend().catch(() => {});
  }

  sample(elapsed) {
    const time = ((elapsed % this.duration) + this.duration) % this.duration;
    const frame = Math.min(time / this.rhythm.step, this.rhythm.energy.length - 1);
    const index = Math.floor(frame);
    const energy = time >= this.sourceDuration ? 0 : this.rhythm.energy[index] * (1 - (frame - index))
      + this.rhythm.energy[Math.min(index + 1, this.rhythm.energy.length - 1)] * (frame - index);
    // One full reference motion per music beat. Whole-bar audio loops keep the
    // cumulative phase aligned with the same bass peaks on every repeat.
    const beatPosition = (elapsed - beatOffset) / beatDuration;
    const groovePosition = ((beatPosition % rhythmSteps.length) + rhythmSteps.length) % rhythmSteps.length;
    const stepIndex = Math.floor(groovePosition);
    const stepPhase = groovePosition - stepIndex;
    const phase = stepPhase;
    const rise = sampleMotionRise(phase);
    const stretch = -0.245325 + (0.245325 + 0.294135) * rise;
    const bounce = 0.0975 * rise;
    const sway = 0.35 * Math.sin(phase * Math.PI * 2);
    return {
      stretch: clamp(stretch, -0.245325, 0.294135),
      bounce: clamp(bounce, 0, 0.0975),
      sway: clamp(sway, -1, 1),
      energy,
      beatStrength: 1 - rise,
      cycleDuration: beatDuration,
      referenceVideo: 'BV1kFar6KE4t',
      phase,
      beatDuration,
      beatOffset,
      stepIndex,
      stepName: rhythmSteps[stepIndex],
      stepPhase
    };
  }
}
