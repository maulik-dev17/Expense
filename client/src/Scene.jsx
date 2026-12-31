import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

function canUseWebGL() {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(window.WebGLRenderingContext && (canvas.getContext("webgl2") || canvas.getContext("webgl")));
  } catch {
    return false;
  }
}

// 3D bar chart: one bar per category
export default function Scene({ data, colors }) {
  const box = useRef(null);
  const [webglError] = useState(() => !canUseWebGL());

  useEffect(() => {
    const el = box.current;
    if (!el || webglError) return;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
    camera.position.set(0, 6, 12);
    camera.lookAt(0, 1, 0);
    scene.add(new THREE.AmbientLight(0xffffff, 1.4));
    const sun = new THREE.DirectionalLight(0xffffff, 2);
    sun.position.set(4, 8, 6);
    scene.add(sun);

    const chart = new THREE.Group();
    const floor = new THREE.GridHelper(10, 10, 0x6366f1, 0x33366b);
    scene.add(chart);
    chart.add(floor);
    const max = Math.max(1, ...data.map(([, v]) => v));
    data.forEach(([label, value], i) => {
      const height = Math.max(0.15, (value / max) * 4);
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(0.7, height, 0.7),
        new THREE.MeshStandardMaterial({ color: colors[label], roughness: 0.35, metalness: 0.2 })
      );
      bar.position.set((i - (data.length - 1) / 2) * 1.05, height / 2, 0);
      chart.add(bar);
    });

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = el;
      if (!w || !h) return;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.fov = w < 500 ? 55 : 40; // fit narrow phones
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(el);

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const startLoop = () => {
      if (prefersReducedMotion || document.hidden) return;
      renderer.setAnimationLoop((t) => {
        chart.rotation.y = Math.sin(t / 2500) * 0.5;
        renderer.render(scene, camera);
      });
    };
    const onVisibilityChange = () => {
      if (document.hidden) renderer.setAnimationLoop(null);
      else startLoop();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    startLoop();

    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      observer.disconnect();
      renderer.setAnimationLoop(null);
      chart.traverse((obj) => {
        obj.geometry?.dispose();
        obj.material?.dispose?.();
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [data, colors, webglError]);

  if (webglError) {
    return <p className="scene">3D is not supported on this device.</p>;
  }

  return (
    <div
      ref={box}
      className="scene"
      role="img"
      aria-label="3D chart of spending by category. Amounts are listed below."
    />
  );
}
