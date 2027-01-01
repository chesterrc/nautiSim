import * as THREE from 'three';
import ports from '../data/ports.json';
import { latLonToVector3 } from './geo.js';
import './ports.css';

const PIN_SIZE = 28; // CSS pixels; the pin's tip is at the centre of this square
const HEAD_HEIGHT = 7; // CSS pixels from the tip to the middle of the pin's head
const HIT_DISTANCE = 10;
const LABEL_MARGIN = 8; // CSS pixels kept between the label and the window's edges
const LABEL_ABOVE = 20; // from the pin's tip up to the bottom of the label
const LABEL_BELOW = 8; // from the tip down to the label, when there is no room above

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
 * Where a pin's tip is, in pixels from the top left of a view of the given size,
 * or null if the port is on the far side of the globe.
 */
function tipOnScreen(port, { globe, camera, width, height }) {
  const surface = latLonToVector3(port.lat, port.lon);
  const eye = globe.worldToLocal(camera.position.clone());
  if (surface.dot(eye.sub(surface)) <= 0) return null; // over the horizon
  const point = globe.localToWorld(surface).project(camera);
  return { x: ((point.x + 1) / 2) * width, y: ((1 - point.y) / 2) * height };
}

/**
 * Top left corner for a label of the given size: centred above the pin's tip, or
 * below it if there is no room above, and always inside the view.
 */
export function placeLabel(tip, label, view) {
  const clamp = (value, size, limit) =>
    Math.max(LABEL_MARGIN, Math.min(value, limit - size - LABEL_MARGIN));
  let top = tip.y - LABEL_ABOVE - label.height;
  if (top < LABEL_MARGIN) top = tip.y + LABEL_BELOW;
  return {
    left: clamp(tip.x - label.width / 2, label.width, view.width),
    top: clamp(top, label.height, view.height),
  };
}

/**
 * The port whose pin is under the point (x, y), in pixels from the top left of a
 * view of the given size. Ports on the far side of the globe are not found.
 */
export function findPort(list, x, y, view) {
  let found = null;
  let nearest = HIT_DISTANCE;
  for (const port of list) {
    const tip = tipOnScreen(port, view);
    if (!tip) continue;
    const distance = Math.hypot(tip.x - x, tip.y - HEAD_HEIGHT - y);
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
  // On the body rather than in the scene, so the page's title and credit cannot cover it.
  document.body.appendChild(label);

  let shown = null; // the port named by the label
  let clicked = false; // whether it was opened by a click or tap
  const viewOf = (box) => ({ globe, camera, width: box.width, height: box.height });
  const hide = () => {
    shown = null;
    clicked = false;
    label.hidden = true;
    canvas.style.cursor = '';
  };
  const place = () => {
    const box = canvas.getBoundingClientRect();
    const tip = tipOnScreen(shown, viewOf(box));
    if (!tip) return hide();
    const { left, top } = placeLabel(
      tip,
      { width: label.offsetWidth, height: label.offsetHeight },
      box,
    );
    label.style.left = `${box.left + left}px`;
    label.style.top = `${box.top + top}px`;
  };
  // Created after the globe's own observer, so the camera is already up to date.
  const observer = new ResizeObserver(() => shown && place());
  observer.observe(container);
  const show = (event) => {
    const box = canvas.getBoundingClientRect();
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    const port = findPort(ports, x, y, viewOf(box));
    if (!port) return hide();
    label.textContent = `Port: ${port.name} · City: ${port.city}, ${port.country}`;
    label.hidden = false; // before placing it, so that it can be measured
    if (port !== shown) clicked = false;
    shown = port;
    place();
    canvas.style.cursor = 'pointer';
  };
  // No label while dragging.
  const move = (event) => (event.buttons ? hide() : show(event));
  const click = (event) => {
    show(event);
    clicked = shown !== null;
  };
  // A clicked label stays when the pointer leaves, as it does when the window is
  // made smaller than where the pointer was.
  const leave = () => clicked || hide();

  const listeners = { pointermove: move, pointerdown: hide, pointerleave: leave, wheel: hide, click };
  for (const [type, listener] of Object.entries(listeners)) {
    canvas.addEventListener(type, listener, { passive: true });
  }

  return () => {
    for (const [type, listener] of Object.entries(listeners)) {
      canvas.removeEventListener(type, listener);
    }
    observer.disconnect();
    label.remove();
  };
}
