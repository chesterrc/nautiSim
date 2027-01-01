import * as THREE from 'three';
import land from '../data/land.json';
import { createControls } from '../scene/controls.js';
import { drawEarth } from './earthTexture.js';
import { latLonToVector3 } from './geo.js';

function createEarth(anisotropy) {
  const map = document.createElement('canvas');
  map.width = 2048;
  map.height = 1024;
  drawEarth(map.getContext('2d'), map.width, map.height, land);
  const texture = new THREE.CanvasTexture(map);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  return new THREE.Mesh(
    new THREE.SphereGeometry(1, 96, 64),
    new THREE.MeshBasicMaterial({ map: texture }),
  );
}

/** Build the globe inside `container` and return a function that tears it down. */
export function createGlobe(container, layers) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(window.devicePixelRatio);
  const canvas = renderer.domElement;
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x07131f);
  const globe = new THREE.Group();
  globe.add(createEarth(renderer.capabilities.getMaxAnisotropy()));
  scene.add(globe);

  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.copy(latLonToVector3(20, 0, 3.2));
  const controls = createControls(camera, canvas, container);
  controls.enablePan = false; // keep the globe centred
  controls.minDistance = 1.3;
  controls.maxDistance = 6;
  // Drag more gently when close to the surface.
  const setRotateSpeed = () => {
    controls.rotateSpeed = Math.min(1, (controls.getDistance() - 1) / 2);
  };
  controls.addEventListener('change', setRotateSpeed);
  setRotateSpeed();
  controls.update();

  const resize = () => {
    const { clientWidth: width, clientHeight: height } = container;
    if (!width || !height) return;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.zoom = Math.min(1, camera.aspect); // fit narrow screens
    camera.updateProjectionMatrix();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();

  const cleanups = layers.map((layer) => layer({ globe, camera, canvas, container }));

  renderer.setAnimationLoop(() => renderer.render(scene, camera));

  return () => {
    renderer.setAnimationLoop(null);
    observer.disconnect();
    for (const cleanup of cleanups) cleanup?.();
    controls.dispose();
    globe.traverse(({ geometry, material }) => {
      geometry?.dispose();
      for (const each of [material ?? []].flat()) {
        each.map?.dispose();
        each.dispose();
      }
    });
    renderer.dispose();
    canvas.remove();
  };
}
