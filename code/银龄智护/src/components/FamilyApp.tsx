import React from 'react';
import { LogEvent, SystemStatus } from '../App';
import { Phone, MessageCircle, Video, ShieldCheck, AlertTriangle, Activity, Bell } from 'lucide-react';

interface FamilyAppProps {
  status: SystemStatus;
  events: LogEvent[];
}

export default function FamilyApp({ status, events }: FamilyAppProps) {
  const recentEvents = events.slice(0, 5);

  return (
    <div className="h-full flex items-center justify-center bg-gray-100 p-4">
      {/* Mobile Phone Mockup */}
      <div className="w-[375px] h-[812px] bg-white rounded-[3rem] shadow-2xl border-[8px] border-gray-900 overflow-hidden relative flex flex-col">
        {/* Notch */}
        <div className="absolute top-0 inset-x-0 h-6 flex justify-center z-50">
          <div className="w-32 h-6 bg-gray-900 rounded-b-3xl"></div>
        </div>

        {/* Status Bar */}
        <div className="h-12 bg-blue-600 flex items-end justify-between px-6 pb-2 text-white text-xs font-medium">
          <span>9:41</span>
          <div className="flex gap-1.5 items-center">
            <div className="w-4 h-3 bg-white rounded-sm"></div>
            <div className="w-3 h-3 bg-white rounded-full"></div>
          </div>
        </div>

        {/* App Header */}
        <div className="bg-blue-600 px-6 pb-6 pt-2 text-white">
          <h1 className="text-xl font-bold mb-1">银龄智护</h1>
          <p className="text-blue-200 text-sm">家属端</p>
        </div>

        {/* Main Content */}
        <div className="flex-1 overflow-auto bg-gray-50 p-4 space-y-4">
          
          {/* Status Card */}
          <div className={`rounded-2xl p-5 text-white shadow-lg transition-colors ${
            status === 'normal' ? 'bg-gradient-to-br from-green-500 to-green-600' :
            status === 'warning' ? 'bg-gradient-to-br from-yellow-500 to-yellow-600' :
            'bg-gradient-to-br from-red-500 to-red-600 animate-pulse'
          }`}>
            <div className="flex justify-between items-start mb-4">
              <div>
                <p className="text-white/80 text-sm mb-1">当前监护对象</p>
                <h2 className="text-2xl font-bold">张奶奶</h2>
              </div>
              <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center">
                {status === 'normal' ? <ShieldCheck size={24} /> : 
                 status === 'warning' ? <Activity size={24} /> : 
                 <AlertTriangle size={24} />}
              </div>
            </div>
            
            <div className="bg-white/20 rounded-xl p-3 backdrop-blur-sm">
              <p className="text-sm font-medium">
                {status === 'normal' ? '状态良好，系统持续守护中' :
                 status === 'warning' ? '检测到异常，系统正在与老人确认...' :
                 '紧急情况！已触发报警，请立即联系！'}
              </p>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="grid grid-cols-3 gap-3">
            <button className="bg-white p-3 rounded-xl shadow-sm flex flex-col items-center gap-2 text-gray-700 active:bg-gray-50">
              <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center text-blue-600">
                <Video size={20} />
              </div>
              <span className="text-xs font-medium">视频看望</span>
            </button>
            <button className="bg-white p-3 rounded-xl shadow-sm flex flex-col items-center gap-2 text-gray-700 active:bg-gray-50">
              <div className="w-10 h-10 rounded-full bg-green-50 flex items-center justify-center text-green-600">
                <Phone size={20} />
              </div>
              <span className="text-xs font-medium">拨打电话</span>
            </button>
            <button className="bg-white p-3 rounded-xl shadow-sm flex flex-col items-center gap-2 text-gray-700 active:bg-gray-50">
              <div className="w-10 h-10 rounded-full bg-purple-50 flex items-center justify-center text-purple-600">
                <MessageCircle size={20} />
              </div>
              <span className="text-xs font-medium">语音留言</span>
            </button>
          </div>

          {/* Recent Events */}
          <div className="bg-white rounded-2xl shadow-sm p-4">
            <h3 className="font-bold text-gray-800 mb-4">最新动态</h3>
            <div className="space-y-4">
              {recentEvents.map((event, idx) => (
                <div key={event.id} className="flex gap-3 relative">
                  {idx !== recentEvents.length - 1 && (
                    <div className="absolute left-3.5 top-8 bottom-[-16px] w-0.5 bg-gray-100"></div>
                  )}
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 z-10 ${
                    event.status === 'alert' ? 'bg-red-100 text-red-600' :
                    event.status === 'pending' ? 'bg-yellow-100 text-yellow-600' :
                    'bg-blue-50 text-blue-500'
                  }`}>
                    <div className="w-2 h-2 rounded-full bg-current"></div>
                  </div>
                  <div>
                    <p className={`text-sm ${event.status === 'alert' ? 'text-red-600 font-medium' : 'text-gray-800'}`}>
                      {event.description}
                    </p>
                    <p className="text-xs text-gray-400 mt-0.5">{event.time}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Nav */}
        <div className="h-16 bg-white border-t border-gray-100 flex justify-around items-center px-6 pb-2">
          <div className="flex flex-col items-center text-blue-600">
            <ShieldCheck size={24} />
            <span className="text-[10px] mt-1 font-medium">守护</span>
          </div>
          <div className="flex flex-col items-center text-gray-400">
            <Activity size={24} />
            <span className="text-[10px] mt-1 font-medium">健康</span>
          </div>
          <div className="flex flex-col items-center text-gray-400">
            <Bell size={24} />
            <span className="text-[10px] mt-1 font-medium">消息</span>
          </div>
        </div>
      </div>
    </div>
  );
}
