import os
import time
import datetime
import json
import random

class HealthMonitor:
    def __init__(self):
        """初始化健康监测模块"""
        # 健康数据存储路径
        self.data_path = os.path.join('app', 'data', 'health')
        os.makedirs(self.data_path, exist_ok=True)
        
        # 健康数据历史
        self.health_data = []
        
        # 健康指标正常范围
        self.normal_ranges = {
            'heart_rate': {'min': 60, 'max': 100},
            'blood_pressure': {'systolic': {'min': 90, 'max': 140}, 'diastolic': {'min': 60, 'max': 90}},
            'body_temperature': {'min': 36.1, 'max': 37.2},
            'respiration_rate': {'min': 12, 'max': 20}
        }
    
    def get_health_data(self, elderly_id=None):
        """获取健康数据
        
        Args:
            elderly_id: 老人ID，None表示获取所有老人的健康数据
        
        Returns:
            健康数据列表
        """
        # 加载健康数据
        self._load_health_data()
        
        if elderly_id:
            return [data for data in self.health_data if data.get('elderly_id') == elderly_id]
        return self.health_data
    
    def add_health_data(self, data):
        """添加健康数据
        
        Args:
            data: 健康数据字典，包含以下字段：
                - elderly_id: 老人ID
                - heart_rate: 心率
                - blood_pressure: 血压，格式为 {'systolic': 收缩压, 'diastolic': 舒张压}
                - body_temperature: 体温
                - respiration_rate: 呼吸率
                - timestamp: 时间戳，可选
        """
        # 加载现有数据
        self._load_health_data()
        
        # 确保数据包含必要字段
        if 'timestamp' not in data:
            data['timestamp'] = datetime.datetime.now().isoformat()
        
        # 检查健康指标是否正常
        data['status'] = self._check_health_status(data)
        
        # 添加数据
        self.health_data.append(data)
        
        # 保存数据
        self._save_health_data()
        
        return data
    
    def _check_health_status(self, data):
        """检查健康状态
        
        Args:
            data: 健康数据字典
        
        Returns:
            健康状态：'normal'、'warning' 或 'critical'
        """
        status = 'normal'
        
        # 检查心率
        if 'heart_rate' in data:
            hr = data['heart_rate']
            if hr < self.normal_ranges['heart_rate']['min'] or hr > self.normal_ranges['heart_rate']['max']:
                status = 'warning'
                if hr < 50 or hr > 120:
                    status = 'critical'
        
        # 检查血压
        if 'blood_pressure' in data:
            bp = data['blood_pressure']
            if 'systolic' in bp:
                if bp['systolic'] < self.normal_ranges['blood_pressure']['systolic']['min'] or \
                   bp['systolic'] > self.normal_ranges['blood_pressure']['systolic']['max']:
                    status = 'warning'
                    if bp['systolic'] < 80 or bp['systolic'] > 160:
                        status = 'critical'
            if 'diastolic' in bp:
                if bp['diastolic'] < self.normal_ranges['blood_pressure']['diastolic']['min'] or \
                   bp['diastolic'] > self.normal_ranges['blood_pressure']['diastolic']['max']:
                    status = 'warning'
                    if bp['diastolic'] < 50 or bp['diastolic'] > 100:
                        status = 'critical'
        
        # 检查体温
        if 'body_temperature' in data:
            temp = data['body_temperature']
            if temp < self.normal_ranges['body_temperature']['min'] or \
               temp > self.normal_ranges['body_temperature']['max']:
                status = 'warning'
                if temp < 35.0 or temp > 38.5:
                    status = 'critical'
        
        # 检查呼吸率
        if 'respiration_rate' in data:
            rr = data['respiration_rate']
            if rr < self.normal_ranges['respiration_rate']['min'] or \
               rr > self.normal_ranges['respiration_rate']['max']:
                status = 'warning'
                if rr < 8 or rr > 25:
                    status = 'critical'
        
        return status
    
    def get_health_report(self, elderly_id, days=7):
        """生成健康报告
        
        Args:
            elderly_id: 老人ID
            days: 报告天数
        
        Returns:
            健康报告字典
        """
        # 加载健康数据
        self._load_health_data()
        
        # 筛选指定老人和时间范围的数据
        cutoff_time = datetime.datetime.now() - datetime.timedelta(days=days)
        relevant_data = [
            data for data in self.health_data 
            if data.get('elderly_id') == elderly_id and 
               datetime.datetime.fromisoformat(data['timestamp']) >= cutoff_time
        ]
        
        if not relevant_data:
            return {
                'elderly_id': elderly_id,
                'period': f'最近{days}天',
                'data_count': 0,
                'summary': '无数据',
                'details': []
            }
        
        # 计算健康指标平均值
        heart_rates = [d['heart_rate'] for d in relevant_data if 'heart_rate' in d]
        blood_pressures = [d['blood_pressure'] for d in relevant_data if 'blood_pressure' in d]
        temperatures = [d['body_temperature'] for d in relevant_data if 'body_temperature' in d]
        respiration_rates = [d['respiration_rate'] for d in relevant_data if 'respiration_rate' in d]
        
        # 生成报告
        report = {
            'elderly_id': elderly_id,
            'period': f'最近{days}天',
            'data_count': len(relevant_data),
            'summary': self._generate_summary(relevant_data),
            'details': {
                'heart_rate': {
                    'avg': sum(heart_rates) / len(heart_rates) if heart_rates else None,
                    'min': min(heart_rates) if heart_rates else None,
                    'max': max(heart_rates) if heart_rates else None,
                    'normal_range': self.normal_ranges['heart_rate']
                },
                'blood_pressure': {
                    'systolic': {
                        'avg': sum(bp['systolic'] for bp in blood_pressures) / len(blood_pressures) if blood_pressures else None,
                        'min': min(bp['systolic'] for bp in blood_pressures) if blood_pressures else None,
                        'max': max(bp['systolic'] for bp in blood_pressures) if blood_pressures else None,
                        'normal_range': self.normal_ranges['blood_pressure']['systolic']
                    },
                    'diastolic': {
                        'avg': sum(bp['diastolic'] for bp in blood_pressures) / len(blood_pressures) if blood_pressures else None,
                        'min': min(bp['diastolic'] for bp in blood_pressures) if blood_pressures else None,
                        'max': max(bp['diastolic'] for bp in blood_pressures) if blood_pressures else None,
                        'normal_range': self.normal_ranges['blood_pressure']['diastolic']
                    }
                },
                'body_temperature': {
                    'avg': sum(temperatures) / len(temperatures) if temperatures else None,
                    'min': min(temperatures) if temperatures else None,
                    'max': max(temperatures) if temperatures else None,
                    'normal_range': self.normal_ranges['body_temperature']
                },
                'respiration_rate': {
                    'avg': sum(respiration_rates) / len(respiration_rates) if respiration_rates else None,
                    'min': min(respiration_rates) if respiration_rates else None,
                    'max': max(respiration_rates) if respiration_rates else None,
                    'normal_range': self.normal_ranges['respiration_rate']
                }
            }
        }
        
        return report
    
    def _generate_summary(self, data):
        """生成健康摘要
        
        Args:
            data: 健康数据列表
        
        Returns:
            健康摘要字符串
        """
        status_counts = {'normal': 0, 'warning': 0, 'critical': 0}
        for d in data:
            status = d.get('status', 'normal')
            if status in status_counts:
                status_counts[status] += 1
        
        total = len(data)
        if total == 0:
            return '无数据'
        
        if status_counts['critical'] > 0:
            return f'有 {status_counts["critical"]} 次异常健康指标，需要关注'
        elif status_counts['warning'] > 0:
            return f'有 {status_counts["warning"]} 次健康指标异常，建议观察'
        else:
            return '健康指标正常'
    
    def _load_health_data(self):
        """加载健康数据"""
        data_file = os.path.join(self.data_path, 'health_data.json')
        if os.path.exists(data_file):
            try:
                with open(data_file, 'r', encoding='utf-8') as f:
                    self.health_data = json.load(f)
            except Exception as e:
                print(f"加载健康数据失败: {e}")
                self.health_data = []
    
    def _save_health_data(self):
        """保存健康数据"""
        data_file = os.path.join(self.data_path, 'health_data.json')
        try:
            with open(data_file, 'w', encoding='utf-8') as f:
                json.dump(self.health_data, f, ensure_ascii=False, indent=2)
        except Exception as e:
            print(f"保存健康数据失败: {e}")
    
    def simulate_health_data(self, elderly_id):
        """模拟健康数据
        
        Args:
            elderly_id: 老人ID
        
        Returns:
            模拟的健康数据
        """
        # 生成随机健康数据
        data = {
            'elderly_id': elderly_id,
            'heart_rate': random.randint(60, 100),
            'blood_pressure': {
                'systolic': random.randint(110, 130),
                'diastolic': random.randint(70, 85)
            },
            'body_temperature': round(random.uniform(36.3, 37.0), 1),
            'respiration_rate': random.randint(14, 18),
            'timestamp': datetime.datetime.now().isoformat()
        }
        
        # 随机添加一些异常数据
        if random.random() < 0.1:
            data['heart_rate'] = random.randint(101, 110)
        elif random.random() < 0.05:
            data['heart_rate'] = random.randint(50, 59)
        
        if random.random() < 0.1:
            data['blood_pressure']['systolic'] = random.randint(141, 150)
        
        if random.random() < 0.05:
            data['body_temperature'] = round(random.uniform(37.3, 37.8), 1)
        
        # 添加数据
        return self.add_health_data(data)

# 创建全局健康监测实例
health_monitor = HealthMonitor()
