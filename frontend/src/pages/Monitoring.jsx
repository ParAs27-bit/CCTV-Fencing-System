import React, { useState } from 'react';
import CameraFeed from '../components/CameraFeed';
import { Video, ShieldAlert, AlertTriangle, Layers, Info, CheckCircle2 } from 'lucide-react';

const Monitoring = ({ onAlertTrigger }) => {
  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            <Video className="text-cyan-400" size={22} />
            Real-Time CCTV Perimeter Monitoring
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Live video inference stream with YOLO11n object tracking, virtual tripwires, and intelligent direction detection.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="badge badge-normal flex items-center gap-1.5">
            <CheckCircle2 size={13} /> YOLO11n Tracking Active
          </span>
          <span className="badge badge-cyan flex items-center gap-1.5">
            <Layers size={13} /> ByteTrack ID
          </span>
        </div>
      </div>

      {/* Main Camera Feed Component */}
      <CameraFeed onAlertTrigger={onAlertTrigger} />

      {/* Information Cards Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="soc-card p-4 space-y-2">
          <div className="flex items-center gap-2 text-white font-semibold text-xs">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
            CRITICAL Priority Rule
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Triggered when an unauthorized <strong>Person</strong> crosses from outside into any configured restricted perimeter zone. Instant audible siren sounds.
          </p>
        </div>

        <div className="soc-card p-4 space-y-2">
          <div className="flex items-center gap-2 text-white font-semibold text-xs">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
            HIGH Priority Rule
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Triggered when a <strong>Vehicle (Car, Truck, Motorcycle, Bus)</strong> enters the zone, OR when a human <strong>loiters</strong> beyond the configured duration threshold.
          </p>
        </div>

        <div className="soc-card p-4 space-y-2">
          <div className="flex items-center gap-2 text-white font-semibold text-xs">
            <span className="w-2.5 h-2.5 rounded-full bg-yellow-500" />
            WARNING Priority Rule
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Logs safe zone <strong>Exit</strong> events (inside to outside) and camera disconnection warnings without sounding the intrusion alarm.
          </p>
        </div>
      </div>
    </div>
  );
};

export default Monitoring;
