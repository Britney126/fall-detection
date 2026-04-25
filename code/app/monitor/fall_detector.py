import cv2
import numpy as np
import time
import os
import torch
from PIL import Image, ImageDraw, ImageFont

class FallDetector:
    """
    跌倒检测器类
    基于YOLOv5模型实现人体姿态分析和跌倒检测
    """
    
    def __init__(self):
        self.last_fall_time = 0
        self.fall_cooldown = 60  # 每分钟最多生成一个警报
        self.font = cv2.FONT_HERSHEY_SIMPLEX
        
        # 加载中文字体
        font_path = os.path.join('app', 'static', 'fonts', 'simhei.ttf')
        if not os.path.exists(font_path):
            os.makedirs(os.path.dirname(font_path), exist_ok=True)
            default_font_path = os.path.join('C:', 'Windows', 'Fonts', 'simhei.ttf')
            if os.path.exists(default_font_path):
                import shutil
                shutil.copy(default_font_path, font_path)
            else:
                print("警告: 找不到中文字体文件，请手动将simhei.ttf复制到app/static/fonts目录")
        
        # 中文字体大小
        self.font_sizes = {
            'small': 24,
            'medium': 36,
            'large': 48
        }
        
        # 检测状态
        self.detection_active = True
        self.detection_sensitivity = 0.5  # 0.0 - 1.0
        
        # 创建保存警报图像的目录
        os.makedirs('app/static/img/alerts', exist_ok=True)
        
        # 加载YOLOv5模型
        self.model_path = os.path.join('app', 'models', 'yolov5s.pt')
        if not os.path.exists(self.model_path):
            os.makedirs(os.path.dirname(self.model_path), exist_ok=True)
            print(f"警告: 模型文件不存在，请下载YOLOv5模型并放置于 {self.model_path}")
            print("您可以使用以下命令下载: curl -L -o app/models/yolov5s.pt https://github.com/ultralytics/yolov5/releases/download/v6.1/yolov5s.pt")
        
        try:
            self.model = torch.hub.load('ultralytics/yolov5', 'custom', path=self.model_path, force_reload=False)
            # 设置模型置信度阈值
            self.model.conf = 0.6
            # 仅检测人员（类别索引0）
            self.model.classes = [0]
            print("YOLOv5模型加载成功")
        except Exception as e:
            self.model = None
            print(f"警告: 模型加载失败: {e}")
            print("系统将使用备用检测方法")
        
        # 跌倒检测参数
        self.fall_aspect_ratio_threshold = 0.8  # 人体边界框宽高比阈值
        self.prev_detections = []  # 存储上一帧的检测结果
        self.movement_threshold = 30  # 剧烈运动检测阈值
        
        print("跌倒检测器初始化完成")
    
    def process_frame(self, frame):
        """
        处理视频帧，检测跌倒
        
        Args:
            frame: 从摄像头捕获的BGR格式帧
            
        Returns:
            processed_frame: 处理后的帧（添加了检测结果标注）
            has_fall: 是否检测到跌倒
        """
        # 复制原始帧
        processed_frame = frame.copy()
        
        # 获取帧尺寸
        height, width = frame.shape[:2]
        
        # 添加时间戳
        timestamp = time.strftime("%Y-%m-%d %H:%M:%S")
        cv2.putText(processed_frame, timestamp, (10, height - 10), 
                   self.font, 0.5, (255, 255, 255), 1)
        
        # 添加检测状态 - 使用中文渲染函数
        status_text = "检测状态: " + ("活跃" if self.detection_active else "停用")
        processed_frame = self.put_chinese_text(processed_frame, status_text, (10, 30), 
                                               'medium', (255, 255, 255) if self.detection_active else (0, 0, 255))
        
        # 如果检测停用，则返回
        if not self.detection_active:
            return processed_frame, False
        
        # 检测逻辑 - 使用YOLOv5模型检测人体并判断是否跌倒
        current_time = time.time()
        has_fall = False
        
        # 检查模型是否可用
        if self.model is not None:
            try:
                # 使用YOLOv5进行检测
                results = self.model(frame)
                
                # 获取检测结果
                detections = results.pandas().xyxy[0]
                
                # 根据检测灵敏度调整置信度过滤
                confidence_threshold = 0.25 * (2 - self.detection_sensitivity)
                detections = detections[detections['confidence'] >= confidence_threshold]
                
                # 检查是否有人体检测结果
                if not detections.empty:
                    current_detections = []
                    
                    # 分析每个检测到的人体
                    for _, detection in detections.iterrows():
                        x1, y1, x2, y2 = detection['xmin'], detection['ymin'], detection['xmax'], detection['ymax']
                        w, h = x2 - x1, y2 - y1
                        
                        # 计算宽高比以判断姿态
                        aspect_ratio = w / h if h > 0 else 0
                        
                        # 存储当前检测结果用于运动分析
                        current_detections.append((x1, y1, x2, y2))
                        
                        # 判断是否为跌倒姿态（宽度大于高度时可能是跌倒状态）
                        if aspect_ratio > self.fall_aspect_ratio_threshold:
                            color = (0, 0, 255)  # 红色边框表示可能跌倒
                            
                            # 检测是否有剧烈运动
                            if self.prev_detections:
                                for prev_x1, prev_y1, prev_x2, prev_y2 in self.prev_detections:
                                    # 计算边界框中心点移动距离
                                    prev_center_x = (prev_x1 + prev_x2) / 2
                                    prev_center_y = (prev_y1 + prev_y2) / 2
                                    curr_center_x = (x1 + x2) / 2
                                    curr_center_y = (y1 + y2) / 2
                                    
                                    distance = np.sqrt((curr_center_x - prev_center_x)**2 + 
                                                      (curr_center_y - prev_center_y)**2)
                                    
                                    # 如果满足跌倒姿态且检测到剧烈运动，且超过冷却时间
                                    if (distance > self.movement_threshold and 
                                        current_time - self.last_fall_time > self.fall_cooldown):
                                        has_fall = True
                                        self.last_fall_time = current_time
                            
                            # 只为跌倒姿态绘制边界框
                            cv2.rectangle(processed_frame, (int(x1), int(y1)), (int(x2), int(y2)), color, 2)
                            
                            # 标注置信度
                            confidence_text = f"{detection['confidence']:.2f}"
                            cv2.putText(processed_frame, confidence_text, (int(x1), int(y1 - 10)),
                                      self.font, 0.5, color, 2)
                    
                    # 更新上一帧的检测结果
                    self.prev_detections = current_detections
                
                # 如果检测到跌倒，添加警告标记
                if has_fall:
                    # 在帧上添加警告文本 - 使用中文渲染函数
                    warning_text = "检测到跌倒!"
                    
                    # 添加半透明红色背景
                    overlay = processed_frame.copy()
                    cv2.rectangle(overlay, (0, height//2 - 40), (width, height//2 + 40), 
                                 (0, 0, 255), -1)
                    cv2.addWeighted(overlay, 0.5, processed_frame, 0.5, 0, processed_frame)
                    
                    # 添加警告文本
                    processed_frame = self.put_chinese_text(processed_frame, warning_text, 
                                                          (width//2 - 100, height//2), 'large', (255, 255, 255))
                    
                    # 保存跌倒警报图像
                    alert_path = os.path.join('app', 'static', 'img', 'alerts', 
                                             f"fall_{time.strftime('%Y%m%d_%H%M%S')}.jpg")
                    cv2.imwrite(alert_path, frame)
                    
                    # 画一个红色边框
                    cv2.rectangle(processed_frame, (5, 5), (width-5, height-5), (0, 0, 255), 4)
            
            except Exception as e:
                error_text = f"检测错误: {str(e)}"
                processed_frame = self.put_chinese_text(processed_frame, error_text, 
                                                      (10, height - 40), 'small', (0, 0, 255))
                print(f"检测错误: {e}")
        else:
            # 模型不可用，显示警告信息
            warning_text = "YOLOv5 模型未加载，请检查模型文件"
            processed_frame = self.put_chinese_text(processed_frame, warning_text, 
                                                  (10, height - 60), 'medium', (0, 0, 255))
        
        return processed_frame, has_fall
    
    def put_chinese_text(self, img, text, position, size='medium', color=(255, 255, 255)):
        """使用PIL在OpenCV图像上渲染中文文字"""
        # 转换OpenCV图像格式 (BGR) 到 PIL图像格式 (RGB)
        img_pil = Image.fromarray(cv2.cvtColor(img, cv2.COLOR_BGR2RGB))
        
        # 创建绘图对象
        draw = ImageDraw.Draw(img_pil)
        
        # 加载中文字体
        font_size = self.font_sizes.get(size, 36)
        font_path = os.path.join('app', 'static', 'fonts', 'simhei.ttf')
        try:
            font = ImageFont.truetype(font_path, font_size)
        except IOError:
            # 如果找不到指定字体，尝试使用系统默认字体
            font = ImageFont.load_default()
            print(f"警告: 无法加载字体文件 {font_path}，使用默认字体")
        
        # 在PIL图像上绘制文字
        draw.text(position, text, font=font, fill=color)
        
        # 转换回OpenCV格式并返回
        return cv2.cvtColor(np.array(img_pil), cv2.COLOR_RGB2BGR)
    
    def set_sensitivity(self, value):
        """设置检测灵敏度"""
        self.detection_sensitivity = max(0.0, min(1.0, value))
        
    def toggle_detection(self, active=None):
        """切换检测状态"""
        if active is None:
            self.detection_active = not self.detection_active
        else:
            self.detection_active = bool(active)
        
        return self.detection_active 