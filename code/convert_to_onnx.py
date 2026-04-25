import os
import torch
import argparse

def convert_to_onnx(model_path, output_path):
    """将PyTorch模型转换为ONNX格式"""
    print(f"加载模型: {model_path}")
    
    # 加载PyTorch模型
    model = torch.hub.load('ultralytics/yolov5', 'custom', path=model_path)
    
    # 设置模型为评估模式
    model.eval()
    
    # 创建一个示例输入张量 (batch_size=1, channels=3, height=640, width=640)
    dummy_input = torch.randn(1, 3, 640, 640)
    
    print(f"转换模型到ONNX格式: {output_path}")
    
    # 转换模型
    torch.onnx.export(
        model,
        dummy_input,
        output_path,
        export_params=True,
        opset_version=11,
        do_constant_folding=True,
        input_names=['images'],
        output_names=['output'],
        dynamic_axes={'images': {0: 'batch_size', 2: 'height', 3: 'width'}}  # 动态轴
    )
    
    print(f"ONNX模型已保存到: {output_path}")

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='Convert PyTorch model to ONNX format')
    parser.add_argument('--model', type=str, default='app/models/ml/fall_detector.pt', help='Path to PyTorch model')
    parser.add_argument('--output', type=str, default='app/models/ml/fall_detector.onnx', help='Path to output ONNX model')
    
    args = parser.parse_args()
    
    # 确保输出目录存在
    os.makedirs(os.path.dirname(args.output), exist_ok=True)
    
    # 转换模型
    convert_to_onnx(args.model, args.output)
