export async function loadSceneRuntime() {
  const urls = [
    'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js',
    'https://unpkg.com/three@0.160.0/build/three.module.js'
  ];
  let THREE;
  let threeModuleUrl;
  for (const url of urls) {
    try {
      THREE = await import(url);
      threeModuleUrl = url;
      break;
    } catch (error) {
      console.warn('Three.js CDN unavailable:', url, error.message);
    }
  }
  if (!THREE) throw new Error('Three.js 加载失败，请检查网络连接后重试。');

  // The loader shares the exact r160 module selected by the CDN fallback.
  const importMap = document.createElement('script');
  importMap.type = 'importmap';
  importMap.textContent = JSON.stringify({ imports: { three: threeModuleUrl } });
  document.head.append(importMap);
  const [{ GLTFLoader }, { loadDoll }, { loadSoundtrack }] = await Promise.all([
    import('./vendor/GLTFLoader.js'),
    import('./model.js'),
    import('./audio.js')
  ]);
  return { THREE, loadDoll: () => loadDoll(THREE, GLTFLoader), loadSoundtrack };
}
