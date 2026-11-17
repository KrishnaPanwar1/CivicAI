import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Search,
  CheckCircle2,
  ThumbsUp,
  ArrowLeft,
  Star,
  Check,
  RefreshCw,
  Sliders,
} from 'lucide-react';
import toast from 'react-hot-toast';
import BeforeAfterSlider from '../components/complaint/BeforeAfterSlider';
import api, { getMediaUrl } from '../services/api';

const STATUS_STEPS = [
  { key: 'submitted', label: 'Submitted' },
  { key: 'ai_triaged', label: 'AI Triaged' },
  { key: 'assigned', label: 'Assigned' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'resolved', label: 'Resolved' },
  { key: 'verified', label: 'Verified & Closed' },
];

export default function TrackPage() {
  const { trackingId: routeTrackingId } = useParams();
  const [searchInput, setSearchInput] = useState(routeTrackingId || '');
  const [isLoading, setIsLoading] = useState(false);
  const [complaint, setComplaint] = useState<any | null>(null);
  const [hasUpvoted, setHasUpvoted] = useState(false);
  const [starRating, setStarRating] = useState(5);
  const [citizenFeedbackText, setCitizenFeedbackText] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);

  const handleVerifyOrReopen = async (reopen: boolean) => {
    if (!complaint) return;
    setIsVerifying(true);
    try {
      const { data } = await api.post(`/complaints/${complaint.id}/verify`, {
        rating: starRating,
        feedback: citizenFeedbackText || undefined,
        reopen,
      });
      setComplaint(data);
      toast.success(reopen ? 'Complaint reopened.' : 'Thank you! Closure verified.');
    } catch {
      toast.error('Verification failed.');
    } finally {
      setIsVerifying(false);
    }
  };

  const fetchComplaint = async (id: string) => {
    if (!id.trim()) return;
    setIsLoading(true);
    try {
      const { data } = await api.get(`/complaints/track/${id.trim()}`);
      setComplaint(data);
    } catch {
      toast.error('No complaint found with this Tracking ID.');
      setComplaint(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (routeTrackingId) {
      fetchComplaint(routeTrackingId);
    }
  }, [routeTrackingId]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchComplaint(searchInput);
  };

  const handleUpvote = async () => {
    if (!complaint || hasUpvoted) return;
    try {
      const { data } = await api.post(`/complaints/${complaint.id}/upvote`, {
        session_id: `guest-${Date.now()}`,
      });
      setComplaint({ ...complaint, affected_count: data.affected_count });
      setHasUpvoted(true);
      toast.success('Added your "Me too" upvote to this complaint!');
    } catch {
      toast.error('Could not register upvote.');
    }
  };

  const currentStepIdx = complaint
    ? STATUS_STEPS.findIndex((s) => s.key === complaint.status)
    : 0;

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-navy py-8 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Navigation Header */}
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm text-navy-300 hover:text-navy dark:text-gray-400 dark:hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Home</span>
          </Link>
          <span className="font-heading font-bold text-lg text-navy dark:text-white">
            CivicAI Tracker
          </span>
          <Link
            to="/report"
            className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-saffron text-white"
          >
            New Report
          </Link>
        </div>

        {/* Tracking Search Bar */}
        <div className="civic-card p-4">
          <form onSubmit={handleSearch} className="flex gap-2">
            <div className="relative flex-1">
              <input
                type="text"
                placeholder="Enter Tracking ID (e.g. CVC-2026-4F7A2B)..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-200 dark:border-navy-300 bg-white dark:bg-navy-400 font-mono text-sm uppercase focus:ring-2 focus:ring-saffron outline-none"
              />
              <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            </div>
            <button
              type="submit"
              disabled={isLoading}
              className="px-6 py-3 rounded-xl bg-saffron hover:bg-saffron-500 text-white font-semibold text-sm transition"
            >
              {isLoading ? 'Searching...' : 'Track'}
            </button>
          </form>
        </div>

        {/* Complaint Details View */}
        {complaint && (
          <div className="space-y-6">
            {/* Header Status Card */}
            <div className="civic-card space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 dark:border-navy-300 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xl sm:text-2xl font-bold text-saffron tracking-wider">
                      {complaint.tracking_id}
                    </span>
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-semibold capitalize ${
                        complaint.status === 'resolved' || complaint.status === 'verified'
                          ? 'bg-teal/10 text-teal'
                          : complaint.is_sla_breached
                          ? 'bg-coral/10 text-coral'
                          : 'bg-saffron/10 text-saffron'
                      }`}
                    >
                      {complaint.status.replace('_', ' ')}
                    </span>
                  </div>
                  <h1 className="font-heading text-lg font-bold text-navy dark:text-white mt-1">
                    {complaint.title}
                  </h1>
                </div>

                {/* Me Too Upvote Button */}
                <button
                  type="button"
                  onClick={handleUpvote}
                  disabled={hasUpvoted}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition border ${
                    hasUpvoted
                      ? 'bg-teal/10 text-teal border-teal/20 cursor-default'
                      : 'bg-white dark:bg-navy-400 text-navy dark:text-white border-gray-200 hover:border-saffron hover:text-saffron shadow-sm'
                  }`}
                >
                  <ThumbsUp className="w-3.5 h-3.5" />
                  <span>
                    {hasUpvoted ? 'Upvoted' : 'Me too'} ({complaint.affected_count || 1})
                  </span>
                </button>
              </div>

              {/* Delivery-Style Status Timeline */}
              <div className="py-4">
                <span className="text-xs font-semibold uppercase tracking-wider text-gray-400 block mb-4">
                  Progress Tracker
                </span>
                <div className="relative flex justify-between">
                  {STATUS_STEPS.map((s, idx) => {
                    const isDone = currentStepIdx >= idx;
                    const isCurrent = currentStepIdx === idx;
                    return (
                      <div key={s.key} className="flex flex-col items-center flex-1 relative z-10">
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                            isDone
                              ? 'bg-teal text-white shadow-sm'
                              : 'bg-gray-100 dark:bg-navy-300 text-gray-400'
                          } ${isCurrent ? 'ring-4 ring-teal/20 scale-110' : ''}`}
                        >
                          {isDone ? <CheckCircle2 className="w-4 h-4" /> : idx + 1}
                        </div>
                        <span
                          className={`text-[11px] mt-2 text-center hidden sm:inline ${
                            isCurrent
                              ? 'font-bold text-navy dark:text-white'
                              : isDone
                              ? 'font-medium text-gray-600 dark:text-gray-300'
                              : 'text-gray-400'
                          }`}
                        >
                          {s.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Key metadata grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 text-xs">
                <div className="p-3 bg-gray-50 dark:bg-navy-500 rounded-xl">
                  <span className="text-gray-400 block mb-1">Ward</span>
                  <span className="font-semibold text-navy dark:text-white">
                    {complaint.ward_name || 'Central Dehradun'}
                  </span>
                </div>

                <div className="p-3 bg-gray-50 dark:bg-navy-500 rounded-xl">
                  <span className="text-gray-400 block mb-1">Department</span>
                  <span className="font-semibold text-navy dark:text-white">
                    {complaint.department_name || 'Roads & Infrastructure'}
                  </span>
                </div>

                <div className="p-3 bg-gray-50 dark:bg-navy-500 rounded-xl">
                  <span className="text-gray-400 block mb-1">Reported</span>
                  <span className="font-semibold text-navy dark:text-white">
                    {new Date(complaint.created_at).toLocaleDateString()}
                  </span>
                </div>

                <div className="p-3 bg-gray-50 dark:bg-navy-500 rounded-xl">
                  <span className="text-gray-400 block mb-1">SLA Target</span>
                  <span className="font-semibold text-navy dark:text-white">
                    {complaint.sla_deadline
                      ? new Date(complaint.sla_deadline).toLocaleDateString()
                      : '72 Hours'}
                  </span>
                </div>
              </div>
            </div>

            {/* Before / After Photo Slider (E6) */}
            {complaint.media && complaint.media.some((m: any) => m.media_type === 'after') && (
              <div className="civic-card space-y-3">
                <h2 className="font-heading text-sm font-bold text-navy dark:text-white flex items-center gap-1.5">
                  <Sliders className="w-4 h-4 text-saffron" />
                  <span>Before & After Resolution Proof (Interactive Comparison)</span>
                </h2>
                <BeforeAfterSlider
                  beforeUrl={getMediaUrl(
                    complaint.media.find((m: any) => m.media_type === 'before')?.file_path ||
                    complaint.media[0]?.file_path
                  )}
                  afterUrl={getMediaUrl(complaint.media.find((m: any) => m.media_type === 'after')?.file_path)}
                />
              </div>
            )}

            {/* Citizen Verification & Closure Flow (F6) */}
            {complaint.status === 'resolved' && (
              <div className="civic-card p-6 bg-gradient-to-r from-teal/10 via-saffron/5 to-transparent border border-teal/30 space-y-4">
                <div>
                  <h3 className="font-heading text-base font-bold text-navy dark:text-white">
                    Resolution Verification
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Municipal crew has reported this problem resolved. Please rate the quality of work to close or reopen.
                  </p>
                </div>

                {/* 5-Star Rating */}
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-gray-400">Your Rating:</span>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setStarRating(star)}
                        className="p-1 transition hover:scale-110"
                      >
                        <Star
                          className={`w-6 h-6 ${
                            starRating >= star
                              ? 'text-saffron fill-saffron'
                              : 'text-gray-300 dark:text-gray-600'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                  <span className="text-xs font-bold text-saffron ml-1">{starRating} / 5</span>
                </div>

                {/* Feedback comment input */}
                <textarea
                  rows={2}
                  placeholder="Leave feedback on repair quality (optional)..."
                  value={citizenFeedbackText}
                  onChange={(e) => setCitizenFeedbackText(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-navy-300 bg-white dark:bg-navy-400 text-xs outline-none"
                />

                <div className="flex gap-3 pt-1">
                  <button
                    type="button"
                    disabled={isVerifying}
                    onClick={() => handleVerifyOrReopen(false)}
                    className="flex-1 py-2.5 rounded-xl bg-teal hover:bg-teal-600 text-white font-semibold text-xs flex items-center justify-center gap-1.5 shadow-sm transition"
                  >
                    <Check className="w-4 h-4" />
                    <span>Confirm Resolution (+15 Points)</span>
                  </button>

                  <button
                    type="button"
                    disabled={isVerifying}
                    onClick={() => handleVerifyOrReopen(true)}
                    className="py-2.5 px-4 rounded-xl border border-coral text-coral hover:bg-coral/10 font-semibold text-xs flex items-center justify-center gap-1.5 transition"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Reopen Ticket</span>
                  </button>
                </div>
              </div>
            )}

            {/* Photos & Evidence Card */}
            {complaint.media && complaint.media.length > 0 && (
              <div className="civic-card space-y-3">
                <h2 className="font-heading text-sm font-bold text-navy dark:text-white">
                  Attached Photos ({complaint.media.length})
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {complaint.media.map((m: any) => (
                    <div
                      key={m.id}
                      className="aspect-square rounded-2xl overflow-hidden border border-gray-100 dark:border-navy-300"
                    >
                      <img
                        src={getMediaUrl(m.file_path)}
                        alt="Grievance evidence"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Audit & Timeline Events */}
            {complaint.events && complaint.events.length > 0 && (
              <div className="civic-card space-y-3">
                <h2 className="font-heading text-sm font-bold text-navy dark:text-white">
                  Audit Activity Log
                </h2>
                <div className="space-y-3">
                  {complaint.events.map((ev: any) => (
                    <div
                      key={ev.id}
                      className="flex items-start gap-3 text-xs border-l-2 border-saffron pl-3 py-1"
                    >
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-navy dark:text-white">
                            {ev.actor_name || 'System'}
                          </span>
                          <span className="text-[11px] text-gray-400">
                            {new Date(ev.created_at).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-navy-300 dark:text-gray-300 mt-0.5">
                          {ev.description || `Status updated to ${ev.new_value}`}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
