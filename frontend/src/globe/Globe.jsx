import { useEffect, useRef, useState } from 'react';
import { createGlobe } from './createGlobe.js';
import { layers } from './layers.js';

export default function Globe() {
  const containerRef = useRef(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    try {
      return createGlobe(containerRef.current, layers);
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
