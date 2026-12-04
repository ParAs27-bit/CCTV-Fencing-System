import React from 'react';
import { AlertCircle, AlertTriangle, ShieldCheck, X, ChevronRight, User, Car, Clock } from 'lucide-react';

const AlertBox = ({ alerts, onDismiss, onViewDetails }) => {
  if (!alerts || alerts.length === 0) return null;

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-2 max-w-md w-full pointer-events-none">
      {alerts.slice(0, 3).map((alert) => {
        const isCritical = alert.alert_priority === 'CRITICAL';
        const isHigh = alert.alert_priority === 'HIGH';
        const isWarning = alert.alert_priority === 'WARNING';

        const borderColor = isCritical
          ? 'border-red-500 shadow-[0_0_20px_rgba(239,68,68,0.35)] bg-slate-950/95'
          : isHigh
          ? 'border-amber-500 shadow-[0_0_20px_rgba(245,158,11,0.35)] bg-slate-950/95'
          : 'border-yellow-500/80 shadow-[0_0_15px_rgba(234,179,8,0.2)] bg-slate-950/95';

        const Icon = isCritical ? AlertCircle : isHigh ? AlertTriangle : ShieldCheck;

        return (
          <div
            key={alert.id || `${alert.tracking_id}-${alert.timestamp}`}
            className={`pointer-events-auto p-4 rounded-xl border ${borderColor} transition-all duration-300 transform animate-in slide-in-from-bottom-5`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                    isCritical
                      ? 'bg-red-500/20 text-red-400'
                      : isHigh
                      ? 'bg-amber-500/20 text-amber-400'
                      : 'bg-yellow-500/20 text-yellow-400'
                  }`}
                >
                  <Icon size={20} />
                </div>

                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded mono tracking-wider uppercase ${
                        isCritical
                          ? 'bg-red-500/20 text-red-300 border border-red-500/40'
                          : isHigh
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                          : 'bg-yellow-500/20 text-yellow-300 border border-yellow-500/40'
                      }`}
                    >
                      {alert.alert_priority}
                    </span>
                    <span className="text-[11px] text-slate-400 mono">
                      {alert.timestamp?.split(' ')[1] || 'Just now'}
                    </span>
                  </div>

                  <h4 className="text-sm font-bold text-white mt-1">
                    {alert.event_type || 'Perimeter Intrusion Detected'}
                  </h4>

                  <div className="flex items-center gap-3 mt-1.5 text-xs text-slate-300">
                    <span className="flex items-center gap-1 font-mono">
                      {alert.object_type === 'person' ? <User size={12} className="text-cyan-400" /> : <Car size={12} className="text-cyan-400" />}
                      {alert.object_type?.toUpperCase()} #{alert.tracking_id}
                    </span>
                    <span className="text-slate-500">•</span>
                    <span className="text-slate-400">
                      Zone: <span className="text-slate-200 font-medium">{alert.zone_name}</span>
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1">
                {onViewDetails && (
                  <button
                    onClick={() => onViewDetails(alert)}
                    className="p-1.5 text-slate-400 hover:text-white rounded hover:bg-slate-800 transition-colors"
                    title="View details & evidence"
                  >
                    <ChevronRight size={16} />
                  </button>
                )}
                {onDismiss && (
                  <button
                    onClick={() => onDismiss(alert.id)}
                    className="p-1.5 text-slate-400 hover:text-white rounded hover:bg-slate-800 transition-colors"
                  >
                    <X size={15} />
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default AlertBox;
