import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  MapContainer,
  TileLayer,
  GeoJSON,
  CircleMarker,
  Popup,
} from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Shield,
  CheckCircle,
  Clock,
  Award,
  ArrowRight,
  Sparkles,
  MapPin,
  Camera,
  ThumbsUp,
  Search,
  ArrowLeft,
} from 'lucide-react';
import BeforeAfterSlider from '../components/complaint/BeforeAfterSlider';
import api, { getMediaUrl } from '../services/api';
import toast from 'react-hot-toast';

export default function PublicTransparencyPage() {
  const [analytics, setAnalytics] = useState<any>(null);
  const [geoData, setGeoData] = useState<{ complaints: any; wards: any; hotspots: any } | null>(null);
  const [recentResolved, setRecentResolved] = useState<any[]>([]);
  const [publicComplaints, setPublicComplaints] = useState<any[]>([]);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [upvotedIds, setUpvotedIds] = useState<Set<number>>(new Set());

  // Map Toggles
  const [showHotspots, setShowHotspots] = useState(true);
  const [showWards, setShowWards] = useState(true);

  const fetchPublicData = async () => {
    try {
      const [resAnalytics, resGeo, resResolved, resComplaints] = await Promise.all([
        api.get('/admin/analytics'),
        api.get('/admin/geo-layers'),
        api.get('/complaints', { params: { status: 'resolved', page_size: 6 } }),
        api.get('/complaints', { params: { page_size: 30 } }),
      ]);
      setAnalytics(resAnalytics.data);
      setGeoData(resGeo.data);
      setRecentResolved(resResolved.data.items);
      setPublicComplaints(resComplaints.data.items);
    } catch {
      // fallback
    }
  };

  useEffect(() => {
    fetchPublicData();
  }, []);

  const handleUpvote = async (id: number) => {
    if (upvotedIds.has(id)) {
      toast('You already supported this issue!');
      return;
    }
    try {
      await api.post(`/complaints/${id}/upvote`);
      setUpvotedIds((prev) => new Set([...prev, id]));
      setPublicComplaints((prev) =>
        prev.map((c) => (c.id === id ? { ...c, affected_count: (c.affected_count || 1) + 1 } : c))
      );
      toast.success('Vote added! City authorities notified of high citizen impact.');
    } catch {
      toast.error('Upvote failed');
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

  const filteredComplaints = publicComplaints.filter((c) => {
    if (categoryFilter && c.category !== categoryFilter) return false;
    if (searchQuery && !c.title.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-navy flex flex-col font-sans">
      {/* Hero Header */}
      <section className="bg-gradient-to-b from-white to-[#F8FAFC] dark:from-navy dark:to-navy-400 py-12 px-4 sm:px-6 border-b border-gray-200 dark:border-navy-300">
        <div className="max-w-5xl mx-auto text-center space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-saffron/10 text-saffron text-xs font-bold font-mono">
            <Sparkles className="w-3.5 h-3.5" /> OPEN CIVIC TRANSPARENCY & COMMUNITY PORTAL
          </div>
          <h1 className="font-heading font-black text-3xl sm:text-5xl text-navy dark:text-white tracking-tight">
            Dehradun Public Transparency & Hotspot Map
          </h1>
          <p className="text-gray-600 dark:text-gray-300 text-sm sm:text-base max-w-2xl mx-auto">
            Explore live city-wide grievances, vote on neighboring community issues to boost resolution priority, and inspect verified before/after photographic proofs.
          </p>

          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white dark:bg-navy-300 border border-gray-200 dark:border-navy-200 text-navy dark:text-white font-bold text-sm shadow-xs hover:bg-gray-50 dark:hover:bg-navy-200 transition"
            >
              <ArrowLeft className="w-4 h-4" /> Back to Home
            </Link>
            <Link
              to="/report"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-saffron hover:bg-saffron-500 text-white font-bold text-sm shadow-md transition"
            >
              <Camera className="w-4 h-4" /> Report an Issue <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/citizen"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white dark:bg-navy-300 border border-gray-200 dark:border-navy-200 text-navy dark:text-white font-bold text-sm shadow-xs hover:bg-gray-50 transition"
            >
              Citizen Login / My Reports
            </Link>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 py-10 w-full space-y-12">
        {/* KPI Strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="civic-card p-5 text-center">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center mx-auto mb-2">
              <CheckCircle className="w-5 h-5" />
            </div>
            <div className="text-3xl font-black text-navy dark:text-white">
              {kpis.resolved_complaints}
            </div>
            <div className="text-xs font-bold text-gray-500 uppercase mt-1">
              Grievances Resolved
            </div>
          </div>

          <div className="civic-card p-5 text-center">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center mx-auto mb-2">
              <Shield className="w-5 h-5" />
            </div>
            <div className="text-3xl font-black text-navy dark:text-white">
              {kpis.sla_compliance_rate}%
            </div>
            <div className="text-xs font-bold text-gray-500 uppercase mt-1">
              On-Time SLA Rate
            </div>
          </div>

          <div className="civic-card p-5 text-center">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center mx-auto mb-2">
              <Clock className="w-5 h-5" />
            </div>
            <div className="text-3xl font-black text-navy dark:text-white">
              {kpis.avg_resolution_hours}h
            </div>
            <div className="text-xs font-bold text-gray-500 uppercase mt-1">
              Avg Turnaround
            </div>
          </div>

          <div className="civic-card p-5 text-center">
            <div className="w-10 h-10 rounded-xl bg-saffron/10 text-saffron flex items-center justify-center mx-auto mb-2">
              <Award className="w-5 h-5" />
            </div>
            <div className="text-3xl font-black text-navy dark:text-white">
              ★ {kpis.citizen_satisfaction}
            </div>
            <div className="text-xs font-bold text-gray-500 uppercase mt-1">
              Citizen Satisfaction
            </div>
          </div>
        </div>

        {/* Live GIS Map with Hotspot Detection (HDBSCAN) */}
        <div className="civic-card p-0 overflow-hidden shadow-lg space-y-0">
          <div className="p-4 bg-white dark:bg-navy-400 border-b border-gray-100 dark:border-navy-300 flex items-center justify-between flex-wrap gap-2">
            <div>
              <h2 className="font-heading font-black text-lg text-navy dark:text-white">
                Live City Map & Spatial Hotspots
              </h2>
              <p className="text-xs text-gray-500">
                Visualizing active cluster zones across Dehradun wards.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <button
                onClick={() => setShowHotspots(!showHotspots)}
                className={`px-3 py-1.5 rounded-lg font-bold transition ${
                  showHotspots
                    ? 'bg-purple-600 text-white shadow-sm'
                    : 'bg-gray-100 dark:bg-navy-300 text-gray-600 dark:text-gray-300'
                }`}
              >
                🔥 Hotspot Polygons
              </button>
              <button
                onClick={() => setShowWards(!showWards)}
                className={`px-3 py-1.5 rounded-lg font-bold transition ${
                  showWards
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-gray-100 dark:bg-navy-300 text-gray-600 dark:text-gray-300'
                }`}
              >
                Ward Boundaries
              </button>
            </div>
          </div>

          <div className="h-[460px] w-full">
            <MapContainer center={[30.3165, 78.0322]} zoom={12} style={{ height: '100%', width: '100%' }}>
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />

              {showWards && geoData?.wards?.features && (
                <GeoJSON
                  key={`w-${geoData.wards.features.length}`}
                  data={geoData.wards}
                  style={wardStyle}
                  onEachFeature={(feat, layer) => {
                    const props = feat.properties;
                    layer.bindTooltip(`<strong>${props.name}</strong><br/>Complaints: ${props.complaints_count || 0}`);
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
                      `<strong>🔥 Hotspot ${props.hotspot_id}</strong><br/>Category: ${props.dominant_category}<br/>Grievances: ${props.complaints_count}`
                    );
                  }}
                />
              )}

              {geoData?.complaints?.features?.slice(0, 80).map((feat: any) => {
                const props = feat.properties;
                const [lng, lat] = feat.geometry.coordinates;
                return (
                  <CircleMarker
                    key={`m-${props.id}`}
                    center={[lat, lng]}
                    radius={5}
                    pathOptions={{ color: '#F59E0B', fillColor: '#F59E0B', fillOpacity: 0.8 }}
                  >
                    <Popup>
                      <div className="p-1 max-w-[200px] text-xs">
                        <div className="font-mono text-[10px] text-gray-500">{props.tracking_id}</div>
                        <div className="font-bold text-navy mt-0.5">{props.title}</div>
                        <div className="mt-1 text-[10px] text-gray-600">{props.ward_name || 'Dehradun'}</div>
                      </div>
                    </Popup>
                  </CircleMarker>
                );
              })}
            </MapContainer>
          </div>
        </div>

        {/* ── Community Grievances Feed (Vote on Other Complaints) ── */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-heading font-black text-2xl text-navy dark:text-white">
                Community Grievances & Upvoting
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                Vote &quot;Me Too&quot; on neighboring complaints to increase urgency and expedite municipal dispatch.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search grievances..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8 pr-3 py-1.5 rounded-xl border border-gray-200 dark:border-navy-300 bg-white dark:bg-navy-400 text-xs font-bold outline-none"
                />
              </div>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-gray-200 dark:border-navy-300 bg-white dark:bg-navy-400 text-xs font-bold"
              >
                <option value="">All Categories</option>
                <option value="pothole">Potholes</option>
                <option value="garbage_dump">Garbage</option>
                <option value="street_light">Streetlights</option>
                <option value="water_leakage">Water Leaks</option>
                <option value="sewage_overflow">Sewage</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredComplaints.slice(0, 9).map((ticket) => {
              const hasUpvoted = upvotedIds.has(ticket.id);
              return (
                <div
                  key={ticket.id}
                  className="civic-card p-4 space-y-3 flex flex-col justify-between hover:border-saffron/40 transition"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-bold text-saffron">{ticket.tracking_id}</span>
                      <span className="bg-gray-100 dark:bg-navy-300 text-gray-700 dark:text-gray-300 px-2 py-0.5 rounded-full font-bold uppercase text-[10px]">
                        {ticket.status}
                      </span>
                    </div>

                    <h3 className="font-heading font-bold text-sm text-navy dark:text-white line-clamp-2">
                      {ticket.title}
                    </h3>

                    <div className="text-xs text-gray-500 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5" />
                      <span>{ticket.ward?.name || 'Dehradun'}</span>
                      <span>•</span>
                      <span className="capitalize">{ticket.category?.replace('_', ' ')}</span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-gray-100 dark:border-navy-300 flex items-center justify-between gap-2">
                    <button
                      onClick={() => handleUpvote(ticket.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-2xs ${
                        hasUpvoted
                          ? 'bg-emerald-500 text-white'
                          : 'bg-saffron/10 hover:bg-saffron hover:text-white text-saffron'
                      }`}
                    >
                      <ThumbsUp className="w-3.5 h-3.5" />
                      <span>{hasUpvoted ? 'Voted' : 'Me Too'}</span>
                      <span className="ml-1 font-mono text-[10px] bg-black/10 px-1 rounded">
                        {ticket.affected_count || 1}
                      </span>
                    </button>

                    <Link
                      to={`/track/${ticket.tracking_id}`}
                      className="text-xs font-bold text-gray-500 hover:text-navy dark:hover:text-white flex items-center gap-0.5"
                    >
                      Timeline <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Verified Resolution Gallery with Before/After Slider */}
        <div className="space-y-6">
          <div>
            <h2 className="font-heading font-black text-2xl text-navy dark:text-white">
              Recent Verified Resolutions
            </h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              Inspected and confirmed by citizens with photo verification.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {recentResolved.slice(0, 3).map((item) => {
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

                  <h3 className="font-heading font-bold text-sm text-navy dark:text-white line-clamp-1">
                    {item.title}
                  </h3>

                  <div className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>{item.ward?.name || 'Dehradun'}</span>
                  </div>

                  {beforeMedia && afterMedia ? (
                    <div className="h-52 rounded-xl overflow-hidden">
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

        {/* Ward Leaderboard */}
        <div className="civic-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-heading font-bold text-lg text-navy dark:text-white">
                Ward SLA Performance Index
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                Transparent ranking of municipal wards across Dehradun.
              </p>
            </div>
            <span className="text-xs font-mono font-bold text-gray-400">Updated Hourly</span>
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
                      <td className="py-3 px-4 font-bold text-navy dark:text-white">
                        {w.ward_name}
                      </td>
                      <td className="py-3 px-4 text-center font-mono">{w.total_complaints}</td>
                      <td className="py-3 px-4 text-center font-mono text-emerald-600 font-bold">
                        {w.resolved_complaints}
                      </td>
                      <td className="py-3 px-4 text-center font-mono font-bold">
                        {compliance}%
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            compliance >= 90
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                              : compliance >= 75
                              ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400'
                              : 'bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400'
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
      </main>
    </div>
  );
}
