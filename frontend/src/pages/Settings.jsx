import React, { useState, useEffect } from 'react';
import { 
  Sliders, 
  Clock, 
  Volume2, 
  ShieldCheck, 
  Save, 
  Check, 
  AlertCircle, 
  Video, 
  BellRing,
  Moon,
  Sun,
  ShieldAlert
} from 'lucide-react';
import api from '../services/api';
import { playAlarm, playNotification } from '../services/audioService';

const Settings = ({ isMuted, setIsMuted, volume, setVolume }) => {
  const [settings, setSettings] = useState({
    confidence_threshold: '0.45',
    loitering_threshold: '20',
    security_schedule_enabled: 'true',
    security_start_time: '18:00',
    security_end_time: '06:00',
    camera_source: '0',
    rtsp_url: '',
    alarm_enabled: 'true',
    alarm_volume: '80'
  });

  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const res = await api.getSettings();
      if (res.data) {
        setSettings(prev => ({ ...prev, ...res.data }));
      }
    } catch (e) {
      console.warn("Failed to load settings:", e);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    setErrorMsg(null);

    try {
      const payload = {
        ...settings,
        alarm_volume: String(volume),
        alarm_enabled: isMuted ? 'false' : 'true'
      };
      const res = await api.updateSettings(payload);
      if (res.data.success) {
        setStatusMsg('System security settings saved and applied to detection engine!');
        setTimeout(() => setStatusMsg(null), 3500);
      }
    } catch (err) {
      setErrorMsg('Failed to persist settings to server.');
    } finally {
      setSaving(false);
    }
  };

  const testSiren = () => {
    playAlarm(volume / 100);
  };

  const testChime = () => {
    playNotification(volume / 100);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            <Sliders className="text-cyan-400" size={22} />
            System & Security Policy Configuration
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Configure loitering thresholds, time-based operational schedules, acoustic alarms, and camera parameters.
          </p>
        </div>

        <button
          onClick={handleSave}
          disabled={saving}
          className="btn-primary"
        >
          <Save size={15} /> {saving ? 'Applying...' : 'Save All Settings'}
        </button>
      </div>

      {statusMsg && (
        <div className="p-3 bg-emerald-950/40 border border-emerald-500/40 rounded-xl text-xs text-emerald-300 flex items-center gap-2">
          <Check size={16} className="text-emerald-400" />
          <span>{statusMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="p-3 bg-rose-950/40 border border-rose-500/40 rounded-xl text-xs text-rose-300 flex items-center gap-2">
          <AlertCircle size={16} className="text-rose-400" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Section 1: AI & Loitering Parameters */}
        <div className="soc-card p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-white border-b border-slate-800 pb-3">
            <ShieldAlert size={17} className="text-cyan-400" />
            AI & Perimeter Intelligence
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Loitering Threshold */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-300">
                  Human Loitering Threshold (Seconds):
                </label>
                <span className="mono text-xs font-bold text-cyan-400">
                  {settings.loitering_threshold} seconds
                </span>
              </div>
              <input
                type="range"
                min="5"
                max="60"
                step="1"
                value={settings.loitering_threshold}
                onChange={(e) => setSettings({ ...settings, loitering_threshold: e.target.value })}
                className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-400"
              />
              <p className="text-[11px] text-slate-500 leading-relaxed">
                If a person remains inside a restricted zone longer than this threshold, a HIGH priority alert is issued. (For quick college demo, set to 5-10s).
              </p>
            </div>

            {/* YOLO Confidence */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-300">
                  Detection Confidence Threshold:
                </label>
                <span className="mono text-xs font-bold text-cyan-400">
                  {Math.round(parseFloat(settings.confidence_threshold) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min="0.15"
                max="0.85"
                step="0.05"
                value={settings.confidence_threshold}
                onChange={(e) => setSettings({ ...settings, confidence_threshold: e.target.value })}
                className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-400"
              />
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Minimum YOLO11n prediction confidence required before identifying persons and vehicles.
              </p>
            </div>
          </div>
        </div>

        {/* Section 2: Time-based Security Schedule */}
        <div className="soc-card p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Clock size={17} className="text-purple-400" />
              Time-Based Security Schedule (Strict Hours)
            </div>

            <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-300">
              <input
                type="checkbox"
                checked={settings.security_schedule_enabled === 'true'}
                onChange={(e) => setSettings({ ...settings, security_schedule_enabled: e.target.checked ? 'true' : 'false' })}
                className="rounded bg-slate-800 border-slate-700 text-purple-500 focus:ring-0"
              />
              <span>Enable Schedule</span>
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Strict Security Start Time:
              </label>
              <div className="flex items-center gap-2">
                <Moon size={16} className="text-purple-400" />
                <input
                  type="time"
                  value={settings.security_start_time}
                  onChange={(e) => setSettings({ ...settings, security_start_time: e.target.value })}
                  className="bg-slate-900 border border-slate-700 text-slate-200 text-xs rounded-lg px-3 py-2 focus:outline-none focus:border-purple-500 w-full mono"
                />
              </div>
              <span className="text-[10px] text-slate-500 mt-1 block">Default: 18:00 (6:00 PM)</span>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Strict Security End Time:
              </label>
              <div className="flex items-center gap-2">
                <Sun size={16} className="text-amber-400" />
                <input
                  type="time"
                  value={settings.security_end_time}
                  onChange={(e) => setSettings({ ...settings, security_end_time: e.target.value })}
                  className="bg-slate-900 border border-slate-700 text-slate-200 text-xs rounded-lg px-3 py-2 focus:outline-none focus:border-purple-500 w-full mono"
                />
              </div>
              <span className="text-[10px] text-slate-500 mt-1 block">Default: 06:00 (6:00 AM)</span>
            </div>
          </div>

          <p className="text-[11px] text-slate-400 bg-slate-900/60 p-3 rounded-lg border border-slate-800">
            During strict hours (handles crossing midnight seamlessly), any vehicle entry or loitering human event automatically elevates to <strong>CRITICAL</strong> status.
          </p>
        </div>

        {/* Section 3: Audible Alarm & Sound Engine */}
        <div className="soc-card p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Volume2 size={17} className="text-rose-400" />
              Audible Acoustic Alarm Engine
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={testSiren}
                className="px-3 py-1 bg-red-600/20 text-red-300 hover:bg-red-600/30 border border-red-500/30 rounded text-xs flex items-center gap-1.5 transition-colors"
              >
                <BellRing size={13} /> Test Critical Siren
              </button>
              <button
                type="button"
                onClick={testChime}
                className="px-3 py-1 bg-cyan-600/20 text-cyan-300 hover:bg-cyan-600/30 border border-cyan-500/30 rounded text-xs flex items-center gap-1.5 transition-colors"
              >
                <BellRing size={13} /> Test High Chime
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-300">
                  Master Sound Volume:
                </label>
                <span className="mono text-xs font-bold text-rose-400">{volume}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-rose-500"
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-300 block">
                Alarm Arming State:
              </label>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setIsMuted(false)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 transition-colors ${
                    !isMuted
                      ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                      : 'bg-slate-900 border-slate-700 text-slate-500'
                  }`}
                >
                  <ShieldCheck size={14} /> Armed (Active)
                </button>
                <button
                  type="button"
                  onClick={() => setIsMuted(true)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 transition-colors ${
                    isMuted
                      ? 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                      : 'bg-slate-900 border-slate-700 text-slate-500'
                  }`}
                >
                  <AlertCircle size={14} /> Muted (Silent Log)
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Section 4: Camera & RTSP Stream Settings */}
        <div className="soc-card p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-white border-b border-slate-800 pb-3">
            <Video size={17} className="text-emerald-400" />
            CCTV & RTSP Network Stream Setup
          </div>

          <div className="space-y-3">
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Default Hardware Source:
              </label>
              <select
                value={settings.camera_source}
                onChange={(e) => setSettings({ ...settings, camera_source: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 text-slate-200 text-xs rounded-lg px-3 py-2 focus:outline-none focus:border-cyan-500"
              >
                <option value="0">Laptop Webcam (Index 0)</option>
                <option value="1">External USB Camera (Index 1)</option>
                <option value="rtsp">CCTV / IP Camera (RTSP Stream)</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                CCTV RTSP Network Stream URL:
              </label>
              <input
                type="text"
                placeholder="rtsp://admin:pass@192.168.1.50:554/h264Preview_01_main"
                value={settings.rtsp_url}
                onChange={(e) => setSettings({ ...settings, rtsp_url: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 text-slate-200 text-xs rounded-lg px-3 py-2 focus:outline-none focus:border-cyan-500 mono placeholder:text-slate-600"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Supports any standard ONVIF / RTSP IP camera (Hikvision, Dahua, CP Plus, Axis, or mobile IP webcam apps like 'IP Webcam').
              </p>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
};

export default Settings;
