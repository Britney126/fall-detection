import os
import glob
import shutil
import random
import xml.etree.ElementTree as ET
import argparse
from pathlib import Path

def parse_voc_xml(xml_file):
    """解析VOC格式的XML文件，提取边界框信息"""
    tree = ET.parse(xml_file)
    root = tree.getroot()
    
    size = root.find('size')
    if size is None:
        print(f"警告: {xml_file} 缺少size标签")
        return []
        
    width_elem = size.find('width')
    height_elem = size.find('height')
    
    if width_elem is None or height_elem is None:
        print(f"警告: {xml_file} 缺少width或height标签")
        return []
        
    try:
        width = int(width_elem.text)
        height = int(height_elem.text)
        
        if width <= 0 or height <= 0:
            print(f"警告: {xml_file} 的width或height小于等于0")
            return []
    except (ValueError, TypeError):
        print(f"警告: {xml_file} 的width或height不是有效数字")
        return []
    
    # 获取所有边界框
    bboxes = []
    for obj in root.findall('object'):
        # 尝试从<name>标签获取名称，如果不存在则尝试<n>标签
        name_elem = obj.find('name')
        if name_elem is None:
            name_elem = obj.find('n')
        
        if name_elem is None:
            print(f"警告: {xml_file} 中的对象缺少name或n标签")
            continue
            
        name = name_elem.text
        if name is None:
            print(f"警告: {xml_file} 中的对象name/n标签为空")
            continue
            
        bbox = obj.find('bndbox')
        if bbox is None:
            print(f"警告: {xml_file} 中的对象缺少bndbox标签")
            continue
            
        try:
            # 将VOC格式(xmin, ymin, xmax, ymax)转换为YOLO格式(x_center, y_center, width, height)
            # 并归一化为0-1
            xmin = float(bbox.find('xmin').text)
            ymin = float(bbox.find('ymin').text)
            xmax = float(bbox.find('xmax').text)
            ymax = float(bbox.find('ymax').text)
            
            # 验证边界框坐标的有效性
            if xmin >= xmax or ymin >= ymax:
                print(f"警告: {xml_file} 中的边界框坐标无效")
                continue
                
            if xmin < 0 or ymin < 0 or xmax > width or ymax > height:
                print(f"警告: {xml_file} 中的边界框坐标超出图像范围")
                continue
            
            x_center = ((xmin + xmax) / 2) / width
            y_center = ((ymin + ymax) / 2) / height
            w = (xmax - xmin) / width
            h = (ymax - ymin) / height
            
            # 假设XML中的标签可能是"person"(站立)或"fallen"(跌倒)
            # 将其映射到YOLO格式的类别索引: 0=person, 1=fallen
            class_id = 1 if name.lower() in ['fallen', 'down', 'fall'] else 0
            
            bboxes.append((class_id, x_center, y_center, w, h))
        except (AttributeError, ValueError) as e:
            print(f"警告: {xml_file} 中的边界框数据无效: {str(e)}")
            continue
    
    return bboxes

def create_yolo_dataset(data_dir, output_dir, split_ratio=0.8):
    """
    创建YOLO格式的数据集
    
    Args:
        data_dir: 包含图像和XML文件的目录
        output_dir: 输出YOLO格式数据集的目录
        split_ratio: 训练集比例，剩余的作为验证集
    """
    # 创建所需的目录结构
    os.makedirs(output_dir, exist_ok=True)
    
    # YOLO数据集目录
    images_train_dir = os.path.join(output_dir, 'images', 'train')
    images_val_dir = os.path.join(output_dir, 'images', 'val')
    labels_train_dir = os.path.join(output_dir, 'labels', 'train')
    labels_val_dir = os.path.join(output_dir, 'labels', 'val')
    
    for directory in [images_train_dir, images_val_dir, labels_train_dir, labels_val_dir]:
        os.makedirs(directory, exist_ok=True)
    
    # 查找所有图像文件
    image_files = []
    for ext in ['jpg', 'jpeg', 'png']:
        image_files.extend(glob.glob(os.path.join(data_dir, f'*.{ext}')))
    
    # 随机打乱并拆分为训练集和验证集
    random.shuffle(image_files)
    split_idx = int(len(image_files) * split_ratio)
    train_images = image_files[:split_idx]
    val_images = image_files[split_idx:]
    
    # 处理训练集
    for img_path in train_images:
        process_image(img_path, images_train_dir, labels_train_dir, data_dir)
    
    # 处理验证集
    for img_path in val_images:
        process_image(img_path, images_val_dir, labels_val_dir, data_dir)
    
    # 创建data.yaml文件
    create_data_yaml(output_dir, len(train_images), len(val_images))
    
    print(f"数据集准备完成，共处理 {len(image_files)} 个样本")
    print(f"训练集: {len(train_images)} 个样本")
    print(f"验证集: {len(val_images)} 个样本")

def process_image(img_path, images_dir, labels_dir, data_dir):
    """处理单个图像和对应的XML文件"""
    # 获取文件名（不带扩展名）
    basename = os.path.basename(img_path)
    filename, ext = os.path.splitext(basename)
    
    # 对应的XML文件
    xml_path = os.path.join(data_dir, f"{filename}.xml")
    
    # 如果XML文件不存在，则跳过
    if not os.path.exists(xml_path):
        print(f"警告: {xml_path} 不存在，跳过 {basename}")
        return
    
    # 复制图像到目标目录
    shutil.copy(img_path, os.path.join(images_dir, basename))
    
    # 解析XML并创建YOLO格式的标签文件
    bboxes = parse_voc_xml(xml_path)
    
    # 保存为YOLO格式的txt文件
    label_path = os.path.join(labels_dir, f"{filename}.txt")
    with open(label_path, 'w') as f:
        for box in bboxes:
            f.write(f"{box[0]} {box[1]} {box[2]} {box[3]} {box[4]}\n")

def create_data_yaml(output_dir, train_count, val_count):
    """创建YOLOv5需要的data.yaml文件"""
    yaml_path = os.path.join(output_dir, 'data.yaml')
    
    # 使用绝对路径
    abs_output_dir = os.path.abspath(output_dir)
    content = f"""# YOLO跌倒检测数据集配置
path: {abs_output_dir}  # 数据集根目录
train: {os.path.join(abs_output_dir, 'images', 'train')}  # 训练集图像目录
val: {os.path.join(abs_output_dir, 'images', 'val')}  # 验证集图像目录

# 类别数和名称
nc: 2  # 类别数量
names: ['person', 'fallen']  # 类别名称

# 数据集信息
train_count: {train_count}
val_count: {val_count}
"""
    
    with open(yaml_path, 'w') as f:
        f.write(content)
        
    print(f"已创建数据集配置文件: {yaml_path}")
    
    # 验证目录是否存在
    train_path = os.path.join(output_dir, 'images', 'train')
    val_path = os.path.join(output_dir, 'images', 'val')
    
    if not os.path.exists(train_path):
        print(f"警告: 训练集目录不存在: {train_path}")
    if not os.path.exists(val_path):
        print(f"警告: 验证集目录不存在: {val_path}")
        
    return yaml_path

def clone_yolov5_repo(output_dir):
    """克隆YOLOv5仓库"""
    import subprocess
    yolov5_dir = os.path.join(output_dir, 'yolov5')
    
    if not os.path.exists(yolov5_dir):
        print("正在从镜像站点克隆YOLOv5仓库...")
        try:
            # 首先尝试使用镜像站点
            subprocess.run(['git', 'clone', 'https://bgithub.xyz/ultralytics/yolov5.git', yolov5_dir], check=True)
        except subprocess.CalledProcessError:
            print("从镜像站点克隆失败，尝试使用原始地址...")
            try:
                subprocess.run(['git', 'clone', 'https://github.com/ultralytics/yolov5.git', yolov5_dir], check=True)
            except subprocess.CalledProcessError as e:
                print(f"克隆YOLOv5仓库失败: {str(e)}")
                return None
        
        # 检查requirements.txt是否存在
        req_file = os.path.join(yolov5_dir, 'requirements.txt')
        if os.path.exists(req_file):
            try:
                print("安装YOLOv5依赖...")
                subprocess.run(['pip', 'install', '-r', req_file], check=True)
            except subprocess.CalledProcessError as e:
                print(f"安装依赖失败: {str(e)}")
        else:
            print(f"警告: 未找到requirements.txt文件: {req_file}")
    else:
        print("YOLOv5仓库已存在，跳过克隆步骤")
    
    # 验证必要文件是否存在
    train_script = os.path.join(yolov5_dir, 'train.py')
    if not os.path.exists(train_script):
        print(f"错误: 未找到训练脚本: {train_script}")
        return None
        
    return yolov5_dir

def train_model(data_yaml, epochs=100, batch_size=16, img_size=640, weights='yolov5s.pt', log_fp=None):
    """训练YOLOv5模型。

    log_fp: 若传入已打开的可写文本文件，训练子进程的标准输出将直接写入该文件（便于 Web 端实时刷日志）；
    为 None 时子进程继承当前进程的标准输出。
    """
    import subprocess
    
    # 确保data.yaml文件存在
    if not os.path.exists(data_yaml):
        print(f"错误: 数据集配置文件不存在: {data_yaml}")
        return None
    
    # 获取YOLOv5目录
    output_dir = os.path.dirname(os.path.abspath(data_yaml))
    yolov5_dir = clone_yolov5_repo(output_dir)
    
    if yolov5_dir is None:
        print("错误: 无法获取YOLOv5仓库")
        return None
    
    # 确保权重文件存在
    if not os.path.exists(weights):
        print(f"警告: 预训练权重文件不存在: {weights}")
        print("尝试从YOLOv5仓库中获取权重文件...")
        weights = os.path.join(yolov5_dir, weights)
        if not os.path.exists(weights):
            print(f"错误: 无法找到预训练权重文件: {weights}")
            return None
    
    try:
        # 训练命令
        cmd = [
            'python', '-u',
            os.path.join(yolov5_dir, 'train.py'),
            '--data', os.path.abspath(data_yaml),  # 使用绝对路径
            '--epochs', str(epochs),
            '--batch-size', str(batch_size),
            '--img', str(img_size),
            '--weights', os.path.abspath(weights),  # 权重文件使用绝对路径
            '--project', os.path.join(output_dir, 'runs'),
            '--name', 'fall_detection',
            '--exist-ok',  # 固定写入 fall_detection，否则会变成 fall_detection2 导致找不到 best.pt
        ]
        
        print("开始训练模型...")
        print(f"使用配置文件: {data_yaml}")
        print(f"当前工作目录: {os.getcwd()}")
        print(f"训练命令: {' '.join(cmd)}")
        
        env = os.environ.copy()
        # 避免 TensorBoard 走 TensorFlow gfile，在中文路径/Windows 上常触发 FailedPreconditionError
        env['YOLOV5_NO_TENSORBOARD'] = '1'
        env['PYTHONUNBUFFERED'] = '1'

        if log_fp is not None:
            proc = subprocess.Popen(
                cmd,
                stdout=log_fp,
                stderr=subprocess.STDOUT,
                env=env,
            )
            proc.wait()
            returncode = proc.returncode
            try:
                log_fp.flush()
            except OSError:
                pass
        else:
            proc = subprocess.run(cmd, env=env, check=False)
            returncode = proc.returncode

        if returncode != 0:
            print(f"训练进程退出，代码: {returncode}")
            return None
        
    except OSError as e:
        print(f"无法启动训练进程: {e}")
        return None
    
    # 找到最佳权重文件
    best_weights = os.path.join(output_dir, 'runs', 'fall_detection', 'weights', 'best.pt')
    if os.path.exists(best_weights):
        print(f"训练完成，最佳权重保存在: {best_weights}")
        
        # 将最佳权重复制到app/models目录
        models_dir = os.path.join('app', 'models', 'ml')
        os.makedirs(models_dir, exist_ok=True)
        target_path = os.path.join(models_dir, 'fall_detector.pt')
        shutil.copy(best_weights, target_path)
        print(f"最佳模型已复制到: {target_path}")
        
        return target_path
    else:
        print("训练结束，但未找到最佳权重文件")
        return None

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description='准备数据并训练YOLOv5跌倒检测模型')
    parser.add_argument('--data', type=str, default='data', help='包含图像和XML文件的数据目录')
    parser.add_argument('--output', type=str, default='yolo_dataset', help='处理后的YOLO格式数据集输出目录')
    parser.add_argument('--train', action='store_true', help='是否训练模型')
    parser.add_argument('--epochs', type=int, default=100, help='训练轮数')
    parser.add_argument('--batch-size', type=int, default=16, help='批次大小')
    
    args = parser.parse_args()
    
    # 创建YOLO格式的数据集
    create_yolo_dataset(args.data, args.output)
    
    # 如果需要，训练模型
    if args.train:
        data_yaml = os.path.join(args.output, 'data.yaml')
        train_model(data_yaml, args.epochs, args.batch_size) 