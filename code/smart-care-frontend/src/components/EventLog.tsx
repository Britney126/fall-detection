import React from 'react';
import { LogEvent } from '../App';
import { AlertCircle, CheckCircle2, Clock, Info, Mic } from 'lucide-react';

interface EventLogProps {
  events: LogEvent[];
}

export default function EventLog({ events }: EventLogProps) {
  const getIcon = (type: LogEvent['type'], status: LogEvent['status']) => {
    if (status === 'alert') return <AlertCircle size={16} className="text-red-500" />;
    if (status === 'pending') return <Clock size={16} className="text-yellow-500" />;
    if (type === 'voice') return <Mic size={16} className="text-blue-500" />;
    if (type === 'system') return <Info size={16} className="text-gray-500" />;
    return <CheckCircle2 size={16} className="text-green-500" />;
  };

  const getBgColor = (type: LogEvent['type'], status: LogEvent['status']) => {
    if (status === 'alert') return 'bg-red-50 border-red-100';
    if (status === 'pending') return 'bg-yellow-50 border-yellow-100';
    if (type === 'voice') return 'bg-blue-50 border-blue-100';
    return 'bg-white border-gray-100';
  };

  return (
    <div className="space-y-3">
      {events.map((event) => (
        <div 
          key={event.id} 
          className={`p-3 rounded-xl border flex gap-3 items-start transition-all ${getBgColor(event.type, event.status)}`}
        >
          <div className="mt-0.5 shrink-0">
            {getIcon(event.type, event.status)}
          </div>
          <div className="flex-1 min-w-0">
            <p className={`text-sm font-medium ${event.status === 'alert' ? 'text-red-800' : 'text-gray-800'}`}>
              {event.description}
            </p>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-xs text-gray-500 font-mono">{event.time}</span>
              <span className="text-xs text-gray-400">•</span>
              <span className={`text-xs px-1.5 py-0.5 rounded-md ${
                event.status === 'alert' ? 'bg-red-100 text-red-700' :
                event.status === 'pending' ? 'bg-yellow-100 text-yellow-700' :
                'bg-gray-100 text-gray-600'
              }`}>
                {event.status === 'alert' ? '紧急' :
                 event.status === 'pending' ? '处理中' : '已记录'}
              </span>
            </div>
          </div>
        </div>
      ))}
      
      {events.length === 0 && (
        <div className="text-center text-gray-400 py-8 text-sm">
          暂无事件记录
        </div>
      )}
    </div>
  );
}
