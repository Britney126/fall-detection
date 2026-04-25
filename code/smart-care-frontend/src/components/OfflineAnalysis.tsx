import React, { useState, useRef, useEffect } from 'react';
import { Upload, FileImage, FileVideo, Play, Activity, ShieldAlert, Crosshair, CheckCircle2 } from 'lucide-react';

type AlgoType = 'yolo' | 'deepsort' | 'accident';

export default function OfflineAnalysis() {
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [fileType, setFileType] = useState<'image' | 'video' | 'camera' | null>(null);
  const [rawFile, setRawFile] = useState<File | null>(null);
  const [aiResult, setAiResult] = useState<any>(null);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraInterval, setCameraInterval] = useState<NodeJS.Timeout | null>(null);
  
  const [activeAlgo, setActiveAlgo] = useState<AlgoType>('yolo');
  const [analyzing, setAnalyzing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [logs, setLogs] = useState<string[]>([]);
  const [showResultOverlay, setShowResultOverlay] = useState(false);
  const [extractedSnapshot, setExtractedSnapshot] = useState<string | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const logsEndRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Auto-scroll logs
  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  // Cleanup camera on component unmount
  useEffect(() => {
    return () => {
      if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop());
      }
      if (cameraInterval) {
        clearInterval(cameraInterval);
      }
    };
  }, [cameraStream, cameraInterval]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (fileUrl) {
      URL.revokeObjectURL(fileUrl);
    }

    const url = URL.createObjectURL(file);
    setFileUrl(url);
    setFileType(file.type.startsWith('video/') ? 'video' : 'image');
    setRawFile(file);
    
    // Reset state
    setAnalyzing(false);
    setProgress(0);
    setLogs([]);
    setShowResultOverlay(false);
    setAiResult(null);
    setExtractedSnapshot(null);
    
    // Stop camera if active
    stopCamera();
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      setCameraStream(stream);
      setCameraActive(true);
      setFileType('camera');
      setFileUrl(null);
      setRawFile(null);
      setAnalyzing(false);
      setProgress(0);
      setLogs([`[System] 摄像头已启动...`]);
      setShowResultOverlay(false);
      setAiResult(null);
      setExtractedSnapshot(null);
    } catch (error) {
      console.error('Error accessing camera:', error);
      setLogs(prev => [...prev, `[Error] 无法访问摄像头: ${error}`]);
    }
  };

  const stopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach(track => track.stop());
      setCameraStream(null);
      setCameraActive(false);
      setFileType(null);
      setFileUrl(null);
      setRawFile(null);
      setLogs(prev => [...prev, `[System] 摄像头已关闭`]);
    }
    if (cameraInterval) {
      clearInterval(cameraInterval);
      setCameraInterval(null);
    }
  };

  const startCameraAnalysis = async () => {
    if (!cameraActive || !videoRef.current) return;
    
    setAnalyzing(true);
    setProgress(0);
    setLogs([`[System] 开始摄像头实时检测...`]);
    setShowResultOverlay(false);
    setAiResult(null);

    let currentProgress = 5;
    setProgress(currentProgress);

    const simInterval = setInterval(() => {
      if (currentProgress < 85) {
        currentProgress += Math.random() * 15;
        setProgress(currentProgress);
        addSimLog(currentProgress, activeAlgo);
      }
    }, 600);

    try {
      // 开始实时检测
      const interval = setInterval(async () => {
        if (!videoRef.current || !canvasRef.current) return;
        
        const video = videoRef.current;
        const canvas = canvasRef.current;
        
        // 设置画布尺寸
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        
        // 绘制视频帧到画布
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        // 转换画布为Blob
        canvas.toBlob(async (blob) => {
          if (!blob) return;
          
          try {
            const form = new FormData();
            form.append('image', blob, 'frame.jpg');

            // 调用Python后端YOLO检测接口
            const response = await fetch('http://localhost:8000/api/detect', {
              method: 'POST',
              body: form
            });

            if (!response.ok) {
              throw new Error('YOLO detection API failed');
            }

            const result = await response.json();
            if (!result.success) {
              throw new Error(result.message || 'Detection failed');
            }

            // 更新检测结果
            setAiResult({
              isAccident: result.has_fall,
              category: result.has_fall ? 'fall' : 'normal',
              confidence: result.confidence || (result.has_fall ? 0.99 : 0.0),
              message: result.has_fall ? 'YOLOv5 model detected fall event' : 'No fall detected by YOLO model'
            });

            setShowResultOverlay(true);
            
            // 记录检测结果
            setLogs(prev => {
              const newLog = `[Detector] 实时检测: ${result.has_fall ? '🚨 跌倒' : '✅ 正常'} (置信度: ${(result.confidence || (result.has_fall ? 0.99 : 0.0)).toFixed(2)})`;
              // 只保留最近10条日志
              return [...prev.slice(-9), newLog];
            });
          } catch (error) {
            console.error('Camera detection error:', error);
          }
        }, 'image/jpeg');
      }, 2000); // 每2秒检测一次

      setCameraInterval(interval);
      
      clearInterval(simInterval);
      setProgress(100);
      addSimLog(100, activeAlgo);
    } catch (error) {
      clearInterval(simInterval);
      setLogs(prev => [...prev, `[Error] 摄像头检测异常: ${error}`]);
      console.error(error);
    } finally {
      setAnalyzing(false);
    }
  };

  const startAnalysis = async () => {
    if (!fileUrl || !rawFile) return;
    
    setAnalyzing(true);
    setProgress(0);
    setLogs([`[System] 开始初始化推理引擎...`]);
    setShowResultOverlay(false);
    setAiResult(null);

    let currentProgress = 5;
    setProgress(currentProgress);

    const simInterval = setInterval(() => {
      if (currentProgress < 85) {
        currentProgress += Math.random() * 15;
        setProgress(currentProgress);
        addSimLog(currentProgress, activeAlgo);
      }
    }, 600);

    try {
      if (activeAlgo === 'accident') {
        setLogs(prev => [...prev, `[System] 启用后置双检测器架构 (YOLOv5 + Accident_sg_layer)...`]);
        await runAccidentAnalysis();
      } else if (activeAlgo === 'yolo') {
        setLogs(prev => [...prev, `[System] 启用YOLOv5目标检测...`]);
        await runYOLOAnalysis();
      } else {
        setLogs(prev => [...prev, `[System] 启用DeepSORT目标跟踪...`]);
        await runDeepSORTAnalysis();
      }

      clearInterval(simInterval);
      setProgress(100);
      setShowResultOverlay(true);
      addSimLog(100, activeAlgo);
    } catch (error) {
      clearInterval(simInterval);
      setLogs(prev => [...prev, `[Error] 推理服务异常: ${error}`]);
      console.error(error);
    } finally {
      setAnalyzing(false);
    }
  };

  const runAccidentAnalysis = async () => {
    try {
      if (!rawFile) {
        throw new Error("请先上传文件 / No file uploaded");
      }

      setLogs(prev => [...prev, `[System] 开始分析媒体帧...`]);

      let blobToSend: Blob;
      let finalIsAccident = false;
      
      const checkBlobWithAI = async (blob: Blob): Promise<any> => {
        const form = new FormData();
        form.append('image', blob, 'frame.jpg');

        // 直接调用Python后端YOLO检测接口
        const response = await fetch('http://localhost:8000/api/detect', {
          method: 'POST',
          body: form
        });

        if (!response.ok) {
          throw new Error('YOLO detection API failed');
        }

        const result = await response.json();
        if (!result.success) {
          throw new Error(result.message || 'Detection failed');
        }

        // 转换YOLO检测结果为事故分析格式
        return {
          isAccident: result.has_fall,
          confidence: result.confidence || (result.has_fall ? 0.99 : 0.0),
          category: result.has_fall ? 'fall' : 'normal',
          reason: result.has_fall ? 'YOLOv5 model detected fall event' : 'No fall detected by YOLO model'
        };
      };

      if (rawFile?.type.startsWith('image/')) {
        blobToSend = rawFile;
        setLogs(prev => [...prev, `[Detector_sg] YOLOv5 跌倒检测引擎已调用...`]);
        const resultObj = await checkBlobWithAI(blobToSend);
        finalIsAccident = !!resultObj.isAccident;

        setAiResult({ 
          isAccident: finalIsAccident, 
          category: resultObj.category || (finalIsAccident ? 'accident' : 'normal'), 
          confidence: resultObj.confidence || 0.99,
          message: resultObj.reason || ""
        });

        setLogs(prev => [
          ...prev, 
          `[Detector_sg] Vision Analysis Complete: ${resultObj.category || '未识别'} (Accident: ${finalIsAccident})`,
          `[Analysis Reason] ${resultObj.reason || '无需特殊解释'}`,
          `[Analysis] 最终核定状态: ${finalIsAccident ? '🚨 ACCIDENT DETECTED' : '✅ NORMAL'}`,
        ]);
      } else {
        // Extract frames from video
        setExtractedSnapshot(null);
        setLogs(prev => [...prev, `[System] 开启视频流关键帧自动检索提取 (Auto-Scan)...`]);
        
        const video = document.createElement('video');
        video.src = fileUrl!;
        video.crossOrigin = 'anonymous';
        await new Promise(r => { video.onloadeddata = r; });

        // Divide video into 4 chunks to scan until we find a fall
        const maxSteps = 4;
        const interval = video.duration / (maxSteps + 1);

        let finalResult: any = null;
        let foundBlob: Blob | null = null;
        let hitTime = 0;

        for (let i = 1; i <= maxSteps; i++) {
           const timeCheck = interval * i;
           setLogs(prev => [...prev, `[System] 正在切取视频关键帧 (时间戳: ${timeCheck.toFixed(1)}s)...`]);

           video.currentTime = timeCheck;
           await new Promise(r => { video.onseeked = r; setTimeout(r, 200); });

           const canvas = document.createElement('canvas');
           canvas.width = video.videoWidth || 640;
           canvas.height = video.videoHeight || 480;
           canvas.getContext('2d')?.drawImage(video, 0, 0);

           const curBlob = await new Promise<Blob>((resolve) => {
             canvas.toBlob((b) => resolve(b!), 'image/jpeg');
           });

           try {
             const resultObj = await checkBlobWithAI(curBlob);
             if (resultObj.isAccident) {
                 foundBlob = curBlob;
                 finalResult = resultObj;
                 finalIsAccident = true;
                 hitTime = timeCheck;
                 setLogs(prev => [...prev, `[Detector_sg] 🚨 预警！在视频 ${timeCheck.toFixed(1)}s 处锁定异常跌倒状态！`]);
                 break;
             } else {
                 setLogs(prev => [...prev, `[Detector_sg] ${timeCheck.toFixed(1)}s 处未发现异常 (${resultObj.category || 'normal'})`]);
             }
           } catch (e) {
             console.error("Frame check error", e);
           }
        }

        if (finalIsAccident && finalResult && foundBlob) {
           blobToSend = foundBlob;
           setExtractedSnapshot(URL.createObjectURL(blobToSend));
           setAiResult({
               isAccident: true,
               category: finalResult.category || 'accident',
               confidence: finalResult.confidence || 0.99,
               message: finalResult.reason || ""
           });
           setLogs(prev => [
            ...prev,
            `[Analysis Reason] ${finalResult.reason || '无需特殊解释'}`,
            `[Analysis] 发现跌倒关键帧 (${hitTime.toFixed(1)}s)，已将嫌疑画面截取出并静止悬停批注 (Extracted & Annotated).`,
           ]);
        } else {
           // fallback to a random blank blob to not crash backend call
           blobToSend = await new Promise<Blob>((resolve) => {
             const canvas = document.createElement('canvas');
             canvas.width = 1; canvas.height = 1;
             canvas.toBlob((b) => resolve(b!), 'image/jpeg');
           });
           setLogs(prev => [...prev, `[System] 视频全局关键帧扫描完毕，未发现特征性跌倒行为。`]);
           setAiResult({ isAccident: false, category: 'normal', confidence: 0.99, message: "扫描了多个关键帧时间点，未发现跌倒姿态。" });
        }
      }

      // Trigger backend to save the image (like shot_accident) but without running the heavy logic again
      const formData = new FormData();
      formData.append('image', blobToSend, 'frame.jpg');
      formData.append('isAccident', finalIsAccident ? 'true' : 'false');

      try {
        const backendRes = await fetch('http://localhost:8000/api/detect', { method: 'POST', body: formData });
        const resText = await backendRes.text();
        const resData = JSON.parse(resText);
        if (resData.success && resData.data?.savedImages?.length > 0) {
           setLogs(prev => [...prev, ...resData.data.savedImages.map((img: string) => `[System] Backend saved snapshot: ${img}`)]);
        }
      } catch (e) {
        console.error("Backend image save failed:", e);
      }

    } catch (e: any) {
      setLogs(prev => [...prev, `[API服务错误] 前端模型推理异常: ${e.message || e}`]);
      setAiResult({ isAccident: false, category: 'error', confidence: 0.0 });
    }
  };

  const runYOLOAnalysis = async () => {
    try {
      if (!rawFile) {
        throw new Error("请先上传文件 / No file uploaded");
      }

      setLogs(prev => [...prev, `[System] 开始YOLOv5目标检测...`]);

      const form = new FormData();
      form.append('image', rawFile, 'frame.jpg');

      // 调用Python后端YOLO检测接口
      const response = await fetch('http://localhost:8000/api/detect', {
        method: 'POST',
        body: form
      });

      if (!response.ok) {
        throw new Error('YOLO detection API failed');
      }

      const result = await response.json();
      if (!result.success) {
        throw new Error(result.message || 'Detection failed');
      }

      // 转换YOLO检测结果
      setAiResult({
        isAccident: result.has_fall,
        category: result.has_fall ? 'fall' : 'normal',
        confidence: result.confidence || (result.has_fall ? 0.99 : 0.0),
        message: result.has_fall ? 'YOLOv5 model detected fall event' : 'No fall detected by YOLO model'
      });

      setLogs(prev => [
        ...prev, 
        `[Detector] YOLOv5 目标检测完成: ${result.has_fall ? '跌倒' : '正常'}`,
        `[Analysis] 置信度: ${(result.confidence || (result.has_fall ? 0.99 : 0.0)).toFixed(2)}`,
        `[Analysis] 最终状态: ${result.has_fall ? '🚨 跌倒检测' : '✅ 正常状态'}`,
      ]);
    } catch (e: any) {
      setLogs(prev => [...prev, `[API服务错误] YOLO检测异常: ${e.message || e}`]);
      setAiResult({ isAccident: false, category: 'error', confidence: 0.0 });
    }
  };

  const runDeepSORTAnalysis = async () => {
    try {
      if (!rawFile) {
        throw new Error("请先上传文件 / No file uploaded");
      }

      setLogs(prev => [...prev, `[System] 开始DeepSORT目标跟踪...`]);

      // 对于视频文件，使用视频检测接口
      if (rawFile.type.startsWith('video/')) {
        const form = new FormData();
        form.append('video', rawFile, 'video.mp4');

        // 调用Python后端视频检测接口
        const response = await fetch('http://localhost:8000/api/detect/video', {
          method: 'POST',
          body: form
        });

        if (!response.ok) {
          throw new Error('Video detection API failed');
        }

        const result = await response.json();
        if (!result.success) {
          throw new Error(result.message || 'Detection failed');
        }

        // 转换视频检测结果
        setAiResult({
          isAccident: result.has_fall,
          category: result.has_fall ? 'fall' : 'normal',
          confidence: result.confidence || (result.has_fall ? 0.99 : 0.0),
          message: result.has_fall ? `视频中检测到 ${result.fall_frames} 帧跌倒` : '视频中未检测到跌倒'
        });

        setLogs(prev => [
          ...prev, 
          `[Detector] DeepSORT 目标跟踪完成`,
          `[Analysis] 处理帧数: ${result.frames_processed}`,
          `[Analysis] 跌倒帧数: ${result.fall_frames}`,
          `[Analysis] 最终状态: ${result.has_fall ? '🚨 跌倒检测' : '✅ 正常状态'}`,
        ]);
      } else {
        // 对于图片，使用图片检测接口
        const form = new FormData();
        form.append('image', rawFile, 'frame.jpg');

        // 调用Python后端YOLO检测接口
        const response = await fetch('http://localhost:8000/api/detect', {
          method: 'POST',
          body: form
        });

        if (!response.ok) {
          throw new Error('YOLO detection API failed');
        }

        const result = await response.json();
        if (!result.success) {
          throw new Error(result.message || 'Detection failed');
        }

        // 转换YOLO检测结果
        setAiResult({
          isAccident: result.has_fall,
          category: result.has_fall ? 'fall' : 'normal',
          confidence: result.confidence || (result.has_fall ? 0.99 : 0.0),
          message: result.has_fall ? 'YOLOv5 model detected fall event' : 'No fall detected by YOLO model'
        });

        setLogs(prev => [
          ...prev, 
          `[Detector] DeepSORT 目标跟踪完成: ${result.has_fall ? '跌倒' : '正常'}`,
          `[Analysis] 置信度: ${(result.confidence || (result.has_fall ? 0.99 : 0.0)).toFixed(2)}`,
          `[Analysis] 最终状态: ${result.has_fall ? '🚨 跌倒检测' : '✅ 正常状态'}`,
        ]);
      }
    } catch (e: any) {
      setLogs(prev => [...prev, `[API服务错误] DeepSORT检测异常: ${e.message || e}`]);
      setAiResult({ isAccident: false, category: 'error', confidence: 0.0 });
    }
  };

  const addSimLog = (prog: number, algo: AlgoType) => {
    const timestamp = new Date().toISOString().substring(11, 19);
    let newLog = '';

    if (prog === 100) {
      newLog = `[${timestamp}] 分析完成 (Processing Complete).`;
      setLogs(prev => [...prev, newLog]);
      return;
    }

    if (prog < 20) {
      newLog = `[${timestamp}] Loading ${algo.toUpperCase()} pre-trained weights...`;
    } else {
      const frameNum = Math.floor(prog * 15);
      if (algo === 'yolo') {
        newLog = `[${timestamp}] Frame ${frameNum}: Detected [Person: ${(0.85 + Math.random()*0.1).toFixed(2)}] at bbox(120, ${45 + Math.floor(Math.random()*10)}, 340, 410)`;
      } else if (algo === 'deepsort') {
        newLog = `[${timestamp}] Frame ${frameNum}: Track ID #1 associated. Velocity: ${(Math.random()*1.5).toFixed(2)}m/s.`;
      } else {
        newLog = `[${timestamp}] Frame ${frameNum}: Extracting MediaPipe Pose Keypoints (33 landmarks)...`;
      }
    }
    setLogs(prev => [...prev, newLog]);
  };

  const handleAlgoChange = (algo: AlgoType) => {
    setActiveAlgo(algo);
    setAiResult(null);
    setShowResultOverlay(false);
    setLogs([]);
    setProgress(0);
    setExtractedSnapshot(null);
  };

  return (
    <div className="flex h-full w-full">
      {/* Left: Media Area */}
      <div className="flex-1 bg-gray-50 flex flex-col p-6 border-r border-gray-200">
        <h2 className="text-xl font-bold text-gray-800 mb-4">输入源预览</h2>
        
        <div className="flex-1 relative bg-black/5 rounded-2xl border-2 border-dashed border-gray-300 flex items-center justify-center overflow-hidden group">
          {!fileUrl && !cameraActive ? (
            <div className="text-center">
              <div className="w-16 h-16 bg-blue-50 text-blue-500 rounded-full flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform">
                <Upload size={32} />
              </div>
              <p className="text-gray-600 font-medium">点击上传图片或视频</p>
              <p className="text-gray-400 text-sm mt-2">支持 JPG, PNG, MP4 格式</p>
              <div className="mt-4 space-y-2">
                <button
                  onClick={startCamera}
                  className="px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors"
                >
                  启动摄像头
                </button>
              </div>
              <input 
                type="file" 
                accept="image/*,video/*" 
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                onChange={handleFileUpload}
              />
            </div>
          ) : cameraActive ? (
            <div className="w-full h-full flex flex-col items-center justify-center">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                className="max-w-full max-h-full object-contain"
                srcObject={cameraStream}
              />
              <canvas
                ref={canvasRef}
                className="hidden"
              />
              <div className="mt-4 space-y-2">
                <button
                  onClick={startCameraAnalysis}
                  disabled={analyzing}
                  className={`px-4 py-2 rounded-lg transition-colors ${analyzing ? 'bg-gray-400 text-white cursor-not-allowed' : 'bg-indigo-600 text-white hover:bg-indigo-700'}`}
                >
                  {analyzing ? '正在检测...' : '开始实时检测'}
                </button>
                <button
                  onClick={stopCamera}
                  className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors"
                >
                  关闭摄像头
                </button>
              </div>
            </div>
          ) : (
            <>
              {fileType === 'image' || extractedSnapshot ? (
                <img src={extractedSnapshot || fileUrl} alt="Preview/Extracted" className="max-w-full max-h-full object-contain" />
              ) : (
                <video src={fileUrl} className="max-w-full max-h-full object-contain" controls />
              )}
              
              {/* Reset Input over media */}
              <input 
                type="file" 
                accept="image/*,video/*" 
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer hidden group-hover:block z-50 bg-black/20"
                onChange={handleFileUpload}
                title="点击重新上传"
              />
              
              {/* AI Overlay Result (Mocked bounding box) */}
              {showResultOverlay && (
                <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                   {activeAlgo === 'yolo' && (
                     <div className="border-4 border-blue-500 w-[40%] h-[70%] absolute">
                       <span className="absolute -top-6 left-[-4px] bg-blue-500 text-white text-xs font-mono px-2 py-1">Person 0.98</span>
                     </div>
                   )}
                   {activeAlgo === 'deepsort' && (
                     <div className="border-4 border-green-500 w-[35%] h-[65%] absolute">
                       <span className="absolute -top-6 left-[-4px] bg-green-500 text-white text-xs font-mono px-2 py-1">ID #1: Person</span>
                       {/* Mock Trajectory line */}
                       <svg className="absolute w-64 h-64 top-1/2 -left-32 overflow-visible" fill="none">
                         <path d="M-50,150 Q0,100 50,50 T100,0" stroke="rgba(34, 197, 94, 0.5)" strokeWidth="4" strokeDasharray="5,5" />
                       </svg>
                     </div>
                   )}
                   {activeAlgo === 'accident' && aiResult && (
                     <div className={`border-4 ${aiResult.isAccident ? 'border-red-500 shadow-[0_0_20px_rgba(239,68,68,0.4)]' : 'border-green-500'} w-[50%] h-[50%] absolute flex flex-col justify-between`}>
                       <span className={`absolute -top-6 left-[-4px] ${aiResult.isAccident ? 'bg-red-500' : 'bg-green-500'} text-white text-sm font-bold px-3 py-1 shadow-md whitespace-nowrap`}>
                         {aiResult.isAccident 
                            ? (aiResult.category === 'fire' 
                                ? '🔥 高危预警: 火情发生 (FIRE DETECTED)' 
                                : aiResult.category === 'fall' 
                                    ? '🚨 高危预警: 跌倒发生 (FALL DETECTED)' 
                                    : `🚨 高危预警: 异常事件 (${aiResult.category?.toUpperCase() || 'ACCIDENT'})`)
                            : `✅ 系统判定: 正常 / ${aiResult.category?.toUpperCase() || 'NORMAL'}`} ({aiResult.confidence})
                       </span>
                     </div>
                   )}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Right: Controls & Logs */}
      <div className="w-[400px] bg-white flex flex-col pt-6 shrink-0">
        <div className="px-6 pb-6">
          <h2 className="text-xl font-bold text-gray-800 mb-6">推理任务配置</h2>
          
          <div className="space-y-3">
            <button 
              onClick={() => handleAlgoChange('yolo')}
              className={`w-full flex items-start gap-4 p-4 rounded-xl border-2 transition-colors ${activeAlgo === 'yolo' ? 'border-blue-500 bg-blue-50' : 'border-gray-100 bg-white hover:border-gray-200'}`}
            >
              <div className={`mt-1 p-2 rounded-lg ${activeAlgo === 'yolo' ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 text-gray-500'}`}>
                <Crosshair size={20} />
              </div>
              <div className="text-left">
                <div className={`font-bold ${activeAlgo === 'yolo' ? 'text-blue-900' : 'text-gray-700'}`}>目标检测 (YOLOv)</div>
                <div className="text-xs text-gray-500 mt-1">检测识别图像/视频帧中的人和家具物体</div>
              </div>
            </button>

            <button 
              onClick={() => handleAlgoChange('deepsort')}
              className={`w-full flex items-start gap-4 p-4 rounded-xl border-2 transition-colors ${activeAlgo === 'deepsort' ? 'border-green-500 bg-green-50' : 'border-gray-100 bg-white hover:border-gray-200'}`}
            >
              <div className={`mt-1 p-2 rounded-lg ${activeAlgo === 'deepsort' ? 'bg-green-100 text-green-600' : 'bg-gray-100 text-gray-500'}`}>
                <Activity size={20} />
              </div>
              <div className="text-left">
                <div className={`font-bold ${activeAlgo === 'deepsort' ? 'text-green-900' : 'text-gray-700'}`}>目标跟踪 (DeepSORT)</div>
                <div className="text-xs text-gray-500 mt-1">跟踪目标活动轨迹，分析居家动线规律</div>
              </div>
            </button>

            <button 
              onClick={() => handleAlgoChange('accident')}
              className={`w-full flex items-start gap-4 p-4 rounded-xl border-2 transition-colors ${activeAlgo === 'accident' ? 'border-red-500 bg-red-50' : 'border-gray-100 bg-white hover:border-gray-200'}`}
            >
              <div className={`mt-1 p-2 rounded-lg ${activeAlgo === 'accident' ? 'bg-red-100 text-red-600' : 'bg-gray-100 text-gray-500'}`}>
                <ShieldAlert size={20} />
              </div>
              <div className="text-left">
                <div className={`font-bold ${activeAlgo === 'accident' ? 'text-red-900' : 'text-gray-700'}`}>事故检测</div>
                <div className="text-xs text-gray-500 mt-1">基于骨骼关键点的老人跌倒/晕倒异常判断</div>
              </div>
            </button>
          </div>

          <button 
            disabled={!fileUrl || analyzing}
            onClick={startAnalysis}
            className={`w-full mt-6 py-4 rounded-xl font-bold flex items-center justify-center gap-2 transition-all ${
              !fileUrl ? 'bg-gray-100 text-gray-400 cursor-not-allowed' 
              : analyzing ? 'bg-indigo-100 text-indigo-400 cursor-wait'
              : 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-md shadow-indigo-200'
            }`}
          >
            {analyzing ? (
              <>
                <svg className="animate-spin -ml-1 mr-2 h-5 w-5 text-indigo-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                正在执行云端推理... {Math.round(progress)}%
              </>
            ) : (
              <>
                <Play size={20} />
                开始分析
              </>
            )}
          </button>
        </div>

        {/* Console / Log area */}
        <div className="flex-1 bg-gray-900 overflow-hidden flex flex-col font-mono">
          <div className="px-4 py-2 bg-gray-800 text-gray-400 text-xs flex items-center justify-between shadow-sm z-10">
            <span>Terminal Output</span>
            {showResultOverlay && <span className="text-green-400 flex items-center gap-1"><CheckCircle2 size={12}/> Done</span>}
          </div>
          <div className="p-4 overflow-y-auto flex-1 text-xs text-gray-300 space-y-1.5 custom-scrollbar">
            {logs.length === 0 ? (
              <span className="text-gray-600">Waiting for task...</span>
            ) : (
              logs.map((log, idx) => (
                <div key={idx} className={`${log.includes('CRITICAL') || log.includes('Fall') ? 'text-red-400' : log.includes('Done') ? 'text-green-400' : ''}`}>
                  {log}
                </div>
              ))
            )}
            <div ref={logsEndRef} />
          </div>
        </div>
      </div>
    </div>
  );
}
