import * as THREE from 'three';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { loadDoll } from './model.js';
import { loadSoundtrack } from './audio.js';
import modelData from './assets/deepseek-fumo/model.glb';
import audioData from './assets/audio/pengyou-de-jiu-dj.m4a';
import rhythmData from './assets/audio/rhythm.json';

// esbuild's binary loader embeds the original bytes as Uint8Array data.
export async function loadSceneRuntime() {
  return {
    THREE,
    loadDoll: () => loadDoll(THREE, GLTFLoader, modelData.buffer),
    loadSoundtrack: (options) => loadSoundtrack({
      ...options,
      audioData: audioData.buffer,
      rhythmData
    })
  };
}
