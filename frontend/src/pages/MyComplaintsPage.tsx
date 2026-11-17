import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  Plus,
  ArrowRight,
  MapPin,
  Sparkles,
} from 'lucide-react';
import api, { getMediaUrl } from '../services/api';
import { useAuthStore } from '../stores/authStore';

export default function MyComplaintsPage() {
  const { user } = useAuthStore();
  const [complaints, setComplaints] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'all' | 'open' | 'resolved'>('all');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchMyComplaints = async () => {
      setIsLoading(true);
      try {
        const { data } = await api.get('/complaints', {
          params: {
            page_size: 50,
            citizen_id: user?.id,
          },
        });
        setComplaints(data.items);
      } catch {
        // Fallback to recent complaints
        try {
          const { data } = await api.get('/complaints', { params: { page_size: 20 } });
          setComplaints(data.items);
        } catch {
          setComplaints([]);
        }
      } finally {
        setIsLoading(false);
      }
    };

    fetchMyComplaints();
  }, [user]);

  const filtered = complaints.filter((c) => {
    if (activeTab === 'open') return c.status !== 'resolved' && c.status !== 'verified' && c.status !== 'closed';
    if (activeTab === 'resolved') return c.status === 'resolved' || c.status === 'verified' || c.status === 'closed';
    return true;
  });

  const civicPoints = user?.civic_points || 35;

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-navy py-8 px-4 sm:px-6">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-heading text-2xl font-bold text-navy dark:text-white">
              My Civic Reports
            </h1>
            <p className="text-xs text-navy-300 dark:text-gray-400 mt-1">
              Track the progress, verification, and resolution of problems you reported.
            </p>
          </div>

          <Link
            to="/report"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-saffron hover:bg-saffron-500 text-white font-semibold text-xs transition shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Report New Problem</span>
          </Link>
        </div>

        {/* Civic Points & Gamification Card (E7) */}
        <div className="civic-card p-5 bg-gradient-to-r from-saffron/15 via-teal/10 to-white dark:to-navy-400 border border-saffron/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-saffron text-white flex items-center justify-center shadow-md shadow-saffron/30">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-saffron">
                Citizen Civic Score
              </span>
              <div className="flex items-baseline gap-2">
                <span className="font-heading font-extrabold text-2xl text-navy dark:text-white">
                  {civicPoints}
                </span>
                <span className="text-xs text-gray-500">Points Earned</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            <span className="px-3 py-1 rounded-full bg-white dark:bg-navy-500 border border-gray-200 dark:border-navy-300 font-semibold text-teal flex items-center gap-1 shadow-xs">
              <Sparkles className="w-3.5 h-3.5 text-teal" /> Active Citizen Badge
            </span>
            <span className="px-3 py-1 rounded-full bg-white dark:bg-navy-500 border border-gray-200 dark:border-navy-300 font-semibold text-navy dark:text-white shadow-xs">
              Dehradun Ward #1 Contributor
            </span>
          </div>
        </div>

        {/* Tabs Filter */}
        <div className="flex border-b border-gray-200 dark:border-navy-300 text-xs font-semibold gap-6">
          {[
            { key: 'all', label: `All Reports (${complaints.length})` },
            {
              key: 'open',
              label: `Open (${complaints.filter((c) => c.status !== 'resolved' && c.status !== 'verified').length})`,
            },
            {
              key: 'resolved',
              label: `Resolved (${complaints.filter((c) => c.status === 'resolved' || c.status === 'verified').length})`,
            },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key as any)}
              className={`pb-3 transition relative ${
                activeTab === tab.key
                  ? 'text-saffron border-b-2 border-saffron font-bold'
                  : 'text-gray-400 hover:text-navy dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Complaint Cards Grid */}
        <div className="space-y-3">
          {filtered.map((item) => (
            <Link
              key={item.id}
              to={`/track/${item.tracking_id}`}
              className="civic-card p-4 hover:shadow-md transition flex flex-col sm:flex-row sm:items-center justify-between gap-4 group"
            >
              <div className="flex items-start gap-3.5">
                {/* Thumbnail if media exists */}
                <div className="w-16 h-16 rounded-xl bg-gray-100 dark:bg-navy-500 overflow-hidden shrink-0 border border-gray-100 dark:border-navy-300 flex items-center justify-center">
                  {item.thumbnail_url || (item.media && item.media[0]?.file_path) ? (
                    <img
                      src={getMediaUrl(item.thumbnail_url || item.media[0]?.file_path)}
                      alt={item.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <MapPin className="w-6 h-6 text-gray-300" />
                  )}
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-saffron">
                      {item.tracking_id}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                        item.status === 'resolved' || item.status === 'verified'
                          ? 'bg-teal/15 text-teal'
                          : item.is_sla_breached
                          ? 'bg-coral/15 text-coral'
                          : 'bg-saffron/15 text-saffron'
                      }`}
                    >
                      {item.status.replace(/_/g, ' ')}
                    </span>
                  </div>

                  <h3 className="font-heading font-bold text-sm text-navy dark:text-white group-hover:text-saffron transition">
                    {item.title}
                  </h3>

                  <p className="text-xs text-gray-400 truncate max-w-md">
                    {item.address || 'Dehradun'} • Reported on{' '}
                    {new Date(item.created_at).toLocaleDateString()}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-center">
                <span className="text-xs font-semibold text-gray-400 group-hover:text-saffron transition flex items-center gap-1">
                  View Timeline <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </Link>
          ))}

          {filtered.length === 0 && !isLoading && (
            <div className="civic-card text-center py-12 text-gray-400 text-xs space-y-3">
              <p>No reports found under this tab.</p>
              <Link
                to="/report"
                className="inline-block px-4 py-2 rounded-xl bg-saffron text-white font-semibold text-xs"
              >
                Report a Public Problem
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
