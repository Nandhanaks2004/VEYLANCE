import React, { useRef, Suspense } from 'react';
import { Canvas, useFrame, useLoader } from '@react-three/fiber';
import * as THREE from 'three';

const SliceStack: React.FC = () => {
  const meshRef = useRef<THREE.Group>(null);
  
  // Load the exact image the user provided to preserve colors and design
  const texture = useLoader(THREE.TextureLoader, '/logo.png');
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;

  // Simulate 3D thickness by stacking multiple transparent planes (Parallax slices)
  const layers = 20;
  const depth = 0.5; // Total physical thickness
  
  useFrame((_, delta) => {
    if (meshRef.current) {
      meshRef.current.rotation.y += delta * 0.85;
    }
  });

  return (
    <group ref={meshRef}>
      {Array.from({ length: layers }).map((_, i) => {
        const z = (i - layers / 2) * (depth / layers);
        
        // Front and back slices are fully opaque, inner core is glass-like and darker
        const isOuter = i === 0 || i === layers - 1;
        
        return (
          <mesh key={i} position={[0, 0, z]}>
            <planeGeometry args={[3.2, 3.2]} />
            <meshBasicMaterial 
              map={texture} 
              transparent={true} 
              opacity={isOuter ? 1 : 0.6} 
              depthWrite={false}
              side={THREE.DoubleSide}
              alphaTest={0.01}
            />
          </mesh>
        );
      })}
    </group>
  );
};

export const VolumetricLogo: React.FC = () => {
  return (
    <div className="relative w-11 h-11 flex items-center justify-center pointer-events-none select-none">
      {/* Soft optical background glow matching the cyan/violet scheme */}
      <div className="absolute inset-0 bg-gradient-to-tr from-cyan-500/20 to-indigo-500/20 rounded-full blur-md" />

      {/* Transparent WebGL Canvas */}
      <Canvas 
        camera={{ position: [0, 0, 4.5], fov: 45 }} 
        gl={{ antialias: true, alpha: true }} 
        style={{ background: 'transparent' }}
      >
        <Suspense fallback={null}>
          <SliceStack />
        </Suspense>
      </Canvas>
    </div>
  );
};
