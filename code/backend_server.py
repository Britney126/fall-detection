import os
import json
import cv2
import time
import datetime
import numpy as np
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from flask import Flask, request, jsonify, Response, session
from flask_cors import CORS
from app.monitor.yolo_detector import FallDetector
from app.monitor.alert_service import alert_service
from app.monitor.health_monitor import health_monitor
from app.monitor.user_management import user_manager

app = Flask(__name__)
app.secret_key = 'your-secret-key'  # 用于session管理
CORS(app)  # 允许跨域请求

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
@app.route('/api/status', methods=['GET'])
def get_status():
    """返回当前检测状态"""
    return jsonify({
        'status': 'ok',
        'has_fall': status_data['fall_detected'],
        'confidence': 0.99 if status_data['fall_detected'] else 0.0,
        'last_detection_time': status_data['last_detection_time'],
        'camera_status': status_data['camera_status'],
        'alerts': status_data['alerts']
    })

# 检测接口
@app.route('/api/detect', methods=['POST'])
def detect_fall():
    """上传图像进行跌倒检测"""
    try:
        # 检查是否有文件上传
        if 'image' not in request.files:
            return jsonify({'success': False, 'message': 'No image file provided'}), 400
        
        # 读取图像文件
        image_file = request.files['image']
        image_data = image_file.read()
        
        # 转换为OpenCV格式
        nparr = np.frombuffer(image_data, np.uint8)
        frame = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        
        if frame is None:
            return jsonify({'success': False, 'message': 'Failed to decode image'}), 400
        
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
        return jsonify({
            'success': True,
            'has_fall': has_fall,
            'confidence': 0.99 if has_fall else 0.0,
            'last_detection_time': status_data['last_detection_time']
        })
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

# 清除告警接口
@app.route('/api/clear_alerts', methods=['POST'])
def clear_alerts():
    """清除所有告警"""
    status_data['alerts'] = []
    alert_service.clear_alert_history()
    return jsonify({'success': True, 'message': 'Alerts cleared'})

# 获取告警历史接口
@app.route('/api/alert_history', methods=['GET'])
def get_alert_history():
    """获取告警历史"""
    return jsonify({
        'success': True,
        'alerts': alert_service.get_alert_history()
    })

# 更新告警配置接口
@app.route('/api/alert_config', methods=['GET', 'POST'])
def alert_config():
    """获取或更新告警配置"""
    if request.method == 'GET':
        # 获取当前配置
        return jsonify({
            'success': True,
            'config': alert_service.config
        })
    elif request.method == 'POST':
        # 更新配置
        try:
            new_config = request.get_json()
            alert_service.update_config(new_config)
            return jsonify({
                'success': True,
                'message': 'Alert configuration updated'
            })
        except Exception as e:
            return jsonify({
                'success': False,
                'message': str(e)
            }), 500

# 健康监测接口
@app.route('/api/health_data', methods=['GET', 'POST'])
def health_data():
    """获取或添加健康数据"""
    if request.method == 'GET':
        # 获取健康数据
        elderly_id = request.args.get('elderly_id')
        if elderly_id:
            try:
                elderly_id = int(elderly_id)
            except ValueError:
                return jsonify({'success': False, 'message': 'Invalid elderly_id'}), 400
        data = health_monitor.get_health_data(elderly_id)
        return jsonify({
            'success': True,
            'data': data
        })
    elif request.method == 'POST':
        # 添加健康数据
        try:
            data = request.get_json()
            if not data:
                return jsonify({'success': False, 'message': 'No data provided'}), 400
            result = health_monitor.add_health_data(data)
            return jsonify({
                'success': True,
                'data': result
            })
        except Exception as e:
            return jsonify({
                'success': False,
                'message': str(e)
            }), 500

# 健康报告接口
@app.route('/api/health_report', methods=['GET'])
def health_report():
    """获取健康报告"""
    elderly_id = request.args.get('elderly_id')
    days = request.args.get('days', 7, type=int)
    
    if not elderly_id:
        return jsonify({'success': False, 'message': 'elderly_id is required'}), 400
    
    try:
        elderly_id = int(elderly_id)
        report = health_monitor.get_health_report(elderly_id, days)
        return jsonify({
            'success': True,
            'report': report
        })
    except Exception as e:
        return jsonify({
            'success': False,
            'message': str(e)
        }), 500

# 模拟健康数据接口
@app.route('/api/simulate_health_data', methods=['POST'])
def simulate_health_data():
    """模拟健康数据"""
    try:
        data = request.get_json()
        if not data or 'elderly_id' not in data:
            return jsonify({'success': False, 'message': 'elderly_id is required'}), 400
        
        elderly_id = int(data['elderly_id'])
        result = health_monitor.simulate_health_data(elderly_id)
        return jsonify({
            'success': True,
            'data': result
        })
    except Exception as e:
        return jsonify({
            'success': False,
            'message': str(e)
        }), 500

# 用户认证接口
@app.route('/api/login', methods=['POST'])
def login():
    """用户登录"""
    try:
        data = request.get_json()
        if not data or 'username' not in data or 'password' not in data:
            return jsonify({'success': False, 'message': 'Username and password are required'}), 400
        
        user = user_manager.authenticate(data['username'], data['password'])
        if user:
            session['user_id'] = user['id']
            session['username'] = user['username']
            session['role'] = user['role']
            return jsonify({
                'success': True,
                'user': user
            })
        else:
            return jsonify({'success': False, 'message': 'Invalid username or password'}), 401
    except Exception as e:
        return jsonify({
            'success': False,
            'message': str(e)
        }), 500

# 用户登出接口
@app.route('/api/logout', methods=['POST'])
def logout():
    """用户登出"""
    session.clear()
    return jsonify({'success': True, 'message': 'Logged out successfully'})

# 获取当前用户接口
@app.route('/api/current_user', methods=['GET'])
def current_user():
    """获取当前用户"""
    if 'user_id' in session:
        user = user_manager.get_user(session['user_id'])
        if user:
            return jsonify({
                'success': True,
                'user': user
            })
    return jsonify({'success': False, 'message': 'Not logged in'}), 401

# 用户管理接口
@app.route('/api/users', methods=['GET', 'POST'])
def users():
    """获取或创建用户"""
    # 检查登录状态
    if 'user_id' not in session:
        return jsonify({'success': False, 'message': 'Not logged in'}), 401
    
    # 检查权限
    if not user_manager.check_permission(session['role'], 'full_access'):
        return jsonify({'success': False, 'message': 'Permission denied'}), 403
    
    if request.method == 'GET':
        # 获取所有用户
        users = user_manager.get_users()
        return jsonify({
            'success': True,
            'users': users
        })
    elif request.method == 'POST':
        # 创建用户
        try:
            data = request.get_json()
            if not data:
                return jsonify({'success': False, 'message': 'No data provided'}), 400
            
            user = user_manager.create_user(
                data['username'],
                data['password'],
                data['role'],
                data['name']
            )
            return jsonify({
                'success': True,
                'user': user
            })
        except Exception as e:
            return jsonify({
                'success': False,
                'message': str(e)
            }), 500

# 健康检查接口
@app.route('/api/health', methods=['GET'])
def health_check():
    """健康检查"""
    return jsonify({'status': 'ok', 'service': 'fall-detector'})

if __name__ == '__main__':
    # 启动Flask应用，监听5000端口
    app.run(host='0.0.0.0', port=5000, debug=True)
