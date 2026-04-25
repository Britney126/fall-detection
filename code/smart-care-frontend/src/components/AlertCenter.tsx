import React from 'react';
import { LogEvent } from '../App';
import { AlertCircle, CheckCircle2, Clock, Info, Mic, Search, Filter } from 'lucide-react';

interface AlertCenterProps {
  events: LogEvent[];
}

export default function AlertCenter({ events }: AlertCenterProps) {
  const getIcon = (type: LogEvent['type'], status: LogEvent['status']) => {
    if (status === 'alert') return <AlertCircle size={18} className="text-red-500" />;
    if (status === 'pending') return <Clock size={18} className="text-yellow-500" />;
    if (type === 'voice') return <Mic size={18} className="text-blue-500" />;
    if (type === 'system') return <Info size={18} className="text-gray-500" />;
    return <CheckCircle2 size={18} className="text-green-500" />;
  };

  const getStatusBadge = (status: LogEvent['status']) => {
    switch (status) {
      case 'alert':
        return <span className="px-2.5 py-1 rounded-full bg-red-100 text-red-700 text-xs font-medium border border-red-200">紧急报警</span>;
      case 'pending':
        return <span className="px-2.5 py-1 rounded-full bg-yellow-100 text-yellow-700 text-xs font-medium border border-yellow-200">处理中</span>;
      case 'resolved':
        return <span className="px-2.5 py-1 rounded-full bg-green-100 text-green-700 text-xs font-medium border border-green-200">已解决/记录</span>;
    }
  };

  const getTypeLabel = (type: LogEvent['type']) => {
    switch (type) {
      case 'fall': return '跌倒检测';
      case 'inactivity': return '行为异常';
      case 'voice': return '语音交互';
      case 'system': return '系统消息';
      default: return '其他';
    }
  };

  return (
    <div className="max-w-6xl mx-auto w-full h-full flex flex-col">
      <div className="mb-6 flex justify-between items-end">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">预警中心</h2>
          <p className="text-gray-500 mt-1">查看所有历史警报与系统事件记录</p>
        </div>
        <div className="flex gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
            <input 
              type="text" 
              placeholder="搜索事件..." 
              className="pl-10 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 w-64"
            />
          </div>
          <button className="flex items-center gap-2 px-4 py-2 border border-gray-200 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50">
            <Filter size={18} />
            筛选
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 flex-1 overflow-hidden flex flex-col">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">时间</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">事件类型</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">描述</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">状态</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">推送记录</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {events.map((event) => (
                <tr key={event.id} className="hover:bg-gray-50/50 transition-colors">
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 font-mono">
                    {event.time}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      {getIcon(event.type, event.status)}
                      <span className="text-sm font-medium text-gray-900">{getTypeLabel(event.type)}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-700 max-w-md truncate">
                    {event.description}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    {getStatusBadge(event.status)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {event.status === 'alert' ? (
                      <span className="text-blue-600 font-medium">已推送短信/微信</span>
                    ) : (
                      <span className="text-gray-400">-</span>
                    )}
                  </td>
                </tr>
              ))}
              {events.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-gray-500">
                    暂无数据
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
