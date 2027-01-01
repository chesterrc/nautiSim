import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createControls } from '../src/scene/controls.js';

function setup() {
  const container = document.createElement('div');
  const canvas = document.createElement('canvas');
  container.append(canvas);
  const controls = createControls(new THREE.PerspectiveCamera(), canvas, container);
  return { canvas, controls };
}

const contextMenu = () => new MouseEvent('contextmenu', { bubbles: true, cancelable: true });

describe('createControls', () => {
  it('leaves the context menu to the browser', () => {
    const { canvas } = setup();
    const event = contextMenu();
    canvas.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  });

  it('rotates with the left button and gives the right button no action', () => {
    const { controls } = setup();
    expect(controls.mouseButtons.LEFT).toBe(THREE.MOUSE.ROTATE);
    expect(controls.mouseButtons.RIGHT).toBeNull();
  });

  it('removes its listeners when disposed', () => {
    const { canvas, controls } = setup();
    const onCanvas = vi.fn();
    canvas.addEventListener('contextmenu', onCanvas);
    canvas.dispatchEvent(contextMenu());
    expect(onCanvas).not.toHaveBeenCalled();
    controls.dispose();
    canvas.dispatchEvent(contextMenu());
    expect(onCanvas).toHaveBeenCalledOnce();
  });
});
