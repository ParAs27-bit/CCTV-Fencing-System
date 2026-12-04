import React, { useState } from 'react';
import { Volume2, VolumeX, BellRing, Play, ShieldAlert, Check } from 'lucide-react';
import { unlockAudio, playAlarm, playNotification, synth } from '../services/audioService';

export { synth, unlockAudio, playAlarm, playNotification };

const SoundControl = ({ isMuted, setIsMuted, volume, setVolume }) => {
  const [audioUnlocked, setAudioUnlocked] = useState(false);

  const handleUnlockAudio = () => {
    unlockAudio();
    setAudioUnlocked(true);
  };

  const handleTestAlarm = () => {
    handleUnlockAudio();
    if (!isMuted) {
      console.log('[TEST ALARM CLICKED] Triggering test siren at volume', volume + '%');
      playAlarm(volume / 100);
    } else {
      console.log('[TEST ALARM CLICKED] Sound is muted. Unmute to test audio.');
    }
  };

  return (
    <div className="flex items-center gap-2.5 bg-slate-900/90 border border-slate-700/80 px-3 py-1.5 rounded-xl shadow-inner">
      {!audioUnlocked && (
        <button
          onClick={handleUnlockAudio}
          className="px-2.5 py-1 bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded-lg flex items-center gap-1.5 hover:bg-amber-500/30 transition-all font-semibold text-[11px]"
          title="Click to enable sound in browser"
        >
          <Play size={12} fill="currentColor" /> Enable Sound
        </button>
      )}

      {/* Mute/Unmute Toggle */}
      <button
        onClick={() => {
          handleUnlockAudio();
          setIsMuted(!isMuted);
        }}
        className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all duration-200 border ${
          isMuted
            ? 'bg-rose-500/15 text-rose-400 border-rose-500/30 hover:bg-rose-500/25'
            : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/25 shadow-[0_0_10px_rgba(16,185,129,0.2)]'
        }`}
        title={isMuted ? 'Alarm Muted (Click to Arm)' : 'Alarm Armed (Click to Mute)'}
      >
        {isMuted ? (
          <>
            <VolumeX size={14} />
            <span className="hidden sm:inline text-[11px] font-mono">MUTED</span>
          </>
        ) : (
          <>
            <Volume2 size={14} />
            <span className="hidden sm:inline text-[11px] font-mono">ARMED</span>
          </>
        )}
      </button>

      {/* Volume Slider */}
      <div className="flex items-center gap-2 pl-1">
        <input
          type="range"
          min="0"
          max="100"
          value={volume}
          onChange={(e) => setVolume(Number(e.target.value))}
          disabled={isMuted}
          className="w-16 sm:w-20 h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400 disabled:opacity-30 transition-all"
        />
        <span className="mono text-[11px] font-semibold text-slate-300 w-7 text-right">
          {volume}%
        </span>
      </div>

      {/* Test Siren Button */}
      <button
        onClick={handleTestAlarm}
        disabled={isMuted}
        className="px-2.5 py-1 bg-red-600/20 hover:bg-red-600/35 text-red-300 border border-red-500/40 rounded-lg flex items-center gap-1.5 transition-all disabled:opacity-30 text-[11px] font-semibold"
        title="Test Critical Intrusion Siren"
      >
        <BellRing size={12} />
        <span className="hidden md:inline">Test Alarm</span>
      </button>
    </div>
  );
};

export default SoundControl;
