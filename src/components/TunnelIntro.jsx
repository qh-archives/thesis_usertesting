import React, { useRef, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

const SQUARE_COUNT = 40
const SPACING = 3
const SQUARE_SIZE = 4
const HALF = SQUARE_SIZE / 2

function TunnelSquare({ z }) {
  const fillRef = useRef()
  const outlineRef = useRef()

  return (
    <group position={[0, 0, z]}>
      <mesh ref={fillRef}>
        <planeGeometry args={[SQUARE_SIZE, SQUARE_SIZE]} />
        <meshBasicMaterial
          color="#ffffff"
          transparent
          opacity={0.06}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <lineLoop ref={outlineRef}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            count={4}
            array={new Float32Array([
              -HALF, -HALF, 0,
               HALF, -HALF, 0,
               HALF,  HALF, 0,
              -HALF,  HALF, 0,
            ])}
            itemSize={3}
          />
        </bufferGeometry>
        <lineBasicMaterial color="#ffffff" transparent opacity={1.0} />
      </lineLoop>
    </group>
  )
}

export default function TunnelIntro({ scrollProgress }) {
  const groupRef = useRef()
  const squaresData = useMemo(() => {
    return Array.from({ length: SQUARE_COUNT }, (_, i) => ({
      z: -i * SPACING,
      key: i,
    }))
  }, [])

  const fillRefs = useRef([])
  const outlineRefs = useRef([])

  useFrame(() => {
    if (!groupRef.current) return

    const startZ = 5
    const endZ = -(SQUARE_COUNT - 2) * SPACING
    const cameraZ = startZ + (endZ - startZ) * scrollProgress

    groupRef.current.traverse((child) => {
      if (!child.isMesh && !child.isLineLoop) return
      const groupZ = child.parent.position.z
      const dist = cameraZ - groupZ

      let opacity
      if (dist > 0 && dist < 60) {
        opacity = 1.0 - dist / 60
      } else if (dist <= 0) {
        opacity = Math.max(0, 1.0 + dist / 5)
      } else {
        opacity = 0
      }

      if (child.isMesh) {
        child.material.opacity = opacity * 0.06
      } else {
        child.material.opacity = opacity
      }
    })
  })

  const startZ = 5
  const endZ = -(SQUARE_COUNT - 2) * SPACING
  const cameraZ = startZ + (endZ - startZ) * scrollProgress

  useFrame((state) => {
    state.camera.position.z = startZ + (endZ - startZ) * scrollProgress
    state.camera.updateProjectionMatrix()
  })

  return (
    <group ref={groupRef}>
      {squaresData.map((sq) => (
        <TunnelSquare key={sq.key} z={sq.z} />
      ))}
    </group>
  )
}
