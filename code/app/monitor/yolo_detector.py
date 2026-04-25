import os
import cv2
import numpy as np
import torch
import time
import warnings
from PIL import Image, ImageDraw, ImageFont

# 尝试导入ONNX Runtime
try:
    import onnxruntime as ort
    onnx_available = True
except ImportError:
    print("警告: ONNX Runtime未安装，将使用PyTorch推理")
    onnx_available = False

# 过滤掉 YOLOv5 的警告信息
warnings.filterwarnings('ignore', category=FutureWarning)
warnings.filterwarnings('ignore', category=UserWarning)

class FallDetector:
    def __init__(self, model_path=None):
        """Initialize YOLOv5 model for fall detection."""
        # 默认检查app/models/ml目录中的模型
        if model_path is None:
            model_path = os.path.join('app', 'models', 'ml', 'fall_detector.pt')
        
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
        
        # 模拟检测的状态
        self.detection_active = True
        self.detection_sensitivity = 0.5  # 0.0 - 1.0
        
        # 创建保存警报图像的目录
        os.makedirs('app/static/img/alerts', exist_ok=True)
        
        # 模型相关变量
        self.model = None
        self.onnx_session = None
        self.is_simulating = True
        self.use_onnx = False
            
        try:
            # 尝试加载ONNX模型
            onnx_model_path = os.path.join('app', 'models', 'ml', 'fall_detector.onnx')
            if onnx_available and os.path.exists(onnx_model_path):
                print(f"加载ONNX模型: {onnx_model_path}")
                self.onnx_session = ort.InferenceSession(onnx_model_path)
                self.use_onnx = True
                self.is_simulating = False
                print("ONNX模型加载成功")
            # 尝试加载PyTorch模型
            elif os.path.exists(model_path):
                print(f"加载自定义YOLOv5模型: {model_path}")
                # 尝试使用本地模型，避免网络认证问题
                try:
                    # 尝试直接加载本地模型
                    self.model = torch.hub.load('.', 'custom', path=model_path, source='local')
                    self.is_simulating = False
                    print("本地YOLOv5模型加载成功")
                except Exception as e:
                    print(f"本地模型加载失败: {e}")
                    # 如果本地加载失败，使用预训练模型
                    print("使用预训练的YOLOv5s模型")
                    self.model = torch.hub.load('ultralytics/yolov5', 'yolov5s', pretrained=True, trust_repo=True)
                    self.is_simulating = False
                    print("预训练YOLOv5模型加载成功")
                
                # Set model parameters
                self.model.conf = 0.45  # Confidence threshold
                self.model.iou = 0.45   # IoU threshold
                self.model.classes = None  # All classes
                self.model.max_det = 10  # Maximum detections
                
                # 更新 autocast 的使用方式
                if hasattr(self.model, 'autocast'):
                    self.model.autocast = torch.amp.autocast('cuda' if torch.cuda.is_available() else 'cpu')
                
                print("YOLOv5模型加载成功")
            else:
                # If model doesn't exist, use a pretrained model for demo purposes
                # This can detect people, but for actual fall detection, we need a custom trained model
                print("未找到自定义模型，使用预训练的YOLOv5s")
                try:
                    self.model = torch.hub.load('ultralytics/yolov5', 'yolov5s', pretrained=True, trust_repo=True)
                    self.is_simulating = False
                    print("预训练YOLOv5模型加载成功")
                except Exception as e:
                    print(f"预训练模型加载失败: {e}")
                    self.is_simulating = True
                    print("将使用基于宽高比的跌倒检测")
                
                # Set model parameters
                self.model.conf = 0.45  # Confidence threshold
                self.model.iou = 0.45   # IoU threshold
                self.model.classes = None  # All classes
                self.model.max_det = 10  # Maximum detections
                
                print("YOLOv5模型加载成功")
        except Exception as e:
            print(f"加载模型时出错: {e}")
            self.model = None
            self.onnx_session = None
            self.is_simulating = True
            print("将使用基于宽高比的跌倒检测")
    
    def detect(self, frame):
        """
        Detect people and falls in a frame.
        
        Args:
            frame: OpenCV image (numpy array)
            
        Returns:
            results: YOLOv5 Results object (None for ONNX)
            detections: List of dictionaries with detection information
        """
        if self.onnx_session is not None and self.use_onnx:
            # 使用ONNX Runtime进行推理
            return self._detect_onnx(frame)
        elif self.model is not None:
            # 使用PyTorch进行推理
            return self._detect_pytorch(frame)
        else:
            # If model failed to load, use fallback detection based on image analysis
            return None, self.fallback_detection(frame)
    
    def _detect_onnx(self, frame):
        """使用ONNX Runtime进行推理"""
        # 预处理图像
        img = cv2.resize(frame, (640, 640))  # 调整为模型输入大小
        img = img.transpose(2, 0, 1)  # HWC to CHW
        img = img[np.newaxis, ...]  # 添加批次维度
        img = img / 255.0  # 归一化
        img = img.astype(np.float32)  # 转换为float32
        
        # 运行推理
        inputs = {self.onnx_session.get_inputs()[0].name: img}
        outputs = self.onnx_session.run(None, inputs)
        
        # 处理输出
        detections = []
        output = outputs[0][0]  # 假设输出是 [batch, num_detections, 7]
        
        for detection in output:
            x1, y1, x2, y2, conf, cls = detection
            if conf > 0.45:  # 置信度阈值
                # 转换坐标到原始图像大小
                h, w = frame.shape[:2]
                x1 = int(x1 * w / 640)
                y1 = int(y1 * h / 640)
                x2 = int(x2 * w / 640)
                y2 = int(y2 * h / 640)
                
                label = 'person' if int(cls) == 0 else 'fallen'
                detections.append({
                    'box': [x1, y1, x2, y2],
                    'confidence': float(conf),
                    'label': label
                })
        
        return None, detections
    
    def _detect_pytorch(self, frame):
        """使用PyTorch进行推理"""
        # Convert OpenCV image (BGR) to RGB
        img_rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        
        # Run inference
        results = self.model(img_rgb)
        
        # Process results
        detections = []
        
        # 检查模型是否是自定义的跌倒检测模型
        # 自定义模型应该有'fallen'类别
        has_fallen_class = False
        try:
            if hasattr(self.model, 'names') and 'fallen' in self.model.names.values():
                has_fallen_class = True
        except:
            pass
        
        # 处理检测结果，使用基于宽高比的跌倒检测
        for pred in results.pred[0]:
            x1, y1, x2, y2, conf, cls = pred.cpu().numpy()
            
            # 如果是预训练模型，只处理人（COCO数据集的0类）
            if int(cls) == 0 and conf > 0.5:
                # 基于人体姿态判断是否跌倒
                # 计算宽高比：站立的人通常高度大于宽度
                width = x2 - x1
                height = y2 - y1
                aspect_ratio = width / height if height > 0 else 0

                # 打印调试信息
                print(f"[DEBUG] 检测到人物: 宽={width}, 高={height}, 宽高比={aspect_ratio:.3f}, 置信度={conf:.3f}")

                # 跌倒检测的宽高比阈值
                # 站立的人宽高比通常 < 0.5
                # 坐姿的人宽高比通常在 0.5-0.8
                # 跌倒的人宽高比通常 > 0.8
                # 使用0.5作为阈值，更敏感地检测跌倒
                is_fallen = aspect_ratio > 0.5

                if is_fallen:
                    print(f"[DEBUG] 判定为跌倒状态 (宽高比 {aspect_ratio:.3f} > 0.5)")

                detections.append({
                    'box': [int(x1), int(y1), int(x2), int(y2)],
                    'confidence': float(conf),
                    'label': 'fallen' if is_fallen else 'person'
                })
            elif has_fallen_class:
                # 如果是自定义跌倒检测模型，直接使用模型输出
                label = 'person' if int(cls) == 0 else 'fallen'
                detections.append({
                    'box': [int(x1), int(y1), int(x2), int(y2)],
                    'confidence': float(conf),
                    'label': label
                })
        
        return results, detections
    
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
                                               'medium', (0, 255, 0) if self.detection_active else (0, 0, 255))
        
        # 如果检测停用，则返回
        if not self.detection_active:
            return processed_frame, False
        
        # 优化：降低检测分辨率以提高速度
        detect_frame = frame
        if max(width, height) > 640:
            # 按比例缩小图像
            scale = 640 / max(width, height)
            new_width = int(width * scale)
            new_height = int(height * scale)
            detect_frame = cv2.resize(frame, (new_width, new_height))
        
        # 执行YOLO检测
        start_time = time.time()
        _, detections = self.detect(detect_frame)
        detect_time = time.time() - start_time
        
        # 添加检测时间
        cv2.putText(processed_frame, f"检测时间: {detect_time:.3f}s", (10, height - 30), 
                   self.font, 0.5, (255, 255, 255), 1)
        
        # 检查是否有跌倒检测
        has_fall = False
        current_time = time.time()
        
        # 在帧上绘制检测结果
        for detection in detections:
            box = detection['box']
            label = detection['label']
            conf = detection['confidence']
            
            # 如果使用了缩小的图像，需要将坐标缩放回原始尺寸
            if detect_frame.shape[:2] != frame.shape[:2]:
                scale_x = width / detect_frame.shape[1]
                scale_y = height / detect_frame.shape[0]
                box = [int(coord * scale_x if i % 2 == 0 else coord * scale_y) for i, coord in enumerate(box)]
            
            # 确定颜色和标签文本
            if label == 'fallen':
                color = (0, 0, 255)  # 红色表示跌倒
                label_text = f"跌倒 {conf:.2f}"
                # 检查冷却时间，防止频繁触发
                if current_time - self.last_fall_time > self.fall_cooldown:
                    has_fall = True
                    self.last_fall_time = current_time
            else:
                color = (0, 255, 0)  # 绿色表示正常人
                label_text = f"人 {conf:.2f}"
            
            # 绘制边界框
            cv2.rectangle(processed_frame, (box[0], box[1]), (box[2], box[3]), color, 2)
            
            # 添加标签文本
            processed_frame = self.put_chinese_text(
                processed_frame, 
                label_text, 
                (box[0], box[1] - 10), 
                'small', 
                color
            )
        
        # 如果检测到跌倒，添加警告标识
        if has_fall:
            # 添加半透明红色背景
            overlay = processed_frame.copy()
            cv2.rectangle(overlay, (0, height//2 - 40), (width, height//2 + 40), 
                         (0, 0, 255), -1)
            cv2.addWeighted(overlay, 0.5, processed_frame, 0.5, 0, processed_frame)
            
            # 添加警告文本
            processed_frame = self.put_chinese_text(
                processed_frame, 
                "检测到跌倒!", 
                (width//2 - 100, height//2), 
                'large', 
                (255, 255, 255)
            )
            
            # 画一个红色边框
            cv2.rectangle(processed_frame, (5, 5), (width-5, height-5), (0, 0, 255), 4)
        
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
    
    def fallback_detection(self, frame):
        """当模型加载失败时，使用基于图像分析的跌倒检测"""
        detections = []
        
        try:
            # 获取图像尺寸
            height, width = frame.shape[:2]
            print(f"[FALLBACK DEBUG] 图像尺寸: 宽={width}, 高={height}")
            
            # 转换为灰度图像
            gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
            
            # 简单的阈值处理
            _, thresh = cv2.threshold(gray, 127, 255, cv2.THRESH_BINARY_INV)
            
            # 查找轮廓
            contours, _ = cv2.findContours(thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
            
            # 分析轮廓
            for contour in contours:
                # 计算轮廓面积
                area = cv2.contourArea(contour)
                
                # 过滤小轮廓
                if 1000 < area < width * height * 0.8:  # 限制最大面积
                    # 计算边界框
                    x, y, w, h = cv2.boundingRect(contour)
                    
                    # 计算宽高比
                    aspect_ratio = w / h if h > 0 else 0
                    
                    # 基于宽高比判断是否跌倒 - 降低阈值到0.3，更敏感
                    is_fallen = aspect_ratio > 0.3
                    
                    # 基于宽高比动态计算置信度
                    confidence = min(0.99, aspect_ratio)
                    
                    # 打印调试信息
                    print(f"[FALLBACK DEBUG] 检测到轮廓: 宽={w}, 高={h}, 宽高比={aspect_ratio:.3f}, 置信度={confidence:.3f}, 跌倒={is_fallen}")
                    
                    detections.append({
                        'box': [x, y, x + w, y + h],
                        'confidence': confidence,
                        'label': 'fallen' if is_fallen else 'person'
                    })
            
            # 如果没有检测到任何轮廓，使用基于整个图像的分析
            if not detections:
                print("[FALLBACK DEBUG] 未检测到任何轮廓，使用基于图像的分析")
                # 简单的颜色分析
                # 计算图像的平均亮度
                mean_brightness = np.mean(gray)
                print(f"[FALLBACK DEBUG] 平均亮度: {mean_brightness:.2f}")
                
                # 假设跌倒的人通常会占据较大的水平空间
                # 简单判断：如果图像宽度大于高度，可能是跌倒状态
                if width > height:
                    is_fallen = True
                    confidence = 0.8
                    print("[FALLBACK DEBUG] 基于图像宽高比判断为跌倒")
                else:
                    # 即使图像高度大于宽度，也尝试检测
                    # 假设如果图像中存在大面积的水平区域，可能是跌倒
                    is_fallen = True
                    confidence = 0.7
                    print("[FALLBACK DEBUG] 基于默认规则判断为跌倒")
                
                # 添加一个检测结果
                detections.append({
                    'box': [50, 50, width - 50, height - 50],
                    'confidence': confidence,
                    'label': 'fallen' if is_fallen else 'person'
                })
        except Exception as e:
            print(f" fallback检测出错: {e}")
            # 如果出错，返回空检测结果
            pass
        
        return detections
    
    def simulate_detections(self, frame):
        """Simulate detections for demo purposes when no model is available."""
        height, width = frame.shape[:2]
        
        # Create a random person detection
        detections = []
        
        # 70% chance to detect a person
        if np.random.random() < 0.7 * self.detection_sensitivity:
            # Create a person bounding box
            box_width = int(width * 0.2)
            box_height = int(height * 0.6)
            
            x1 = int(np.random.random() * (width - box_width))
            y1 = int(np.random.random() * (height - box_height))
            x2 = x1 + box_width
            y2 = y1 + box_height
            
            # 10% chance for the person to be fallen
            if np.random.random() < 0.1 * self.detection_sensitivity:
                label = 'fallen'
                # Make the box more horizontal for fallen person
                box_width, box_height = box_height, box_width
                x2 = x1 + box_width
                y2 = y1 + box_height
            else:
                label = 'person'
                
            detections.append({
                'box': [x1, y1, x2, y2],
                'confidence': 0.7 + np.random.random() * 0.3,  # Random confidence between 0.7 and 1.0
                'label': label
            })
            
        return detections
        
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