import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  MapContainer,
  TileLayer,
  GeoJSON,
  CircleMarker,
  Popup,
  useMap,
} from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  MapPin,
  Clock,
  Sparkles,
  FileDown,
  Layers,
  CheckCircle2,
  AlertTriangle,
  ArrowUpRight,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  LayoutDashboard,
  Eye,
  Kanban,
  FileText,
  UserCheck,
  Shield,
  Briefcase,
  Wrench,
  Camera,
  ArrowRight,
  LogOut,
} from 'lucide-react';
import Navbar from '../components/layout/Navbar';
import BeforeAfterSlider from '../components/complaint/BeforeAfterSlider';
import api, { getApiUrl, getMediaUrl } from '../services/api';
import { useAuthStore } from '../stores/authStore';
import toast from 'react-hot-toast';

function MapRecenter({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, 12);
  }, [center, map]);
  return null;
}

export default function UnifiedPortalPage() {
  const { user, isAuthenticated, login, logout } = useAuthStore();
  const [activeTab, setActiveTab] = useState<'command' | 'transparency' | 'officer' | 'reports'>('command');

  // Shared Data
  const [analytics, setAnalytics] = useState<any>(null);
  const [geoData, setGeoData] = useState<{ complaints: any; wards: any; hotspots: any } | null>(null);
  const [dailyBrief, setDailyBrief] = useState<any>(null);
  const [recentResolved, setRecentResolved] = useState<any[]>([]);
  const [officerTickets, setOfficerTickets] = useState<any[]>([]);
  const [showBrief, setShowBrief] = useState(true);

  // Command Center Layer Toggles
  const [showComplaints, setShowComplaints] = useState(true);
  const [showBreachesOnly, setShowBreachesOnly] = useState(false);
  const [showWards, setShowWards] = useState(true);
  const [showHotspots, setShowHotspots] = useState(true);
  const [selectedPin, setSelectedPin] = useState<any>(null);

  // Officer Kanban state
  const [officerFilterStatus, setOfficerFilterStatus] = useState('');
  const [officerSelectedTicket, setOfficerSelectedTicket] = useState<any>(null);
  const [reassignModalOpen, setReassignModalOpen] = useState(false);
  const [reassignUserId, setReassignUserId] = useState('');
  const [reassignReason, setReassignReason] = useState('');
  const [officerUsers, setOfficerUsers] = useState<any[]>([]);

  // 1-Click Fast Switch / Login
  const handleQuickLogin = async (email: string) => {
    try {
      const { data } = await api.post('/auth/login', {
        email,
        password: 'password123',
      });
      const { data: userProfile } = await api.get('/auth/me', {
        headers: { Authorization: `Bearer ${data.access_token}` },
      });
      login(userProfile, data.access_token, data.refresh_token);
      toast.success(`Logged in as ${userProfile.full_name} (${userProfile.role.toUpperCase()})`);
    } catch {
      toast.error('Quick login failed');
    }
  };

  const fetchData = async () => {
    try {
      const [resAnalytics, resGeo, resBrief, resResolved, resComplaints] = await Promise.all([
        api.get('/admin/analytics'),
        api.get('/admin/geo-layers'),
        api.get('/admin/daily-brief'),
        api.get('/complaints', { params: { status: 'resolved', page_size: 6 } }),
        api.get('/complaints', { params: { page_size: 40 } }),
      ]);
      setAnalytics(resAnalytics.data);
      setGeoData(resGeo.data);
      setDailyBrief(resBrief.data);
      setRecentResolved(resResolved.data.items);
      setOfficerTickets(resComplaints.data.items);
    } catch {
      toast.error('Failed to load unified portal data');
    }
  };

  const fetchUsers = async () => {
    try {
      const { data } = await api.get('/users', { params: { page_size: 50 } });
      setOfficerUsers(data.items);
    } catch {
      // Non-admin ignore
    }
  };

  useEffect(() => {
    fetchData();
    fetchUsers();
  }, []);

  const handleExport = (type: 'pdf' | 'csv' | 'html') => {
    const url = getApiUrl(`/api/v1/admin/reports/${type}`);
    if (type === 'html') {
      window.open(url, '_blank');
    } else {
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `civicai_report.${type}`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const handleReassign = async () => {
    if (!reassignUserId || !reassignReason.trim() || !officerSelectedTicket) {
      toast.error('Assignee and mandatory reason are required');
      return;
    }
    try {
      await api.post('/officer/assign', {
        complaint_id: officerSelectedTicket.id,
        assignee_id: parseInt(reassignUserId),
        reason: reassignReason.trim(),
      });
      toast.success('Ticket reassigned and audit logged');
      setReassignModalOpen(false);
      setReassignReason('');
      fetchData();
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Reassignment failed');
    }
  };

  const getPriorityColor = (priority: string, isBreached: boolean) => {
    if (isBreached) return '#F43F5E';
    switch (priority?.toLowerCase()) {
      case 'critical':
        return '#EF4444';
      case 'high':
        return '#F97316';
      case 'medium':
        return '#F59E0B';
      default:
        return '#10B981';
    }
  };

  const wardStyle = (feature: any) => {
    const sev = feature?.properties?.severity;
    let fill = '#94A3B8';
    if (sev === 'high') fill = '#EF4444';
    else if (sev === 'medium') fill = '#F59E0B';
    else if (sev === 'low') fill = '#10B981';

    return {
      fillColor: fill,
      weight: 1.5,
      opacity: 0.8,
      color: '#475569',
      fillOpacity: 0.15,
    };
  };

  const hotspotStyle = () => ({
    fillColor: '#8B5CF6',
    weight: 2,
    opacity: 0.9,
    color: '#7C3AED',
    fillOpacity: 0.35,
    dashArray: '4, 4',
  });

  const kpis = analytics?.kpis || {
    total_complaints: 800,
    resolved_complaints: 739,
    sla_compliance_rate: 92.6,
    avg_resolution_hours: 27.8,
    citizen_satisfaction: 4.4,
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-navy flex flex-col font-sans">
      <Navbar />

      {/* Unified Portal Banner & 1-Click Persona Bar */}
      <div className="bg-white dark:bg-navy-400 border-b border-gray-200 dark:border-navy-300 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
          {/* Logo & Portal Brand */}
          <div className="flex items-center gap-3">
            <img
              src="/logo.png"
              alt="CivicAI"
              className="w-11 h-11 rounded-2xl object-cover shadow-md border border-gray-100 dark:border-navy-300 bg-white"
            />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-heading font-black text-lg text-navy dark:text-white leading-tight">
                  CivicAI Command & Transparency Portal
                </h1>
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400 font-mono">
                Dehradun Municipal Corporation • All-in-One City Operations
              </p>
            </div>
          </div>

          {/* Quick 1-Click Login Personas (No separate page needed!) */}
          <div className="flex items-center gap-2 flex-wrap">
            {isAuthenticated ? (
              <div className="flex items-center gap-2 bg-gray-50 dark:bg-navy-300 px-3 py-1.5 rounded-xl border border-gray-200 dark:border-navy-200">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                <span className="text-xs font-bold text-navy dark:text-white">
                  {user?.full_name}
                </span>
                <span className="text-[10px] font-mono uppercase bg-saffron text-white px-1.5 py-0.5 rounded font-bold">
                  {user?.role}
                </span>
                <button
                  onClick={logout}
                  className="text-gray-400 hover:text-rose-500 pl-1"
                  title="Log out"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <span className="text-xs font-bold text-gray-500 uppercase tracking-wider hidden md:inline">
                1-Click Persona:
              </span>
            )}

            <button
              onClick={() => handleQuickLogin('admin@civicai.gov.in')}
              className="px-2.5 py-1.5 rounded-lg bg-gray-100 dark:bg-navy-300 hover:bg-saffron hover:text-white text-navy dark:text-gray-200 text-xs font-bold transition flex items-center gap-1 shadow-sm"
              title="Login as City Admin"
            >
              <Shield className="w-3.5 h-3.5 text-saffron hover:text-white" /> Admin
            </button>

            <button
              onClick={() => handleQuickLogin('officer@civicai.gov.in')}
              className="px-2.5 py-1.5 rounded-lg bg-gray-100 dark:bg-navy-300 hover:bg-saffron hover:text-white text-navy dark:text-gray-200 text-xs font-bold transition flex items-center gap-1 shadow-sm"
              title="Login as Nodal Officer"
            >
              <Briefcase className="w-3.5 h-3.5 text-blue-500 hover:text-white" /> Officer
            </button>

            <button
              onClick={() => handleQuickLogin('worker@civicai.gov.in')}
              className="px-2.5 py-1.5 rounded-lg bg-gray-100 dark:bg-navy-300 hover:bg-saffron hover:text-white text-navy dark:text-gray-200 text-xs font-bold transition flex items-center gap-1 shadow-sm"
              title="Login as Field Worker"
            >
              <Wrench className="w-3.5 h-3.5 text-emerald-500 hover:text-white" /> Worker
            </button>

            <button
              onClick={() => handleQuickLogin('citizen@civicai.gov.in')}
              className="px-2.5 py-1.5 rounded-lg bg-gray-100 dark:bg-navy-300 hover:bg-saffron hover:text-white text-navy dark:text-gray-200 text-xs font-bold transition flex items-center gap-1 shadow-sm"
              title="Login as Citizen"
            >
              <UserCheck className="w-3.5 h-3.5 text-amber-500 hover:text-white" /> Citizen
            </button>
          </div>
        </div>

        {/* Master Navigation Tabs */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center gap-2 overflow-x-auto border-t border-gray-100 dark:border-navy-300 pt-1 pb-1">
          <button
            onClick={() => setActiveTab('command')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'command'
                ? 'bg-navy dark:bg-saffron text-white dark:text-navy shadow-md'
                : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-navy-300'
            }`}
          >
            <LayoutDashboard className="w-4 h-4" /> GIS Command Center
          </button>

          <button
            onClick={() => setActiveTab('transparency')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'transparency'
                ? 'bg-navy dark:bg-saffron text-white dark:text-navy shadow-md'
                : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-navy-300'
            }`}
          >
            <Eye className="w-4 h-4" /> Public Transparency & Proofs
          </button>

          <button
            onClick={() => setActiveTab('officer')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'officer'
                ? 'bg-navy dark:bg-saffron text-white dark:text-navy shadow-md'
                : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-navy-300'
            }`}
          >
            <Kanban className="w-4 h-4" /> Officer Queue & Triage
          </button>

          <button
            onClick={() => setActiveTab('reports')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'reports'
                ? 'bg-navy dark:bg-saffron text-white dark:text-navy shadow-md'
                : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-navy-300'
            }`}
          >
            <FileText className="w-4 h-4" /> Executive Reports & Analytics
          </button>
        </div>
      </div>

      {/* Main Unified Content Body */}
      <main className="flex-1 max-w-7xl mx-auto w-full p-4 sm:p-6 space-y-6">
        {/* KPI Strip (Shared Across All Tabs) */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5">
          <div className="civic-card p-4">
            <div className="text-xs font-bold text-gray-400 uppercase tracking-wider">
              Total Grievances
            </div>
            <div className="text-2xl font-black text-navy dark:text-white mt-1">
              {kpis.total_complaints}
            </div>
            <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-1 flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" /> {kpis.resolved_complaints} Resolved
            </div>
          </div>

          <div className="civic-card p-4">
            <div className="text-xs font-bold text-gray-400 uppercase tracking-wider">
              On-Time SLA Rate
            </div>
            <div className="text-2xl font-black text-navy dark:text-white mt-1">
              {kpis.sla_compliance_rate}%
            </div>
            <div className="text-[11px] text-rose-500 font-semibold mt-1 flex items-center gap-1">
              <AlertTriangle className="w-3 h-3" /> {kpis.sla_breach_count || 0} Breaches
            </div>
          </div>

          <div className="civic-card p-4">
            <div className="text-xs font-bold text-gray-400 uppercase tracking-wider">
              Avg Turnaround
            </div>
            <div className="text-2xl font-black text-navy dark:text-white mt-1">
              {kpis.avg_resolution_hours}h
            </div>
            <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-1 flex items-center gap-1">
              <Clock className="w-3 h-3" /> Target &lt;48h
            </div>
          </div>

          <div className="civic-card p-4">
            <div className="text-xs font-bold text-gray-400 uppercase tracking-wider">
              Active Hotspots
            </div>
            <div className="text-2xl font-black text-purple-600 dark:text-purple-400 mt-1">
              {geoData?.hotspots?.features?.length || 0}
            </div>
            <div className="text-[11px] text-purple-500 font-semibold mt-1">
              HDBSCAN Clustered
            </div>
          </div>

          <div className="civic-card p-4 col-span-2 md:col-span-1">
            <div className="text-xs font-bold text-gray-400 uppercase tracking-wider">
              Citizen Satisfaction
            </div>
            <div className="text-2xl font-black text-amber-500 mt-1">
              ★ {kpis.citizen_satisfaction}
            </div>
            <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-1">
              Verified Resolution Score
            </div>
          </div>
        </div>

        {/* ── TAB 1: GIS COMMAND CENTER ── */}
        {activeTab === 'command' && (
          <div className="space-y-6">
            {/* AI Daily Briefing Accordion */}
            {dailyBrief && (
              <div className="civic-card border-l-4 border-l-saffron p-4 bg-gradient-to-r from-saffron/5 to-transparent">
                <div
                  className="flex items-center justify-between cursor-pointer"
                  onClick={() => setShowBrief(!showBrief)}
                >
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-saffron/20 flex items-center justify-center">
                      <Sparkles className="w-4 h-4 text-saffron" />
                    </div>
                    <h3 className="font-heading font-bold text-sm text-navy dark:text-white">
                      CivicAI Daily Operational Briefing
                    </h3>
                    <span className="text-[10px] bg-saffron/20 text-saffron px-2 py-0.5 rounded-full font-mono uppercase font-bold">
                      E9 AI Generated
                    </span>
                  </div>
                  <button className="text-gray-400 hover:text-navy dark:hover:text-white">
                    {showBrief ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>
                </div>

                {showBrief && (
                  <div className="mt-3 pt-3 border-t border-gray-200/50 dark:border-navy-300/50 space-y-2 text-xs text-navy dark:text-gray-200">
                    <p className="leading-relaxed">{dailyBrief.summary}</p>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mt-2">
                      {dailyBrief.action_items?.map((item: string, idx: number) => (
                        <div
                          key={idx}
                          className="p-2.5 rounded-lg bg-white/80 dark:bg-navy-300/80 border border-gray-200/50 dark:border-navy-200/50 text-[11px] font-medium flex items-start gap-1.5"
                        >
                          <span className="text-saffron font-bold">#{idx + 1}</span>
                          <span>{item}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* GIS Map with Controls */}
            <div className="civic-card p-0 overflow-hidden relative shadow-lg">
              <div className="absolute top-4 right-4 z-[1000] bg-white/95 dark:bg-navy/95 backdrop-blur-md p-2 rounded-xl border border-gray-200 dark:border-navy-300 shadow-md flex items-center gap-2 text-xs">
                <span className="font-bold text-gray-500 dark:text-gray-400 flex items-center gap-1 pl-1">
                  <Layers className="w-3.5 h-3.5" /> Layers:
                </span>
                <button
                  onClick={() => setShowComplaints(!showComplaints)}
                  className={`px-2.5 py-1 rounded-lg font-bold transition ${
                    showComplaints
                      ? 'bg-navy dark:bg-saffron text-white dark:text-navy shadow-sm'
                      : 'bg-gray-100 dark:bg-navy-300 text-gray-600 dark:text-gray-300'
                  }`}
                >
                  Grievances
                </button>
                <button
                  onClick={() => setShowBreachesOnly(!showBreachesOnly)}
                  className={`px-2.5 py-1 rounded-lg font-bold transition flex items-center gap-1 ${
                    showBreachesOnly
                      ? 'bg-rose-500 text-white shadow-sm'
                      : 'bg-gray-100 dark:bg-navy-300 text-gray-600 dark:text-gray-300'
                  }`}
                >
                  ⚠️ Breaches Only
                </button>
                <button
                  onClick={() => setShowHotspots(!showHotspots)}
                  className={`px-2.5 py-1 rounded-lg font-bold transition ${
                    showHotspots
                      ? 'bg-purple-600 text-white shadow-sm'
                      : 'bg-gray-100 dark:bg-navy-300 text-gray-600 dark:text-gray-300'
                  }`}
                >
                  Hotspots
                </button>
                <button
                  onClick={() => setShowWards(!showWards)}
                  className={`px-2.5 py-1 rounded-lg font-bold transition ${
                    showWards
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-gray-100 dark:bg-navy-300 text-gray-600 dark:text-gray-300'
                  }`}
                >
                  Wards
                </button>
              </div>

              <div className="h-[520px] w-full">
                <MapContainer center={[30.3165, 78.0322]} zoom={12} style={{ height: '100%', width: '100%' }}>
                  <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                  <MapRecenter center={[30.3165, 78.0322]} />

                  {showWards && geoData?.wards?.features && (
                    <GeoJSON
                      key={`w-${geoData.wards.features.length}`}
                      data={geoData.wards}
                      style={wardStyle}
                      onEachFeature={(feat, layer) => {
                        const props = feat.properties;
                        layer.bindTooltip(
                          `<strong>${props.name}</strong><br/>Grievances: ${props.complaints_count || 0}<br/>Breached: ${props.breach_count || 0}`,
                          { sticky: true }
                        );
                      }}
                    />
                  )}

                  {showHotspots && geoData?.hotspots?.features && (
                    <GeoJSON
                      key={`h-${geoData.hotspots.features.length}`}
                      data={geoData.hotspots}
                      style={hotspotStyle}
                      onEachFeature={(feat, layer) => {
                        const props = feat.properties;
                        layer.bindTooltip(
                          `<strong>🔥 Hotspot ${props.hotspot_id}</strong><br/>Severity: ${props.severity_score}<br/>Dominant: ${props.dominant_category}<br/>Grievances: ${props.complaints_count}`,
                          { sticky: true }
                        );
                      }}
                    />
                  )}

                  {showComplaints &&
                    geoData?.complaints?.features?.map((feat: any) => {
                      const props = feat.properties;
                      const [lng, lat] = feat.geometry.coordinates;
                      if (showBreachesOnly && !props.is_sla_breached) return null;
                      const color = getPriorityColor(props.priority, props.is_sla_breached);

                      return (
                        <CircleMarker
                          key={`m-${props.id}`}
                          center={[lat, lng]}
                          radius={props.is_sla_breached ? 9 : 6}
                          pathOptions={{
                            color: props.is_sla_breached ? '#FFFFFF' : color,
                            weight: props.is_sla_breached ? 2 : 1,
                            fillColor: color,
                            fillOpacity: 0.85,
                          }}
                          eventHandlers={{
                            click: () => setSelectedPin(props),
                          }}
                        >
                          <Popup>
                            <div className="p-1 max-w-[220px]">
                              <div className="font-mono text-[10px] text-gray-500">{props.tracking_id}</div>
                              <div className="font-bold text-xs text-navy mt-0.5">{props.title}</div>
                              <div className="mt-1 flex items-center justify-between text-[10px]">
                                <span className="capitalize font-semibold text-gray-600">{props.category}</span>
                                <span className="font-mono uppercase font-bold text-rose-600">{props.priority}</span>
                              </div>
                            </div>
                          </Popup>
                        </CircleMarker>
                      );
                    })}
                </MapContainer>
              </div>

              {/* Pin Slide-Over Drawer */}
              {selectedPin && (
                <div className="absolute bottom-4 left-4 z-[1000] w-80 bg-white dark:bg-navy-400 p-4 rounded-2xl border border-gray-200 dark:border-navy-300 shadow-2xl space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-saffron">{selectedPin.tracking_id}</span>
                    <button onClick={() => setSelectedPin(null)} className="text-gray-400 hover:text-white font-bold text-xs">
                      ✕
                    </button>
                  </div>
                  <h4 className="font-heading font-bold text-sm text-navy dark:text-white line-clamp-2">
                    {selectedPin.title}
                  </h4>
                  <p className="text-xs text-gray-500">
                    {selectedPin.ward_name || 'General'} • {selectedPin.category}
                  </p>
                  <div className="pt-2 border-t border-gray-200 dark:border-navy-300 flex items-center justify-between">
                    <Link
                      to={`/track/${selectedPin.tracking_id}`}
                      className="text-xs font-bold text-saffron hover:underline flex items-center gap-1"
                    >
                      Audit Trail <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* Category Chart & Ward Risk Leaderboard */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="civic-card p-5">
                <h3 className="font-heading font-bold text-sm text-navy dark:text-white mb-4">
                  Grievances by Category
                </h3>
                <div className="h-56">
                  {analytics?.category_breakdown && (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analytics.category_breakdown}>
                        <XAxis dataKey="category" tick={{ fontSize: 10 }} interval={0} tickFormatter={(v) => v.replace('_', ' ').slice(0, 10)} />
                        <YAxis tick={{ fontSize: 10 }} />
                        <Tooltip />
                        <Bar dataKey="count" fill="#F59E0B" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>

              <div className="civic-card p-5">
                <h3 className="font-heading font-bold text-sm text-navy dark:text-white mb-3">
                  Ward SLA Risk Index
                </h3>
                <div className="overflow-x-auto max-h-56 overflow-y-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="sticky top-0 bg-gray-50 dark:bg-navy-300 text-gray-500 font-semibold uppercase text-[10px]">
                      <tr>
                        <th className="py-2 px-3">Ward</th>
                        <th className="py-2 px-3 text-center">Complaints</th>
                        <th className="py-2 px-3 text-center">Breached</th>
                        <th className="py-2 px-3 text-center">Risk Level</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-navy-300">
                      {analytics?.ward_breakdown?.map((w: any) => (
                        <tr key={w.ward_id} className="hover:bg-gray-50 dark:hover:bg-navy-300/40">
                          <td className="py-2 px-3 font-semibold text-navy dark:text-gray-200">{w.ward_name}</td>
                          <td className="py-2 px-3 text-center font-mono">{w.total_complaints}</td>
                          <td className="py-2 px-3 text-center font-mono text-rose-500 font-bold">{w.breached_complaints}</td>
                          <td className="py-2 px-3 text-center">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${w.risk_level === 'high' ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}`}>
                              {w.risk_level}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── TAB 2: PUBLIC TRANSPARENCY & VERIFIED PROOFS ── */}
        {activeTab === 'transparency' && (
          <div className="space-y-8">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-gradient-to-r from-saffron/10 via-transparent to-transparent p-6 rounded-2xl border border-saffron/20">
              <div>
                <h2 className="font-heading font-black text-2xl text-navy dark:text-white">
                  Open City Redressal & Verified Proofs
                </h2>
                <p className="text-xs text-gray-600 dark:text-gray-300 mt-1 max-w-xl">
                  CivicAI guarantees 100% transparent public records. Citizens inspect before-and-after photographs and rate satisfaction for every completed ticket.
                </p>
              </div>
              <Link
                to="/report"
                className="px-5 py-2.5 rounded-xl bg-saffron hover:bg-saffron-500 text-white font-bold text-xs shadow-md transition flex items-center gap-1.5 flex-shrink-0"
              >
                <Camera className="w-4 h-4" /> File New Grievance <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {/* Verified Photo Resolution Gallery (Before/After Slider) */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-heading font-bold text-lg text-navy dark:text-white">
                    Citizen-Verified Resolution Showcase
                  </h3>
                  <p className="text-xs text-gray-500">Interactive before & after comparison sliders submitted by field workers and verified by residents.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {recentResolved.slice(0, 6).map((item) => {
                  const beforeMedia = item.media?.find((m: any) => m.media_type === 'before') || item.media?.[0];
                  const afterMedia = item.media?.find((m: any) => m.media_type === 'after') || item.media?.[1] || beforeMedia;

                  return (
                    <div key={item.id} className="civic-card p-4 space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono font-bold text-saffron">{item.tracking_id}</span>
                        <span className="bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 px-2 py-0.5 rounded-full font-bold uppercase text-[10px]">
                          Verified Resolved
                        </span>
                      </div>

                      <h4 className="font-heading font-bold text-sm text-navy dark:text-white line-clamp-1">
                        {item.title}
                      </h4>

                      <div className="text-xs text-gray-500 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" />
                        <span>{item.ward?.name || 'Dehradun'}</span>
                      </div>

                      {beforeMedia && afterMedia ? (
                        <div className="h-52 rounded-xl overflow-hidden shadow-inner">
                          <BeforeAfterSlider
                            beforeUrl={getMediaUrl(beforeMedia.file_url || beforeMedia.file_path)}
                            afterUrl={getMediaUrl(afterMedia.file_url || afterMedia.file_path)}
                          />
                        </div>
                      ) : (
                        <div className="h-44 bg-gray-100 dark:bg-navy-300 rounded-xl flex items-center justify-center text-xs text-gray-400">
                          Photo proof archive
                        </div>
                      )}

                      <div className="pt-2 border-t border-gray-100 dark:border-navy-300 flex items-center justify-between text-xs">
                        <span className="text-amber-500 font-bold">
                          ★ {item.citizen_rating || 5}.0 rating
                        </span>
                        <Link
                          to={`/track/${item.tracking_id}`}
                          className="font-bold text-saffron hover:underline flex items-center gap-1"
                        >
                          Audit Trail <ArrowRight className="w-3 h-3" />
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Ward SLA Leaderboard */}
            <div className="civic-card p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-heading font-bold text-lg text-navy dark:text-white">
                    Ward SLA Performance Index
                  </h3>
                  <p className="text-xs text-gray-500">Live ranking of municipal wards across Dehradun.</p>
                </div>
                <span className="text-xs font-mono font-bold text-gray-400">Hourly Sync</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-gray-50 dark:bg-navy-300 text-gray-500 font-semibold uppercase text-[10px]">
                    <tr>
                      <th className="py-2.5 px-4">Ward</th>
                      <th className="py-2.5 px-4 text-center">Complaints</th>
                      <th className="py-2.5 px-4 text-center">Resolved</th>
                      <th className="py-2.5 px-4 text-center">SLA Compliance</th>
                      <th className="py-2.5 px-4 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-navy-300">
                    {analytics?.ward_breakdown?.map((w: any) => {
                      const compliance =
                        w.total_complaints > 0
                          ? Math.round((1 - w.breached_complaints / w.total_complaints) * 100)
                          : 100;
                      return (
                        <tr key={w.ward_id} className="hover:bg-gray-50 dark:hover:bg-navy-300/40">
                          <td className="py-3 px-4 font-bold text-navy dark:text-white">{w.ward_name}</td>
                          <td className="py-3 px-4 text-center font-mono">{w.total_complaints}</td>
                          <td className="py-3 px-4 text-center font-mono text-emerald-600 font-bold">{w.resolved_complaints}</td>
                          <td className="py-3 px-4 text-center font-mono font-bold">{compliance}%</td>
                          <td className="py-3 px-4 text-center">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                compliance >= 90
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : compliance >= 75
                                  ? 'bg-amber-100 text-amber-700'
                                  : 'bg-rose-100 text-rose-700'
                              }`}
                            >
                              {compliance >= 90 ? 'High Performing' : compliance >= 75 ? 'Acceptable' : 'Attention Needed'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ── TAB 3: OFFICER QUEUE & KANBAN ── */}
        {activeTab === 'officer' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-heading font-black text-xl text-navy dark:text-white">
                  Officer Dispatch & Triage Kanban
                </h2>
                <p className="text-xs text-gray-500">Review tickets, execute SLA escalations, or reassign with mandatory logged justification.</p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={officerFilterStatus}
                  onChange={(e) => setOfficerFilterStatus(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-gray-200 dark:border-navy-300 bg-white dark:bg-navy-400 text-xs font-bold"
                >
                  <option value="">All Statuses</option>
                  <option value="submitted">New / Triaged</option>
                  <option value="assigned">Assigned</option>
                  <option value="in_progress">In Progress</option>
                  <option value="resolved">Resolved</option>
                </select>
              </div>
            </div>

            {/* Kanban Columns */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {[
                { key: 'submitted', label: 'New / Triaged', color: 'border-blue-500' },
                { key: 'assigned', label: 'Assigned', color: 'border-saffron' },
                { key: 'in_progress', label: 'In Progress', color: 'border-amber-500' },
                { key: 'resolved', label: 'Resolved', color: 'border-emerald-500' },
              ].map((col) => {
                const colTickets = officerTickets.filter((t) =>
                  col.key === 'submitted'
                    ? t.status === 'submitted' || t.status === 'ai_triaged'
                    : t.status === col.key
                );

                return (
                  <div key={col.key} className={`civic-card p-3 border-t-4 ${col.color} space-y-3 min-h-[420px]`}>
                    <div className="flex items-center justify-between text-xs font-bold text-gray-500 uppercase">
                      <span>{col.label}</span>
                      <span className="font-mono bg-gray-100 dark:bg-navy-300 px-2 py-0.5 rounded-full text-[10px]">
                        {colTickets.length}
                      </span>
                    </div>

                    <div className="space-y-2.5 max-h-[500px] overflow-y-auto">
                      {colTickets.map((ticket) => (
                        <div
                          key={ticket.id}
                          onClick={() => setOfficerSelectedTicket(ticket)}
                          className="p-3 rounded-xl bg-gray-50 dark:bg-navy-300 hover:bg-white dark:hover:bg-navy-200 border border-gray-200/60 dark:border-navy-200 cursor-pointer shadow-sm hover:shadow transition space-y-1.5"
                        >
                          <div className="flex items-center justify-between text-[10px]">
                            <span className="font-mono font-bold text-saffron">{ticket.tracking_id}</span>
                            <span className="font-mono uppercase font-bold text-rose-600">{ticket.priority}</span>
                          </div>
                          <div className="font-bold text-xs text-navy dark:text-white line-clamp-2">
                            {ticket.title}
                          </div>
                          <div className="text-[10px] text-gray-500">
                            {ticket.ward?.name || 'Dehradun'} • {ticket.category}
                          </div>
                          {ticket.is_sla_breached && (
                            <div className="text-[9px] font-bold text-rose-600 bg-rose-50 dark:bg-rose-950/40 p-1 rounded">
                              ⚠️ SLA Breached ({ticket.escalation_level || 'L1'})
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Officer Ticket Detail Modal */}
            {officerSelectedTicket && (
              <div className="fixed inset-0 z-[2000] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
                <div className="bg-white dark:bg-navy-400 max-w-md w-full rounded-2xl p-5 border border-gray-200 dark:border-navy-300 shadow-2xl space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-saffron text-sm">{officerSelectedTicket.tracking_id}</span>
                    <button onClick={() => setOfficerSelectedTicket(null)} className="text-gray-400 hover:text-white font-bold text-sm">
                      ✕
                    </button>
                  </div>

                  <div>
                    <h3 className="font-heading font-bold text-base text-navy dark:text-white">
                      {officerSelectedTicket.title}
                    </h3>
                    <p className="text-xs text-gray-500 mt-1">{officerSelectedTicket.description}</p>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="p-2 bg-gray-50 dark:bg-navy-300 rounded-lg">
                      <span className="text-[10px] text-gray-400 block uppercase">Category</span>
                      <span className="font-semibold text-navy dark:text-white">{officerSelectedTicket.category}</span>
                    </div>
                    <div className="p-2 bg-gray-50 dark:bg-navy-300 rounded-lg">
                      <span className="text-[10px] text-gray-400 block uppercase">Priority</span>
                      <span className="font-bold text-rose-600 uppercase">{officerSelectedTicket.priority}</span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-gray-200 dark:border-navy-300 flex items-center justify-between gap-2">
                    <button
                      onClick={() => setReassignModalOpen(true)}
                      className="flex-1 py-2 rounded-xl bg-saffron hover:bg-saffron-500 text-white font-bold text-xs shadow-sm transition"
                    >
                      Reassign Ticket (Mandatory Reason)
                    </button>
                    <Link
                      to={`/track/${officerSelectedTicket.tracking_id}`}
                      className="px-3 py-2 rounded-xl border border-gray-200 dark:border-navy-300 text-xs font-bold text-navy dark:text-white hover:bg-gray-50"
                    >
                      Audit
                    </Link>
                  </div>
                </div>
              </div>
            )}

            {/* Reassign Reason Modal */}
            {reassignModalOpen && (
              <div className="fixed inset-0 z-[2100] bg-black/60 flex items-center justify-center p-4">
                <div className="bg-white dark:bg-navy-400 max-w-sm w-full rounded-2xl p-5 border border-gray-200 dark:border-navy-300 shadow-2xl space-y-3">
                  <h4 className="font-heading font-bold text-sm text-navy dark:text-white">
                    Mandatory Reassignment Justification (F5)
                  </h4>
                  <p className="text-xs text-gray-500">Every ticket reassignment is recorded in the permanent audit trail.</p>

                  <div>
                    <label className="text-xs font-bold text-navy dark:text-gray-300 block mb-1">Select Field Operative</label>
                    <select
                      value={reassignUserId}
                      onChange={(e) => setReassignUserId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-navy-300 bg-white dark:bg-navy-300 text-xs text-navy dark:text-white"
                    >
                      <option value="">Choose worker...</option>
                      {officerUsers.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.full_name} ({u.role})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-navy dark:text-gray-300 block mb-1">Audit Reason</label>
                    <textarea
                      rows={3}
                      value={reassignReason}
                      onChange={(e) => setReassignReason(e.target.value)}
                      placeholder="e.g. Specialized heavy excavator required from Central Depo..."
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-navy-300 bg-white dark:bg-navy-300 text-xs text-navy dark:text-white"
                    />
                  </div>

                  <div className="flex items-center gap-2 pt-2">
                    <button
                      onClick={() => setReassignModalOpen(false)}
                      className="flex-1 py-2 rounded-xl border border-gray-200 dark:border-navy-300 text-xs font-bold text-gray-500"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleReassign}
                      className="flex-1 py-2 rounded-xl bg-saffron hover:bg-saffron-500 text-white text-xs font-bold shadow-sm"
                    >
                      Confirm & Log
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── TAB 4: EXECUTIVE REPORTS & ANALYTICS ── */}
        {activeTab === 'reports' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-heading font-black text-xl text-navy dark:text-white">
                  Executive Monthly Intelligence Reports (F9)
                </h2>
                <p className="text-xs text-gray-500">
                  Automated high-resolution ReportLab PDF documents, raw complaint CSV datasets, and interactive HTML previews.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="civic-card p-5 space-y-4 text-center">
                <div className="w-12 h-12 rounded-2xl bg-rose-500/10 text-rose-500 flex items-center justify-center mx-auto">
                  <FileDown className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-heading font-bold text-base text-navy dark:text-white">Executive PDF Report</h3>
                  <p className="text-xs text-gray-500 mt-1">
                    Printable ReportLab executive summary containing ward risk rankings, department compliance, and AI triage accuracy.
                  </p>
                </div>
                <button
                  onClick={() => handleExport('pdf')}
                  className="w-full py-2.5 rounded-xl bg-saffron hover:bg-saffron-500 text-white font-bold text-xs shadow-md transition flex items-center justify-center gap-1.5"
                >
                  <FileDown className="w-4 h-4" /> Download PDF Report
                </button>
              </div>

              <div className="civic-card p-5 space-y-4 text-center">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center mx-auto">
                  <FileDown className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-heading font-bold text-base text-navy dark:text-white">Raw Grievance CSV</h3>
                  <p className="text-xs text-gray-500 mt-1">
                    Full CSV export containing all 800 complaint records with coordinates, citizen ratings, timestamps, and SLA breach flags.
                  </p>
                </div>
                <button
                  onClick={() => handleExport('csv')}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition flex items-center justify-center gap-1.5"
                >
                  <FileDown className="w-4 h-4" /> Export CSV Data
                </button>
              </div>

              <div className="civic-card p-5 space-y-4 text-center">
                <div className="w-12 h-12 rounded-2xl bg-blue-500/10 text-blue-500 flex items-center justify-center mx-auto">
                  <ExternalLink className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-heading font-bold text-base text-navy dark:text-white">HTML Preview Portal</h3>
                  <p className="text-xs text-gray-500 mt-1">
                    Lightweight standalone HTML executive briefing formatted for mobile briefing and fast in-browser preview.
                  </p>
                </div>
                <button
                  onClick={() => handleExport('html')}
                  className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md transition flex items-center justify-center gap-1.5"
                >
                  <ExternalLink className="w-4 h-4" /> Open HTML Preview
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
