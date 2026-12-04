import React, { useState, useEffect, useRef } from 'react';
import { 
  ShieldAlert, 
  Plus, 
  Trash2, 
  Save, 
  RotateCcw, 
  Layers, 
  Check, 
  AlertCircle, 
  Eye, 
  Sparkles,
  MousePointer
} from 'lucide-react';
import api from '../services/api';

const PRESET_COLORS = ['#ef4444', '#f97316', '#eab308', '#06b6d4', '#a855f7'];

const VirtualFence = () => {
  const [zones, setZones] = useState([]);
  const [currentZone, setCurrentZone] = useState({
    name: 'Restricted Area Alpha',
    type: 'polygon', // 'polygon' or 'line'
    color: '#ef4444',
    points: []
  });
  const [activeZoneIndex, setActiveZoneIndex] = useState(null);
  const [snapshotUrl, setSnapshotUrl] = useState(api.getSnapshotUrl());
  const [isDrawing, setIsDrawing] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  const canvasRef = useRef(null);
  const containerRef = useRef(null);

  // Load existing zones from backend
  useEffect(() => {
    loadZones();
  }, []);

  const loadZones = async () => {
    try {
      const res = await api.getBoundary();
      if (res.data.zones) {
        setZones(res.data.zones);
      }
    } catch (err) {
      console.warn("Failed to load zones:", err);
    }
  };

  // Redraw canvas whenever zones or currentZone changes
  useEffect(() => {
    drawCanvas();
  }, [zones, currentZone, activeZoneIndex, isDrawing]);

  const drawCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;

    ctx.clearRect(0, 0, width, height);

    // Draw existing saved zones
    zones.forEach((zone, idx) => {
      const isSelected = idx === activeZoneIndex;
      drawSingleZone(ctx, zone, width, height, isSelected);
    });

    // Draw currently active in-progress zone
    if (currentZone.points.length > 0) {
      drawSingleZone(ctx, currentZone, width, height, true, true);
    }
  };

  const drawSingleZone = (ctx, zone, width, height, isSelected = false, isInProgress = false) => {
    const pts = zone.points;
    if (!pts || pts.length === 0) return;

    ctx.save();
    ctx.strokeStyle = zone.color || '#ef4444';
    ctx.lineWidth = isSelected ? 3 : 2;
    ctx.fillStyle = (zone.color || '#ef4444') + '33'; // 20% opacity fill

    ctx.beginPath();
    const firstX = pts[0].x * width;
    const firstY = pts[0].y * height;
    ctx.moveTo(firstX, firstY);

    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x * width, pts[i].y * height);
    }

    if (zone.type === 'polygon' && pts.length > 2) {
      if (!isInProgress) {
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.stroke();

    // Draw vertex handle nodes
    pts.forEach((pt, i) => {
      const px = pt.x * width;
      const py = pt.y * height;
      ctx.beginPath();
      ctx.arc(px, py, isSelected ? 6 : 4, 0, Math.PI * 2);
      ctx.fillStyle = zone.color || '#ef4444';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      // Node sequence number
      ctx.fillStyle = '#ffffff';
      ctx.font = '10px monospace';
      ctx.fillText(`${i + 1}`, px + 8, py - 4);
    });

    // Draw Zone Name Label badge
    if (pts.length > 0) {
      const lx = pts[0].x * width;
      const ly = pts[0].y * height - 12;
      const labelText = ` [${zone.type.toUpperCase()}] ${zone.name} `;
      ctx.font = 'bold 11px sans-serif';
      const textW = ctx.measureText(labelText).width;

      ctx.fillStyle = zone.color || '#ef4444';
      ctx.fillRect(lx, ly - 10, textW + 8, 16);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(labelText, lx + 4, ly + 2);
    }

    ctx.restore();
  };

  const handleCanvasClick = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const clientX = e.clientX - rect.left;
    const clientY = e.clientY - rect.top;

    const normX = Math.max(0, Math.min(1, clientX / rect.width));
    const normY = Math.max(0, Math.min(1, clientY / rect.height));

    const newPoints = [...currentZone.points, { x: normX, y: normY }];
    setCurrentZone({ ...currentZone, points: newPoints });
    setIsDrawing(true);
  };

  const handleFinishZone = () => {
    if (currentZone.type === 'polygon' && currentZone.points.length < 3) {
      setErrorMsg('Polygon zones require at least 3 points.');
      return;
    }
    if (currentZone.type === 'line' && currentZone.points.length < 2) {
      setErrorMsg('Line boundaries require 2 points.');
      return;
    }

    const updatedZones = [...zones, { ...currentZone }];
    setZones(updatedZones);
    setCurrentZone({
      name: `Restricted Zone ${updatedZones.length + 1}`,
      type: 'polygon',
      color: PRESET_COLORS[updatedZones.length % PRESET_COLORS.length],
      points: []
    });
    setIsDrawing(false);
    setErrorMsg(null);
  };

  const handleSaveAll = async () => {
    let zonesToSave = [...zones];

    // If user drew points without clicking "Finish Zone" first, auto-finalize if valid
    if (currentZone.points.length > 0) {
      const minPts = currentZone.type === 'line' ? 2 : 3;
      if (currentZone.points.length < minPts) {
        setErrorMsg(`Please place at least ${minPts} points for your ${currentZone.type} zone (or clear it) before saving.`);
        return;
      }
      zonesToSave = [...zonesToSave, { ...currentZone }];
      setZones(zonesToSave);
      setCurrentZone({
        name: `Restricted Zone ${zonesToSave.length + 1}`,
        type: 'polygon',
        color: PRESET_COLORS[zonesToSave.length % PRESET_COLORS.length],
        points: []
      });
      setIsDrawing(false);
    }

    setStatusMsg('Saving boundaries to server...');
    setErrorMsg(null);
    try {
      const res = await api.updateBoundary(zonesToSave);
      if (res.data.success) {
        setStatusMsg(`Saved ${zonesToSave.length} zone(s) and synchronized with YOLO Fencing Engine!`);
        setTimeout(() => setStatusMsg(null), 3500);
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.error || 'Failed to save boundaries.');
    }
  };

  const handleDeleteZone = (index) => {
    const updated = zones.filter((_, idx) => idx !== index);
    setZones(updated);
    if (activeZoneIndex === index) setActiveZoneIndex(null);
  };

  const handleClearAll = () => {
    setZones([]);
    setCurrentZone({ ...currentZone, points: [] });
    setIsDrawing(false);
  };

  const handleUndoPoint = () => {
    if (currentZone.points.length > 0) {
      setCurrentZone({
        ...currentZone,
        points: currentZone.points.slice(0, -1)
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            <ShieldAlert className="text-rose-400" size={22} />
            Virtual Perimeter Fence Configuration
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Draw custom polygonal restricted zones or tripwire lines on the camera view. Boundaries are processed in real-time by the YOLO tracking engine.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setSnapshotUrl(api.getSnapshotUrl())}
            className="btn-secondary"
            title="Refresh camera snapshot"
          >
            <RotateCcw size={14} /> Refresh Snapshot
          </button>
          <button
            onClick={handleSaveAll}
            className="btn-primary"
          >
            <Save size={14} /> Save Boundaries
          </button>
        </div>
      </div>

      {/* Notifications */}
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

      {/* Main Drawing Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Left 3 Columns: Interactive Canvas */}
        <div className="lg:col-span-3 space-y-3">
          <div 
            ref={containerRef}
            className="soc-card relative overflow-hidden bg-black rounded-xl border border-slate-800 aspect-[4/3] max-h-[600px] mx-auto flex items-center justify-center select-none cursor-crosshair group"
          >
            {/* Background Snapshot Image */}
            <img
              src={snapshotUrl}
              alt="Camera preview background"
              className="absolute inset-0 w-full h-full object-fill pointer-events-none opacity-85"
            />

            {/* Interactive Drawing Canvas */}
            <canvas
              ref={canvasRef}
              width={640}
              height={480}
              onClick={handleCanvasClick}
              className="absolute inset-0 w-full h-full"
            />

            {/* Instruction Floating Pill */}
            <div className="absolute bottom-3 left-3 bg-slate-950/80 backdrop-blur-md px-3 py-1.5 rounded-lg border border-slate-800 text-xs text-slate-300 flex items-center gap-2 pointer-events-none">
              <MousePointer size={13} className="text-cyan-400" />
              <span>Click on the video canvas to place perimeter vertex points.</span>
            </div>
          </div>

          {/* Point In-Progress Controls */}
          {currentZone.points.length > 0 && (
            <div className="p-3 bg-slate-900 border border-slate-800 rounded-xl flex items-center justify-between text-xs">
              <span className="text-slate-300">
                Points placed: <strong className="text-cyan-400 mono">{currentZone.points.length}</strong>
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleUndoPoint}
                  className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded transition-colors"
                >
                  Undo Point
                </button>
                <button
                  onClick={handleFinishZone}
                  className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white font-medium rounded transition-colors flex items-center gap-1"
                >
                  <Check size={14} /> Finish Zone
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right 1 Column: Zone Editor Panel */}
        <div className="soc-card p-4 space-y-4">
          <h3 className="font-bold text-sm text-white flex items-center gap-2">
            <Layers size={16} className="text-cyan-400" />
            Zone Properties
          </h3>

          <div className="space-y-3">
            <div>
              <label className="text-[11px] font-semibold text-slate-400 block mb-1">
                Zone Name:
              </label>
              <input
                type="text"
                value={currentZone.name}
                onChange={(e) => setCurrentZone({ ...currentZone, name: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 text-slate-200 text-xs rounded-lg px-3 py-2 focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-400 block mb-1">
                Boundary Type:
              </label>
              <select
                value={currentZone.type}
                onChange={(e) => setCurrentZone({ ...currentZone, type: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 text-slate-200 text-xs rounded-lg px-3 py-2 focus:outline-none focus:border-cyan-500"
              >
                <option value="polygon">Restricted Zone (Polygon Area)</option>
                <option value="line">Virtual Fence (Tripwire Line)</option>
              </select>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-400 block mb-1">
                Zone Color:
              </label>
              <div className="flex items-center gap-2">
                {PRESET_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCurrentZone({ ...currentZone, color: c })}
                    className={`w-6 h-6 rounded-full border-2 transition-transform ${
                      currentZone.color === c ? 'scale-125 border-white' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Configured Zones List */}
          <div className="pt-3 border-t border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Active Zones ({zones.length}):</span>
              {zones.length > 0 && (
                <button
                  onClick={handleClearAll}
                  className="text-red-400 hover:text-red-300 text-[11px]"
                >
                  Clear All
                </button>
              )}
            </div>

            {zones.length === 0 ? (
              <p className="text-xs text-slate-600 italic">No zones configured yet.</p>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {zones.map((z, idx) => (
                  <div
                    key={idx}
                    className={`p-2 rounded-lg border flex items-center justify-between text-xs transition-colors ${
                      activeZoneIndex === idx
                        ? 'bg-slate-800 border-cyan-500 text-white'
                        : 'bg-slate-900/60 border-slate-800 text-slate-300'
                    }`}
                  >
                    <div 
                      className="flex items-center gap-2 cursor-pointer flex-1"
                      onClick={() => setActiveZoneIndex(idx === activeZoneIndex ? null : idx)}
                    >
                      <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: z.color }} />
                      <div className="truncate">
                        <div className="font-semibold">{z.name}</div>
                        <div className="text-[10px] text-slate-500 mono">
                          {z.type.toUpperCase()} • {z.points?.length || 0} pts
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => handleDeleteZone(idx)}
                      className="text-slate-500 hover:text-red-400 p-1"
                      title="Delete zone"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default VirtualFence;
