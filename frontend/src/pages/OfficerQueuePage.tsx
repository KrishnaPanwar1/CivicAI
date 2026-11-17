import React, { useEffect, useState } from 'react';
import {
  LayoutList,
  Kanban,
  Search,
  AlertTriangle,
  UserCheck,
  RefreshCw,
  X,
  Sparkles,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getMediaUrl } from '../services/api';

const KANBAN_COLUMNS = [
  { key: 'submitted', label: 'New / Triaged', color: 'border-blue-400 bg-blue-50/30' },
  { key: 'assigned', label: 'Assigned', color: 'border-saffron bg-saffron/5' },
  { key: 'in_progress', label: 'In Progress', color: 'border-amber-500 bg-amber-50/20' },
  { key: 'resolved', label: 'Resolved', color: 'border-teal bg-teal/5' },
];

export default function OfficerQueuePage() {
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('kanban');
  const [complaints, setComplaints] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Selected complaint for drawer
  const [selectedComplaint, setSelectedComplaint] = useState<any | null>(null);
  const [reassignModalOpen, setReassignModalOpen] = useState(false);
  const [reassignUserId, setReassignUserId] = useState('');
  const [reassignReason, setReassignReason] = useState('');
  const [statusUpdateVal, setStatusUpdateVal] = useState('');
  const [statusUpdateNote, setStatusUpdateNote] = useState('');
  const [officerUsers, setOfficerUsers] = useState<any[]>([]);

  // AI correction state
  const [aiCorrectionCat, setAiCorrectionCat] = useState('');
  const [aiCorrectionReason, setAiCorrectionReason] = useState('');
  const [showAiCorrection, setShowAiCorrection] = useState(false);

  const fetchComplaints = async () => {
    setIsLoading(true);
    try {
      const { data } = await api.get('/complaints', {
        params: {
          page_size: 50,
          status: statusFilter || undefined,
          priority: priorityFilter || undefined,
          search: searchQuery || undefined,
        },
      });
      setComplaints(data.items);
    } catch {
      toast.error('Failed to load officer queue');
    } finally {
      setIsLoading(false);
    }
  };

  const fetchOfficers = async () => {
    try {
      const { data } = await api.get('/users', { params: { page_size: 50 } });
      setOfficerUsers(data.items);
    } catch {
      // Ignore if user isn't admin
    }
  };

  useEffect(() => {
    fetchComplaints();
    fetchOfficers();
  }, [statusFilter, priorityFilter]);

  const handleOpenDrawer = async (id: number) => {
    try {
      const { data } = await api.get(`/complaints/${id}`);
      setSelectedComplaint(data);
      setStatusUpdateVal(data.status);
      setAiCorrectionCat(data.category);
    } catch {
      toast.error('Could not load ticket detail');
    }
  };

  const handleReassignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedComplaint || !reassignUserId) return;
    if (!reassignReason.trim()) {
      toast.error('A reassignment reason is strictly required.');
      return;
    }

    try {
      await api.post('/officer/assign', {
        complaint_id: selectedComplaint.id,
        assignee_id: parseInt(reassignUserId, 10),
        reason: reassignReason,
      });
      toast.success('Complaint successfully reassigned.');
      setReassignModalOpen(false);
      setReassignReason('');
      handleOpenDrawer(selectedComplaint.id);
      fetchComplaints();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        'Reassignment failed';
      toast.error(msg);
    }
  };

  const handleStatusChange = async () => {
    if (!selectedComplaint || !statusUpdateVal) return;
    try {
      await api.post('/officer/status', {
        complaint_id: selectedComplaint.id,
        new_status: statusUpdateVal,
        note: statusUpdateNote || undefined,
      });
      toast.success(`Ticket status updated to ${statusUpdateVal}`);
      handleOpenDrawer(selectedComplaint.id);
      fetchComplaints();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        'Status update failed';
      toast.error(msg);
    }
  };

  const handleCorrectAiSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedComplaint || !aiCorrectionCat) return;

    try {
      await api.post('/officer/correct-ai', {
        complaint_id: selectedComplaint.id,
        corrected_category: aiCorrectionCat,
        reason: aiCorrectionReason || 'Manual officer category correction',
      });
      toast.success('AI category corrected and recorded for retraining!');
      setShowAiCorrection(false);
      handleOpenDrawer(selectedComplaint.id);
      fetchComplaints();
    } catch {
      toast.error('Failed to submit AI correction');
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-navy py-8 px-4 sm:px-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-heading text-2xl font-bold text-navy dark:text-white">
              Department Grievance Queue
            </h1>
            <p className="text-xs text-navy-300 dark:text-gray-400 mt-1">
              Live routing, SLA countdowns, officer reassignment, and AI triage corrections.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {/* View Mode Toggle */}
            <div className="p-1 bg-white dark:bg-navy-400 border border-gray-200 dark:border-navy-300 rounded-xl flex items-center">
              <button
                type="button"
                onClick={() => setViewMode('kanban')}
                className={`p-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                  viewMode === 'kanban'
                    ? 'bg-saffron text-white shadow-sm'
                    : 'text-gray-500 hover:text-navy dark:hover:text-white'
                }`}
              >
                <Kanban className="w-3.5 h-3.5" />
                <span>Kanban</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`p-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                  viewMode === 'list'
                    ? 'bg-saffron text-white shadow-sm'
                    : 'text-gray-500 hover:text-navy dark:hover:text-white'
                }`}
              >
                <LayoutList className="w-3.5 h-3.5" />
                <span>List</span>
              </button>
            </div>

            <button
              type="button"
              onClick={fetchComplaints}
              className="p-2 bg-white dark:bg-navy-400 border border-gray-200 dark:border-navy-300 rounded-xl text-gray-600 dark:text-gray-300 hover:text-saffron transition"
              title="Refresh queue"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Filter Controls Bar */}
        <div className="civic-card p-4 flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-[200px] relative">
            <input
              type="text"
              placeholder="Filter by title, tracking ID, or street..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && fetchComplaints()}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-gray-200 dark:border-navy-300 bg-white dark:bg-navy-400 text-xs focus:ring-2 focus:ring-saffron outline-none"
            />
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-gray-200 dark:border-navy-300 bg-white dark:bg-navy-400 text-xs text-navy dark:text-white outline-none"
          >
            <option value="">All Statuses</option>
            <option value="submitted">Submitted</option>
            <option value="assigned">Assigned</option>
            <option value="in_progress">In Progress</option>
            <option value="resolved">Resolved</option>
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-gray-200 dark:border-navy-300 bg-white dark:bg-navy-400 text-xs text-navy dark:text-white outline-none"
          >
            <option value="">All Priorities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>

        {/* Kanban Board View */}
        {viewMode === 'kanban' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-start">
            {KANBAN_COLUMNS.map((col) => {
              const colComplaints = complaints.filter((c) =>
                col.key === 'submitted'
                  ? c.status === 'submitted' || c.status === 'ai_triaged'
                  : c.status === col.key
              );

              return (
                <div
                  key={col.key}
                  className={`rounded-2xl border ${col.color} p-4 space-y-3 min-h-[500px] flex flex-col`}
                >
                  <div className="flex items-center justify-between pb-2 border-b border-gray-200/50 dark:border-navy-300/50">
                    <h3 className="font-heading font-bold text-xs uppercase tracking-wider text-navy dark:text-white">
                      {col.label}
                    </h3>
                    <span className="w-5 h-5 rounded-full bg-white dark:bg-navy-400 border border-gray-200 dark:border-navy-300 text-[11px] font-bold flex items-center justify-center">
                      {colComplaints.length}
                    </span>
                  </div>

                  <div className="space-y-2.5 flex-1 overflow-y-auto">
                    {colComplaints.map((c) => (
                      <div
                        key={c.id}
                        onClick={() => handleOpenDrawer(c.id)}
                        className="civic-card p-3.5 hover:shadow-md cursor-pointer transition-all border border-gray-100 dark:border-navy-300 space-y-2 group"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs font-bold text-saffron">
                            {c.tracking_id}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                              c.priority === 'critical'
                                ? 'bg-coral/15 text-coral'
                                : c.priority === 'high'
                                ? 'bg-orange-500/15 text-orange-600'
                                : 'bg-saffron/15 text-saffron'
                            }`}
                          >
                            {c.priority}
                          </span>
                        </div>

                        <h4 className="text-xs font-bold text-navy dark:text-white line-clamp-2">
                          {c.title}
                        </h4>

                        <div className="flex items-center justify-between text-[11px] text-gray-400 pt-1 border-t border-gray-50 dark:border-navy-400">
                          <span className="truncate max-w-[140px]">{c.address || 'Dehradun'}</span>
                          {c.is_sla_breached && (
                            <span className="text-coral flex items-center gap-0.5 font-bold">
                              <AlertTriangle className="w-3 h-3" /> Breach
                            </span>
                          )}
                        </div>
                      </div>
                    ))}

                    {colComplaints.length === 0 && (
                      <div className="h-32 flex items-center justify-center text-xs text-gray-400 border border-dashed border-gray-200 dark:border-navy-300 rounded-xl">
                        No tickets
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* Table / List View */
          <div className="civic-card overflow-hidden p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 dark:bg-navy-500 border-b border-gray-200 dark:border-navy-300 text-gray-400 uppercase tracking-wider font-semibold">
                  <tr>
                    <th className="p-3.5">Tracking ID</th>
                    <th className="p-3.5">Title & Location</th>
                    <th className="p-3.5">Category</th>
                    <th className="p-3.5">Priority</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5">SLA Deadline</th>
                    <th className="p-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-navy-300">
                  {complaints.map((c) => (
                    <tr
                      key={c.id}
                      className="hover:bg-gray-50/50 dark:hover:bg-navy-300/30 transition cursor-pointer"
                      onClick={() => handleOpenDrawer(c.id)}
                    >
                      <td className="p-3.5 font-mono font-bold text-saffron">
                        {c.tracking_id}
                      </td>
                      <td className="p-3.5">
                        <div className="font-semibold text-navy dark:text-white line-clamp-1">
                          {c.title}
                        </div>
                        <div className="text-[11px] text-gray-400 truncate max-w-xs">
                          {c.address}
                        </div>
                      </td>
                      <td className="p-3.5 capitalize text-gray-700 dark:text-gray-300">
                        {c.category.replace(/_/g, ' ')}
                      </td>
                      <td className="p-3.5">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                            c.priority === 'critical'
                              ? 'bg-coral/15 text-coral'
                              : c.priority === 'high'
                              ? 'bg-orange-500/15 text-orange-600'
                              : 'bg-saffron/15 text-saffron'
                          }`}
                        >
                          {c.priority}
                        </span>
                      </td>
                      <td className="p-3.5">
                        <span className="capitalize font-medium text-navy dark:text-gray-200">
                          {c.status.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="p-3.5 text-gray-500">
                        {c.sla_deadline ? new Date(c.sla_deadline).toLocaleDateString() : '72h'}
                      </td>
                      <td className="p-3.5 text-right">
                        <button
                          type="button"
                          className="px-3 py-1 bg-gray-100 hover:bg-gray-200 dark:bg-navy-300 rounded-lg text-xs font-medium text-navy dark:text-white"
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Slide-out Ticket Detail Drawer */}
        {selectedComplaint && (
          <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex justify-end">
            <div className="w-full max-w-xl bg-white dark:bg-navy-400 h-full shadow-2xl overflow-y-auto p-6 space-y-6">
              {/* Drawer Header */}
              <div className="flex items-center justify-between border-b border-gray-100 dark:border-navy-300 pb-4">
                <div>
                  <span className="font-mono text-xl font-bold text-saffron">
                    {selectedComplaint.tracking_id}
                  </span>
                  <h2 className="font-heading text-lg font-bold text-navy dark:text-white mt-1">
                    {selectedComplaint.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedComplaint(null)}
                  className="p-2 hover:bg-gray-100 dark:hover:bg-navy-300 rounded-full text-gray-400"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Status & Assignment Quick Actions */}
              <div className="civic-card p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                    Assignment & Status
                  </span>
                  <button
                    type="button"
                    onClick={() => setReassignModalOpen(true)}
                    className="text-xs font-bold text-saffron hover:underline flex items-center gap-1"
                  >
                    <UserCheck className="w-3.5 h-3.5" /> Reassign Officer
                  </button>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={statusUpdateVal}
                    onChange={(e) => setStatusUpdateVal(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-xl border border-gray-200 dark:border-navy-300 bg-white dark:bg-navy-500 text-xs"
                  >
                    <option value="submitted">Submitted</option>
                    <option value="assigned">Assigned</option>
                    <option value="acknowledged">Acknowledged</option>
                    <option value="in_progress">In Progress</option>
                    <option value="resolved">Resolved</option>
                    <option value="verified">Verified & Closed</option>
                    <option value="rejected">Rejected (Spam)</option>
                  </select>

                  <button
                    type="button"
                    onClick={handleStatusChange}
                    className="px-4 py-2 rounded-xl bg-saffron hover:bg-saffron-500 text-white font-semibold text-xs"
                  >
                    Update Status
                  </button>
                </div>

                <input
                  type="text"
                  placeholder="Optional status transition notes..."
                  value={statusUpdateNote}
                  onChange={(e) => setStatusUpdateNote(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border border-gray-200 dark:border-navy-300 bg-white dark:bg-navy-500 text-xs"
                />

                {/* AI Correction Trigger */}
                <div className="pt-2 border-t border-gray-100 dark:border-navy-300">
                  {!showAiCorrection ? (
                    <button
                      type="button"
                      onClick={() => setShowAiCorrection(true)}
                      className="text-xs text-teal font-semibold flex items-center gap-1 hover:underline"
                    >
                      <Sparkles className="w-3.5 h-3.5" /> Correct AI Category (Feedback Loop)
                    </button>
                  ) : (
                    <form onSubmit={handleCorrectAiSubmit} className="space-y-2 mt-2">
                      <span className="text-[11px] font-semibold text-gray-400">
                        Override AI Category (Retraining Ground Truth):
                      </span>
                      <select
                        value={aiCorrectionCat}
                        onChange={(e) => setAiCorrectionCat(e.target.value)}
                        className="w-full px-3 py-1.5 rounded-lg border border-gray-200 text-xs"
                      >
                        <option value="pothole_road_damage">Pothole & Road Damage</option>
                        <option value="garbage_dump">Garbage Dump</option>
                        <option value="broken_streetlight">Broken Streetlight</option>
                        <option value="water_leakage">Water Leakage</option>
                        <option value="open_manhole">Open Manhole</option>
                        <option value="damaged_footpath">Damaged Footpath</option>
                      </select>
                      <input
                        type="text"
                        placeholder="Reason for correction..."
                        value={aiCorrectionReason}
                        onChange={(e) => setAiCorrectionReason(e.target.value)}
                        className="w-full px-3 py-1.5 rounded-lg border border-gray-200 text-xs"
                      />
                      <div className="flex gap-2">
                        <button
                          type="submit"
                          className="px-3 py-1 bg-teal text-white rounded-lg text-xs font-semibold"
                        >
                          Save Correction
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowAiCorrection(false)}
                          className="text-xs text-gray-400"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </div>

              {/* Photos View */}
              {selectedComplaint.media && selectedComplaint.media.length > 0 && (
                <div className="space-y-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                    Evidence Photos
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {selectedComplaint.media.map((m: any) => (
                      <div
                        key={m.id}
                        className="aspect-video rounded-xl overflow-hidden border border-gray-100"
                      >
                        <img
                          src={getMediaUrl(m.file_path)}
                          alt="Evidence"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Audit Timeline */}
              {selectedComplaint.events && (
                <div className="space-y-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                    Activity & Audit History
                  </span>
                  <div className="space-y-2">
                    {selectedComplaint.events.map((ev: any) => (
                      <div
                        key={ev.id}
                        className="p-3 bg-gray-50 dark:bg-navy-500 rounded-xl text-xs space-y-1"
                      >
                        <div className="flex justify-between font-bold text-navy dark:text-white">
                          <span>{ev.actor_name || 'System'}</span>
                          <span className="text-[10px] text-gray-400">
                            {new Date(ev.created_at).toLocaleTimeString()}
                          </span>
                        </div>
                        <p className="text-gray-600 dark:text-gray-300">{ev.description}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Reassignment Modal with Mandatory Reason (F5 Requirement) */}
        {reassignModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
            <div className="w-full max-w-md civic-card space-y-4">
              <h3 className="font-heading text-lg font-bold text-navy dark:text-white">
                Reassign Complaint
              </h3>
              <p className="text-xs text-gray-400">
                A valid reason is required for audit compliance when transferring tickets.
              </p>

              <form onSubmit={handleReassignSubmit} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-500 mb-1">
                    Assign To *
                  </label>
                  <select
                    required
                    value={reassignUserId}
                    onChange={(e) => setReassignUserId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-navy-300 bg-white dark:bg-navy-500 text-xs"
                  >
                    <option value="">Select Officer or Worker</option>
                    {officerUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.full_name} ({u.role})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-500 mb-1">
                    Reassignment Reason *
                  </label>
                  <textarea
                    required
                    rows={3}
                    placeholder="e.g. Workload re-balance or requires specialized road asphalt crew..."
                    value={reassignReason}
                    onChange={(e) => setReassignReason(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-navy-300 bg-white dark:bg-navy-500 text-xs"
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setReassignModalOpen(false)}
                    className="flex-1 py-2 rounded-xl border border-gray-200 text-xs font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2 rounded-xl bg-saffron hover:bg-saffron-500 text-white text-xs font-semibold"
                  >
                    Confirm Reassignment
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
