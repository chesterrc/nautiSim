import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const IS_MAC = /Mac/.test(globalThis.navigator?.platform);

/**
 * OrbitControls that leave right-click to the browser.
 *
 * `container` must be an ancestor of `canvas`: it stops right-button and
 * context-menu events before they reach OrbitControls, which would otherwise
 * cancel the browser menu.
 */
export function createControls(camera, canvas, container) {
  const controls = new OrbitControls(camera, canvas);
  controls.mouseButtons.RIGHT = null;

  const isRightClick = (event) => event.button === 2 || (IS_MAC && event.ctrlKey);
  const onPointerDown = (event) => {
    if (event.pointerType === 'mouse' && isRightClick(event)) event.stopPropagation();
  };
  const onContextMenu = (event) => event.stopPropagation();
  container.addEventListener('pointerdown', onPointerDown, true);
  container.addEventListener('contextmenu', onContextMenu, true);

  const dispose = controls.dispose.bind(controls);
  controls.dispose = () => {
    container.removeEventListener('pointerdown', onPointerDown, true);
    container.removeEventListener('contextmenu', onContextMenu, true);
    dispose();
  };
  return controls;
}
