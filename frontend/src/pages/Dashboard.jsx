import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
  ShieldAlert, 
  UserX, 
  Car, 
  AlertTriangle, 
  Video, 
  Activity, 
  Eye, 
  ChevronRight, 
  Clock, 
  CheckCircle,
  ExternalLink,
  ShieldCheck,
  Cpu,
  Layers,
  Radio
} from 'lucide-react';
import StatsCard from '../components/StatsCard';
import api from '../services/api';

const Dashboard = ({ status, stats }) => {
  const [recentAlerts, setRecentAlerts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAlerts = async () => {
      try {
        const res = await api.getAlerts({ limit: 6 });
        setRecentAlerts(res.data.alerts || []);
      } catch (e) {
        console.warn("Failed to fetch dashboard alerts:", e);
      } finally {
        setLoading(false);
      }
    };

    fetchAlerts();
    const interval = setInterval(fetchAlerts, 3000);
    return () => clearInterval(interval);
  }, []);

  const isCamOnline = status?.camera?.is_connected && status?.camera?.is_running;
  const isStrict = status?.security_schedule?.is_strict_active;

  return (
    <div className="space-y-6">
      {/* Top Banner & Status Header */}
      <div className="soc-card p-5 relative overflow-hidden bg-gradient-to-r from-[#0b1220] via-[#0d172c] to-[#082032]/60 border border-slate-800/90 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <span className="badge badge-cyan flex items-center gap-1.5">
                <Radio size={11} className="animate-pulse text-cyan-400" />
                SOC Command Center
              </span>
              <span className="text-xs text-slate-400 font-mono">
                System Time: {status?.timestamp?.split(' ')[1] || 'Synchronized'}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
              Intelligent CCTV Perimeter Fencing & Intrusion Detection
            </h2>
            <p className="text-xs text-slate-400 max-w-2xl font-medium leading-relaxed">
              Real-time deep learning surveillance with YOLO11n object tracking, interactive polygonal restricted boundaries, direction-sensitive tripwire analysis, and automated acoustic sirens.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link to="/monitoring" className="btn-primary shadow-lg shadow-cyan-900/40">
              <Eye size={15} /> Open Live Feed
            </Link>
            <Link to="/fence" className="btn-secondary">
              <ShieldAlert size={15} /> Edit Boundaries
            </Link>
          </div>
        </div>
      </div>

      {/* Primary KPI Metrics 5-Card Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <StatsCard
          title="Total Intrusions"
          value={stats?.total_intrusions ?? 0}
          subtext="Total database logs"
          icon={ShieldAlert}
          color="cyan"
          badge={{ label: "Audit Total", value: "ALL" }}
        />
        <StatsCard
          title="Today's Incidents"
          value={stats?.today_count ?? 0}
          subtext="Breaches today"
          icon={Activity}
          color="emerald"
          badge={{ label: "Daily Rate", value: "TODAY" }}
        />
        <StatsCard
          title="Critical Alerts"
          value={stats?.critical_count ?? 0}
          subtext="Unauthorized humans"
          icon={AlertTriangle}
          color="red"
          badge={{ label: "Priority", value: "CRITICAL" }}
        />
        <StatsCard
          title="Human Intrusions"
          value={stats?.human_count ?? 0}
          subtext="Pedestrian crosses"
          icon={UserX}
          color="orange"
          badge={{ label: "Target", value: "PERSON" }}
        />
        <StatsCard
          title="Vehicle Intrusions"
          value={stats?.vehicle_count ?? 0}
          subtext="Car, Bike, Truck"
          icon={Car}
          color="purple"
          badge={{ label: "Target", value: "VEHICLES" }}
        />
      </div>

      {/* Main Content Layout: Live Preview & Recent Events */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column (5 cols): Camera Status & Live Snapshot Preview */}
        <div className="soc-card p-5 space-y-4 lg:col-span-5 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
              <h3 className="font-bold text-sm text-white flex items-center gap-2">
                <Video size={16} className="text-cyan-400" />
                Live Video Surveillance
              </h3>
              <span className={`badge ${isCamOnline ? 'badge-safe' : 'badge-critical'}`}>
                {isCamOnline ? 'ONLINE' : 'STANDBY'}
              </span>
            </div>

            {/* Snapshot Container */}
            <div className="relative rounded-xl overflow-hidden aspect-video bg-black border border-slate-800 flex items-center justify-center group shadow-inner">
              {isCamOnline ? (
                <img
                  src={api.getSnapshotUrl()}
                  alt="Camera snapshot"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="text-center p-6 space-y-2">
                  <div className="w-12 h-12 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center mx-auto text-slate-500">
                    <Video size={24} />
                  </div>
                  <p className="text-xs font-semibold text-slate-300">Surveillance Stream in Standby</p>
                  <p className="text-[11px] text-slate-500 max-w-xs mx-auto">
                    Camera capture is currently paused. Click below to start monitoring.
                  </p>
                  <Link to="/monitoring" className="btn-primary text-xs mt-2 inline-flex">
                    <Eye size={13} /> Start Camera Feed
                  </Link>
                </div>
              )}
              
              {isCamOnline && (
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent flex items-end justify-between p-3">
                  <div className="text-[11px] font-mono text-slate-300">
                    Res: <strong className="text-cyan-400">{status?.camera?.resolution || '640x480'}</strong>
                  </div>
                  <div className="text-[11px] font-mono text-emerald-400 font-semibold">
                    YOLO11n + ByteTrack
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* AI Engine Status Details Strip */}
          <div className="space-y-2 pt-3 border-t border-slate-800/80 text-xs text-slate-300">
            <div className="flex justify-between items-center py-1">
              <span className="text-slate-400 font-medium">Security Mode:</span>
              <span className="font-semibold font-mono">
                {isStrict ? (
                  <span className="text-purple-400 bg-purple-950/60 border border-purple-800/60 px-2 py-0.5 rounded-full text-[11px]">
                    Strict Night Mode ({status?.security_schedule?.start} - {status?.security_schedule?.end})
                  </span>
                ) : (
                  <span className="text-emerald-400 bg-emerald-950/60 border border-emerald-800/60 px-2 py-0.5 rounded-full text-[11px]">
                    Standard Monitoring
                  </span>
                )}
              </span>
            </div>
            <div className="flex justify-between items-center py-1">
              <span className="text-slate-400 font-medium">Inference Hardware:</span>
              <span className="font-mono text-slate-200 flex items-center gap-1.5">
                <Cpu size={13} className="text-cyan-400" /> PyTorch (CPU Optimized)
              </span>
            </div>
            <div className="flex justify-between items-center py-1">
              <span className="text-slate-400 font-medium">Active Live Tracks:</span>
              <span className="font-mono font-bold text-cyan-400 text-sm">
                {status?.active_tracks_count ?? 0}
              </span>
            </div>
          </div>
        </div>

        {/* Right Column (7 cols): Recent Intrusions Table */}
        <div className="soc-card p-5 lg:col-span-7 space-y-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
              <h3 className="font-bold text-sm text-white flex items-center gap-2">
                <ShieldAlert size={16} className="text-rose-400" />
                Recent Perimeter Intrusion Events
              </h3>
              <Link
                to="/history"
                className="text-xs text-cyan-400 hover:text-cyan-300 flex items-center gap-1 font-semibold transition-colors"
              >
                View Full Audit History <ChevronRight size={14} />
              </Link>
            </div>

            {recentAlerts.length === 0 ? (
              <div className="py-16 text-center text-slate-500 text-xs space-y-2">
                <div className="w-12 h-12 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mx-auto text-emerald-400">
                  <ShieldCheck size={26} />
                </div>
                <p className="text-slate-300 font-semibold text-sm">Perimeter Secure — No Active Breaches</p>
                <p className="text-slate-500 max-w-sm mx-auto">
                  When a human or vehicle crosses an active virtual fence, events and forensic snapshots will appear here instantly.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto mt-2">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400 font-mono text-[11px]">
                      <th className="pb-3 font-semibold">SEVERITY</th>
                      <th className="pb-3 font-semibold">INCIDENT TYPE</th>
                      <th className="pb-3 font-semibold">OBJECT</th>
                      <th className="pb-3 font-semibold">ZONE</th>
                      <th className="pb-3 font-semibold">TIME</th>
                      <th className="pb-3 font-semibold text-right">EVIDENCE</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {recentAlerts.map((alert) => (
                      <tr key={alert.id} className="hover:bg-slate-900/60 transition-colors">
                        <td className="py-3">
                          <span
                            className={`badge ${
                              alert.alert_priority === 'CRITICAL'
                                ? 'badge-critical'
                                : alert.alert_priority === 'HIGH'
                                ? 'badge-high'
                                : 'badge-warning'
                            }`}
                          >
                            {alert.alert_priority}
                          </span>
                        </td>
                        <td className="py-3 font-bold text-white">
                          {alert.event_type}
                        </td>
                        <td className="py-3 font-mono text-slate-300">
                          {alert.object_type?.toUpperCase()} #{alert.tracking_id}
                        </td>
                        <td className="py-3 text-slate-300 font-semibold">
                          {alert.zone_name}
                        </td>
                        <td className="py-3 font-mono text-slate-400 text-[11px]">
                          {alert.timestamp?.split(' ')[1] || alert.timestamp}
                        </td>
                        <td className="py-3 text-right">
                          {alert.screenshot_path ? (
                            <Link
                              to="/evidence"
                              className="text-cyan-400 hover:text-cyan-300 inline-flex items-center gap-1 font-mono text-[11px] font-semibold hover:underline"
                            >
                              Inspect <ExternalLink size={11} />
                            </Link>
                          ) : (
                            <span className="text-slate-600 font-mono text-[11px]">N/A</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-800/60 flex items-center justify-between text-xs text-slate-500">
            <span>YOLO11n Real-Time Automated Inference Engine</span>
            <span className="font-mono text-slate-400">Total Logged: {stats?.total_intrusions ?? 0}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
