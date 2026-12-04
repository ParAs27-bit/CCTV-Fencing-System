import React, { useState, useEffect } from 'react';
import { 
  History as HistoryIcon, 
  Filter, 
  Trash2, 
  Download, 
  Search, 
  Eye, 
  X, 
  User, 
  Car, 
  AlertCircle, 
  AlertTriangle, 
  ShieldCheck,
  Calendar,
  Layers,
  ArrowRightLeft
} from 'lucide-react';
import api from '../services/api';

const History = () => {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedAlert, setSelectedAlert] = useState(null);

  // Filters
  const [filterPriority, setFilterPriority] = useState('all');
  const [filterObject, setFilterObject] = useState('all');
  const [filterDirection, setFilterDirection] = useState('all');
  const [filterDate, setFilterDate] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchAlerts();
  }, [filterPriority, filterObject, filterDirection, filterDate]);

  const fetchAlerts = async () => {
    setLoading(true);
    try {
      const params = {
        limit: 200,
        priority: filterPriority !== 'all' ? filterPriority : undefined,
        object_type: filterObject !== 'all' ? filterObject : undefined,
        direction: filterDirection !== 'all' ? filterDirection : undefined,
        date: filterDate || undefined
      };
      const res = await api.getAlerts(params);
      setAlerts(res.data.alerts || []);
    } catch (e) {
      console.warn("Error fetching alert history:", e);
    } finally {
      setLoading(false);
    }
  };

  const handleClearAll = async () => {
    if (window.confirm("Are you sure you want to permanently clear all intrusion records?")) {
      try {
        await api.clearAlerts();
        setAlerts([]);
      } catch (e) {
        alert("Failed to clear records");
      }
    }
  };

  // Search filter
  const filteredAlerts = alerts.filter(a => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    return (
      a.zone_name?.toLowerCase().includes(term) ||
      a.event_type?.toLowerCase().includes(term) ||
      a.object_type?.toLowerCase().includes(term) ||
      String(a.tracking_id).includes(term)
    );
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            <HistoryIcon className="text-cyan-400" size={22} />
            Intrusion Event Audit Log
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Complete database audit of all perimeter breaches, vehicle intrusions, human loitering events, and exit transitions.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {alerts.length > 0 && (
            <button
              onClick={handleClearAll}
              className="btn-secondary text-red-400 border-red-500/30 hover:bg-red-500/20"
            >
              <Trash2 size={14} /> Clear Records
            </button>
          )}
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="soc-card p-4 space-y-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-400 uppercase tracking-wider font-mono">
          <Filter size={13} className="text-cyan-400" /> Filter Criteria
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          {/* Priority */}
          <div>
            <label className="text-[11px] text-slate-400 block mb-1">Severity Tier:</label>
            <select
              value={filterPriority}
              onChange={(e) => setFilterPriority(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 text-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-cyan-500"
            >
              <option value="all">All Priorities</option>
              <option value="CRITICAL">CRITICAL (Red)</option>
              <option value="HIGH">HIGH (Orange)</option>
              <option value="WARNING">WARNING (Yellow)</option>
            </select>
          </div>

          {/* Object Type */}
          <div>
            <label className="text-[11px] text-slate-400 block mb-1">Target Object:</label>
            <select
              value={filterObject}
              onChange={(e) => setFilterObject(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 text-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-cyan-500"
            >
              <option value="all">All COCO Objects</option>
              <option value="person">Person</option>
              <option value="car">Car</option>
              <option value="motorcycle">Motorcycle</option>
              <option value="bus">Bus</option>
              <option value="truck">Truck</option>
            </select>
          </div>

          {/* Direction */}
          <div>
            <label className="text-[11px] text-slate-400 block mb-1">Event Direction:</label>
            <select
              value={filterDirection}
              onChange={(e) => setFilterDirection(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 text-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-cyan-500"
            >
              <option value="all">All Directions</option>
              <option value="entry">Entry (Outside → Inside)</option>
              <option value="exit">Exit (Inside → Outside)</option>
              <option value="loitering">Loitering Inside</option>
            </select>
          </div>

          {/* Date Picker */}
          <div>
            <label className="text-[11px] text-slate-400 block mb-1">Specific Date:</label>
            <input
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 text-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-cyan-500"
            />
          </div>

          {/* Search Term */}
          <div>
            <label className="text-[11px] text-slate-400 block mb-1">Quick Search:</label>
            <div className="relative">
              <input
                type="text"
                placeholder="Zone, Track ID, etc..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 text-slate-200 rounded-lg pl-8 pr-2.5 py-1.5 focus:outline-none focus:border-cyan-500 placeholder:text-slate-600"
              />
              <Search size={13} className="absolute left-2.5 top-2.5 text-slate-500" />
            </div>
          </div>
        </div>
      </div>

      {/* Table Section */}
      <div className="soc-card overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-slate-500 text-xs">
            Loading intrusion records...
          </div>
        ) : filteredAlerts.length === 0 ? (
          <div className="py-16 text-center text-slate-500 text-xs space-y-2">
            <ShieldCheck size={36} className="mx-auto text-emerald-500/40" />
            <p className="text-slate-300 font-medium">No intrusion records match the selected filters</p>
            <p className="text-slate-600">Try selecting "All Priorities" or clearing the date filter.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-950/80 border-b border-slate-800 text-slate-400 font-mono text-[11px]">
                  <th className="p-3.5">ID</th>
                  <th className="p-3.5">SEVERITY</th>
                  <th className="p-3.5">EVENT TYPE</th>
                  <th className="p-3.5">OBJECT</th>
                  <th className="p-3.5">DIRECTION</th>
                  <th className="p-3.5">ZONE</th>
                  <th className="p-3.5">TIMESTAMP</th>
                  <th className="p-3.5 text-right">EVIDENCE</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filteredAlerts.map((alert) => (
                  <tr key={alert.id} className="hover:bg-slate-900/40 transition-colors">
                    <td className="p-3.5 mono text-slate-500">#{alert.id}</td>
                    <td className="p-3.5">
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
                    <td className="p-3.5 font-semibold text-white">
                      {alert.event_type}
                    </td>
                    <td className="p-3.5 mono text-slate-300">
                      <div className="flex items-center gap-1.5">
                        {alert.object_type === 'person' ? (
                          <User size={13} className="text-cyan-400" />
                        ) : (
                          <Car size={13} className="text-cyan-400" />
                        )}
                        <span>{alert.object_type?.toUpperCase()}</span>
                        <span className="text-slate-500">#{alert.tracking_id}</span>
                      </div>
                    </td>
                    <td className="p-3.5 mono">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          alert.intrusion_direction === 'entry'
                            ? 'bg-red-500/15 text-red-400 border border-red-500/30'
                            : alert.intrusion_direction === 'loitering'
                            ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                            : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                        }`}
                      >
                        {alert.intrusion_direction}
                      </span>
                    </td>
                    <td className="p-3.5 font-medium text-slate-200">
                      {alert.zone_name}
                    </td>
                    <td className="p-3.5 mono text-slate-400 text-[11px]">
                      {alert.timestamp}
                    </td>
                    <td className="p-3.5 text-right">
                      {alert.screenshot_path ? (
                        <button
                          onClick={() => setSelectedAlert(alert)}
                          className="px-2.5 py-1 bg-cyan-950/60 hover:bg-cyan-900/60 text-cyan-300 border border-cyan-800/80 rounded inline-flex items-center gap-1 font-mono text-[11px] transition-colors"
                        >
                          <Eye size={12} /> View Frame
                        </button>
                      ) : (
                        <span className="text-slate-600 mono text-[11px]">No Frame</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Snapshot Modal */}
      {selectedAlert && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="soc-card max-w-2xl w-full p-5 space-y-4 border-slate-700">
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className={`badge ${
                      selectedAlert.alert_priority === 'CRITICAL'
                        ? 'badge-critical'
                        : selectedAlert.alert_priority === 'HIGH'
                        ? 'badge-high'
                        : 'badge-warning'
                    }`}
                  >
                    {selectedAlert.alert_priority}
                  </span>
                  <span className="mono text-xs text-slate-400">{selectedAlert.timestamp}</span>
                </div>
                <h3 className="text-base font-bold text-white mt-1">
                  {selectedAlert.event_type} - Zone: {selectedAlert.zone_name}
                </h3>
              </div>
              <button
                onClick={() => setSelectedAlert(null)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
              >
                <X size={18} />
              </button>
            </div>

            {/* Evidence Image */}
            <div className="rounded-xl overflow-hidden aspect-video bg-black border border-slate-800">
              <img
                src={`http://localhost:5000/api/${selectedAlert.screenshot_path}`}
                alt="Intrusion evidence frame"
                className="w-full h-full object-contain"
              />
            </div>

            <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-slate-800">
              <span className="mono">
                Target: {selectedAlert.object_type?.toUpperCase()} (Track #{selectedAlert.tracking_id})
              </span>
              <a
                href={`http://localhost:5000/api/${selectedAlert.screenshot_path}`}
                target="_blank"
                rel="noreferrer"
                download
                className="btn-primary text-xs"
              >
                <Download size={13} /> Download Evidence
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default History;
