import React, { useRef, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'

const CHARS = [
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M',
  'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z',
  '0', '1', '2', '3', '4', '5', '6', '7', '8', '9',
  '+', '-', '*', '/', '=', '<', '>', '@', '#', '%', '&',
  '.', ':', ';', '!', '?', '~', '^', '|', '{', '}', '[', ']',
  '∞', '◊', '△', '○', '□', '♡', '☆', '◇', '⟐', '⟡'
]

const COUNT = 700

function FloatingAscii() {
  const refsArr = useRef([])

  const particles = useMemo(() =>
    Array.from({ length: COUNT }, () => {
      const angle = Math.random() * Math.PI * 2
      const r = 2 + Math.random() * 40
      const y = (Math.random() - 0.5) * 40
      const dir = [(Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2]
      const mag = Math.sqrt(dir[0] ** 2 + dir[1] ** 2 + dir[2] ** 2) || 1
      const driftSpeed = 0.3 + Math.random() * 1.2
      return {
        char: CHARS[Math.floor(Math.random() * CHARS.length)],
        bx: r * Math.cos(angle),
        by: y,
        bz: r * Math.sin(angle),
        dx: (dir[0] / mag) * driftSpeed,
        dy: (dir[1] / mag) * driftSpeed,
        dz: (dir[2] / mag) * driftSpeed,
        size: 0.3 + Math.random() * 2.0,
        opacity: 0.04 + Math.random() * 0.16,
        wobbleSpeed: 0.3 + Math.random() * 0.8,
        seed: Math.random() * 100,
        range: r
      }
    }), [])

  useFrame((state) => {
    const t = state.clock.getElapsedTime()
    const camQ = state.camera.quaternion
    for (let i = 0; i < particles.length; i++) {
      const ref = refsArr.current[i]
      if (!ref) continue
      const p = particles[i]
      const wrap = 45
      let x = p.bx + p.dx * t + Math.sin(t * p.wobbleSpeed + p.seed) * 0.8
      let y = p.by + p.dy * t + Math.cos(t * p.wobbleSpeed * 0.6 + p.seed * 1.3) * 0.6
      let z = p.bz + p.dz * t + Math.sin(t * p.wobbleSpeed * 0.4 + p.seed * 0.8) * 0.7
      x = ((x % (wrap * 2)) + wrap * 3) % (wrap * 2) - wrap
      y = ((y % (wrap * 2)) + wrap * 3) % (wrap * 2) - wrap
      z = ((z % (wrap * 2)) + wrap * 3) % (wrap * 2) - wrap
      ref.position.set(x, y, z)
      ref.quaternion.copy(camQ)
    }
  })

  return (
    <group>
      {particles.map((p, i) => (
        <Text
          key={i}
          ref={el => { refsArr.current[i] = el }}
          fontSize={p.size}
          color="#c0c0c0"
          anchorX="center"
          anchorY="middle"
          fillOpacity={p.opacity}
        >
          {p.char}
        </Text>
      ))}
    </group>
  )
}

export default FloatingAscii
