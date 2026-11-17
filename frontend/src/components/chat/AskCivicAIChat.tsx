import { useState, useRef, useEffect } from 'react';
import {
  X,
  Send,
  Sparkles,
  Bot,
  User,
  ArrowRight,
  MessageCircle,
} from 'lucide-react';
import api from '../../services/api';

interface Message {
  sender: 'ai' | 'user';
  text: string;
  link?: string;
  timestamp: string;
}

export default function AskCivicAIChat() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    {
      sender: 'ai',
      text: "Hello! I'm your CivicAI assistant. How can I help you today?",
      timestamp: 'Just now',
    },
  ]);
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isOpen]);

  const handleQuickQuestion = (question: string) => {
    setInput(question);
    setTimeout(() => {
      respondToQuestion(question);
    }, 100);
  };

  const respondToQuestion = (userText: string) => {
    setMessages((prev) => [
      ...prev,
      { sender: 'user', text: userText, timestamp: 'Now' },
    ]);
    setInput('');
    setIsTyping(true);

    setTimeout(async () => {
      let reply = '';
      let link: string | undefined = undefined;

      const trackingMatch = userText.match(/CVC-\d{4}-\d+/i);
      if (trackingMatch) {
        const trackingId = trackingMatch[0].toUpperCase();
        try {
          const { data } = await api.get(`/complaints/track/${trackingId}`);
          reply = `Ticket ${trackingId} is currently "${data.status.toUpperCase()}". It was filed under ${data.category.replace('_', ' ')} in ${data.ward?.name || 'Dehradun'}. Priority: ${data.priority.toUpperCase()}.`;
          link = `/track/${trackingId}`;
        } catch {
          reply = `I checked the registry for ${trackingId}, but could not find an active record. Please verify the tracking number or file a new grievance.`;
        }
      } else if (
        userText.toLowerCase().includes('how do i report') ||
        userText.toLowerCase().includes('report a problem') ||
        userText.toLowerCase().includes('file')
      ) {
        reply =
          'Reporting takes just 30 seconds: 1) Snap or upload a photo, 2) Pin the location (ward is auto-detected), and 3) AI triages category and department instantly. Click below to begin!';
        link = '/report';
      } else if (
        userText.toLowerCase().includes('track') ||
        userText.toLowerCase().includes('status')
      ) {
        reply =
          'You can track any grievance in real time using your tracking ID (e.g. CVC-2026-100001). You can view the delivery-style timeline and officer updates.';
        link = '/track';
      } else if (
        userText.toLowerCase().includes('which issues') ||
        userText.toLowerCase().includes('what issues') ||
        userText.toLowerCase().includes('category')
      ) {
        reply =
          'You can report road potholes, overflowing garbage dumps, broken street lights, drinking water pipeline leaks, blocked sewage drains, stray animal hazards, and road obstructions.';
        link = '/report';
      } else if (
        userText.toLowerCase().includes('prioritization') ||
        userText.toLowerCase().includes('ai work') ||
        userText.toLowerCase().includes('how does ai')
      ) {
        reply =
          'CivicAI uses a multilingual NLP model (English, Hindi, Hinglish) and visual feature analysis to calculate priority scores (0-100) based on safety hazards, traffic arterial importance, and spatial repeat clusters.';
        link = '/transparency';
      } else {
        reply =
          'I am here to assist with Dehradun civic infrastructure issues. You can ask about pothole repairs, garbage collection, water leaks, or paste any tracking ID to see live progress.';
      }

      setMessages((prev) => [
        ...prev,
        { sender: 'ai', text: reply, link, timestamp: 'Now' },
      ]);
      setIsTyping(false);
    }, 600);
  };

  const handleSend = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!input.trim()) return;
    respondToQuestion(input.trim());
  };

  return (
    <>
      {/* Floating Toggle Button matching Reference Image: "Need Help?" pill + dark circle with message bubble */}
      <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="flex items-center gap-2 group transition-transform hover:scale-105 active:scale-95"
          title="CivicAI Assistant"
        >
          <span className="bg-[#0A192F] text-white text-xs font-bold px-3.5 py-1.5 rounded-full shadow-lg border border-navy-400/40">
            Need Help?
          </span>
          <div className="w-12 h-12 rounded-full bg-[#0A192F] text-white flex items-center justify-center shadow-xl border border-navy-400/50 hover:bg-[#1E293B] transition-colors">
            <MessageCircle className="w-6 h-6 text-white" />
          </div>
        </button>
      </div>

      {/* Slide-Up Chat Window */}
      {isOpen && (
        <div className="fixed bottom-22 right-4 sm:right-6 z-50 w-[92vw] sm:w-[380px] max-h-[580px] h-[520px] bg-white dark:bg-navy-400 rounded-3xl border border-gray-200/80 dark:border-navy-300 shadow-2xl flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-6 duration-200 font-sans">
          {/* Header */}
          <div className="bg-[#0A192F] px-4 py-3.5 flex items-center justify-between text-white border-b border-navy-400">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-teal-500/20 text-teal-300 flex items-center justify-center border border-teal-500/30">
                <Bot className="w-5 h-5 text-teal-300" />
              </div>
              <div>
                <div className="font-heading font-bold text-sm leading-tight flex items-center gap-1.5">
                  CivicAI Assistant <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                </div>
                <div className="text-[10px] text-gray-300 font-mono">
                  Smart Municipal Support • 24/7 Live
                </div>
              </div>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="p-1 rounded-lg text-gray-300 hover:text-white hover:bg-white/10 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Suggested Quick Questions */}
          <div className="bg-gray-50/80 dark:bg-navy-300/40 p-2.5 border-b border-gray-100 dark:border-navy-300 flex items-center gap-1.5 overflow-x-auto text-[11px] whitespace-nowrap scrollbar-none">
            {[
              'How do I report a problem?',
              'How can I track my complaint?',
              'Which issues can I report?',
              'How does AI prioritization work?',
            ].map((q, idx) => (
              <button
                key={idx}
                onClick={() => handleQuickQuestion(q)}
                className="px-2.5 py-1 rounded-full bg-white dark:bg-navy-400 border border-gray-200/80 dark:border-navy-200 hover:border-teal-500 text-gray-700 dark:text-gray-200 font-medium transition shadow-2xs hover:text-teal-600"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Message List */}
          <div className="flex-1 p-4 overflow-y-auto space-y-3 text-xs bg-gradient-to-b from-gray-50/30 to-white dark:from-navy dark:to-navy-400">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex gap-2 ${
                  m.sender === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                {m.sender === 'ai' && (
                  <div className="w-7 h-7 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center flex-shrink-0 mt-0.5 border border-teal-100">
                    <Sparkles className="w-3.5 h-3.5" />
                  </div>
                )}

                <div
                  className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 leading-relaxed shadow-xs ${
                    m.sender === 'user'
                      ? 'bg-[#0A192F] text-white rounded-br-xs font-medium'
                      : 'bg-white dark:bg-navy-300 text-gray-800 dark:text-white border border-gray-100 dark:border-navy-200 rounded-bl-xs'
                  }`}
                >
                  <p>{m.text}</p>
                  {m.link && (
                    <div className="mt-2 pt-2 border-t border-gray-100 dark:border-white/10">
                      <a
                        href={m.link}
                        className="inline-flex items-center gap-1 font-bold text-teal-600 dark:text-teal-400 hover:underline"
                      >
                        Open Action <ArrowRight className="w-3 h-3" />
                      </a>
                    </div>
                  )}
                </div>

                {m.sender === 'user' && (
                  <div className="w-7 h-7 rounded-xl bg-[#0A192F] text-white flex items-center justify-center flex-shrink-0 mt-0.5">
                    <User className="w-3.5 h-3.5" />
                  </div>
                )}
              </div>
            ))}

            {isTyping && (
              <div className="flex gap-2 items-center text-gray-400 text-xs italic">
                <div className="w-7 h-7 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center border border-teal-100">
                  <Sparkles className="w-3.5 h-3.5 animate-spin" />
                </div>
                <span>CivicAI is typing...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={handleSend}
            className="p-3 bg-white dark:bg-navy-400 border-t border-gray-200/80 dark:border-navy-300 flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a question or enter tracking ID..."
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-gray-100/80 dark:bg-navy-300 text-navy dark:text-white text-xs outline-none focus:ring-2 focus:ring-teal-500 border border-transparent focus:bg-white"
            />
            <button
              type="submit"
              disabled={!input.trim()}
              className="p-2.5 rounded-xl bg-[#0A192F] hover:bg-[#1E293B] disabled:opacity-40 text-white transition shadow-sm"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
