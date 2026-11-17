import { useEffect, useState } from 'react';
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
  ShieldAlert,
  Clock,
  Sparkles,
  FileDown,
  Layers,
  CheckCircle2,
  AlertTriangle,
  ArrowUpRight,
  RefreshCw,
  ExternalLink,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import Navbar from '../components/layout/Navbar';
import api, { getApiUrl } from '../services/api';
import toast from 'react-hot-toast';

function MapRecenter({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, 12);
  }, [center, map]);
  return null;
}

export default function AdminCommandCenterPage() {
  const [analytics, setAnalytics] = useState<any>(null);
  const [geoData, setGeoData] = useState<{
    complaints: any;
    wards: any;
    hotspots: any;
  } | null>(null);
  const [dailyBrief, setDailyBrief] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showBrief, setShowBrief] = useState(true);

  // Layer toggles
  const [showComplaints, setShowComplaints] = useState(true);
  const [showBreachesOnly, setShowBreachesOnly] = useState(false);
  const [showWards, setShowWards] = useState(true);
  const [showHotspots, setShowHotspots] = useState(true);

  // Selected complaint for drawer
  const [selectedComplaint, setSelectedComplaint] = useState<any>(null);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [resAnalytics, resGeo, resBrief] = await Promise.all([
        api.get('/admin/analytics'),
        api.get('/admin/geo-layers'),
        api.get('/admin/daily-brief'),
      ]);
      setAnalytics(resAnalytics.data);
      setGeoData(resGeo.data);
      setDailyBrief(resBrief.data);
    } catch {
      toast.error('Failed to load command center live data');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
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

  const getPriorityColor = (priority: string, isBreached: boolean) => {
    if (isBreached) return '#F43F5E'; // Coral red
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
    total_complaints: 0,
    resolved_complaints: 0,
    sla_compliance_rate: 100,
    avg_resolution_hours: 24,
    citizen_satisfaction: 4.8,
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-navy flex flex-col font-sans">
      <Navbar />

      {/* Command Center Action Bar */}
      <div className="bg-white dark:bg-navy-400 border-b border-gray-200 dark:border-navy-300 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-3 h-3 rounded-full bg-emerald-500 animate-pulse" />
          <div>
            <h1 className="font-heading font-black text-lg text-navy dark:text-white leading-tight">
              Dehradun Civic Command Center
            </h1>
            <p className="text-xs text-gray-500 dark:text-gray-400 font-mono">
              Live GIS Triage & SLA Surveillance Feed
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => fetchData()}
            disabled={isLoading}
            className="p-2 rounded-xl border border-gray-200 dark:border-navy-300 hover:bg-gray-50 dark:hover:bg-navy text-gray-600 dark:text-gray-300 transition"
            title="Refresh feed"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>

          {/* Export Dropdown / Buttons */}
          <div className="flex items-center gap-1.5 bg-gray-100 dark:bg-navy p-1 rounded-xl">
            <button
              onClick={() => handleExport('pdf')}
              className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-navy-400 text-xs font-bold text-navy dark:text-white shadow-sm hover:text-saffron transition flex items-center gap-1"
            >
              <FileDown className="w-3.5 h-3.5 text-rose-500" /> PDF Report
            </button>
            <button
              onClick={() => handleExport('csv')}
              className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-navy-400 text-xs font-bold text-navy dark:text-white shadow-sm hover:text-saffron transition flex items-center gap-1"
            >
              <FileDown className="w-3.5 h-3.5 text-emerald-500" /> CSV
            </button>
            <button
              onClick={() => handleExport('html')}
              className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-navy-400 text-xs font-bold text-navy dark:text-white shadow-sm hover:text-saffron transition flex items-center gap-1"
            >
              <ExternalLink className="w-3.5 h-3.5 text-blue-500" /> HTML
            </button>
          </div>
        </div>
      </div>

      <main className="flex-1 p-4 sm:p-6 space-y-5 max-w-7xl mx-auto w-full">
        {/* KPI Strip */}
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
              SLA Compliance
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
              Avg Resolution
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
              Clustered by HDBSCAN
            </div>
          </div>

          <div className="civic-card p-4 col-span-2 md:col-span-1">
            <div className="text-xs font-bold text-gray-400 uppercase tracking-wider">
              Citizen Rating
            </div>
            <div className="text-2xl font-black text-amber-500 mt-1">
              ★ {kpis.citizen_satisfaction}
            </div>
            <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-1">
              Verified Resolution Score
            </div>
          </div>
        </div>

        {/* E9 AI Daily Brief Accordion */}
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
                  CivicAI Daily Intelligence Briefing
                </h3>
                <span className="text-[10px] bg-saffron/20 text-saffron px-2 py-0.5 rounded-full font-mono uppercase font-bold">
                  AI Generated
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

        {/* GIS Map & Control Container */}
        <div className="civic-card p-0 overflow-hidden relative shadow-lg">
          {/* Map Layer Toolbar Overlaid */}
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
              <ShieldAlert className="w-3 h-3" /> Breaches Only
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

          {/* Leaflet Map */}
          <div className="h-[520px] w-full">
            <MapContainer
              center={[30.3165, 78.0322]}
              zoom={12}
              style={{ height: '100%', width: '100%' }}
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <MapRecenter center={[30.3165, 78.0322]} />

              {/* Wards Choropleth Layer */}
              {showWards && geoData?.wards?.features && (
                <GeoJSON
                  key={`wards-${geoData.wards.features.length}`}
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

              {/* Hotspots Layer */}
              {showHotspots && geoData?.hotspots?.features && (
                <GeoJSON
                  key={`hotspots-${geoData.hotspots.features.length}`}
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

              {/* Complaints Circle Markers */}
              {showComplaints &&
                geoData?.complaints?.features?.map((feat: any) => {
                  const props = feat.properties;
                  const [lng, lat] = feat.geometry.coordinates;
                  if (showBreachesOnly && !props.is_sla_breached) return null;

                  const color = getPriorityColor(props.priority, props.is_sla_breached);

                  return (
                    <CircleMarker
                      key={`marker-${props.id}`}
                      center={[lat, lng]}
                      radius={props.is_sla_breached ? 9 : 6}
                      pathOptions={{
                        color: props.is_sla_breached ? '#FFFFFF' : color,
                        weight: props.is_sla_breached ? 2 : 1,
                        fillColor: color,
                        fillOpacity: 0.85,
                      }}
                      eventHandlers={{
                        click: () => setSelectedComplaint(props),
                      }}
                    >
                      <Popup>
                        <div className="p-1 max-w-[220px]">
                          <div className="font-mono text-[10px] text-gray-500">
                            {props.tracking_id}
                          </div>
                          <div className="font-bold text-xs text-navy mt-0.5">
                            {props.title}
                          </div>
                          <div className="mt-1 flex items-center justify-between text-[10px]">
                            <span className="capitalize font-semibold text-gray-600">
                              {props.category}
                            </span>
                            <span className="font-mono uppercase font-bold text-rose-600">
                              {props.priority}
                            </span>
                          </div>
                          {props.is_sla_breached && (
                            <div className="mt-1 text-[10px] font-bold text-rose-600 bg-rose-50 p-1 rounded">
                              ⚠️ SLA Breached ({props.escalation_level || 'L1'})
                            </div>
                          )}
                        </div>
                      </Popup>
                    </CircleMarker>
                  );
                })}
            </MapContainer>
          </div>

          {/* Slide-Over Drawer for Selected Complaint */}
          {selectedComplaint && (
            <div className="absolute bottom-4 left-4 z-[1000] w-80 bg-white dark:bg-navy-400 p-4 rounded-2xl border border-gray-200 dark:border-navy-300 shadow-2xl space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-saffron">
                  {selectedComplaint.tracking_id}
                </span>
                <button
                  onClick={() => setSelectedComplaint(null)}
                  className="text-gray-400 hover:text-gray-600 dark:hover:text-white text-xs font-bold"
                >
                  ✕
                </button>
              </div>

              <div>
                <h4 className="font-heading font-bold text-sm text-navy dark:text-white line-clamp-2">
                  {selectedComplaint.title}
                </h4>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  {selectedComplaint.ward_name || 'General City'} • {selectedComplaint.category}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    selectedComplaint.is_sla_breached
                      ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400'
                      : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                  }`}
                >
                  {selectedComplaint.is_sla_breached ? 'SLA Overdue' : 'SLA Active'}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-gray-100 dark:bg-navy-300 text-gray-700 dark:text-gray-300">
                  {selectedComplaint.status}
                </span>
              </div>

              <div className="pt-2 border-t border-gray-200 dark:border-navy-300 flex items-center justify-between">
                <a
                  href={`/track/${selectedComplaint.tracking_id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-bold text-saffron hover:underline"
                >
                  View Timeline <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          )}
        </div>

        {/* Analytics Breakdown Row: Categories Chart & Ward Risk Leaderboard */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Category Distribution Chart */}
          <div className="civic-card p-5">
            <h3 className="font-heading font-bold text-sm text-navy dark:text-white mb-4">
              Grievances by Category
            </h3>
            <div className="h-56">
              {analytics?.category_breakdown && (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.category_breakdown}>
                    <XAxis
                      dataKey="category"
                      tick={{ fontSize: 10 }}
                      interval={0}
                      tickFormatter={(v) => v.replace('_', ' ').slice(0, 10)}
                    />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#F59E0B" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Ward Risk Breakdown */}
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
                      <td className="py-2 px-3 font-semibold text-navy dark:text-gray-200">
                        {w.ward_name}
                      </td>
                      <td className="py-2 px-3 text-center font-mono">{w.total_complaints}</td>
                      <td className="py-2 px-3 text-center font-mono text-rose-500 font-bold">
                        {w.breached_complaints}
                      </td>
                      <td className="py-2 px-3 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            w.risk_level === 'high'
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400'
                              : w.risk_level === 'medium'
                              ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400'
                              : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                          }`}
                        >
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
      </main>
    </div>
  );
}
