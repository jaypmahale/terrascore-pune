import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronDown,
  ChevronUp,
  Database,
  MessageSquare,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { terrascoreApi } from '../../services/apiClient';
import type {
  RagSourcePropertyCard,
  RagStatusResponse,
} from '../../types/terrascore';
import { DataBadge } from '../ui/DataBadge';

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  status?: string;
  retrievalMode?: string;
  analyticalNotes?: string[];
  sources?: RagSourcePropertyCard[];
}

interface TerrascoreChatbotProps {
  selectedLocalityId: string;
  selectedLocalityName: string;
}

const STARTER_PROMPTS = [
  {
    category: 'Factual',
    question: 'What is the fair price and water risk of Godrej Boulevard?',
  },
  {
    category: 'Compare',
    question:
      'Compare Kharadi and Hinjewadi for a homebuyer. Which has better schools and lower water risk?',
  },
  {
    category: 'Strategy',
    question:
      'Find me 3 properties in Hadapsar that are underpriced by at least 10% and are not in a water crisis zone.',
  },
  {
    category: 'Hazard',
    question: 'Which ward has the worst groundwater depletion rate?',
  },
];

export const TerrascoreChatbot: React.FC<TerrascoreChatbotProps> = ({
  selectedLocalityId,
  selectedLocalityName,
}) => {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [ragStatus, setRagStatus] = useState<RagStatusResponse | null>(null);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [fastMode, setFastMode] = useState(true);
  const [expandedSources, setExpandedSources] = useState<Record<string, boolean>>({});
  const [messages, setMessages] = useState<ChatTurn[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Ask anything about Pune’s 2,400 properties—fair valuations, builder risk, groundwater scarcity, AQI, or ward-level comparisons. Answers are grounded directly in retrieved dataset records.',
    },
  ]);

  const scrollEndRef = useRef<HTMLDivElement>(null);

  const refreshStatus = async () => {
    setCheckingStatus(true);
    const status = await terrascoreApi.fetchRagStatus();
    setRagStatus(status);
    setCheckingStatus(false);
  };

  useEffect(() => {
    if (!open) return;
    refreshStatus();
  }, [open]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending, open]);

  const sendQuestion = async (rawQuestion: string) => {
    const q = rawQuestion.trim();
    if (!q || sending) return;

    const userMsg: ChatTurn = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: q,
    };

    const historyPayload = messages
      .filter((m) => m.id !== 'welcome')
      .slice(-4)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    const res = await terrascoreApi.askRagChat(
      q,
      historyPayload,
      selectedLocalityId,
      fastMode
    );

    const assistantMsg: ChatTurn = {
      id: `a-${Date.now()}`,
      role: 'assistant',
      content: res.answer,
      status: res.status,
      retrievalMode: res.retrievalMode,
      analyticalNotes: res.analyticalNotes,
      sources: res.sources,
    };

    setMessages((prev) => [...prev, assistantMsg]);
    setSending(false);
  };

  const toggleSources = (msgId: string) => {
    setExpandedSources((prev) => ({ ...prev, [msgId]: !prev[msgId] }));
  };

  return (
    <div className="fixed bottom-5 right-5 z-50 no-print">
      {/* Launcher Button */}
      {!open && (
        <motion.button
          type="button"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          onClick={() => setOpen(true)}
          aria-label="Open TERRASCORE RAG Intelligence Assistant"
          className="group flex items-center gap-3 bg-deep-ink hover:bg-forest-green text-white px-4 py-3 chamfer-tr shadow-panel border border-white/10 transition-all duration-200 hover:-translate-y-[2px]"
        >
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-periwinkle opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-periwinkle" />
          </span>
          <div className="text-left">
            <span className="block font-mono text-[9px] uppercase tracking-[0.16em] text-pale-sage">
              RAG ANALYST · 2,400 PROPERTIES
            </span>
            <span className="block text-xs font-bold tracking-wide">
              Ask TERRASCORE AI
            </span>
          </div>
          <MessageSquare className="w-4 h-4 text-periwinkle group-hover:text-white transition-colors" />
        </motion.button>
      )}

      {/* Expandable Editorial Chat Drawer */}
      <AnimatePresence>
        {open && (
          <motion.section
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            aria-label="TERRASCORE RAG Chatbot"
            className="w-[calc(100vw-2.5rem)] sm:w-[440px] md:w-[480px] h-[600px] max-h-[82vh] bg-[#FAFAF7] border border-deep-ink/20 shadow-panel flex flex-col chamfer-tr overflow-hidden"
          >
            {/* Header */}
            <div className="px-4 py-3.5 bg-deep-ink text-white flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-periwinkle" />
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-pale-sage">
                    HYBRID RAG · {selectedLocalityName.toUpperCase()}
                  </span>
                </div>
                <h3 className="font-condensed-heading text-lg tracking-tight mt-0.5">
                  TERRASCORE PROPERTY ANALYST
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Minimize RAG chatbot"
                className="p-1.5 text-white/70 hover:text-white border border-white/15 hover:border-white/35 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Live Retrieval & Ollama Telemetry Strip */}
            <div className="px-4 py-2 bg-[#E9ECF7] border-b border-periwinkle/25 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
              <span className="inline-flex items-center gap-1.5 text-periwinkle-deep font-semibold">
                <Database className="w-3 h-3" />
                {checkingStatus ? (
                  'Checking RAG backend...'
                ) : ragStatus ? (
                  ragStatus.chromaReady ? (
                    `ChromaDB (${ragStatus.chromaCount}) · nomic-embed`
                  ) : (
                    `TF-IDF Hybrid (${ragStatus.documentsIndexed} docs)`
                  )
                ) : (
                  <button
                    type="button"
                    onClick={refreshStatus}
                    className="underline hover:text-deep-ink"
                  >
                    Backend unreachable · Retry
                  </button>
                )}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setFastMode((f) => !f)}
                  title="Toggle between Instant (<0.1s) verified retrieval and Llama 3.2 CPU prose"
                  className={`px-2 py-0.5 text-[10px] font-mono font-bold uppercase border transition-colors ${
                    fastMode
                      ? 'bg-periwinkle text-white border-periwinkle'
                      : 'bg-[#FAFAF7] text-deep-ink border-hairline hover:border-periwinkle'
                  }`}
                >
                  {fastMode ? '⚡ Instant' : 'Llama 3.2'}
                </button>
                <DataBadge
                  status={ragStatus?.ollamaRunning ? 'LIVE_API' : 'DEMO_DATASET'}
                  label={ragStatus?.ollamaRunning ? 'OLLAMA READY' : 'OLLAMA OFFLINE'}
                />
              </div>
            </div>

            {/* Starter Prompts Bar */}
            <div className="px-3.5 py-2.5 bg-soft-white border-b border-hairline flex gap-1.5 overflow-x-auto">
              {STARTER_PROMPTS.map((item) => (
                <button
                  key={item.category}
                  type="button"
                  onClick={() => sendQuestion(item.question)}
                  className="shrink-0 px-2.5 py-1 bg-[#FAFAF7] border border-periwinkle/35 hover:border-periwinkle hover:bg-periwinkle/10 text-left transition-colors rounded-[2px]"
                  title={item.question}
                >
                  <span className="block font-mono text-[9px] uppercase text-periwinkle-deep font-bold">
                    {item.category}
                  </span>
                  <span className="block text-[10px] text-deep-ink/80 max-w-[140px] truncate">
                    {item.question}
                  </span>
                </button>
              ))}
            </div>

            {/* Message Feed */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-soft-white/55">
              {messages.map((msg) => {
                const isUser = msg.role === 'user';
                const hasSources = Boolean(msg.sources && msg.sources.length > 0);
                const sourcesOpen = expandedSources[msg.id] ?? false;

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[92%] px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line border ${
                        isUser
                          ? 'bg-forest-green text-white border-forest-green'
                          : 'bg-[#FAFAF7] text-deep-ink border-hairline shadow-sm'
                      }`}
                    >
                      {msg.content}

                      {/* Grounded Analytical Notes (shown in LLM mode to inspect raw slices) */}
                      {!isUser &&
                        msg.status !== 'RAG_INSTANT_VERIFIED' &&
                        msg.analyticalNotes &&
                        msg.analyticalNotes.length > 0 && (
                        <div className="mt-2.5 pt-2 border-t border-hairline space-y-1 text-[11px] text-periwinkle-deep bg-periwinkle/5 p-2">
                          <span className="block font-mono text-[9px] uppercase tracking-[0.12em] font-bold">
                            Verified Dataset Slices
                          </span>
                          {msg.analyticalNotes.map((note, idx) => (
                            <div key={idx} className="leading-snug">
                              • {note}
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Grounded Retrieved Property Cards */}
                      {!isUser && hasSources && (
                        <div className="mt-2.5 pt-2 border-t border-hairline">
                          <button
                            type="button"
                            onClick={() => toggleSources(msg.id)}
                            className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-forest-green hover:underline"
                          >
                            <span>
                              Retrieved Properties ({msg.sources!.length})
                              {msg.retrievalMode ? ` · ${msg.retrievalMode}` : ''}
                            </span>
                            {sourcesOpen ? (
                              <ChevronUp className="w-3 h-3" />
                            ) : (
                              <ChevronDown className="w-3 h-3" />
                            )}
                          </button>

                          {sourcesOpen && (
                            <div className="mt-2 space-y-1.5">
                              {msg.sources!.map((src, sIdx) => (
                                <div
                                  key={`${src.name_property}-${sIdx}`}
                                  className="p-2 bg-soft-white border border-hairline text-[10px]"
                                >
                                  <div className="flex items-center justify-between gap-2 font-bold text-deep-ink">
                                    <span className="truncate">{src.name_property}</span>
                                    <span
                                      className={`font-mono shrink-0 ${
                                        src.percent_diff > 5
                                          ? 'text-muted-coral'
                                          : 'text-forest-green'
                                      }`}
                                    >
                                      {src.percent_diff > 0 ? `+${src.percent_diff}%` : `${src.percent_diff}%`}
                                    </span>
                                  </div>
                                  <div className="text-deep-ink/60 truncate">
                                    {src.location} · {src.ward}
                                  </div>
                                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 font-mono text-deep-ink/80">
                                    <span>Ask: ₹{src.price_lakhs}L</span>
                                    <span>Fair: ₹{src.predicted_fair_price}L</span>
                                    <span
                                      className={
                                        src.is_water_crisis_zone
                                          ? 'text-muted-coral font-semibold'
                                          : 'text-periwinkle-deep'
                                      }
                                    >
                                      Water: {src.water_scarcity_index}/100
                                    </span>
                                    <span>AQI: {src.avg_aqi}</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {sending && (
                <div className="flex items-start">
                  <div className="px-3.5 py-2.5 bg-[#FAFAF7] border border-periwinkle/35 text-xs font-mono text-periwinkle-deep animate-pulse">
                    {fastMode
                      ? 'Querying 2,400 records...'
                      : 'Retrieving 2,400 records & querying Llama 3.2 (10–30s on CPU)...'}
                  </div>
                </div>
              )}

              <div ref={scrollEndRef} />
            </div>

            {/* Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendQuestion(input);
              }}
              className="p-3 bg-[#FAFAF7] border-t border-hairline flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setOpen(false);
                }}
                placeholder="Ask about price gaps, water crisis, wards..."
                className="flex-1 px-3 py-2 text-xs bg-soft-white border border-hairline focus:border-periwinkle focus:outline-none rounded-[2px]"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                aria-label="Send RAG query"
                className="px-3.5 py-2 bg-forest-green hover:bg-[#2A5640] disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors rounded-[2px]"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
};
