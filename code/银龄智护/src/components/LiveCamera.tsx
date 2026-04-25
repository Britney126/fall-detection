import React, { useRef, useEffect, useState } from 'react';
import Webcam from 'react-webcam';
import { SystemStatus, CameraMode } from '../App';

interface LiveCameraProps {
  status: SystemStatus;
  mode?: CameraMode;
}

export default function LiveCamera({ status, mode = 'real' }: LiveCameraProps) {
  const webcamRef = useRef<Webcam>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [cameraError, setCameraError] = useState(false);
  const [liveAiResult, setLiveAiResult] = useState<{ isAccident: boolean; category: string; confidence: number } | null>(null);

  // Poll Local Python YOLO Backend for Fall Detection Events
  useEffect(() => {
    const isRealCamera = mode === 'real' && !cameraError;
    if (!isRealCamera) return;

    let isActive = true;

    const pollLocalDetectorTask = async () => {
      try {
        // Assume Python backend (Flask/FastAPI) is running locally on port 5000
        // serving the yolo_detector.py output as a lightweight JSON endpoint
        const response = await fetch('http://localhost:5000/api/status', {
           method: 'GET',
           headers: { 'Content-Type': 'application/json' },
           // use short timeout to not block UI if python sever is off
           signal: AbortSignal.timeout(1000) 
        });

        if (!response.ok) throw new Error('Backend not ready');

        const resultObj = await response.json();
        
        if (!isActive) return;

        // Ensure payload matches expected frontend data structure
        // Expecting { has_fall: boolean, confidence: number } from routes.py
        setLiveAiResult({
            isAccident: resultObj.has_fall === true,
            category: resultObj.has_fall ? 'fall' : 'normal',
            confidence: resultObj.confidence || 0.99
        });

      } catch (e) {
        // Soft fail if the python local server is turned off
        setLiveAiResult(null);
      }
    };

    // Poll locally, fast interval (e.g. 500ms or 1s) as it's just a local GET req
    const intervalId = setInterval(pollLocalDetectorTask, 1000); 

    return () => {
      isActive = false;
      clearInterval(intervalId);
    };
  }, [mode, cameraError]);

  // Simulate pose detection drawing
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let time = 0;

    const isRealCamera = mode === 'real' && !cameraError;

    const drawPose = () => {
      time += 0.05;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      const width = canvas.width;
      const height = canvas.height;
      const cx = width / 2;
      let cy = height / 2 + 50;
      
      // Combine manual system status simulation with Real-Time AI result
      const isFallen = status !== 'normal' || (liveAiResult?.isAccident ?? false);

      if (isRealCamera) {
        // Draw Tech HUD instead of stick figure for real camera
        const color = isFallen ? 'rgba(239, 68, 68, 0.8)' : 'rgba(59, 130, 246, 0.8)';
        const faintColor = isFallen ? 'rgba(239, 68, 68, 0.3)' : 'rgba(59, 130, 246, 0.3)';
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        
        // Bounding box size
        const boxW = 240;
        const boxH = 320;
        const bx = cx - boxW / 2;
        const by = height / 2 - 100;
        
        // Draw corners
        const cornerLens = 20;
        ctx.beginPath();
        // Top left
        ctx.moveTo(bx, by + cornerLens); ctx.lineTo(bx, by); ctx.lineTo(bx + cornerLens, by);
        // Top right
        ctx.moveTo(bx + boxW - cornerLens, by); ctx.lineTo(bx + boxW, by); ctx.lineTo(bx + boxW, by + cornerLens);
        // Bottom left
        ctx.moveTo(bx, by + boxH - cornerLens); ctx.lineTo(bx, by + boxH); ctx.lineTo(bx + cornerLens, by + boxH);
        // Bottom right
        ctx.moveTo(bx + boxW - cornerLens, by + boxH); ctx.lineTo(bx + boxW, by + boxH); ctx.lineTo(bx + boxW, by + boxH - cornerLens);
        ctx.stroke();

        // Scanning line
        const scanY = by + (time * 60) % boxH;
        ctx.beginPath();
        ctx.moveTo(bx, scanY);
        ctx.lineTo(bx + boxW, scanY);
        ctx.strokeStyle = faintColor;
        ctx.stroke();

        // Status text logic based on real-time AI
        let statusText = isFallen ? 'DETECTING ABNORMALITY...' : 'MONITORING: STANDBY';
        if (liveAiResult) {
           if (liveAiResult.isAccident) {
              statusText = liveAiResult.category === 'fire' ? '🔥 FIRE DETECTED!' : '🚨 FALL DETECTED!';
           } else {
              statusText = `✅ NORMAL (${liveAiResult.category.toUpperCase()})`;
           }
        } else if (!isFallen) {
           statusText = 'MONITORING: STANDBY (AI INIT)';
        }

        ctx.fillStyle = color;
        ctx.font = '16px monospace';
        ctx.fontWeight = 'bold';
        ctx.fillText(statusText, bx, by - 10);
        
      } else {
        // Draw simulated stick figure for virtual modes
        if (isFallen) {
          cy = height - 100;
        } else {
          cy += Math.sin(time) * 10;
        }

        ctx.strokeStyle = isFallen ? '#ef4444' : '#3b82f6';
        ctx.fillStyle = isFallen ? '#ef4444' : '#3b82f6';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        const drawLine = (x1: number, y1: number, x2: number, y2: number) => {
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        };

        const drawPoint = (x: number, y: number) => {
          ctx.beginPath();
          ctx.arc(x, y, 6, 0, 2 * Math.PI);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(x, y, 3, 0, 2 * Math.PI);
          ctx.fill();
          ctx.fillStyle = isFallen ? '#ef4444' : '#3b82f6';
        };

        if (isFallen) {
          // Fallen pose
          const head = { x: cx + 80, y: cy + 20 };
          const shoulder = { x: cx + 30, y: cy };
          const hip = { x: cx - 40, y: cy };
          const knee = { x: cx - 90, y: cy - 10 };
          const foot = { x: cx - 140, y: cy + 10 };
          
          const elbow = { x: cx + 50, y: cy + 40 };
          const hand = { x: cx + 90, y: cy + 50 };

          drawLine(head.x, head.y, shoulder.x, shoulder.y);
          drawLine(shoulder.x, shoulder.y, hip.x, hip.y);
          drawLine(hip.x, hip.y, knee.x, knee.y);
          drawLine(knee.x, knee.y, foot.x, foot.y);
          drawLine(shoulder.x, shoulder.y, elbow.x, elbow.y);
          drawLine(elbow.x, elbow.y, hand.x, hand.y);

          [head, shoulder, hip, knee, foot, elbow, hand].forEach(p => drawPoint(p.x, p.y));
          
          // Draw bounding box
          ctx.strokeStyle = 'rgba(239, 68, 68, 0.5)';
          ctx.lineWidth = 2;
          ctx.strokeRect(cx - 160, cy - 40, 280, 120);
          ctx.fillStyle = 'rgba(239, 68, 68, 0.8)';
          ctx.font = '14px sans-serif';
          ctx.fillText('跌倒 (98%)', cx - 160, cy - 45);

        } else {
          // Standing/Walking pose
          const head = { x: cx, y: cy - 120 };
          const shoulder = { x: cx, y: cy - 80 };
          const hip = { x: cx, y: cy };
          
          const leftKnee = { x: cx - 20, y: cy + 60 + Math.sin(time) * 20 };
          const rightKnee = { x: cx + 20, y: cy + 60 - Math.sin(time) * 20 };
          const leftFoot = { x: cx - 20, y: cy + 120 + Math.sin(time) * 20 };
          const rightFoot = { x: cx + 20, y: cy + 120 - Math.sin(time) * 20 };
          
          const leftElbow = { x: cx - 30, y: cy - 40 + Math.cos(time) * 10 };
          const rightElbow = { x: cx + 30, y: cy - 40 - Math.cos(time) * 10 };
          const leftHand = { x: cx - 40, y: cy + Math.cos(time) * 20 };
          const rightHand = { x: cx + 40, y: cy - Math.cos(time) * 20 };

          drawLine(head.x, head.y, shoulder.x, shoulder.y);
          drawLine(shoulder.x, shoulder.y, hip.x, hip.y);
          
          drawLine(hip.x, hip.y, leftKnee.x, leftKnee.y);
          drawLine(leftKnee.x, leftKnee.y, leftFoot.x, leftFoot.y);
          
          drawLine(hip.x, hip.y, rightKnee.x, rightKnee.y);
          drawLine(rightKnee.x, rightKnee.y, rightFoot.x, rightFoot.y);
          
          drawLine(shoulder.x, shoulder.y, leftElbow.x, leftElbow.y);
          drawLine(leftElbow.x, leftElbow.y, leftHand.x, leftHand.y);
          
          drawLine(shoulder.x, shoulder.y, rightElbow.x, rightElbow.y);
          drawLine(rightElbow.x, rightElbow.y, rightHand.x, rightHand.y);

          [head, shoulder, hip, leftKnee, rightKnee, leftFoot, rightFoot, leftElbow, rightElbow, leftHand, rightHand].forEach(p => drawPoint(p.x, p.y));
          
          // Draw bounding box
          ctx.strokeStyle = 'rgba(59, 130, 246, 0.5)';
          ctx.lineWidth = 2;
          ctx.strokeRect(cx - 80, cy - 150, 160, 300);
          ctx.fillStyle = 'rgba(59, 130, 246, 0.8)';
          ctx.font = '14px sans-serif';
          ctx.fillText('正常活动', cx - 80, cy - 155);
        }
      }

      animationFrameId = requestAnimationFrame(drawPose);
    };

    drawPose();

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [status, mode, cameraError]);

  const getBgImage = () => {
    switch (mode) {
      case 'virtual_kitchen':
        return 'https://images.unsplash.com/photo-1556910103-1c02745aae4d?q=80&w=2070&auto=format&fit=crop';
      case 'virtual_door':
        return 'https://images.unsplash.com/photo-1506434304575-af9eb7519e5d?q=80&w=2070&auto=format&fit=crop';
      case 'virtual_bedroom':
        return 'https://images.unsplash.com/photo-1616594039964-ae9021a400a0?q=80&w=2070&auto=format&fit=crop';
      case 'virtual_living_room':
      default:
        return 'https://images.unsplash.com/photo-1554995207-c18c203602cb?q=80&w=2070&auto=format&fit=crop';
    }
  };

  const showMockup = mode !== 'real' || cameraError;
  const isFallback = mode === 'real' && cameraError;

  return (
    <div className="w-full h-full relative">
      {/* @ts-ignore - react-webcam types are incomplete */}
      <Webcam
        ref={webcamRef}
        audio={false}
        className={`w-full h-full object-cover ${showMockup ? 'hidden' : 'block'}`}
        videoConstraints={{ facingMode: 'user' }}
        onUserMediaError={() => setCameraError(true)}
      />
      {showMockup && (
        <div className="absolute inset-0 w-full h-full">
          <img 
            src={getBgImage()} 
            alt="Simulated Scene" 
            className="w-full h-full object-cover opacity-90"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-black/10"></div>
          {isFallback && (
            <div className="absolute bottom-4 left-4 right-4 bg-yellow-50/90 backdrop-blur-sm border border-yellow-200 text-yellow-800 text-xs p-3 rounded-lg flex items-start gap-2">
              <svg className="w-4 h-4 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <div>
                <p className="font-medium">无法访问真实摄像头</p>
                <p className="text-yellow-700/80 mt-0.5">已自动切换至“模拟客厅场景”以继续演示系统功能。如需使用真实画面，请在浏览器中允许摄像头权限。</p>
              </div>
            </div>
          )}
        </div>
      )}
      <canvas
        ref={canvasRef}
        width={800}
        height={450}
        className="absolute inset-0 w-full h-full pointer-events-none"
      />
      
      {/* Overlay Status */}
      <div className="absolute top-4 left-4 flex flex-col gap-2">
        <div className="bg-black/50 backdrop-blur-sm text-white text-xs px-3 py-1.5 rounded-md font-mono flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
          REC
        </div>
        <div className="bg-black/50 backdrop-blur-sm text-white text-xs px-3 py-1.5 rounded-md font-mono">
          FPS: 30 | AI: YOLOv8 + MediaPipe
        </div>
      </div>
    </div>
  );
}
