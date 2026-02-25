import React, { useRef, useEffect, useState, useCallback, Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import SpaceParticles from './components/SpaceParticles'
import TunnelIntro from './components/TunnelIntro'
import { HandTracker } from './hooks/useHandTracking'

const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [0, 9], [9, 10], [10, 11], [11, 12],
  [0, 13], [13, 14], [14, 15], [15, 16],
  [0, 17], [17, 18], [18, 19], [19, 20],
  [5, 9], [9, 13], [13, 17]
]

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

function App() {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const [handData, setHandData] = useState({ left: null, right: null })
  const [status, setStatus] = useState('loading')
  const [handsVisible, setHandsVisible] = useState(false)
  const [handPosition, setHandPosition] = useState({ x: 0, y: 0 })
  const handTrackerRef = useRef(null)

  const [phase, setPhase] = useState('intro') // 'intro' | 'entering' | 'exiting' | 'main'
  const [scrollProgress, setScrollProgress] = useState(0)
  const animationRef = useRef(null)

  // Keep refs so SSE handlers always call the latest versions
  const handleStartRef = useRef(null)
  const handleExitRef  = useRef(null)

  const handleStart = useCallback(() => {
    if (phase !== 'intro') return
    setPhase('entering')

    const duration = 4000
    const startTime = performance.now()

    const tick = (now) => {
      const elapsed = now - startTime
      const rawT = Math.min(elapsed / duration, 1)
      const easedT = easeInOutCubic(rawT)
      setScrollProgress(easedT)

      if (rawT < 1) {
        animationRef.current = requestAnimationFrame(tick)
      } else {
        setPhase('main')
      }
    }

    animationRef.current = requestAnimationFrame(tick)
  }, [phase])

  const handleExit = useCallback(() => {
    if (phase !== 'main') return
    setPhase('exiting')

    // Stop hand tracking
    if (handTrackerRef.current) {
      handTrackerRef.current.stop()
      handTrackerRef.current = null
    }

    const duration = 4000
    const startTime = performance.now()

    const tick = (now) => {
      const elapsed = now - startTime
      const rawT = Math.min(elapsed / duration, 1)
      // Reverse: go from 1 back to 0
      const easedT = 1 - easeInOutCubic(rawT)
      setScrollProgress(easedT)

      if (rawT < 1) {
        animationRef.current = requestAnimationFrame(tick)
      } else {
        setScrollProgress(0)
        setPhase('intro')
      }
    }

    animationRef.current = requestAnimationFrame(tick)
  }, [phase])

  useEffect(() => {
    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current)
    }
  }, [])

  useEffect(() => { handleStartRef.current = handleStart }, [handleStart])
  useEffect(() => { handleExitRef.current  = handleExit  }, [handleExit])

  // SSE connection — receives 'start' from the iPad controller
  useEffect(() => {
    let es
    let dead = false

    const connect = () => {
      if (dead) return
      es = new EventSource(`http://${window.location.hostname}:8080/events`)
      es.onmessage = (e) => {
        if (e.data === 'start') handleStartRef.current?.()
        if (e.data === 'exit')  handleExitRef.current?.()
      }
      // EventSource auto-reconnects on error — no manual retry needed
      es.onerror = () => {}
    }

    connect()
    return () => { dead = true; es?.close() }
  }, [])

  const drawHandLandmarks = useCallback((landmarks, ctx, width, height, isLeft) => {
    if (!landmarks || !ctx) return

    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 3
    HAND_CONNECTIONS.forEach(([start, end]) => {
      const startPoint = landmarks[start]
      const endPoint = landmarks[end]
      ctx.beginPath()
      ctx.moveTo(startPoint.x * width, startPoint.y * height)
      ctx.lineTo(endPoint.x * width, endPoint.y * height)
      ctx.stroke()
    })

    landmarks.forEach((landmark) => {
      const x = landmark.x * width
      const y = landmark.y * height
      ctx.beginPath()
      ctx.arc(x, y, 5, 0, 2 * Math.PI)
      ctx.fillStyle = '#ffffff'
      ctx.fill()
    })
  }, [])

  const handleHandResults = useCallback((results) => {
    const canvas = canvasRef.current
    if (canvas) {
      const ctx = canvas.getContext('2d')
      canvas.width = window.innerWidth
      canvas.height = window.innerHeight
      ctx.clearRect(0, 0, canvas.width, canvas.height)

      if (results.multiHandLandmarks) {
        results.multiHandLandmarks.forEach((landmarks, index) => {
          const handedness = results.multiHandedness[index]
          const isLeft = handedness.label === 'Right'
          drawHandLandmarks(landmarks, ctx, canvas.width, canvas.height, isLeft)
        })
      }
    }

    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
      setHandsVisible(true)
      const newHandData = { left: null, right: null }

      results.multiHandLandmarks.forEach((landmarks, index) => {
        const handedness = results.multiHandedness[index]
        const isLeft = handedness.label === 'Right'

        const wrist = landmarks[0]
        const indexMcp = landmarks[5]
        const pinkyMcp = landmarks[17]
        const indexTip = landmarks[8]
        const thumbTip = landmarks[4]
        const middleMcp = landmarks[9]

        const palmCenter = {
          x: (wrist.x + indexMcp.x + pinkyMcp.x + middleMcp.x) / 4,
          y: (wrist.y + indexMcp.y + pinkyMcp.y + middleMcp.y) / 4,
          z: (wrist.z + indexMcp.z + pinkyMcp.z + middleMcp.z) / 4
        }

        const pinchDistance = Math.sqrt(
          Math.pow(indexTip.x - thumbTip.x, 2) +
          Math.pow(indexTip.y - thumbTip.y, 2) +
          Math.pow(indexTip.z - thumbTip.z, 2)
        )

        const handAngle = Math.atan2(
          middleMcp.y - wrist.y,
          middleMcp.x - wrist.x
        )

        const indexDist = Math.sqrt(
          Math.pow(indexTip.x - palmCenter.x, 2) +
          Math.pow(indexTip.y - palmCenter.y, 2) +
          Math.pow(indexTip.z - palmCenter.z, 2)
        )
        const middleTip = landmarks[12]
        const middleDist = Math.sqrt(
          Math.pow(middleTip.x - palmCenter.x, 2) +
          Math.pow(middleTip.y - palmCenter.y, 2) +
          Math.pow(middleTip.z - palmCenter.z, 2)
        )
        const ringTip = landmarks[16]
        const ringDist = Math.sqrt(
          Math.pow(ringTip.x - palmCenter.x, 2) +
          Math.pow(ringTip.y - palmCenter.y, 2) +
          Math.pow(ringTip.z - palmCenter.z, 2)
        )
        const pinkyTip = landmarks[20]
        const pinkyDist = Math.sqrt(
          Math.pow(pinkyTip.x - palmCenter.x, 2) +
          Math.pow(pinkyTip.y - palmCenter.y, 2) +
          Math.pow(pinkyTip.z - palmCenter.z, 2)
        )

        const isFist = indexDist < 0.12 && middleDist < 0.12 && ringDist < 0.12 && pinkyDist < 0.12

        const handInfo = {
          landmarks,
          palmCenter,
          indexTip,
          thumbTip,
          pinchDistance,
          isPinching: pinchDistance < 0.08,
          isFist,
          handAngle,
          wrist,
          middleMcp
        }

        if (isLeft) {
          newHandData.left = handInfo
        } else {
          newHandData.right = handInfo
        }
      })

      if (newHandData.right) {
        setHandPosition({
          x: newHandData.right.indexTip.x,
          y: newHandData.right.indexTip.y
        })
      } else if (newHandData.left) {
        setHandPosition({
          x: newHandData.left.indexTip.x,
          y: newHandData.left.indexTip.y
        })
      }

      setHandData(newHandData)
    } else {
      setHandsVisible(false)
      setHandData({ left: null, right: null })
    }
  }, [drawHandLandmarks])

  useEffect(() => {
    if (phase !== 'main') return
    let isMounted = true

    const initHandTracking = async () => {
      if (!videoRef.current) return

      try {
        setStatus('loading')
        const tracker = new HandTracker(videoRef.current, handleHandResults)
        handTrackerRef.current = tracker
        await tracker.start()
        if (isMounted) {
          setStatus('active')
        }
      } catch (error) {
        console.error('Failed to initialize hand tracking:', error)
        if (isMounted) {
          setStatus('error')
        }
      }
    }

    initHandTracking()

    return () => {
      isMounted = false
      if (handTrackerRef.current) {
        handTrackerRef.current.stop()
      }
    }
  }, [phase, handleHandResults])

  const showIntro = phase === 'intro' || phase === 'entering' || phase === 'exiting'
  const showMain  = phase === 'main'

  return (
    <div style={{ width: '100%', height: '100%' }}>
      {/* Intro tunnel */}
      {showIntro && (
        <Canvas
          camera={{ position: [0, 0, 5], fov: 70, near: 0.01, far: 500 }}
          style={{ background: '#000000', position: 'absolute', inset: 0 }}
        >
          <TunnelIntro scrollProgress={scrollProgress} />
        </Canvas>
      )}


      {/* Main experience */}
      {showMain && (
        <>
          <Canvas
            camera={{ position: [0, 0, 0.01], fov: 90 }}
            style={{ background: '#000000' }}
          >
            <fog attach="fog" args={['#000000', 20, 80]} />
            <ambientLight intensity={0.9} />
            <pointLight position={[0, 0, 0]} intensity={0.6} color="#ffffff" />
            <Suspense fallback={null}>
              <SpaceParticles handData={handData} />
            </Suspense>
          </Canvas>

          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            style={{ display: 'none' }}
          />

          <canvas
            ref={canvasRef}
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              width: '100vw',
              height: '100vh',
              transform: 'scaleX(-1)',
              zIndex: 100,
              pointerEvents: 'none'
            }}
          />

          {handsVisible && !(handData.right?.isFist || handData.left?.isFist) && (
            <div style={{
              position: 'fixed',
              left: `${(1 - handPosition.x) * 100}%`,
              top: `${handPosition.y * 100}%`,
              transform: 'translate(-50%, -50%)',
              width: (handData.right?.isPinching || handData.left?.isPinching) ? 40 : 30,
              height: (handData.right?.isPinching || handData.left?.isPinching) ? 40 : 30,
              borderRadius: '50%',
              border: '3px solid #ffffff',
              background: (handData.right?.isPinching || handData.left?.isPinching)
                ? 'rgba(255, 255, 255, 0.3)'
                : 'rgba(255, 255, 255, 0.1)',
              transition: 'all 0.15s ease',
              zIndex: 101,
              pointerEvents: 'none',
              boxShadow: '0 0 20px rgba(255, 255, 255, 0.5)'
            }}>
              {(handData.right?.isPinching || handData.left?.isPinching) && (
                <div style={{
                  position: 'absolute',
                  top: '50%',
                  left: '50%',
                  transform: 'translate(-50%, -50%)',
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  background: '#ffffff'
                }} />
              )}
            </div>
          )}

        </>
      )}
    </div>
  )
}

export default App
