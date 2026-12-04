import React from 'react';
import { NavLink } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Video, 
  ShieldAlert, 
  History, 
  Image, 
  Settings,
  Cpu,
  Layers,
  Activity,
  CheckCircle2
} from 'lucide-react';

const navItems = [
  { path: '/', label: 'SOC Dashboard', icon: LayoutDashboard },
  { path: '/monitoring', label: 'Live Monitoring', icon: Video, badge: 'LIVE' },
  { path: '/fence', label: 'Virtual Fencing', icon: ShieldAlert },
  { path: '/history', label: 'Alert History', icon: History },
  { path: '/evidence', label: 'Evidence Gallery', icon: Image },
  { path: '/settings', label: 'Security Settings', icon: Settings },
];

const Sidebar = ({ alertCount = 0 }) => {
  return (
    <aside className="w-64 bg-[#080d18] border-r border-slate-800/80 flex flex-col justify-between shrink-0 select-none">
      {/* Navigation Links */}
      <div className="p-4 space-y-1.5">
        <div className="px-3.5 py-2 text-[10px] font-bold uppercase tracking-widest text-slate-500 font-mono flex items-center justify-between">
          <span>Surveillance Modules</span>
          <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shadow-[0_0_6px_#06b6d4]" />
        </div>

        <nav className="space-y-1 pt-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === '/'}
                className={({ isActive }) =>
                  `flex items-center justify-between px-3.5 py-2.5 rounded-xl font-medium text-xs sm:text-sm transition-all duration-200 group ${
                    isActive
                      ? 'bg-gradient-to-r from-cyan-500/20 via-blue-600/10 to-transparent text-cyan-300 border-l-4 border-cyan-400 font-semibold shadow-[inset_0_1px_1px_rgba(255,255,255,0.05)]'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-slate-900/70 border-l-4 border-transparent'
                  }`
                }
              >
                <div className="flex items-center gap-3">
                  <Icon size={18} className="shrink-0 transition-transform group-hover:scale-110" />
                  <span>{item.label}</span>
                </div>
                {item.badge && (
                  <span className="text-[10px] font-mono font-bold bg-rose-500/20 text-rose-400 border border-rose-500/35 px-2 py-0.5 rounded-full shadow-[0_0_8px_rgba(244,63,94,0.25)]">
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* System Hardware / Inference Engine Specs Widget */}
      <div className="p-4 m-3 bg-[#0d1424] border border-slate-800/90 rounded-2xl space-y-2.5 text-xs shadow-md">
        <div className="flex items-center justify-between text-slate-300 font-bold">
          <div className="flex items-center gap-1.5">
            <Cpu size={14} className="text-cyan-400" />
            <span className="tracking-wide">AI Inference Core</span>
          </div>
          <span className="text-[10px] font-mono bg-cyan-950/80 text-cyan-300 border border-cyan-800/80 px-2 py-0.5 rounded-full flex items-center gap-1">
            <CheckCircle2 size={10} className="text-cyan-400" /> READY
          </span>
        </div>

        <div className="space-y-1.5 pt-1 text-[11px] text-slate-400">
          <div className="flex justify-between items-center">
            <span>Model:</span>
            <span className="text-slate-200 font-mono font-semibold">YOLO11n (COCO)</span>
          </div>
          <div className="flex justify-between items-center">
            <span>Tracking:</span>
            <span className="text-slate-300 font-mono">ByteTrack (LAP)</span>
          </div>
          <div className="flex justify-between items-center">
            <span>Database:</span>
            <span className="text-slate-300 font-mono">SQLite 3</span>
          </div>
          <div className="flex justify-between items-center">
            <span>Fencing Math:</span>
            <span className="text-emerald-400 font-medium">Point-in-Polygon</span>
          </div>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
