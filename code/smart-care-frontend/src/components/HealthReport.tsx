import React, { useState, useEffect } from 'react';
import { LogEvent } from '../App';
import { GoogleGenAI } from '@google/genai';
import { FileText, Loader2, RefreshCw } from 'lucide-react';

interface HealthReportProps {
  events: LogEvent[];
}

export default function HealthReport({ events }: HealthReportProps) {
  const [report, setReport] = useState<string>('');
  const [loading, setLoading] = useState(false);

  const generateReport = async () => {
    setLoading(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      
      const eventSummary = events.map(e => `[${e.time}] ${e.type}: ${e.description} (${e.status})`).join('\n');
      
      const prompt = `
        你是一个专业的居家养老健康顾问。请根据以下老人今天的监控系统事件日志，生成一份简明扼要的"每日安全与健康报告"。
        
        事件日志：
        ${eventSummary || '今日暂无特殊事件记录。'}
        
        报告要求：
        1. 语气温馨、专业，面向家属。
        2. 包含：今日概况、异常事件分析（如果有跌倒或警报必须重点说明）、作息规律推测、健康建议。
        3. 使用Markdown格式排版，不要太长。
      `;
      
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
      });
      
      setReport(response.text || '无法生成报告。');
    } catch (error) {
      console.error('Error generating report:', error);
      setReport('生成报告时出错，请检查网络或API Key设置。');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!report && events.length > 0) {
      generateReport();
    }
  }, []);

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 h-full flex flex-col overflow-hidden max-w-4xl mx-auto w-full">
      <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
        <h3 className="font-medium flex items-center gap-2 text-lg">
          <FileText size={20} className="text-blue-600" />
          AI 健康与安全日报
        </h3>
        <button 
          onClick={generateReport}
          disabled={loading}
          className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50"
        >
          {loading ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
          重新生成
        </button>
      </div>
      
      <div className="flex-1 overflow-auto p-8 bg-gray-50/30">
        {loading ? (
          <div className="h-full flex flex-col items-center justify-center text-gray-400 gap-4">
            <Loader2 size={32} className="animate-spin text-blue-500" />
            <p>大模型正在分析数据并生成报告...</p>
          </div>
        ) : report ? (
          <div className="prose prose-blue max-w-none">
            {/* Simple markdown rendering for demo purposes */}
            {report.split('\n').map((line, i) => {
              if (line.startsWith('### ')) return <h3 key={i} className="text-lg font-bold mt-6 mb-2 text-gray-800">{line.replace('### ', '')}</h3>;
              if (line.startsWith('## ')) return <h2 key={i} className="text-xl font-bold mt-8 mb-4 text-gray-900 border-b pb-2">{line.replace('## ', '')}</h2>;
              if (line.startsWith('# ')) return <h1 key={i} className="text-2xl font-bold mt-8 mb-4 text-gray-900">{line.replace('# ', '')}</h1>;
              if (line.startsWith('- ')) return <li key={i} className="ml-4 mb-1 text-gray-700">{line.replace('- ', '')}</li>;
              if (line.startsWith('**') && line.endsWith('**')) return <p key={i} className="font-bold text-gray-800 mt-4">{line.replace(/\*\*/g, '')}</p>;
              if (line.trim() === '') return <br key={i} />;
              
              // Handle bold text within lines
              const parts = line.split(/(\*\*.*?\*\*)/g);
              return (
                <p key={i} className="text-gray-700 mb-2 leading-relaxed">
                  {parts.map((part, j) => {
                    if (part.startsWith('**') && part.endsWith('**')) {
                      return <strong key={j} className="font-semibold text-gray-900">{part.replace(/\*\*/g, '')}</strong>;
                    }
                    return part;
                  })}
                </p>
              );
            })}
          </div>
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-gray-400 gap-4">
            <FileText size={48} className="text-gray-300" />
            <p>点击右上角按钮生成今日报告</p>
          </div>
        )}
      </div>
    </div>
  );
}
