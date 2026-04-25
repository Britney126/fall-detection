import os
import json
import cv2
import time
import datetime
import numpy as np
import sys
from typing import Optional, List, Dict, Any
from fastapi import FastAPI, UploadFile, File, Form, HTTPException, Request
from fastapi.responses import JSONResponse, StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pathlib import Path

# 添加项目根目录到Python路径
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.monitor.yolo_detector import FallDetector
from app.monitor.alert_service import alert_service
from app.monitor.health_monitor import health_monitor
from app.monitor.user_management import user_manager

# 创建FastAPI应用
app = FastAPI(
    title="老人跌倒检测系统",
    description="基于YOLO的智能跌倒检测系统，支持图片、视频和摄像头实时检测",
    version="1.0.0"
)

# 配置CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # 在生产环境中应该设置具体的域名
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 静态文件服务
app.mount("/static", StaticFiles(directory="app/static"), name="static")

# 全局检测器实例
fall_detector = None
# 全局状态变量
status_data = {
    'fall_detected': False,
    'last_detection_time': None,
    'camera_status': 'idle',
    'alerts': []
}

# 初始化检测器
def get_detector():
    global fall_detector
    if fall_detector is None:
        # 使用YOLO检测器 - 默认会尝试加载app/models/ml/fall_detector.pt模型
        fall_detector = FallDetector()
    return fall_detector

# 检测状态接口
@app.get("/api/status")
async def get_status():
    """返回当前检测状态"""
    return {
        'status': 'ok',
        'has_fall': status_data['fall_detected'],
        'confidence': 0.99 if status_data['fall_detected'] else 0.0,
        'last_detection_time': status_data['last_detection_time'],
        'camera_status': status_data['camera_status'],
        'alerts': status_data['alerts']
    }

# 检测接口
@app.post("/api/detect")
async def detect_fall(image: UploadFile = File(...)):
    """上传图像进行跌倒检测"""
    try:
        # 读取图像文件
        image_data = await image.read()
        
        # 转换为OpenCV格式
        nparr = np.frombuffer(image_data, np.uint8)
        frame = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        
        if frame is None:
            raise HTTPException(status_code=400, detail="Failed to decode image")
        
        # 使用跌倒检测器处理帧
        detector = get_detector()
        processed_frame, has_fall = detector.process_frame(frame)
        
        # 更新状态
        status_data['fall_detected'] = has_fall
        status_data['last_detection_time'] = datetime.datetime.now().isoformat()
        status_data['camera_status'] = 'active'
        
        # 如果检测到跌倒，添加告警并发送通知
        if has_fall:
            alert = {
                'id': len(status_data['alerts']) + 1,
                'type': 'fall_detected',
                'timestamp': status_data['last_detection_time'],
                'status': 'unprocessed'
            }
            status_data['alerts'].append(alert)
            
            # 发送告警通知
            alert_message = f"【老人跌倒检测系统】检测到跌倒事件！时间：{status_data['last_detection_time']}"
            alert_service.send_alert('fall_detected', alert_message, {
                'timestamp': status_data['last_detection_time'],
                'location': '家中'
            })
        
        # 返回检测结果
        return {
            'success': True,
            'has_fall': has_fall,
            'confidence': 0.99 if has_fall else 0.0,
            'last_detection_time': status_data['last_detection_time']
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# 视频检测接口
@app.post("/api/detect/video")
async def detect_fall_video(video: UploadFile = File(...)):
    """上传视频进行跌倒检测"""
    try:
        # 读取视频文件
        video_data = await video.read()
        
        # 保存临时视频文件
        temp_video_path = "temp_video.mp4"
        with open(temp_video_path, "wb") as f:
            f.write(video_data)
        
        # 打开视频文件
        cap = cv2.VideoCapture(temp_video_path)
        if not cap.isOpened():
            os.remove(temp_video_path)
            raise HTTPException(status_code=400, detail="Failed to open video file")
        
        # 处理视频帧
        detector = get_detector()
        fall_detected = False
        frames_processed = 0
        fall_frames = 0
        
        while cap.isOpened():
            ret, frame = cap.read()
            if not ret:
                break
            
            # 每10帧处理一次
            if frames_processed % 10 == 0:
                processed_frame, has_fall = detector.process_frame(frame)
                if has_fall:
                    fall_frames += 1
                    fall_detected = True
            
            frames_processed += 1
        
        # 释放视频捕获
        cap.release()
        os.remove(temp_video_path)
        
        # 更新状态
        status_data['fall_detected'] = fall_detected
        status_data['last_detection_time'] = datetime.datetime.now().isoformat()
        status_data['camera_status'] = 'active'
        
        # 如果检测到跌倒，添加告警并发送通知
        if fall_detected:
            alert = {
                'id': len(status_data['alerts']) + 1,
                'type': 'fall_detected',
                'timestamp': status_data['last_detection_time'],
                'status': 'unprocessed'
            }
            status_data['alerts'].append(alert)
            
            # 发送告警通知
            alert_message = f"【老人跌倒检测系统】检测到跌倒事件！时间：{status_data['last_detection_time']}"
            alert_service.send_alert('fall_detected', alert_message, {
                'timestamp': status_data['last_detection_time'],
                'location': '家中'
            })
        
        # 返回检测结果
        return {
            'success': True,
            'has_fall': fall_detected,
            'confidence': 0.99 if fall_detected else 0.0,
            'last_detection_time': status_data['last_detection_time'],
            'frames_processed': frames_processed,
            'fall_frames': fall_frames
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# 摄像头实时检测接口
@app.get("/api/detect/camera")
async def detect_fall_camera():
    """摄像头实时检测"""
    def generate():
        # 打开摄像头
        cap = cv2.VideoCapture(0)
        detector = get_detector()
        
        while True:
            ret, frame = cap.read()
            if not ret:
                break
            
            # 处理帧
            processed_frame, has_fall = detector.process_frame(frame)
            
            # 更新状态
            if has_fall:
                status_data['fall_detected'] = True
                status_data['last_detection_time'] = datetime.datetime.now().isoformat()
                status_data['camera_status'] = 'active'
            
            # 编码为JPEG
            ret, buffer = cv2.imencode('.jpg', processed_frame)
            if not ret:
                continue
            
            # 生成MJPEG流
            yield (b'--frame\r\n' b'Content-Type: image/jpeg\r\n\r\n' + buffer.tobytes() + b'\r\n')
        
        # 释放摄像头
        cap.release()
    
    return StreamingResponse(generate(), media_type="multipart/x-mixed-replace; boundary=frame")

# 清除告警接口
@app.post("/api/clear_alerts")
async def clear_alerts():
    """清除所有告警"""
    status_data['alerts'] = []
    alert_service.clear_alert_history()
    return {'success': True, 'message': 'Alerts cleared'}

# 获取告警历史接口
@app.get("/api/alert_history")
async def get_alert_history():
    """获取告警历史"""
    return {
        'success': True,
        'alerts': alert_service.get_alert_history()
    }

# 更新告警配置接口
@app.get("/api/alert_config")
async def get_alert_config():
    """获取告警配置"""
    return {
        'success': True,
        'config': alert_service.config
    }

@app.post("/api/alert_config")
async def update_alert_config(config: Dict[str, Any]):
    """更新告警配置"""
    try:
        alert_service.update_config(config)
        return {
            'success': True,
            'message': 'Alert configuration updated'
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# 健康监测接口
@app.get("/api/health_data")
async def get_health_data(elderly_id: Optional[int] = None):
    """获取健康数据"""
    data = health_monitor.get_health_data(elderly_id)
    return {
        'success': True,
        'data': data
    }

@app.post("/api/health_data")
async def add_health_data(data: Dict[str, Any]):
    """添加健康数据"""
    try:
        result = health_monitor.add_health_data(data)
        return {
            'success': True,
            'data': result
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# 健康报告接口
@app.get("/api/health_report")
async def get_health_report(elderly_id: int, days: int = 7):
    """获取健康报告"""
    try:
        report = health_monitor.get_health_report(elderly_id, days)
        return {
            'success': True,
            'report': report
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# 模拟健康数据接口
@app.post("/api/simulate_health_data")
async def simulate_health_data(data: Dict[str, Any]):
    """模拟健康数据"""
    try:
        if 'elderly_id' not in data:
            raise HTTPException(status_code=400, detail='elderly_id is required')
        
        elderly_id = int(data['elderly_id'])
        result = health_monitor.simulate_health_data(elderly_id)
        return {
            'success': True,
            'data': result
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# 健康检查接口
@app.get("/api/health")
async def health_check():
    """健康检查"""
    return {'status': 'ok', 'service': 'fall-detector'}

# 根路径
@app.get("/")
async def root():
    """根路径"""
    return {
        "message": "老人跌倒检测系统 API",
        "version": "1.0.0",
        "docs": "/docs"
    }

if __name__ == '__main__':
    import uvicorn
    # 启动FastAPI应用，监听5000端口
    uvicorn.run(app, host='0.0.0.0', port=5000, reload=True)
