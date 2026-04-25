import React, { useState, useEffect, useRef } from 'react';
import { Activity, AlertTriangle, Camera, FileText, Home, Settings, ShieldAlert, User, Volume2, Mic, Smartphone, Bell, Layers, MessageCircle } from 'lucide-react';
import LiveCamera from './components/LiveCamera';
import EventLog from './components/EventLog';
import HealthReport from './components/HealthReport';
import Architecture from './components/Architecture';
import FamilyApp from './components/FamilyApp';
import AlertCenter from './components/AlertCenter';
import SceneRules from './components/SceneRules';
import OfflineAnalysis from './components/OfflineAnalysis';

export type SystemStatus = 'normal' | 'warning' | 'danger';
export type CameraMode = 'real' | 'virtual_living_room' | 'virtual_kitchen' | 'virtual_door' | 'virtual_bedroom';

export interface LogEvent {
  id: string;
  time: string;
  type: 'fall' | 'inactivity' | 'voice' | 'system';
  description: string;
  status: 'resolved' | 'pending' | 'alert';
}

type Tab = 'dashboard' | 'family' | 'alerts' | 'report' | 'rules' | 'architecture' | 'offline';

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');
  const [systemStatus, setSystemStatus] = useState<SystemStatus>('normal');
  const [cameraMode, setCameraMode] = useState<CameraMode>('real');
  const [events, setEvents] = useState<LogEvent[]>([
    { id: '1', time: new Date(Date.now() - 3600000 * 4).toLocaleTimeString(), type: 'system', description: '系统启动，开始监控', status: 'resolved' },
    { id: '2', time: new Date(Date.now() - 3600000 * 3).toLocaleTimeString(), type: 'system', description: '检测到老人在客厅活动', status: 'resolved' },
    { id: '3', time: new Date(Date.now() - 3600000 * 2).toLocaleTimeString(), type: 'system', description: '老人在沙发休息', status: 'resolved' },
  ]);
  const [voiceTranscript, setVoiceTranscript] = useState<string>('');
  const [aiResponse, setAiResponse] = useState<string>('');
  const [isListening, setIsListening] = useState(false);
  const [pushNotification, setPushNotification] = useState<{ visible: boolean, message: string, type: 'wechat' | 'sms' } | null>(null);

  const addEvent = (event: Omit<LogEvent, 'id' | 'time'>) => {
    const newEvent: LogEvent = {
      ...event,
      id: Math.random().toString(36).substr(2, 9),
      time: new Date().toLocaleTimeString(),
    };
    setEvents(prev => [newEvent, ...prev]);
  };

  const showPushNotification = (message: string, type: 'wechat' | 'sms') => {
    setPushNotification({ visible: true, message, type });
    setTimeout(() => {
      setPushNotification(null);
    }, 6000);
  };

  const handleSimulateFall = () => {
    setSystemStatus('warning');
    addEvent({ type: 'fall', description: '检测到疑似跌倒', status: 'pending' });
    speak('检测到异常，奶奶您还好吗？需要我联系您的家人吗？');
    
    // Simulate waiting for response
    setTimeout(() => {
      startListening();
    }, 4000);

    // 模拟8秒后老人未回应或确认危险，触发微信/短信推送
    setTimeout(() => {
      showPushNotification('紧急报警：检测到张奶奶发生跌倒，请立即查看监控或拨打电话！', 'wechat');
      addEvent({ type: 'system', description: '已自动向家属发送微信紧急推送', status: 'alert' });
      setSystemStatus('danger');
    }, 8000);
  };

  const handleSimulateRuleEvent = (type: string, description: string, prompt: string) => {
    addEvent({ type: type as any, description, status: 'pending' });
    speak(prompt);
    
    setTimeout(() => {
      startListening();
    }, 4000);

    // 模拟高危场景触发推送
    if (description.includes('未关火') || description.includes('陌生人') || description.includes('宠物持续狂吠') || description.includes('起夜')) {
      setTimeout(() => {
        showPushNotification(`安全提醒：${description}，请关注老人状态。`, 'wechat');
        addEvent({ type: 'system', description: '已向家属发送微信提醒推送', status: 'resolved' });
      }, 6000);
    }
  };

  const speak = (text: string) => {
    setAiResponse(text);
    if ('speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'zh-CN';
      window.speechSynthesis.speak(utterance);
    }
  };

  const startListening = () => {
    const win = window as any;
    if (!win.webkitSpeechRecognition && !win.SpeechRecognition) {
      addEvent({ type: 'system', description: '浏览器不支持语音识别', status: 'resolved' });
      return;
    }

    const SpeechRecognition = win.SpeechRecognition || win.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.lang = 'zh-CN';
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => {
      setIsListening(true);
      setVoiceTranscript('正在倾听...');
    };

    recognition.onresult = async (event: any) => {
      const transcript = event.results[0][0].transcript;
      setVoiceTranscript(transcript);
      addEvent({ type: 'voice', description: `老人语音: "${transcript}"`, status: 'resolved' });
      
      await handleVoiceIntent(transcript);
    };

    recognition.onerror = (event: any) => {
      setIsListening(false);
      setVoiceTranscript('语音识别失败');
      // If no response after fall, escalate
      if (systemStatus === 'warning') {
        escalateToDanger();
      }
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognition.start();
  };

  const escalateToDanger = () => {
    setSystemStatus('danger');
    addEvent({ type: 'fall', description: '无应答，已确认为紧急事件，正在联系家属', status: 'alert' });
    speak('正在为您联系紧急联系人，请保持冷静。');
  };

  const handleVoiceIntent = async (transcript: string) => {
    try {
      // 本地逻辑处理语音意图
      const safeKeywords = ['没事', '不用', '自己能起来', '还好', '不要紧', '没关系', '不需要'];
      const dangerKeywords = ['救命', '好痛', '快叫', '哎哟', '不行', '疼', '难受', '救命啊', ' help', 'help me'];
      
      let intent = 'DANGER';
      
      // 检查是否包含安全关键词
      for (const keyword of safeKeywords) {
        if (transcript.includes(keyword)) {
          intent = 'SAFE';
          break;
        }
      }
      
      // 检查是否包含危险关键词
      for (const keyword of dangerKeywords) {
        if (transcript.includes(keyword)) {
          intent = 'DANGER';
          break;
        }
      }
      
      if (intent === 'SAFE') {
        setSystemStatus('normal');
        addEvent({ type: 'system', description: '老人确认安全，解除警报', status: 'resolved' });
        speak('好的，如果您有任何不舒服，随时叫我。');
      } else {
        escalateToDanger();
      }
    } catch (error) {
      console.error('Error handling voice intent:', error);
      // Fallback to danger if API fails during a warning
      if (systemStatus === 'warning') {
        escalateToDanger();
      }
    }
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 h-full">
            {/* Left Column: Camera & Voice */}
            <div className="lg:col-span-2 flex flex-col gap-8">
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden flex flex-col">
                <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                  <h3 className="font-medium flex items-center gap-2">
                    <Camera size={18} className="text-gray-500" />
                    空间监控
                    <select 
                      className="ml-2 px-2 py-0.5 text-xs font-semibold bg-gray-100 text-gray-700 rounded-md border border-gray-200 outline-none cursor-pointer hover:bg-gray-200 transition-colors"
                      value={cameraMode}
                      onChange={(e) => setCameraMode(e.target.value as CameraMode)}
                    >
                      <option value="real">🟢 连接真实物理摄像头</option>
                      <option value="virtual_living_room">📺 虚拟场景：客厅</option>
                      <option value="virtual_kitchen">🍳 虚拟场景：厨房</option>
                      <option value="virtual_door">🚪 虚拟场景：大门</option>
                      <option value="virtual_bedroom">🛏️ 虚拟场景：卧室</option>
                    </select>
                  </h3>
                  <div className="flex gap-2 flex-wrap items-center">
                    <select 
                      className="px-3 py-1 text-xs font-medium bg-purple-50 text-purple-700 rounded-md hover:bg-purple-100 transition-colors border border-purple-200 outline-none cursor-pointer"
                      onChange={(e) => {
                        if (e.target.value) {
                          const [type, desc, prompt] = e.target.value.split('|');
                          handleSimulateRuleEvent(type, desc, prompt);
                          e.target.value = ""; // reset after selection
                        }
                      }}
                    >
                      <option value="">+ 触发生活场景</option>
                      <option value="system|检测到厨房灶台未关火且无人|奶奶，厨房的火好像还开着，您是不是忘记关了？">忘关火检测</option>
                      <option value="system|检测到大门长时间未关|奶奶，大门好像没关好，为了安全起见，请去检查一下门锁哦。">大门未关</option>
                      <option value="system|记录到今夜第4次起夜|奶奶，您今晚起夜比较频繁，是不是哪里不舒服？明天需要我提醒家属带您去看看医生吗？">频繁起夜</option>
                      <option value="system|检测到超时未服降压药|奶奶，现在是上午九点，您今天好像还没有吃降压药，请记得按时服药哦。">忘记吃药</option>
                      <option value="system|检测到陌生人进入客厅|奶奶，家里来客人了吗？系统没有识别到这位访客，需要我帮您联系家人确认一下吗？">陌生人闯入</option>
                    </select>
                    <div className="w-px h-4 bg-gray-300 mx-1"></div>
                    <button 
                      onClick={handleSimulateFall}
                      className="px-3 py-1 text-xs font-medium bg-red-50 text-red-600 rounded-md hover:bg-red-100 transition-colors border border-red-200"
                    >
                      模拟跌倒事件
                    </button>
                    <button 
                      onClick={() => {
                        setSystemStatus('warning');
                        addEvent({ type: 'inactivity', description: '检测到长时间未活动', status: 'pending' });
                        speak('奶奶，您在沙发上坐了很久了，身体有不舒服吗？');
                        setTimeout(() => {
                          startListening();
                        }, 4000);
                      }}
                      className="px-3 py-1 text-xs font-medium bg-yellow-50 text-yellow-600 rounded-md hover:bg-yellow-100 transition-colors border border-yellow-200"
                    >
                      模拟长时间静止
                    </button>
                    <button 
                      onClick={() => {
                        setSystemStatus('normal');
                        addEvent({ type: 'system', description: '系统已重置', status: 'resolved' });
                        setVoiceTranscript('');
                        setAiResponse('');
                      }}
                      className="px-3 py-1 text-xs font-medium bg-gray-100 text-gray-600 rounded-md hover:bg-gray-200 transition-colors"
                    >
                      重置状态
                    </button>
                  </div>
                </div>
                <div className="relative bg-black aspect-video flex-1">
                  <LiveCamera status={systemStatus} mode={cameraMode} />
                </div>
              </div>

              {/* Voice Interaction Panel */}
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 flex-1">
                <h3 className="font-medium flex items-center gap-2 mb-4">
                  <Volume2 size={18} className="text-gray-500" />
                  AI 语音交互
                </h3>
                
                <div className="space-y-4">
                  {aiResponse && (
                    <div className="flex gap-3">
                      <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center shrink-0">
                        <ShieldAlert size={16} className="text-blue-600" />
                      </div>
                      <div className="bg-blue-50 rounded-2xl rounded-tl-none px-4 py-3 text-sm text-blue-900">
                        {aiResponse}
                      </div>
                    </div>
                  )}
                  
                  {(voiceTranscript || isListening) && (
                    <div className="flex gap-3 flex-row-reverse">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${isListening ? 'bg-red-100 animate-pulse' : 'bg-gray-200'}`}>
                        <Mic size={16} className={isListening ? 'text-red-600' : 'text-gray-600'} />
                      </div>
                      <div className="bg-gray-100 rounded-2xl rounded-tr-none px-4 py-3 text-sm text-gray-800">
                        {voiceTranscript}
                      </div>
                    </div>
                  )}
                  
                  {!aiResponse && !voiceTranscript && !isListening && (
                    <div className="text-center text-gray-400 text-sm py-8">
                      等待交互...
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Right Column: Event Log */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 flex flex-col h-full overflow-hidden">
              <div className="p-4 border-b border-gray-100 bg-gray-50/50">
                <h3 className="font-medium flex items-center gap-2">
                  <AlertTriangle size={18} className="text-gray-500" />
                  实时事件日志
                </h3>
              </div>
              <div className="flex-1 overflow-auto p-4">
                <EventLog events={events} />
              </div>
            </div>
          </div>
        );
      case 'family':
        return <FamilyApp status={systemStatus} events={events} />;
      case 'alerts':
        return <AlertCenter events={events} />;
      case 'report':
        return <HealthReport events={events} />;
      case 'rules':
        return <SceneRules onSimulateEvent={handleSimulateRuleEvent} />;
      case 'architecture':
        return <Architecture />;
      case 'offline':
        return <OfflineAnalysis />;
      default:
        return null;
    }
  };

  const getTabTitle = () => {
    switch (activeTab) {
      case 'dashboard': return '实时监控中心';
      case 'family': return '家属端小程序模拟';
      case 'alerts': return '预警中心';
      case 'report': return '健康与安全报告';
      case 'rules': return '场景安全规则';
      case 'architecture': return '系统架构图';
      case 'offline': return '离线样本分析 (YOLO/DeepSORT)';
    }
  };

  return (
    <div className="flex h-screen bg-[#f5f5f5] font-sans text-gray-900 overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r border-gray-200 flex flex-col shrink-0">
        <div className="p-6 flex items-center gap-3 border-b border-gray-100">
          <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-sm">
            <ShieldAlert size={24} />
          </div>
          <div>
            <h1 className="font-bold text-lg leading-tight">银龄智护</h1>
            <p className="text-xs text-gray-500">多模态AI监护系统</p>
          </div>
        </div>
        
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2 mt-2 px-4">核心功能</div>
          <button 
            onClick={() => setActiveTab('dashboard')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${activeTab === 'dashboard' ? 'bg-blue-50 text-blue-700 font-medium' : 'text-gray-600 hover:bg-gray-50'}`}
          >
            <Home size={20} />
            实时监控
          </button>
          <button 
            onClick={() => setActiveTab('offline')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${activeTab === 'offline' ? 'bg-blue-50 text-blue-700 font-medium' : 'text-gray-600 hover:bg-gray-50'}`}
          >
            <Camera size={20} />
            离线样本分析
          </button>
          <button 
            onClick={() => setActiveTab('alerts')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${activeTab === 'alerts' ? 'bg-blue-50 text-blue-700 font-medium' : 'text-gray-600 hover:bg-gray-50'}`}
          >
            <Bell size={20} />
            预警中心
          </button>
          <button 
            onClick={() => setActiveTab('report')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${activeTab === 'report' ? 'bg-blue-50 text-blue-700 font-medium' : 'text-gray-600 hover:bg-gray-50'}`}
          >
            <FileText size={20} />
            健康报告
          </button>
          
          <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2 mt-6 px-4">应用与配置</div>
          <button 
            onClick={() => setActiveTab('family')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${activeTab === 'family' ? 'bg-blue-50 text-blue-700 font-medium' : 'text-gray-600 hover:bg-gray-50'}`}
          >
            <Smartphone size={20} />
            家属端模拟
          </button>
          <button 
            onClick={() => setActiveTab('rules')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${activeTab === 'rules' ? 'bg-blue-50 text-blue-700 font-medium' : 'text-gray-600 hover:bg-gray-50'}`}
          >
            <Settings size={20} />
            场景规则
          </button>

          <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2 mt-6 px-4">关于系统</div>
          <button 
            onClick={() => setActiveTab('architecture')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${activeTab === 'architecture' ? 'bg-blue-50 text-blue-700 font-medium' : 'text-gray-600 hover:bg-gray-50'}`}
          >
            <Layers size={20} />
            系统架构
          </button>
        </nav>
        
        <div className="p-4 border-t border-gray-100">
          <div className="flex items-center gap-3 px-4 py-2">
            <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center">
              <User size={16} className="text-gray-600" />
            </div>
            <div className="text-sm">
              <p className="font-medium">张奶奶</p>
              <p className="text-xs text-gray-500">ID: 882910</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-full overflow-hidden relative">
        {/* Danger Overlay */}
        {systemStatus === 'danger' && (
          <div className="absolute inset-0 bg-red-500/10 border-4 border-red-500 z-50 pointer-events-none animate-pulse" />
        )}
        
        {/* Header */}
        <header className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-8 shrink-0">
          <h2 className="text-xl font-semibold">
            {getTabTitle()}
          </h2>
          
          <div className="flex items-center gap-4">
            <div className={`px-4 py-1.5 rounded-full text-sm font-medium flex items-center gap-2 transition-colors ${
              systemStatus === 'normal' ? 'bg-green-100 text-green-700' :
              systemStatus === 'warning' ? 'bg-yellow-100 text-yellow-700' :
              'bg-red-100 text-red-700 animate-pulse'
            }`}>
              <Activity size={16} />
              {systemStatus === 'normal' ? '状态正常' :
               systemStatus === 'warning' ? '异常确认中' : '紧急报警中'}
            </div>
          </div>
        </header>

        {/* Content Area */}
        <div className="flex-1 overflow-auto p-8">
          {renderContent()}
        </div>

        {/* Push Notification Toast */}
        {pushNotification && pushNotification.visible && (
          <div className="absolute top-20 right-8 bg-white rounded-xl shadow-2xl border border-gray-100 p-4 z-50 animate-in slide-in-from-right-8 fade-in duration-300 flex items-start gap-4 max-w-sm">
            <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${pushNotification.type === 'wechat' ? 'bg-green-100 text-green-600' : 'bg-blue-100 text-blue-600'}`}>
              {pushNotification.type === 'wechat' ? <MessageCircle size={20} /> : <Smartphone size={20} />}
            </div>
            <div>
              <h4 className="font-bold text-gray-900 text-sm">
                {pushNotification.type === 'wechat' ? '微信推送成功' : '短信发送成功'}
              </h4>
              <p className="text-gray-600 text-xs mt-1 leading-relaxed">
                已向家属发送："{pushNotification.message}"
              </p>
              <p className="text-gray-400 text-[10px] mt-2">刚刚</p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
