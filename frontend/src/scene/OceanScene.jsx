import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { disposeObject, syncShips } from './ships.js';

function createWorld(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(window.devicePixelRatio);
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9fc9e8);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x1b3a52, 2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.5);
  sun.position.set(1, 2, 1);
  scene.add(sun);

  const camera = new THREE.PerspectiveCamera(50, 1, 1, 1000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.maxPolarAngle = Math.PI / 2 - 0.05; // stay above the water

  const ships = new THREE.Group();
  scene.add(ships);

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

  return {
    scene,
    camera,
    controls,
    ships,
    meshes: new Map(),
    ocean: null,
    size: '',
    dispose() {
      renderer.setAnimationLoop(null);
      observer.disconnect();
      controls.dispose();
      disposeObject(scene);
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

/** Rebuild the ocean plane and reframe the camera. Only needed when bounds change. */
function fitToBounds(world, { width, height }) {
  if (world.ocean) {
    world.scene.remove(world.ocean);
    disposeObject(world.ocean);
  }

  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshStandardMaterial({ color: 0x1d5c87, roughness: 0.6 }),
  );
  water.rotation.x = -Math.PI / 2;

  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.PlaneGeometry(width, height)),
    new THREE.LineBasicMaterial({ color: 0xffffff }),
  );
  edges.rotation.x = -Math.PI / 2;

  world.ocean = new THREE.Group();
  world.ocean.add(water, edges);
  world.scene.add(world.ocean);

  // Look from the south so sim +x is screen right and sim +y is screen up.
  const span = Math.max(width, height);
  world.camera.position.set(0, span * 0.8, span * 0.9);
  world.camera.near = span / 1000;
  world.camera.far = span * 20;
  world.camera.updateProjectionMatrix();
  world.controls.target.set(0, 0, 0);
  world.controls.maxDistance = span * 5;
  world.controls.update();
}

export default function OceanScene({ state }) {
  const containerRef = useRef(null);
  const worldRef = useRef(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    try {
      worldRef.current = createWorld(containerRef.current);
    } catch (error) {
      console.error(error);
      setFailed(true);
    }
    return () => {
      worldRef.current?.dispose();
      worldRef.current = null;
    };
  }, []);

  useEffect(() => {
    const world = worldRef.current;
    if (!world || !state) return;
    const size = `${state.bounds.width}x${state.bounds.height}`;
    if (size !== world.size) {
      fitToBounds(world, state.bounds);
      world.size = size;
    }
    syncShips(world.ships, world.meshes, state);
  }, [state]);

  return (
    <div className="scene" ref={containerRef}>
      {failed && <p role="alert">The 3D view could not start. WebGL may be unavailable.</p>}
    </div>
  );
}
