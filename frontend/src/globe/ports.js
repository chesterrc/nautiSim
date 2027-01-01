import * as THREE from 'three';
import ports from '../data/ports.json';
import { latLonToVector3 } from './geo.js';
import './ports.css';

const PIN_SIZE = 28; // CSS pixels; the pin's tip is at the centre of this square
const HEAD_HEIGHT = 7; // CSS pixels from the tip to the middle of the pin's head
const HIT_DISTANCE = 10;

/** Positions of the pins, as x, y, z for each port in turn. */
export function pinPositions(list) {
  return new Float32Array(
    list.flatMap(({ lat, lon }) => latLonToVector3(lat, lon).toArray()),
  );
}

/**
 * Pins are drawn over everything, so that the Earth does not cut them in half, and
 * the far side is hidden here instead: a pin over the horizon is moved out of view.
 * The globe is centred at the origin with radius 1.
 */
function hideFarSide(shader) {
  shader.vertexShader = shader.vertexShader.replace(
    '#include <fog_vertex>',
    `#include <fog_vertex>
    vec3 surface = normalize((modelMatrix * vec4(position, 1.0)).xyz);
    if (dot(surface, cameraPosition - surface) <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);`,
  );
}

/**
 * The port whose pin is under the point (x, y), in pixels from the top left of a
 * view of the given size. Ports on the far side of the globe are not found.
 */
export function findPort(list, x, y, { globe, camera, width, height }) {
  const eye = globe.worldToLocal(camera.position.clone());
  let found = null;
  let nearest = HIT_DISTANCE;
  for (const port of list) {
    const surface = latLonToVector3(port.lat, port.lon);
    if (surface.dot(eye.clone().sub(surface)) <= 0) continue; // over the horizon
    const point = globe.localToWorld(surface);
    point.project(camera);
    const distance = Math.hypot(
      ((point.x + 1) / 2) * width - x,
      ((1 - point.y) / 2) * height - HEAD_HEIGHT - y,
    );
    if (distance <= nearest) [found, nearest] = [port, distance];
  }
  return found;
}

function drawPin() {
  const map = document.createElement('canvas');
  map.width = map.height = 64;
  const context = map.getContext('2d');
  context.beginPath();
  context.moveTo(32, 32); // the tip
  context.arc(32, 16, 12, 0.75 * Math.PI, 0.25 * Math.PI);
  context.closePath();
  context.fillStyle = '#ffb000';
  context.strokeStyle = '#3a2500';
  context.lineWidth = 3;
  context.fill();
  context.stroke();
  const texture = new THREE.CanvasTexture(map);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** A globe layer (see layers.js): a pin for each port, named on hover or click. */
export function portsLayer({ globe, camera, canvas, container }) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pinPositions(ports), 3));
  const material = new THREE.PointsMaterial({
    map: drawPin(),
    size: PIN_SIZE,
    sizeAttenuation: false,
    alphaTest: 0.5,
    depthTest: false,
  });
  material.onBeforeCompile = hideFarSide;
  const pins = new THREE.Points(geometry, material);
  pins.renderOrder = 1; // after the Earth
  globe.add(pins);

  const label = document.createElement('div');
  label.className = 'port-label';
  label.setAttribute('role', 'tooltip');
  label.hidden = true;
  container.appendChild(label);

  const hide = () => {
    label.hidden = true;
    canvas.style.cursor = '';
  };
  const show = (event) => {
    const box = canvas.getBoundingClientRect();
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    const port = findPort(ports, x, y, { globe, camera, width: box.width, height: box.height });
    if (!port) return hide();
    label.textContent = `Port: ${port.name} · City: ${port.city}, ${port.country}`;
    label.style.left = `${x}px`;
    label.style.top = `${y}px`;
    label.hidden = false;
    canvas.style.cursor = 'pointer';
  };
  // No label while dragging.
  const move = (event) => (event.buttons ? hide() : show(event));

  const listeners = { pointermove: move, pointerdown: hide, pointerleave: hide, wheel: hide, click: show };
  for (const [type, listener] of Object.entries(listeners)) {
    canvas.addEventListener(type, listener, { passive: true });
  }

  return () => {
    for (const [type, listener] of Object.entries(listeners)) {
      canvas.removeEventListener(type, listener);
    }
    label.remove();
  };
}
