import React from 'react';
import { Layers, Cpu, BrainCircuit, Smartphone, Camera, Mic, Activity, MessageSquare, Bell, ShieldAlert } from 'lucide-react';

export default function Architecture() {
  return (
    <div className="max-w-5xl mx-auto w-full space-y-8">
      <div className="text-center space-y-2 mb-8">
        <h2 className="text-2xl font-bold text-gray-900">系统核心架构</h2>
        <p className="text-gray-500">四层架构设计：感知、算法、决策、应用</p>
      </div>

      <div className="grid grid-cols-1 gap-6">
        {/* 应用层 */}
        <div className="bg-white rounded-2xl p-6 border border-blue-100 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 left-0 w-2 h-full bg-blue-500"></div>
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-blue-50 rounded-lg text-blue-600">
              <Smartphone size={24} />
            </div>
            <h3 className="text-lg font-bold text-gray-800">4. 应用层 (Application Layer)</h3>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-gray-50 p-4 rounded-xl text-center border border-gray-100">
              <p className="font-medium text-gray-800">Web 管理端</p>
              <p className="text-xs text-gray-500 mt-1">全局监控与配置</p>
            </div>
            <div className="bg-gray-50 p-4 rounded-xl text-center border border-gray-100">
              <p className="font-medium text-gray-800">家属小程序</p>
              <p className="text-xs text-gray-500 mt-1">实时状态与接收通知</p>
            </div>
            <div className="bg-gray-50 p-4 rounded-xl text-center border border-gray-100">
              <p className="font-medium text-gray-800">语音播报</p>
              <p className="text-xs text-gray-500 mt-1">TTS 现场交互</p>
            </div>
            <div className="bg-gray-50 p-4 rounded-xl text-center border border-gray-100">
              <p className="font-medium text-gray-800">短信/微信推送</p>
              <p className="text-xs text-gray-500 mt-1">紧急情况触达</p>
            </div>
          </div>
        </div>

        {/* 决策层 */}
        <div className="bg-white rounded-2xl p-6 border border-purple-100 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 left-0 w-2 h-full bg-purple-500"></div>
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-purple-50 rounded-lg text-purple-600">
              <BrainCircuit size={24} />
            </div>
            <h3 className="text-lg font-bold text-gray-800">3. 大模型决策层 (LLM Decision Layer)</h3>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-purple-50/50 p-4 rounded-xl text-center border border-purple-100/50">
              <p className="font-medium text-purple-900">风险综合判断</p>
              <p className="text-xs text-purple-700/70 mt-1">多模态信息融合</p>
            </div>
            <div className="bg-purple-50/50 p-4 rounded-xl text-center border border-purple-100/50">
              <p className="font-medium text-purple-900">语义理解</p>
              <p className="text-xs text-purple-700/70 mt-1">分析老人语音意图</p>
            </div>
            <div className="bg-purple-50/50 p-4 rounded-xl text-center border border-purple-100/50">
              <p className="font-medium text-purple-900">智能对话生成</p>
              <p className="text-xs text-purple-700/70 mt-1">生成安抚与确认话术</p>
            </div>
            <div className="bg-purple-50/50 p-4 rounded-xl text-center border border-purple-100/50">
              <p className="font-medium text-purple-900">预警决策</p>
              <p className="text-xs text-purple-700/70 mt-1">决定是否升级报警</p>
            </div>
          </div>
        </div>

        {/* 算法层 */}
        <div className="bg-white rounded-2xl p-6 border border-green-100 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 left-0 w-2 h-full bg-green-500"></div>
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-green-50 rounded-lg text-green-600">
              <Cpu size={24} />
            </div>
            <h3 className="text-lg font-bold text-gray-800">2. 算法层 (Algorithm Layer)</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* 目标检测模块 */}
            <div className="bg-gray-50 p-5 rounded-xl border border-green-100/50 flex flex-col gap-3 relative hover:shadow-md transition-shadow">
              <div className="absolute top-0 right-0 p-3 text-green-200">
                <Camera size={40} className="opacity-20" />
              </div>
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center text-green-600 shrink-0">
                  <span className="font-bold text-xs">YOLO</span>
                </div>
                <p className="font-bold text-gray-800">目标检测模块</p>
              </div>
              <div className="text-sm">
                <p className="text-gray-700 font-medium mb-1">功能定位</p>
                <p className="text-gray-500 text-xs mb-3">使用 YOLOv 模型高精度检测视频监控中的人及关键物体。</p>
                
                <p className="text-gray-700 font-medium mb-1">处理流程</p>
                <div className="flex flex-col gap-1 text-xs text-green-700/80 bg-green-50/50 p-2 rounded-lg border border-green-100">
                  <span>1. 加载预训练模型</span>
                  <span>2. 输入视频流实时帧</span>
                  <span>3. 输出检测结果 (边界框、类别、置信度)</span>
                </div>
              </div>
            </div>

            {/* 目标跟踪模块 */}
            <div className="bg-gray-50 p-5 rounded-xl border border-green-100/50 flex flex-col gap-3 relative hover:shadow-md transition-shadow">
              <div className="absolute top-0 right-0 p-3 text-green-200">
                <Activity size={40} className="opacity-20" />
              </div>
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center text-green-600 shrink-0">
                  <span className="font-bold text-xs">TRACK</span>
                </div>
                <p className="font-bold text-gray-800">目标跟踪模块</p>
              </div>
              <div className="text-sm">
                <p className="text-gray-700 font-medium mb-1">功能定位</p>
                <p className="text-gray-500 text-xs mb-3">使用 DeepSORT 算法长效跟踪检测到的目标，建立时序轨迹。</p>
                
                <p className="text-gray-700 font-medium mb-1">处理流程</p>
                <div className="flex flex-col gap-1 text-xs text-green-700/80 bg-green-50/50 p-2 rounded-lg border border-green-100">
                  <span>1. 接收 YOLOv 检测结果</span>
                  <span>2. 关联历史行为轨迹</span>
                  <span>3. 更新跟踪信息</span>
                  <span>4. 输出人一天的活动热力图与动线</span>
                </div>
              </div>
            </div>

            {/* 事故检测模块 */}
            <div className="bg-gray-50 p-5 rounded-xl border border-green-100/50 flex flex-col gap-3 relative hover:shadow-md transition-shadow">
              <div className="absolute top-0 right-0 p-3 text-green-200">
                <ShieldAlert size={40} className="opacity-20" />
              </div>
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center text-red-600 shrink-0">
                  <ShieldAlert size={16} />
                </div>
                <p className="font-bold text-gray-800">事故检测模块</p>
              </div>
              <div className="text-sm">
                <p className="text-gray-700 font-medium mb-1">功能定位</p>
                <p className="text-gray-500 text-xs mb-3">检测视频中的突发危机状况（如老人跌倒、晕倒、家中着火等）。</p>
                
                <p className="text-gray-700 font-medium mb-1">处理流程</p>
                <div className="flex flex-col gap-1 text-xs text-red-700/80 bg-red-50/50 p-2 rounded-lg border border-red-100">
                  <span>1. 使用专门的事故检测与姿态模型</span>
                  <span>2. 分析连续视频帧与关键点突变</span>
                  <span>3. 识别事故场景并触发高优报警</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 感知层 */}
        <div className="bg-white rounded-2xl p-6 border border-orange-100 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 left-0 w-2 h-full bg-orange-500"></div>
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-orange-50 rounded-lg text-orange-600">
              <Layers size={24} />
            </div>
            <h3 className="text-lg font-bold text-gray-800">1. 感知层 (Perception Layer)</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-orange-100 flex items-center justify-center text-orange-600 shrink-0">
                <Camera size={24} />
              </div>
              <div>
                <p className="font-medium text-gray-800">视觉传感器 (摄像头)</p>
                <p className="text-sm text-gray-500">采集环境与人体图像序列，非穿戴无感知</p>
              </div>
            </div>
            <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-orange-100 flex items-center justify-center text-orange-600 shrink-0">
                <Mic size={24} />
              </div>
              <div>
                <p className="font-medium text-gray-800">听觉传感器 (麦克风)</p>
                <p className="text-sm text-gray-500">采集老人语音指令与环境异常声音</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
