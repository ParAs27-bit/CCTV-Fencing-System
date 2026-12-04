import React, { useState, useEffect } from 'react';
import { Shield, ShieldAlert, Video, Clock, Moon, Sun, AlertTriangle } from 'lucide-react';
import SoundControl from './SoundControl';

const Navbar = ({ status, isMuted, setIsMuted, volume, setVolume }) => {
  const [timeStr, setTimeStr] = useState('');

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setTimeStr(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const isCamOnline = status?.camera?.is_connected && status?.camera?.is_running;
  const isStrict = status?.security_schedule?.is_strict_active;

  return (
    <header className="h-16 bg-[#080d18]/95 backdrop-blur-md border-b border-slate-800/80 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-50">
      {/* Brand Logo & Subtitle */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-lg shadow-cyan-500/25 border border-cyan-400/40 shrink-0">
          <Shield className="text-white w-5 h-5" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-extrabold text-base tracking-wide text-white font-sans">
              SENTINEL<span className="text-cyan-400">AI</span>
            </h1>
            <span className="text-[10px] bg-cyan-950/90 text-cyan-400 border border-cyan-800/80 px-2 py-0.5 rounded-full font-mono font-semibold tracking-wider">
              YOLO11n + OPENCV
            </span>
          </div>
          <p className="text-[11px] text-slate-400 font-medium hidden sm:block">
            Intelligent CCTV Perimeter Fencing & Intrusion Detection
          </p>
        </div>
      </div>

      {/* Center Operational Status Badges */}
      <div className="hidden lg:flex items-center gap-3">
        {/* Camera Live Status */}
        <div className="flex items-center gap-2.5 bg-slate-900/90 border border-slate-800/90 px-3.5 py-1.5 rounded-xl text-xs">
          <span className={`pulse-dot ${isCamOnline ? 'online' : 'critical'}`} />
          <span className="font-medium text-slate-400">CCTV Stream:</span>
          {isCamOnline ? (
            <span className="text-emerald-400 font-bold font-mono flex items-center gap-1.5">
              LIVE {status?.detector?.fps ? `(${status.detector.fps} FPS)` : ''}
            </span>
          ) : (
            <span className="text-rose-400 font-bold font-mono">STANDBY</span>
          )}
        </div>

        {/* Security Schedule Status */}
        <div className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs border transition-all ${
          isStrict
            ? 'bg-purple-950/40 border-purple-700/60 text-purple-300 shadow-[0_0_12px_rgba(168,85,247,0.2)]'
            : 'bg-slate-900/90 border-slate-800/90 text-slate-300'
        }`}>
          {isStrict ? <Moon size={14} className="text-purple-400" /> : <Sun size={14} className="text-amber-400" />}
          <span className="font-medium text-slate-400">Schedule:</span>
          <span className="font-bold font-mono">
            {isStrict ? 'STRICT NIGHT MODE' : 'STANDARD DAY'}
          </span>
        </div>

        {/* Live Local Clock */}
        <div className="flex items-center gap-1.5 bg-slate-900/90 border border-slate-800/90 px-3 py-1.5 rounded-xl text-xs text-slate-300 font-mono">
          <Clock size={13} className="text-cyan-400" />
          <span className="font-semibold text-slate-200">{timeStr}</span>
        </div>
      </div>

      {/* Right Controls: Audio Module */}
      <div className="flex items-center gap-3">
        <SoundControl
          isMuted={isMuted}
          setIsMuted={setIsMuted}
          volume={volume}
          setVolume={setVolume}
        />
      </div>
    </header>
  );
};

export default Navbar;
