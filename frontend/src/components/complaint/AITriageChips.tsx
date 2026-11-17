import { motion } from 'framer-motion';
import {
  Sparkles,
  Building2,
  AlertTriangle,
  Zap,
  Check,
  HelpCircle,
} from 'lucide-react';

export interface AITriageResult {
  category: string;
  confidence: number;
  department_name: string;
  department_slug: string;
  priority: string;
  priority_score: number;
  priority_reasons: string[];
  needs_human_review: boolean;
  latency_ms: number;
  urgency_score?: number;
}

interface AITriageChipsProps {
  triage: AITriageResult | null;
  selectedCategory: string;
  onCategorySelect?: (cat: string) => void;
  onPrioritySelect?: (pri: string) => void;
}

export default function AITriageChips({
  triage,
  selectedCategory,
  onCategorySelect,
}: AITriageChipsProps) {
  if (!triage) return null;

  const confidencePct = Math.round(triage.confidence * 100);
  const isHighConfidence = triage.confidence >= 0.7;
  const isMediumConfidence = triage.confidence >= 0.5 && triage.confidence < 0.7;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
      className="p-4 rounded-2xl bg-gradient-to-r from-saffron/10 via-teal/5 to-transparent border border-saffron/20 dark:border-saffron/30 space-y-3"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-saffron flex items-center justify-center text-white">
            <Sparkles className="w-3.5 h-3.5" />
          </div>
          <span className="font-heading font-bold text-xs uppercase tracking-wider text-navy dark:text-white">
            AI Real-Time Triage
          </span>
          <span className="text-[11px] font-mono text-gray-500 flex items-center gap-1">
            <Zap className="w-3 h-3 text-saffron" />
            {triage.latency_ms}ms CPU
          </span>
        </div>

        {/* AI Confidence Badge */}
        <div
          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
            isHighConfidence
              ? 'bg-teal/15 text-teal border border-teal/30'
              : isMediumConfidence
              ? 'bg-saffron/15 text-saffron border border-saffron/30'
              : 'bg-coral/15 text-coral border border-coral/30'
          }`}
        >
          {confidencePct}% Confidence
        </div>
      </div>

      {/* Suggested Animated Chips */}
      <div className="flex flex-wrap gap-2">
        {/* Category Chip */}
        <button
          type="button"
          onClick={() => onCategorySelect && onCategorySelect(triage.category)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition border ${
            selectedCategory === triage.category
              ? 'bg-navy dark:bg-white text-white dark:text-navy border-transparent shadow-sm'
              : 'bg-white dark:bg-navy-400 text-gray-700 dark:text-gray-200 border-gray-200 hover:border-saffron'
          }`}
        >
          <span>Category:</span>
          <span className="capitalize">{triage.category.replace(/_/g, ' ')}</span>
          {selectedCategory === triage.category && <Check className="w-3 h-3 text-saffron" />}
        </button>

        {/* Department Routing Chip */}
        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-navy-400 border border-gray-200 dark:border-navy-300 text-xs font-medium text-navy dark:text-gray-200">
          <Building2 className="w-3.5 h-3.5 text-teal" />
          <span>{triage.department_name}</span>
        </div>

        {/* Priority Chip */}
        <div
          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold uppercase tracking-wider ${
            triage.priority === 'critical'
              ? 'bg-coral/15 text-coral border border-coral/20'
              : triage.priority === 'high'
              ? 'bg-orange-500/15 text-orange-600 border border-orange-500/20'
              : 'bg-saffron/15 text-saffron border border-saffron/20'
          }`}
        >
          <span>Priority: {triage.priority}</span>
        </div>

        {/* Human Review Warning Chip */}
        {triage.needs_human_review && (
          <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-300 text-[11px] font-semibold">
            <AlertTriangle className="w-3 h-3 text-amber-600" />
            <span>Queued for Officer Review (Confidence &lt; 50%)</span>
          </div>
        )}
      </div>

      {/* Top Explainable Reasons */}
      {triage.priority_reasons && triage.priority_reasons.length > 0 && (
        <div className="pt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-gray-500 dark:text-gray-400">
          <span className="font-semibold text-gray-400 flex items-center gap-1">
            <HelpCircle className="w-3 h-3" /> Reasons:
          </span>
          {triage.priority_reasons.map((r, i) => (
            <span
              key={i}
              className="px-2 py-0.5 rounded-md bg-white/80 dark:bg-navy-400/80 border border-gray-100 dark:border-navy-300 text-navy-300 dark:text-gray-300 font-medium"
            >
              {r}
            </span>
          ))}
        </div>
      )}
    </motion.div>
  );
}
