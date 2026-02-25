import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision'

export class HandTracker {
  constructor(videoElement, onResults) {
    this.videoElement = videoElement
    this.onResults = onResults
    this.handLandmarker = null
    this.isRunning = false
    this.animationId = null
    this.lastVideoTime = -1
  }

  async start() {
    try {
      // Get camera access first
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { 
          width: 640, 
          height: 480,
          facingMode: 'user'
        }
      })
      
      this.videoElement.srcObject = stream
      await this.videoElement.play()

      // Initialize MediaPipe Hand Landmarker
      const vision = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
      )

      this.handLandmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
          delegate: 'GPU'
        },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.3,
        minHandPresenceConfidence: 0.3,
        minTrackingConfidence: 0.3
      })

      this.isRunning = true
      this.detectHands()
      
      console.log('Hand tracking initialized successfully')
    } catch (error) {
      console.error('Failed to initialize hand tracking:', error)
      throw error
    }
  }

  detectHands() {
    if (!this.isRunning || !this.handLandmarker) return

    const nowInMs = performance.now()
    
    if (this.videoElement.readyState >= 2 && this.videoElement.currentTime !== this.lastVideoTime) {
      this.lastVideoTime = this.videoElement.currentTime
      
      const results = this.handLandmarker.detectForVideo(this.videoElement, nowInMs)
      
      // Convert results to the format expected by the app
      const formattedResults = {
        multiHandLandmarks: results.landmarks || [],
        multiHandedness: results.handedness?.map(h => ({ label: h[0]?.categoryName || 'Unknown' })) || []
      }
      
      this.onResults(formattedResults)
    }

    this.animationId = requestAnimationFrame(() => this.detectHands())
  }

  stop() {
    this.isRunning = false
    
    if (this.animationId) {
      cancelAnimationFrame(this.animationId)
    }
    
    if (this.videoElement?.srcObject) {
      const tracks = this.videoElement.srcObject.getTracks()
      tracks.forEach(track => track.stop())
    }
    
    if (this.handLandmarker) {
      this.handLandmarker.close()
    }
  }
}
