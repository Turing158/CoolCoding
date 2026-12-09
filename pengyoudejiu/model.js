// Deepseek Fumo by xunbile, licensed CC BY 4.0.
// https://sketchfab.com/3d-models/deepseek-fumo-4da1c304ea11410b97f0f727dd51aca9
export async function loadDoll(THREE, GLTFLoader, source = './assets/deepseek-fumo/model.glb') {
  const loader = new GLTFLoader();
  const gltf = source instanceof ArrayBuffer
    ? await loader.parseAsync(source, '')
    : await loader.loadAsync(source);
  const model = gltf.scene;
  model.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(model);
  const size = bounds.getSize(new THREE.Vector3());
  if (![size.x, size.y, size.z].every(Number.isFinite) || size.y <= 0) {
    throw new Error('模型没有可显示的三维几何体。');
  }

  // Preserve the artist's proportions and seated pose. Only normalize the
  // overall height and put the lowest point on the turntable surface.
  const normalized = new THREE.Group();
  const scale = 3.35 / size.y;
  normalized.scale.setScalar(scale);
  normalized.add(model);
  const center = bounds.getCenter(new THREE.Vector3());
  normalized.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);

  const textures = new Set();
  model.traverse((part) => {
    if (!part.isMesh) return;
    part.castShadow = true;
    part.receiveShadow = true;
    const materials = Array.isArray(part.material) ? part.material : [part.material];
    materials.forEach((material) => {
      // The source's metallic sheen becomes too bright under the stage spots.
      // Use matte fabric while retaining every color texture and alpha setting.
      if (material.isMeshStandardMaterial) {
        material.metalness = 0;
        material.roughness = 0.95;
        if ('sheen' in material) material.sheen = 0;
      }
      Object.values(material).forEach((value) => {
        if (value?.isTexture) textures.add(value);
      });
    });
  });

  return { model: normalized, textures, animations: gltf.animations };
}
