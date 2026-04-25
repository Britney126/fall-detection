import React, { useState } from 'react';
import { Flame, DoorOpen, Moon, Shield, Settings2, UserX, Pill, Smile, Dog } from 'lucide-react';

interface SceneRulesProps {
  onSimulateEvent: (type: string, description: string, prompt: string) => void;
}

export default function SceneRules({ onSimulateEvent }: SceneRulesProps) {
  const [rules, setRules] = useState({
    stove: true,
    door: true,
    night: true,
    stranger: true,
    medication: true,
    emotion: false,
    pet: false,
  });

  return (
    <div className="max-w-4xl mx-auto w-full space-y-8">
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-gray-900">场景安全规则配置</h2>
        <p className="text-gray-500 mt-1">基于大模型推理的复杂场景安全提醒</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* 厨房忘关火 */}
        <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm">
          <div className="flex justify-between items-start mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-orange-100 flex items-center justify-center text-orange-600">
                <Flame size={20} />
              </div>
              <div>
                <h3 className="font-bold text-gray-900">厨房忘关火检测</h3>
                <p className="text-xs text-gray-500">检测老人离开厨房但灶台仍有明火</p>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input type="checkbox" className="sr-only peer" checked={rules.stove} onChange={() => setRules(r => ({...r, stove: !r.stove}))} />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
            </label>
          </div>
          <div className="bg-gray-50 p-4 rounded-xl text-sm text-gray-600 mb-4 border border-gray-100">
            <strong>大模型推理规则：</strong> 如果视觉检测到灶台有火，且超过10分钟未检测到厨房有人，判定为高风险，触发语音提醒。
          </div>
          <button 
            disabled={!rules.stove}
            onClick={() => onSimulateEvent('system', '检测到厨房灶台未关火且无人', '奶奶，厨房的火好像还开着，您是不是忘记关了？')}
            className="w-full py-2.5 bg-orange-50 text-orange-600 font-medium rounded-xl hover:bg-orange-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            模拟触发：忘关火
          </button>
        </div>

        {/* 大门未关 */}
        <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm">
          <div className="flex justify-between items-start mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600">
                <DoorOpen size={20} />
              </div>
              <div>
                <h3 className="font-bold text-gray-900">大门长时间未关</h3>
                <p className="text-xs text-gray-500">防走失与防盗安全提醒</p>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input type="checkbox" className="sr-only peer" checked={rules.door} onChange={() => setRules(r => ({...r, door: !r.door}))} />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
            </label>
          </div>
          <div className="bg-gray-50 p-4 rounded-xl text-sm text-gray-600 mb-4 border border-gray-100">
            <strong>大模型推理规则：</strong> 结合时间（如夜间）和大门状态，若大门敞开超过5分钟，主动提醒老人关门。
          </div>
          <button 
            disabled={!rules.door}
            onClick={() => onSimulateEvent('system', '检测到大门长时间未关', '奶奶，大门好像没关好，为了安全起见，请去检查一下门锁哦。')}
            className="w-full py-2.5 bg-blue-50 text-blue-600 font-medium rounded-xl hover:bg-blue-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            模拟触发：大门未关
          </button>
        </div>

        {/* 夜间频繁起夜 */}
        <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm">
          <div className="flex justify-between items-start mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600">
                <Moon size={20} />
              </div>
              <div>
                <h3 className="font-bold text-gray-900">夜间频繁起夜</h3>
                <p className="text-xs text-gray-500">睡眠质量与泌尿健康监测</p>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input type="checkbox" className="sr-only peer" checked={rules.night} onChange={() => setRules(r => ({...r, night: !r.night}))} />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
            </label>
          </div>
          <div className="bg-gray-50 p-4 rounded-xl text-sm text-gray-600 mb-4 border border-gray-100">
            <strong>大模型推理规则：</strong> 记录夜间（22:00-06:00）离开卧室的次数，若单夜超过3次，次日生成健康建议并通知家属。
          </div>
          <button 
            disabled={!rules.night}
            onClick={() => onSimulateEvent('system', '记录到今夜第4次起夜', '奶奶，您今晚起夜比较频繁，是不是哪里不舒服？明天需要我提醒家属带您去看看医生吗？')}
            className="w-full py-2.5 bg-indigo-50 text-indigo-600 font-medium rounded-xl hover:bg-indigo-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            模拟触发：频繁起夜
          </button>
        </div>

        {/* 陌生人闯入检测 */}
        <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm">
          <div className="flex justify-between items-start mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center text-red-600">
                <UserX size={20} />
              </div>
              <div>
                <h3 className="font-bold text-gray-900">陌生人闯入检测</h3>
                <p className="text-xs text-gray-500">人脸识别与防诈骗安全预警</p>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input type="checkbox" className="sr-only peer" checked={rules.stranger} onChange={() => setRules(r => ({...r, stranger: !r.stranger}))} />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
            </label>
          </div>
          <div className="bg-gray-50 p-4 rounded-xl text-sm text-gray-600 mb-4 border border-gray-100">
            <strong>大模型推理规则：</strong> 识别到未录入人脸库的陌生人进入屋内，且老人独自在家，系统将主动询问并向家属推送画面。
          </div>
          <button 
            disabled={!rules.stranger}
            onClick={() => onSimulateEvent('system', '检测到陌生人进入客厅', '奶奶，家里来客人了吗？系统没有识别到这位访客，需要我帮您联系家人确认一下吗？')}
            className="w-full py-2.5 bg-red-50 text-red-600 font-medium rounded-xl hover:bg-red-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            模拟触发：陌生人闯入
          </button>
        </div>

        {/* 用药提醒与监督 */}
        <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm">
          <div className="flex justify-between items-start mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-teal-100 flex items-center justify-center text-teal-600">
                <Pill size={20} />
              </div>
              <div>
                <h3 className="font-bold text-gray-900">用药提醒与监督</h3>
                <p className="text-xs text-gray-500">视觉识别吃药动作与定时提醒</p>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input type="checkbox" className="sr-only peer" checked={rules.medication} onChange={() => setRules(r => ({...r, medication: !r.medication}))} />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
            </label>
          </div>
          <div className="bg-gray-50 p-4 rounded-xl text-sm text-gray-600 mb-4 border border-gray-100">
            <strong>大模型推理规则：</strong> 到达服药时间后，若视觉未检测到“拿取药盒”或“喝水服药”动作，主动进行语音提醒。
          </div>
          <button 
            disabled={!rules.medication}
            onClick={() => onSimulateEvent('system', '检测到超时未服降压药', '奶奶，现在是上午九点，您今天好像还没有吃降压药，请记得按时服药哦。')}
            className="w-full py-2.5 bg-teal-50 text-teal-600 font-medium rounded-xl hover:bg-teal-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            模拟触发：漏服药物
          </button>
        </div>

        {/* 情绪与表情分析 */}
        <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm">
          <div className="flex justify-between items-start mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-pink-100 flex items-center justify-center text-pink-600">
                <Smile size={20} />
              </div>
              <div>
                <h3 className="font-bold text-gray-900">情绪与表情分析</h3>
                <p className="text-xs text-gray-500">心理健康与疼痛特征识别</p>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input type="checkbox" className="sr-only peer" checked={rules.emotion} onChange={() => setRules(r => ({...r, emotion: !r.emotion}))} />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
            </label>
          </div>
          <div className="bg-gray-50 p-4 rounded-xl text-sm text-gray-600 mb-4 border border-gray-100">
            <strong>大模型推理规则：</strong> 持续分析面部微表情，若检测到长时间皱眉、痛苦表情或低落情绪，主动播放舒缓音乐或通知家属关怀。
          </div>
          <button 
            disabled={!rules.emotion}
            onClick={() => onSimulateEvent('system', '检测到持续痛苦表情', '奶奶，我看您一直皱着眉头，是身体哪里感到疼痛吗？需要我帮您呼叫医生吗？')}
            className="w-full py-2.5 bg-pink-50 text-pink-600 font-medium rounded-xl hover:bg-pink-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            模拟触发：痛苦表情
          </button>
        </div>

        {/* 宠物异常行为 */}
        <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm">
          <div className="flex justify-between items-start mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center text-amber-600">
                <Dog size={20} />
              </div>
              <div>
                <h3 className="font-bold text-gray-900">宠物异常行为</h3>
                <p className="text-xs text-gray-500">辅助判断突发紧急状况</p>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input type="checkbox" className="sr-only peer" checked={rules.pet} onChange={() => setRules(r => ({...r, pet: !r.pet}))} />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
            </label>
          </div>
          <div className="bg-gray-50 p-4 rounded-xl text-sm text-gray-600 mb-4 border border-gray-100">
            <strong>大模型推理规则：</strong> 结合视觉与听觉，若检测到宠物狗持续狂吠或在老人身边焦躁徘徊，可能预示老人突发疾病，提升报警优先级。
          </div>
          <button 
            disabled={!rules.pet}
            onClick={() => onSimulateEvent('system', '检测到宠物持续狂吠异常', '系统检测到狗狗一直在叫，奶奶您还好吗？请回答我一下。')}
            className="w-full py-2.5 bg-amber-50 text-amber-600 font-medium rounded-xl hover:bg-amber-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            模拟触发：宠物狂吠
          </button>
        </div>

        {/* 核心安全规则 (不可关闭) */}
        <div className="bg-gray-50 rounded-2xl p-6 border border-gray-200 shadow-sm relative overflow-hidden md:col-span-2">
          <div className="absolute top-0 right-0 bg-gray-200 text-gray-500 text-[10px] px-2 py-1 rounded-bl-lg font-medium">系统内置</div>
          <div className="flex justify-between items-start mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center text-gray-600">
                <Shield size={20} />
              </div>
              <div>
                <h3 className="font-bold text-gray-900">跌倒与静止监测</h3>
                <p className="text-xs text-gray-500">核心生命安全保障</p>
              </div>
            </div>
            <Settings2 className="text-gray-400" size={20} />
          </div>
          <div className="bg-white p-4 rounded-xl text-sm text-gray-600 border border-gray-100">
            <strong>系统级规则：</strong> 跌倒检测与长时间无活动监测为系统底层核心功能，默认全局开启，不可在此处关闭。请在“实时监控”面板进行模拟测试。
          </div>
        </div>
      </div>
    </div>
  );
}
