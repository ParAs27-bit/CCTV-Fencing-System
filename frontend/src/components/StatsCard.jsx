import React from 'react';

const colorMap = {
  cyan: {
    bg: 'bg-cyan-500/15',
    border: 'border-cyan-500/35',
    text: 'text-cyan-400',
    bar: '#06b6d4',
    badge: 'bg-cyan-950/80 text-cyan-300 border-cyan-800/80',
  },
  red: {
    bg: 'bg-rose-500/15',
    border: 'border-rose-500/35',
    text: 'text-rose-400',
    bar: '#ef4444',
    badge: 'bg-rose-950/80 text-rose-300 border-rose-800/80',
  },
  orange: {
    bg: 'bg-amber-500/15',
    border: 'border-amber-500/35',
    text: 'text-amber-400',
    bar: '#f59e0b',
    badge: 'bg-amber-950/80 text-amber-300 border-amber-800/80',
  },
  emerald: {
    bg: 'bg-emerald-500/15',
    border: 'border-emerald-500/35',
    text: 'text-emerald-400',
    bar: '#10b981',
    badge: 'bg-emerald-950/80 text-emerald-300 border-emerald-800/80',
  },
  purple: {
    bg: 'bg-purple-500/15',
    border: 'border-purple-500/35',
    text: 'text-purple-400',
    bar: '#a855f7',
    badge: 'bg-purple-950/80 text-purple-300 border-purple-800/80',
  },
};

const StatsCard = ({ title, value, subtext, icon: Icon, color = 'cyan', badge }) => {
  const theme = colorMap[color] || colorMap.cyan;

  return (
    <div className="soc-card p-5 relative overflow-hidden group hover:-translate-y-0.5 transition-all duration-200">
      {/* Top ambient color bar */}
      <div 
        className="absolute top-0 left-0 right-0 h-[2px] opacity-80 group-hover:opacity-100 transition-opacity"
        style={{ background: `linear-gradient(90deg, transparent, ${theme.bar}, transparent)` }}
      />

      <div className="flex items-start justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 font-mono">
            {title}
          </span>
          <div className="mt-2 text-3xl font-extrabold text-white tracking-tight font-mono">
            {value}
          </div>
          {subtext && (
            <p className="mt-1 text-xs text-slate-400 flex items-center gap-1.5 font-medium">
              {subtext}
            </p>
          )}
        </div>

        <div className={`w-12 h-12 rounded-2xl ${theme.bg} ${theme.border} border flex items-center justify-center ${theme.text} shadow-lg shrink-0 transition-transform group-hover:scale-105`}>
          <Icon size={22} />
        </div>
      </div>

      {badge && (
        <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs">
          <span className="text-slate-400 font-medium">{badge.label}</span>
          <span className={`font-semibold font-mono text-[11px] px-2 py-0.5 rounded-full border ${theme.badge}`}>
            {badge.value}
          </span>
        </div>
      )}
    </div>
  );
};

export default StatsCard;
