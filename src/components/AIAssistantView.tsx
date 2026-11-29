import React, { useState, useEffect, useRef } from 'react';
import {
  Bot,
  Send,
  Sparkles,
  Trash2,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  Users,
  GraduationCap,
  FileSpreadsheet,
  AlertCircle,
  HelpCircle,
  Phone,
  Maximize2,
  Minimize2,
  X,
  ArrowLeft,
  Check,
  Info,
} from 'lucide-react';
import { api } from '../services/api';
import {
  isCompanyKnowledgeQuery,
  getCompanyKnowledgeResponse,
  OFFICIAL_KNOWLEDGE_PROFILE,
} from '../knowledge/companyKnowledge';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  model?: string;
}

const INITIAL_WELCOME_MESSAGE: ChatMessage = {
  id: 'welcome_msg_01',
  role: 'assistant',
  content:
    'Welcome to D.A ROYAL XPRESS AI Business Assistant. I can help you understand your business records, receipts, payments, customers, service orders and financial reports. How can I assist you today?',
  timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  model: 'D.A ROYAL XPRESS Core AI',
};

const SUGGESTED_QUESTIONS = [
  {
    icon: Phone,
    label: 'Official Contact & Location',
    prompt: 'What are the official contact numbers, email, location, and official website for D.A ROYAL XPRESS?',
  },
  {
    icon: TrendingUp,
    label: 'Segregated Currency Totals',
    prompt: 'Provide a breakdown of total invoiced, paid, and outstanding balances by currency.',
  },
  {
    icon: Users,
    label: 'Outstanding Customer Balances',
    prompt: 'Which customers have outstanding balances and what are their debt amounts?',
  },
  {
    icon: GraduationCap,
    label: 'Masterclass Course Catalogue',
    prompt: 'List the available levels for AI Mobile Apps Masterclass and Master AI Tools & Platforms.',
  },
  {
    icon: FileSpreadsheet,
    label: 'Recent Service Orders',
    prompt: 'Summarize the most recent service orders and their current payment status.',
  },
];

interface AIAssistantViewProps {
  isModal?: boolean;
  onClose?: () => void;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
  onBackToDashboard?: () => void;
}

export const AIAssistantView: React.FC<AIAssistantViewProps> = ({
  isModal = false,
  onClose,
  isExpanded = false,
  onToggleExpand,
  onBackToDashboard,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    if (typeof window !== 'undefined') {
      const saved = sessionStorage.getItem('darx_ai_chat_history');
      if (saved) {
        try {
          return JSON.parse(saved);
        } catch (e) {
          // ignore
        }
      }
    }
    return [INITIAL_WELCOME_MESSAGE];
  });

  const [inputPrompt, setInputPrompt] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isConfirmingClear, setIsConfirmingClear] = useState(false);
  const [clearSuccessToast, setClearSuccessToast] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom of chat
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('darx_ai_chat_history', JSON.stringify(messages));
    }
  }, [messages, isLoading]);

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputPrompt).trim();
    if (!text || isLoading) return;

    setErrorMessage(null);
    setInputPrompt('');

    const userMsg: ChatMessage = {
      id: `msg_u_${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const newHistory = [...messages, userMsg];
    setMessages(newHistory);

    // =========================================================================
    // STEP 1: Check Standalone Company Knowledge Base
    // Ordinary company questions (contacts, location, website, motto, courses)
    // are answered immediately without requiring access to the financial analytics server!
    // =========================================================================
    if (isCompanyKnowledgeQuery(text)) {
      const knowledgeResponse = getCompanyKnowledgeResponse(text);
      if (knowledgeResponse) {
        const assistantKnowledgeMsg: ChatMessage = {
          id: `msg_a_${Date.now()}`,
          role: 'assistant',
          content: knowledgeResponse,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          model: 'Company Knowledge Profile',
        };
        setMessages((prev) => [...prev, assistantKnowledgeMsg]);
        return;
      }
    }

    // =========================================================================
    // STEP 2: Query Live Business Data (Balances, Orders, Receipts, Ledgers)
    // =========================================================================
    setIsLoading(true);

    try {
      const historyPayload = newHistory.slice(-8).map((m) => ({
        role: m.role === 'user' ? ('user' as const) : ('model' as const),
        text: m.content,
      }));

      const res = await api.sendAIChat({
        message: text,
        history: historyPayload,
      });

      const assistantMsg: ChatMessage = {
        id: `msg_a_${Date.now()}`,
        role: 'assistant',
        content: res.reply || 'No response generated.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        model: res.model || 'gemini-3.8-flash',
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err: any) {
      console.warn('Live financial analytics query issue:', err);

      // Check if this was a fallback-eligible company question
      const fallbackKnowledge = getCompanyKnowledgeResponse(text);
      if (fallbackKnowledge) {
        const assistantFallbackMsg: ChatMessage = {
          id: `msg_a_kb_${Date.now()}`,
          role: 'assistant',
          content: fallbackKnowledge,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          model: 'Company Knowledge Base',
        };
        setMessages((prev) => [...prev, assistantFallbackMsg]);
      } else {
        // True live financial record query when analytics server is unreachable
        const financialOfflineMsg: ChatMessage = {
          id: `msg_a_fin_${Date.now()}`,
          role: 'assistant',
          content: `Live financial analytics are temporarily offline. Your existing stored receipts and transactions remain securely preserved. You can view recorded transactions directly in the **Transactions & Orders** workstation or try again shortly.`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          model: 'DARX Business Safeguard',
        };
        setMessages((prev) => [...prev, financialOfflineMsg]);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleExecuteClear = () => {
    const reset = [INITIAL_WELCOME_MESSAGE];
    setMessages(reset);
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem('darx_ai_chat_history');
    }
    setErrorMessage(null);
    setIsConfirmingClear(false);
    setClearSuccessToast(true);
    setTimeout(() => setClearSuccessToast(false), 2500);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <div
      className={`flex flex-col bg-slate-900 border border-slate-800 text-slate-100 ${
        isModal
          ? 'h-full w-full'
          : 'rounded-2xl shadow-xl min-h-[640px] max-h-[820px] overflow-hidden'
      }`}
    >
      {/* Sticky Header with high-contrast controls */}
      <div className="sticky top-0 z-20 px-4 sm:px-5 py-3.5 bg-gradient-to-r from-slate-900 via-slate-850 to-slate-900 border-b border-slate-800 flex items-center justify-between shrink-0 shadow-sm">
        <div className="flex items-center gap-3 min-w-0">
          {onBackToDashboard && !isModal && (
            <button
              onClick={onBackToDashboard}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
              title="Back to Dashboard"
              aria-label="Back to Dashboard"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}

          <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center shadow-inner shrink-0">
            <Bot className="w-5 h-5 text-amber-400" />
          </div>

          <div className="min-w-0">
            <h2 className="font-bold text-sm sm:text-base text-slate-100 flex items-center gap-2 truncate">
              <span className="truncate">D.A ROYAL XPRESS AI ASSISTANT</span>
              <span className="hidden sm:inline-flex items-center gap-1 text-[10px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded-full font-mono shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                ACTIVE
              </span>
            </h2>
            <p className="text-[11px] text-slate-400 flex items-center gap-1.5 truncate mt-0.5">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="truncate">Dual Knowledge Base & Read-Only Intelligence</span>
            </p>
          </div>
        </div>

        {/* Right header actions: Clear Chat, Maximize/Minimize, Close */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => setIsConfirmingClear(true)}
            title="Clear Chat Conversation"
            aria-label="Clear Chat Conversation"
            className="p-2 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-lg transition-colors text-xs flex items-center gap-1 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span className="hidden md:inline">Clear Chat</span>
          </button>

          {onToggleExpand && (
            <button
              onClick={onToggleExpand}
              className="p-2 text-slate-400 hover:text-amber-300 hover:bg-slate-800 rounded-lg transition-colors"
              title={isExpanded ? 'Restore Normal Window' : 'Expand Full Screen'}
              aria-label={isExpanded ? 'Restore Normal Window' : 'Expand Full Screen'}
            >
              {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          )}

          {onClose && (
            <button
              onClick={onClose}
              className="p-2 text-slate-300 hover:text-white bg-slate-800 hover:bg-rose-950/80 hover:border-rose-500/40 border border-slate-700 rounded-lg transition-all cursor-pointer ml-1"
              title="Close Assistant Window"
              aria-label="Close Assistant Window"
            >
              <X className="w-4 h-4 text-slate-200" />
            </button>
          )}
        </div>
      </div>

      {/* In-UI Confirmation Bar for Clear Chat (Replaces blocked window.confirm) */}
      {isConfirmingClear && (
        <div className="bg-rose-950/90 border-b border-rose-800/80 px-4 py-2.5 flex items-center justify-between text-xs text-rose-200 animate-in slide-in-from-top-2 duration-200">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>Clear conversation history? Stored receipts and records are untouched.</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsConfirmingClear(false)}
              className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              onClick={handleExecuteClear}
              className="px-2.5 py-1 rounded bg-rose-700 hover:bg-rose-600 text-white font-bold text-xs"
            >
              Clear Now
            </button>
          </div>
        </div>
      )}

      {/* Clear Success Toast */}
      {clearSuccessToast && (
        <div className="bg-emerald-950/80 border-b border-emerald-800/80 px-4 py-2 flex items-center gap-2 text-xs text-emerald-200 animate-in slide-in-from-top-1 duration-200">
          <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>Conversation cleared. Welcome message reset.</span>
        </div>
      )}

      {/* Knowledge Source Indicator Banner */}
      <div className="bg-slate-850/80 px-4 py-1.5 text-[11px] text-slate-400 border-b border-slate-800 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-1.5">
          <Info className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="hidden sm:inline">
            Official Company Knowledge Base is active offline. Financial queries query the authenticated database.
          </span>
          <span className="sm:hidden">
            Company Knowledge Base + Live Records
          </span>
        </div>
        <span className="text-[10px] font-mono text-amber-400/80">Accra – Abeka, Ghana</span>
      </div>

      {/* Messages Scroll Area */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${
              msg.role === 'user' ? 'items-end' : 'items-start'
            } animate-in fade-in duration-200`}
          >
            <div
              className={`max-w-[90%] sm:max-w-[82%] rounded-2xl px-4 py-3 text-xs sm:text-sm leading-relaxed shadow-md ${
                msg.role === 'user'
                  ? 'bg-amber-600 text-slate-950 font-medium rounded-tr-none'
                  : 'bg-slate-800/90 text-slate-200 border border-slate-700/60 rounded-tl-none'
              }`}
            >
              {msg.role === 'assistant' && (
                <div className="flex items-center justify-between pb-1.5 mb-2 border-b border-slate-700/50 text-[11px]">
                  <span className="font-semibold text-amber-400 flex items-center gap-1">
                    <Sparkles className="w-3 h-3" />
                    D.A ROYAL XPRESS AI
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">{msg.model || 'Core AI'}</span>
                </div>
              )}

              <div className="whitespace-pre-wrap space-y-1.5">
                {msg.content.split('\n\n').map((paragraph, pIdx) => (
                  <p key={pIdx}>
                    {paragraph.split('\n').map((line, lIdx) => {
                      if (line.startsWith('- ') || line.startsWith('* ') || line.startsWith('• ')) {
                        return (
                          <span key={lIdx} className="block pl-3 relative before:content-['•'] before:absolute before:left-0 before:text-amber-400">
                            {line.substring(2)}
                          </span>
                        );
                      }
                      return (
                        <span key={lIdx} className="block">
                          {line}
                        </span>
                      );
                    })}
                  </p>
                ))}
              </div>
            </div>

            <span className="text-[10px] text-slate-500 mt-1 px-1">
              {msg.timestamp}
            </span>
          </div>
        ))}

        {isLoading && (
          <div className="flex items-start gap-2">
            <div className="bg-slate-800/90 border border-slate-700/60 rounded-2xl rounded-tl-none px-4 py-3 text-xs sm:text-sm text-slate-300 flex items-center gap-3">
              <RefreshCw className="w-4 h-4 text-amber-400 animate-spin" />
              <span>Analyzing records & querying database...</span>
            </div>
          </div>
        )}

        {errorMessage && (
          <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Suggested Questions Pills */}
      <div className="px-4 py-2.5 bg-slate-900 border-t border-slate-800 shrink-0">
        <p className="text-[11px] text-slate-400 mb-1.5 flex items-center gap-1 font-medium">
          <HelpCircle className="w-3 h-3 text-amber-400" />
          <span>Quick Analysis Suggestions:</span>
        </p>
        <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs no-scrollbar">
          {SUGGESTED_QUESTIONS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <button
                key={idx}
                onClick={() => handleSendMessage(item.prompt)}
                disabled={isLoading}
                className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-750 border border-slate-700 hover:border-amber-500/40 text-slate-300 hover:text-amber-300 transition-colors disabled:opacity-50 cursor-pointer text-xs"
              >
                <Icon className="w-3.5 h-3.5 text-amber-400" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Input Form */}
      <div className="p-3.5 sm:p-4 bg-slate-850 border-t border-slate-800 shrink-0">
        <div className="flex items-center gap-2">
          <textarea
            value={inputPrompt}
            onChange={(e) => setInputPrompt(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask for contact details, location, website, courses, receipts, financial balances..."
            rows={2}
            disabled={isLoading}
            className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2 text-xs sm:text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition-all resize-none"
          />
          <button
            onClick={() => handleSendMessage()}
            disabled={isLoading || !inputPrompt.trim()}
            className="h-full px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-600 text-slate-950 font-bold transition-all shadow-md flex items-center justify-center cursor-pointer shrink-0"
            title="Send Message"
            aria-label="Send Message"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
        <div className="flex items-center justify-between text-[10px] text-slate-500 mt-2 px-1">
          <span>Enter to send · Shift+Enter for newline</span>
          <span>D.A ROYAL XPRESS AI Business Assistant</span>
        </div>
      </div>
    </div>
  );
};
