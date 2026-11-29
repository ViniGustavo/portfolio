/**
 * Logo 3D prateada (three.js), usada no Sobre (#about-logo).
 * Espera o React criar cada container, monta um canvas transparente e gira a
 * espiral devagar, inclinando com o mouse. O modelo é carregado uma vez só.
 * Cada logo só renderiza enquanto está na tela; sem animação com prefers-reduced-motion.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

const waitFor = selector =>
  new Promise(resolve => {
    const found = document.querySelector(selector);
    if (found) return resolve(found);
    const mo = new MutationObserver(() => {
      const el = document.querySelector(selector);
      if (el) { mo.disconnect(); resolve(el); }
    });
    mo.observe(document.body, { childList: true, subtree: true });
  });

// Modelo carregado uma vez; cada logo usa um clone (geometria e material compartilhados)
const modelPromise = new GLTFLoader().loadAsync('vini-logo-prata.glb').then(gltf => {
  gltf.scene.traverse(o => {
    if (!o.isMesh) return;
    // Usa as normais do modelo; se faltarem, calcula (lateral lisa, aresta viva)
    if (!o.geometry.getAttribute('normal')) o.geometry = toCreasedNormals(o.geometry, Math.PI / 6);
    // Prata: mantém cor, metal e rugosidade do arquivo, só reforça os reflexos
    const src = o.material;
    o.material = new THREE.MeshPhysicalMaterial({
      color: src.color ? src.color.clone() : new THREE.Color(0xf7f7fa),
      metalness: src.metalness ?? 1,
      roughness: src.roughness ?? 0.12,
      clearcoat: 0.4,
      clearcoatRoughness: 0.1,
      envMapIntensity: 1.25
    });
    src.dispose?.();
  });
  return gltf.scene;
});

async function mountLogo(selector, { scale = 1.35, exposure = 1.05 } = {}) {
  const host = await waitFor(selector);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  } catch (err) {
    console.warn('Logo 3D indisponível (sem WebGL).', err);
    return;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = exposure;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  // Ambiente de estúdio: é o que o metal reflete
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 0, 6);

  // Um toque roxo nos reflexos, combinando com a paleta
  const violet = new THREE.PointLight(0x7c64b0, 18, 12);
  violet.position.set(-2.5, -1.5, 2.5);
  scene.add(violet);

  const tilt = new THREE.Group();
  const spin = new THREE.Group();
  tilt.add(spin);
  scene.add(tilt);

  const model = (await modelPromise).clone();
  model.scale.setScalar(scale);
  spin.add(model);

  let running = false;
  const resize = () => {
    const w = host.clientWidth || 1;
    const h = host.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };

  const mouse = { x: 0, y: 0 };
  addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    mouse.x = (e.clientX / innerWidth) * 2 - 1;
    mouse.y = (e.clientY / innerHeight) * 2 - 1;
  }, { passive: true });

  const start = performance.now();
  let last = start;
  const draw = now => {
    const t = (now - start) / 1000;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    const ease = 1 - Math.exp(-dt * 3);
    spin.rotation.z = reduced ? 0 : -t * 0.25;                   // gira como um redemoinho
    spin.rotation.y = reduced ? 0.35 : Math.sin(t * 0.6) * 0.35; // balança para mostrar o metal
    tilt.rotation.x += (mouse.y * 0.35 - tilt.rotation.x) * ease;
    tilt.rotation.y += (mouse.x * 0.45 - tilt.rotation.y) * ease;
    renderer.render(scene, camera);
  };

  resize();
  new ResizeObserver(() => { resize(); if (!running) draw(performance.now()); }).observe(host);

  // Só anima enquanto está na tela
  let raf = 0;
  const loop = now => { draw(now); raf = requestAnimationFrame(loop); };
  const play = () => { if (!running && !reduced) { running = true; last = performance.now(); raf = requestAnimationFrame(loop); } };
  const stop = () => { running = false; cancelAnimationFrame(raf); };
  new IntersectionObserver(([entry]) => (entry.isIntersecting ? play() : stop())).observe(host);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : play()));

  draw(performance.now()); // primeiro quadro (e único, com movimento reduzido)
}

mountLogo('#about-logo');
