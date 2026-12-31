import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// Size of the water plane in metres.
const WIDTH = 1000;
const HEIGHT = 600;

/** Build the scene inside `container` and return a function that tears it down. */
function createOcean(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(window.devicePixelRatio);
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9fc9e8);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x1b3a52, 2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.5);
  sun.position.set(1, 2, 1);
  scene.add(sun);

  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(WIDTH, HEIGHT),
    new THREE.MeshStandardMaterial({ color: 0x1d5c87, roughness: 0.6 }),
  );
  water.rotation.x = -Math.PI / 2;
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(water.geometry),
    new THREE.LineBasicMaterial({ color: 0xffffff }),
  );
  edges.rotation.x = -Math.PI / 2;
  scene.add(water, edges);

  const camera = new THREE.PerspectiveCamera(50, 1, 1, WIDTH * 20);
  camera.position.set(0, WIDTH * 0.8, WIDTH * 0.9);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.maxPolarAngle = Math.PI / 2 - 0.05; // stay above the water
  controls.maxDistance = WIDTH * 5;
  controls.update();

  const resize = () => {
    const { clientWidth: width, clientHeight: height } = container;
    if (!width || !height) return;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();

  renderer.setAnimationLoop(() => {
    controls.update();
    renderer.render(scene, camera);
  });

  return () => {
    renderer.setAnimationLoop(null);
    observer.disconnect();
    controls.dispose();
    for (const object of [water, edges]) {
      object.geometry.dispose();
      object.material.dispose();
    }
    renderer.dispose();
    renderer.domElement.remove();
  };
}

export default function OceanScene() {
  const containerRef = useRef(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    try {
      return createOcean(containerRef.current);
    } catch (error) {
      console.error(error);
      setFailed(true);
      return undefined;
    }
  }, []);

  return (
    <div className="scene" ref={containerRef}>
      {failed && <p role="alert">The 3D view could not start. WebGL may be unavailable.</p>}
    </div>
  );
}
