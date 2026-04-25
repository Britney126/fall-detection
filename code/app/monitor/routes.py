import os
import json
import csv
import cv2
import time
import datetime
import base64
import numpy as np
from flask import render_template, redirect, url_for, flash, request, jsonify, Response, current_app
from flask_login import login_required, current_user
from app import db
from app.models import Elderly, Alert, Device
from app.monitor import bp
# 从yolo_detector导入跌倒检测器
from app.monitor.yolo_detector import FallDetector

# Global detector instance
fall_detector = None
# 全局视频流控制变量
stream_active = {}


def _tail_text_file(path, max_bytes=98304, max_lines=150):
    """读取文本文件末尾若干行，避免整文件读入。"""
    if not os.path.isfile(path):
        return ""
    try:
        with open(path, "rb") as f:
            f.seek(0, 2)
            size = f.tell()
            f.seek(max(0, size - max_bytes))
            chunk = f.read().decode("utf-8", errors="replace")
        lines = chunk.splitlines()
        return "\n".join(lines[-max_lines:])
    except OSError:
        return ""


def _yolo_results_progress(results_csv, epoch_total):
    """
    从 YOLOv5 results.csv 解析已完成 epoch 数（按最后一行数据，epoch 列为 0-based）。
    返回 (epoch_done, map50)，epoch_done 为已完成的轮次数（整数，可能为 0）。
    """
    if not results_csv or not os.path.isfile(results_csv):
        return None, None
    try:
        with open(results_csv, newline="", encoding="utf-8", errors="replace") as f:
            rows = list(csv.reader(f))
        if len(rows) < 2:
            return 0, None
        last = rows[-1]
        if not last or not str(last[0]).strip():
            return 0, None
        ep = int(float(last[0].strip()))
        done = ep + 1
        if epoch_total is not None:
            done = min(done, int(epoch_total))
        epoch_done = done
        map50 = None
        if len(last) > 6:
            try:
                map50 = float(last[6].strip())
            except ValueError:
                pass
        return epoch_done, map50
    except (OSError, ValueError, IndexError):
        return None, None


def get_detector():
    global fall_detector
    if fall_detector is None:
        # 使用YOLO检测器 - 默认会尝试加载app/models/ml/fall_detector.pt模型
        fall_detector = FallDetector()
    return fall_detector

@bp.route('/dashboard')
@login_required
def dashboard():
    devices = Device.query.filter_by(device_type='camera').all()
    elderly_persons = Elderly.query.all()
    return render_template('monitor/dashboard.html', 
                          title='监控仪表盘',
                          devices=devices,
                          elderly_persons=elderly_persons)

@bp.route('/video_feed')
@login_required
def video_feed():
    """视频流路由"""
    # 获取摄像头ID参数，默认为0
    camera_id = request.args.get('camera_id', '0')
    # 获取关联的老人ID和设备ID（如果有）
    elderly_id = request.args.get('elderly_id')
    device_id = request.args.get('device_id')
    
    # 转换为整数或设为None
    if elderly_id and elderly_id.strip() and elderly_id != '0':
        elderly_id = int(elderly_id)
    else:
        elderly_id = None
        
    if device_id and device_id.strip() and device_id != '0':
        device_id = int(device_id)
    else:
        device_id = None
    
    if camera_id.isdigit():
        camera_id = int(camera_id)
    
    # 获取应用实例，用于后续创建应用上下文
    app = current_app._get_current_object()
    
    # 为当前用户激活流
    user_id = current_user.id
    stream_active[user_id] = True
    
    def generate():
        # 初始化摄像头
        # Windows 下建议优先使用 CAP_DSHOW，提升 USB 摄像头打开成功率/速度
        if hasattr(cv2, 'CAP_DSHOW'):
            cap = cv2.VideoCapture(camera_id, cv2.CAP_DSHOW)
        else:
            cap = cv2.VideoCapture(camera_id)
        if not cap.isOpened():
            yield (b'--frame\r\n'
                   b'Content-Type: image/jpeg\r\n\r\n' + open('app/static/img/video-stopped.jpg', 'rb').read() + b'\r\n')
            return
        
        try:
            # 首次检查流状态
            if not stream_active.get(user_id, True):
                cap.release()
                return
                
            while stream_active.get(user_id, True):
                success, frame = cap.read()
                if not success:
                    break
                
                # 使用跌倒检测器处理帧
                processed_frame, has_fall = get_detector().process_frame(frame)
                
                # 如果检测到跌倒，创建警报
                if has_fall:
                    try:
                        # 获取当前帧用于保存
                        timestamp = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
                        # 修改为直接使用相对路径，避免重复的目录结构
                        img_filename = f"fall_{timestamp}.jpg"
                        img_relative_path = f"img/alerts/{img_filename}"
                        img_full_path = os.path.join("app/static", img_relative_path)
                        
                        # 确保目录存在
                        os.makedirs(os.path.dirname(img_full_path), exist_ok=True)
                        
                        # 显式添加一个大号的警告文本到图像中
                        detector = get_detector()
                        height, width = processed_frame.shape[:2]
                        
                        # 添加额外的警告信息到截图
                        alert_frame = processed_frame.copy()
                        alert_frame = detector.put_chinese_text(
                            alert_frame, 
                            "告警时间: " + datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
                            (width//2 - 200, height - 40), 
                            'medium', 
                            (255, 255, 255)
                        )
                        
                        # 保存处理后的图像
                        cv2.imwrite(img_full_path, alert_frame)
                        
                        # 在应用上下文中执行数据库操作
                        with app.app_context():
                            # 创建警报，使用相对路径
                            alert = Alert(
                                alert_type='fall_detected',
                                image_path=img_relative_path,  # 存储相对路径
                                timestamp=datetime.datetime.utcnow(),
                                status='未处理',
                                elderly_id=elderly_id,
                                device_id=device_id
                            )
                            db.session.add(alert)
                            db.session.commit()
                    except Exception as e:
                        print(f"创建警报失败: {str(e)}")
                        # 在应用上下文中执行回滚
                        with app.app_context():
                            db.session.rollback()
                
                # 将图像编码为JPEG
                ret, buffer = cv2.imencode('.jpg', processed_frame)
                frame = buffer.tobytes()
                
                # 返回帧
                yield (b'--frame\r\n'
                       b'Content-Type: image/jpeg\r\n\r\n' + frame + b'\r\n')
        finally:
            # 确保在任何情况下都释放摄像头
            cap.release()
    
    return Response(generate(), 
                   mimetype='multipart/x-mixed-replace; boundary=frame')

@bp.route('/available_cameras')
@login_required
def available_cameras():
    """
    列出当前系统可用的本地摄像头索引 camera_id（用于 USB 摄像头选择）。
    说明：cv2.VideoCapture 使用的索引通常是 0/1/2...，外接 USB 常从 1 开始。
    """
    try:
        max_id = request.args.get('max_id', default=5, type=int)
        max_id = max(0, min(max_id, 10))  # 限制范围，避免探测过多摄像头卡顿

        camera_ids = []
        for idx in range(0, max_id + 1):
            if hasattr(cv2, 'CAP_DSHOW'):
                cap = cv2.VideoCapture(idx, cv2.CAP_DSHOW)
            else:
                cap = cv2.VideoCapture(idx)

            # 尽量减少阻塞：不依赖长时间读取，只做一次检测
            ok = cap.isOpened()
            if ok:
                ret, _ = cap.read()
                ok = bool(ret)

            cap.release()
            if ok:
                camera_ids.append(idx)

        # 若没探测到，仍返回一个默认项，方便用户手动尝试
        if not camera_ids:
            camera_ids = [0]

        return jsonify({'success': True, 'camera_ids': camera_ids})
    except Exception as e:
        return jsonify({'success': False, 'message': str(e), 'camera_ids': [0]}), 500

@bp.route('/simulate_fall', methods=['POST'])
@login_required
def simulate_fall():
    """模拟跌倒事件，用于测试"""
    try:
        # 获取关联的老人ID和设备ID，支持 form 和 json 两种格式
        if request.is_json:
            data = request.get_json()
            elderly_id = data.get('elderly_id')
            device_id = data.get('device_id')
        else:
            elderly_id = request.form.get('elderly_id')
            device_id = request.form.get('device_id')
        
        # 验证必要参数
        if not elderly_id:
            return jsonify({'success': False, 'message': '缺少必要参数：elderly_id'}), 400
        
        # 转换为整数或设为None
        try:
            if elderly_id and str(elderly_id).strip() and str(elderly_id) != '0':
                elderly_id = int(elderly_id)
            else:
                elderly_id = None
                
            if device_id and str(device_id).strip() and str(device_id) != '0':
                device_id = int(device_id)
            else:
                device_id = None
        except ValueError as e:
            return jsonify({'success': False, 'message': f'参数格式错误：{str(e)}'}), 400
        
        # 生成模拟跌倒图像（包含中文文本）
        detector = get_detector()
        # 创建一个黑色背景图像 (640x480)
        img = np.zeros((480, 720, 3), np.uint8)
        
        # 添加红色边框
        cv2.rectangle(img, (5, 5), (715, 475), (0, 0, 255), 4)
        
        # 添加半透明红色背景
        overlay = img.copy()
        cv2.rectangle(overlay, (0, 200), (720, 280), (0, 0, 255), -1)
        cv2.addWeighted(overlay, 0.5, img, 0.5, 0, img)
        
        # 使用中文渲染函数添加文本
        img = detector.put_chinese_text(img, "模拟跌倒告警", (240, 100), 'large', (255, 255, 255))
        img = detector.put_chinese_text(img, "检测到跌倒!", (240, 240), 'large', (255, 255, 255))
        
        # 添加时间戳
        current_time = datetime.datetime.now()
        img = detector.put_chinese_text(
            img, 
            f"告警时间: {current_time.strftime('%Y-%m-%d %H:%M:%S')}", 
            (120, 400), 
            'medium',
            (255, 255, 255)
        )
        
        # 保存图像
        timestamp = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
        img_filename = f"simulated_fall_{timestamp}.jpg"
        img_relative_path = f"img/alerts/{img_filename}"
        img_full_path = os.path.join("app/static", img_relative_path)
        
        # 确保目录存在
        os.makedirs(os.path.dirname(img_full_path), exist_ok=True)
        cv2.imwrite(img_full_path, img)
        
        # 创建警报
        alert = Alert(
            alert_type='fall_detected',
            image_path=img_relative_path,
            timestamp=datetime.datetime.utcnow(),
            status='未处理',
            elderly_id=elderly_id,
            device_id=device_id,
            description='这是一个模拟跌倒事件，用于测试系统功能。'
        )
        db.session.add(alert)
        db.session.commit()
        
        return jsonify({'success': True, 'message': '已模拟跌倒事件并创建警报', 'alert_id': alert.id})
    except Exception as e:
        db.session.rollback()
        print(f"模拟跌倒事件失败: {str(e)}")
        return jsonify({'success': False, 'message': f'创建警报失败: {str(e)}'}), 500

@bp.route('/stop_video_feed', methods=['POST'])
@login_required
def stop_video_feed():
    """停止视频流"""
    try:
        user_id = current_user.id
        stream_active[user_id] = False
        return jsonify({'success': True, 'message': '视频流已停止'})
    except Exception as e:
        print(f"停止视频流时出错: {str(e)}")
        return jsonify({'success': False, 'message': '停止视频流失败'}), 500

@bp.route('/start_video_feed', methods=['POST'])
@login_required
def start_video_feed():
    """启动视频流"""
    try:
        user_id = current_user.id
        stream_active[user_id] = True
        return jsonify({'success': True, 'message': '视频流已启动'})
    except Exception as e:
        print(f"启动视频流时出错: {str(e)}")
        return jsonify({'success': False, 'message': '启动视频流失败'}), 500

@bp.route('/model_management')
@login_required
def model_management():
    """模型管理页面"""
    # 检查模型是否存在
    model_path = os.path.join('app', 'models', 'ml', 'fall_detector.pt')
    model_exists = os.path.exists(model_path)
    
    # 获取最近的训练日志
    log_file = os.path.join('logs', 'training.log')
    log_content = ""
    if os.path.exists(log_file):
        try:
            with open(log_file, 'r', encoding='utf-8') as f:
                # 获取最后100行
                log_content = ''.join(f.readlines()[-100:])
        except Exception as e:
            log_content = f"读取日志文件时出错: {str(e)}"
    
    # 检查训练状态
    status_file = os.path.join('logs', 'training_status.txt')
    training_status = None
    if os.path.exists(status_file):
        try:
            with open(status_file, 'r') as f:
                training_status = f.read().strip()
        except:
            pass
    
    return render_template('monitor/model_management.html',
                          title='模型管理',
                          model_exists=model_exists,
                          model_path=model_path,
                          log=log_content,
                          training_status=training_status)


@bp.route('/api/training_progress')
@login_required
def training_progress_api():
    """训练中轮询：状态、日志尾部、根据 results.csv 的 epoch 进度。"""
    status_file = os.path.join('logs', 'training_status.txt')
    meta_file = os.path.join('logs', 'training_meta.json')
    log_file = os.path.join('logs', 'training.log')

    status = None
    if os.path.exists(status_file):
        try:
            with open(status_file, 'r', encoding='utf-8') as sf:
                status = sf.read().strip() or None
        except OSError:
            pass

    epoch_total = None
    results_csv = None
    if os.path.exists(meta_file):
        try:
            with open(meta_file, 'r', encoding='utf-8') as mf:
                meta = json.load(mf)
            epoch_total = int(meta.get('epochs') or 0) or None
            dy = meta.get('data_yaml')
            if dy:
                root = os.path.dirname(os.path.abspath(dy))
                results_csv = os.path.join(root, 'runs', 'fall_detection', 'results.csv')
        except (OSError, json.JSONDecodeError, TypeError, ValueError):
            pass

    epoch_done, map50 = _yolo_results_progress(results_csv, epoch_total)

    log_tail = _tail_text_file(log_file)

    return jsonify({
        'status': status,
        'log_tail': log_tail,
        'epoch_total': epoch_total,
        'epoch_done': epoch_done,
        'map50': map50,
    })

@bp.route('/prepare_data', methods=['POST'])
@login_required
def prepare_data():
    """准备训练数据"""
    try:
        # 获取表单数据
        data_dir = request.form.get('data_dir', 'data')
        output_dir = request.form.get('output_dir', 'yolo_dataset')
        split_ratio = float(request.form.get('split_ratio', 0.8))
        
        # 确保目录存在
        if not os.path.exists(data_dir):
            flash(f'数据目录 {data_dir} 不存在!', 'danger')
            return redirect(url_for('monitor.model_management'))
        
        # 创建日志目录
        os.makedirs('logs', exist_ok=True)
        log_file = os.path.join('logs', 'training.log')
        
        # 使用训练脚本准备数据
        import sys
        import importlib.util
        
        # 动态导入训练脚本
        spec = importlib.util.spec_from_file_location('train_script', 'train_yolo_fall_detector.py')
        train_module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(train_module)
        
        # 重定向输出到日志文件
        original_stdout = sys.stdout
        with open(log_file, 'w', encoding='utf-8') as f:
            sys.stdout = f
            print(f"=== 开始准备数据: {datetime.datetime.now().strftime('%Y-%m-%d %H:%M:%S')} ===")
            print(f"数据目录: {data_dir}")
            print(f"输出目录: {output_dir}")
            print(f"训练集比例: {split_ratio}")
            
            # 准备数据
            train_module.create_yolo_dataset(data_dir, output_dir, split_ratio)
            
            print(f"=== 数据准备完成: {datetime.datetime.now().strftime('%Y-%m-%d %H:%M:%S')} ===")
            
        # 恢复标准输出
        sys.stdout = original_stdout
        
        # 保存YAML文件路径以便后续使用
        data_yaml = os.path.join(output_dir, 'data.yaml')
        if os.path.exists(data_yaml):
            with open(os.path.join('logs', 'data_yaml.txt'), 'w') as f:
                f.write(data_yaml)
            
        flash('数据准备完成!', 'success')
        return redirect(url_for('monitor.model_management'))
    except Exception as e:
        flash(f'准备数据失败: {str(e)}', 'danger')
        return redirect(url_for('monitor.model_management'))

@bp.route('/train_model', methods=['POST'])
@login_required
def train_model():
    """训练模型"""
    try:
        # 获取表单数据
        data_yaml = request.form.get('data_yaml')
        epochs = int(request.form.get('epochs', 100))
        batch_size = int(request.form.get('batch_size', 16))
        
        # 检查YAML文件是否存在
        if not os.path.exists(data_yaml):
            flash(f'数据配置文件 {data_yaml} 不存在!', 'danger')
            return redirect(url_for('monitor.model_management'))
        
        # 创建日志目录
        os.makedirs('logs', exist_ok=True)
        log_file = os.path.join('logs', 'training.log')
        status_file = os.path.join('logs', 'training_status.txt')
        
        # 将状态设置为"正在运行"
        with open(status_file, 'w') as f:
            f.write('running')

        meta_file = os.path.join('logs', 'training_meta.json')
        data_yaml_abs = os.path.abspath(data_yaml)
        try:
            with open(meta_file, 'w', encoding='utf-8') as mf:
                json.dump({
                    'data_yaml': data_yaml_abs,
                    'epochs': epochs,
                    'batch_size': batch_size,
                    'started_at': datetime.datetime.now().isoformat(timespec='seconds'),
                }, mf, ensure_ascii=False, indent=2)
        except OSError:
            pass
        
        # 在后台线程中运行训练
        import threading
        import sys
        import importlib.util
        
        def run_training():
            original_stdout = sys.stdout
            try:
                # 动态导入训练脚本
                spec = importlib.util.spec_from_file_location('train_script', 'train_yolo_fall_detector.py')
                train_module = importlib.util.module_from_spec(spec)
                spec.loader.exec_module(train_module)
                
                with open(log_file, 'a', encoding='utf-8', buffering=1) as f:
                    sys.stdout = f
                    try:
                        print(f"=== 开始训练模型: {datetime.datetime.now().strftime('%Y-%m-%d %H:%M:%S')} ===")
                        print(f"数据配置: {data_yaml}")
                        print(f"训练轮数: {epochs}")
                        print(f"批次大小: {batch_size}")
                        
                        # 训练模型（子进程 stdout 直接写入同一日志文件，实现实时输出）
                        model_path = train_module.train_model(
                            data_yaml, epochs, batch_size, log_fp=f
                        )
                        
                        if model_path and os.path.exists(model_path):
                            print(f"=== 训练完成，模型保存在: {model_path} ===")
                            # 重新加载检测器
                            global fall_detector
                            fall_detector = None  # 强制重新加载
                            with open(status_file, 'w') as status_f:
                                status_f.write('success')
                        else:
                            print(
                                "=== 训练未成功完成：请查看上方日志（训练进程报错或未生成 best.pt）。"
                                "若曾提示 TensorBoard/目录错误，已默认关闭 TensorBoard；仍失败时请检查 CUDA/内存与数据集路径。 ==="
                            )
                            with open(status_file, 'w') as status_f:
                                status_f.write('failed')
                        
                        print(f"=== 训练结束: {datetime.datetime.now().strftime('%Y-%m-%d %H:%M:%S')} ===")
                    finally:
                        sys.stdout = original_stdout
                
            except Exception as e:
                with open(log_file, 'a', encoding='utf-8') as f:
                    f.write(f"\n训练过程中出错: {str(e)}\n")
                with open(status_file, 'w') as sf:
                    sf.write('failed')
        
        # 启动训练线程
        training_thread = threading.Thread(target=run_training)
        training_thread.daemon = True
        training_thread.start()
        
        flash('模型训练已在后台启动，请稍后查看训练状态和日志！', 'info')
        return redirect(url_for('monitor.model_management'))
    except Exception as e:
        flash(f'启动训练失败: {str(e)}', 'danger')
        return redirect(url_for('monitor.model_management')) 