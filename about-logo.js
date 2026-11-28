/**
 * Logo 3D prateada da seção Sobre (three.js).
 * Espera o React criar #about-logo, monta um canvas transparente sobre o fundo
 * branco e gira a espiral devagar, inclinando com o mouse.
 * Só renderiza enquanto a seção está visível; sem animação com prefers-reduced-motion.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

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

const host = await waitFor('#about-logo');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
} catch (err) {
  console.warn('Logo 3D indisponível (sem WebGL).', err);
}

if (renderer) {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  // Ambiente de estúdio: é o que o cromo reflete
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;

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

  const gltf = await new GLTFLoader().loadAsync('vini-logo-prata.glb');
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
  gltf.scene.scale.setScalar(1.35);
  spin.add(gltf.scene);

  const resize = () => {
    const w = host.clientWidth || 1;
    const h = host.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();
  new ResizeObserver(() => { resize(); if (!running) draw(performance.now()); }).observe(host);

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
    spin.rotation.z = reduced ? 0 : -t * 0.25;                 // gira como um redemoinho
    spin.rotation.y = reduced ? 0.35 : Math.sin(t * 0.6) * 0.35; // balança para mostrar o cromo
    tilt.rotation.x += (mouse.y * 0.35 - tilt.rotation.x) * ease;
    tilt.rotation.y += (mouse.x * 0.45 - tilt.rotation.y) * ease;
    renderer.render(scene, camera);
  };

  // Só anima enquanto a seção está na tela
  let raf = 0;
  let running = false;
  const loop = now => { draw(now); raf = requestAnimationFrame(loop); };
  const play = () => { if (!running && !reduced) { running = true; last = performance.now(); raf = requestAnimationFrame(loop); } };
  const stop = () => { running = false; cancelAnimationFrame(raf); };
  new IntersectionObserver(([entry]) => (entry.isIntersecting ? play() : stop())).observe(host);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : play()));

  draw(performance.now()); // primeiro quadro (e único, com movimento reduzido)
}
