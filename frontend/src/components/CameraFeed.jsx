import React, { useState, useEffect, useRef } from 'react';
import { 
  Play, 
  Square, 
  RefreshCw, 
  Camera, 
  Maximize2, 
  ShieldAlert, 
  Sliders, 
  Video, 
  Layers, 
  AlertCircle,
  Eye,
  Settings2
} from 'lucide-react';
import api from '../services/api';
import { unlockAudio } from '../services/audioService';

const CameraFeed = ({ onAlertTrigger }) => {
  const [cameraStatus, setCameraStatus] = useState(null);
  const [cameraSource, setCameraSource] = useState('0');
  const [rtspUrl, setRtspUrl] = useState('');
  const [showRtspInput, setShowRtspInput] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [detections, setDetections] = useState([]);
  const [loiteringInfo, setLoiteringInfo] = useState([]);
  const [streamTimestamp, setStreamTimestamp] = useState(Date.now());
  const [confidence, setConfidence] = useState(0.45);
  const [showControls, setShowControls] = useState(true);
  
  const videoContainerRef = useRef(null);

  // Poll camera status and detections
  useEffect(() => {
    let isMounted = true;

    const fetchStatus = async () => {
      try {
        const res = await api.getCameraStatus();
        if (isMounted) {
          setCameraStatus(res.data);
          if (res.data.last_error && !res.data.is_connected) {
            setErrorMsg(res.data.last_error);
          } else {
            setErrorMsg(null);
          }
        }
      } catch (err) {
        if (isMounted) setErrorMsg('Failed to reach backend server');
      }
    };

    const fetchDetections = async () => {
      try {
        const res = await api.getDetections();
        if (isMounted) {
          setDetections(res.data.detections || []);
          setLoiteringInfo(res.data.loitering || []);
        }
      } catch (err) {
        // silent fail for detections polling
      }
    };

    const fetchInitialSettings = async () => {
      try {
        const res = await api.getSettings();
        if (isMounted && res.data?.confidence_threshold) {
          setConfidence(parseFloat(res.data.confidence_threshold));
        }
      } catch (err) {
        // ignore
      }
    };

    fetchInitialSettings();
    fetchStatus();
    fetchDetections();

    const statusInterval = setInterval(fetchStatus, 2500);
    const detInterval = setInterval(fetchDetections, 1000);

    return () => {
      isMounted = false;
      clearInterval(statusInterval);
      clearInterval(detInterval);
    };
  }, []);

  const handleStartMonitoring = async () => {
    unlockAudio();
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const sourceToUse = showRtspInput && rtspUrl.trim() ? rtspUrl.trim() : cameraSource;
      const res = await api.startCamera(sourceToUse);
      if (res.data.success) {
        setCameraStatus(res.data.status);
        setStreamTimestamp(Date.now());
      } else {
        setErrorMsg(res.data.error || 'Failed to start camera');
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.error || 'Failed to connect to camera source');
    } finally {
      setIsLoading(false);
    }
  };

  const handleStopMonitoring = async () => {
    setIsLoading(true);
    try {
      const res = await api.stopCamera();
      if (res.data.success) {
        setCameraStatus(res.data.status);
        setDetections([]);
        setLoiteringInfo([]);
      }
    } catch (err) {
      setErrorMsg('Failed to stop camera');
    } finally {
      setIsLoading(false);
    }
  };

  const handleConfidenceChange = async (e) => {
    const newConf = parseFloat(e.target.value);
    setConfidence(newConf);
    try {
      await api.updateSettings({ confidence_threshold: newConf });
    } catch (err) {
      console.warn("Failed to update confidence threshold:", err);
    }
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      videoContainerRef.current?.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
  };

  const isRunning = cameraStatus?.is_running && cameraStatus?.is_connected;
  const humanCount = detections.filter(d => d.class === 'person').length;
  const vehicleCount = detections.filter(d => ['car', 'motorcycle', 'bus', 'truck'].includes(d.class)).length;

  return (
    <div className="space-y-4">
      {/* Top Controls Bar */}
      <div className="soc-card p-4 flex flex-wrap items-center justify-between gap-4">
        {/* Source selector */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <Video size={16} className="text-cyan-400" />
            <span className="text-xs font-semibold text-slate-300">Camera Source:</span>
          </div>

          <select
            value={showRtspInput ? 'rtsp' : cameraSource}
            onChange={(e) => {
              if (e.target.value === 'rtsp') {
                setShowRtspInput(true);
              } else {
                setShowRtspInput(false);
                setCameraSource(e.target.value);
              }
            }}
            disabled={isRunning}
            className="bg-slate-900 border border-slate-700 text-slate-200 text-xs rounded-lg px-3 py-1.5 focus:outline-none focus:border-cyan-500 disabled:opacity-50"
          >
            <option value="0">Laptop Webcam (Default - ID 0)</option>
            <option value="1">Secondary USB Camera (ID 1)</option>
            <option value="rtsp">CCTV / IP Camera (RTSP Stream)</option>
          </select>

          {showRtspInput && (
            <input
              type="text"
              placeholder="rtsp://username:password@192.168.1.100:554/stream"
              value={rtspUrl}
              onChange={(e) => setRtspUrl(e.target.value)}
              disabled={isRunning}
              className="bg-slate-900 border border-slate-700 text-slate-200 text-xs rounded-lg px-3 py-1.5 focus:outline-none focus:border-cyan-500 w-72 mono placeholder:text-slate-600 disabled:opacity-50"
            />
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-3">
          {/* Confidence Slider */}
          <div className="hidden sm:flex items-center gap-2 bg-slate-900/80 border border-slate-800 px-3 py-1.5 rounded-lg text-xs">
            <Sliders size={13} className="text-cyan-400" />
            <span className="text-slate-400">YOLO Conf:</span>
            <input
              type="range"
              min="0.1"
              max="0.9"
              step="0.05"
              value={confidence}
              onChange={handleConfidenceChange}
              className="w-16 h-1 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-400"
            />
            <span className="mono text-[11px] text-cyan-300 w-7">{Math.round(confidence * 100)}%</span>
          </div>

          {/* Start / Stop Monitoring Buttons */}
          {!isRunning ? (
            <button
              onClick={handleStartMonitoring}
              disabled={isLoading}
              className="btn-primary"
            >
              {isLoading ? (
                <>
                  <RefreshCw size={14} className="animate-spin" /> Connecting...
                </>
              ) : (
                <>
                  <Play size={14} fill="currentColor" /> Start Monitoring
                </>
              )}
            </button>
          ) : (
            <button
              onClick={handleStopMonitoring}
              disabled={isLoading}
              className="btn-danger"
            >
              {isLoading ? (
                <>
                  <RefreshCw size={14} className="animate-spin" /> Stopping...
                </>
              ) : (
                <>
                  <Square size={14} fill="currentColor" /> Stop Monitoring
                </>
              )}
            </button>
          )}

          <button
            onClick={toggleFullscreen}
            className="btn-secondary p-2"
            title="Toggle Fullscreen Video"
          >
            <Maximize2 size={15} />
          </button>
        </div>
      </div>

      {/* Error Notification */}
      {errorMsg && (
        <div className="p-3 bg-red-950/40 border border-red-500/40 rounded-xl flex items-center justify-between text-xs text-red-300">
          <div className="flex items-center gap-2">
            <AlertCircle size={15} className="text-red-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            onClick={handleStartMonitoring}
            className="px-2.5 py-1 bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 rounded font-medium text-white transition-colors"
          >
            Retry Connection
          </button>
        </div>
      )}

      {/* Live Video Display Container */}
      <div 
        ref={videoContainerRef}
        className="soc-card relative overflow-hidden bg-black rounded-xl border border-slate-800 aspect-video flex items-center justify-center group"
      >
        {isRunning ? (
          <>
            {/* Live MJPEG Stream */}
            <img
              src={`${api.getVideoFeedUrl()}?t=${streamTimestamp}`}
              alt="Live CCTV Perimeter Feed"
              className="w-full h-full object-contain select-none"
              onError={() => setErrorMsg('CCTV video stream interrupted or disconnected')}
            />

            {/* Tactical HUD Corner Elements */}
            <div className="absolute top-3 left-3 flex items-center gap-2 bg-slate-950/80 backdrop-blur-md px-3 py-1.5 rounded-lg border border-slate-800 text-xs">
              <span className="pulse-dot online" />
              <span className="font-mono font-bold text-white text-[11px] tracking-wider">
                LIVE REC
              </span>
              <span className="text-slate-500">|</span>
              <span className="mono text-[11px] text-cyan-400">
                {cameraStatus?.resolution || '640x480'} @ {cameraStatus?.fps || 30} FPS
              </span>
            </div>

            {/* Tactical Live Object Counters Overlay */}
            <div className="absolute top-3 right-3 flex items-center gap-2 bg-slate-950/80 backdrop-blur-md px-3 py-1.5 rounded-lg border border-slate-800 text-xs">
              <span className="text-slate-400">Tracks:</span>
              <span className="mono font-bold text-white">{detections.length}</span>
              <span className="text-slate-500">|</span>
              <span className="text-amber-400 font-mono">Humans: {humanCount}</span>
              <span className="text-slate-500">|</span>
              <span className="text-cyan-400 font-mono">Vehicles: {vehicleCount}</span>
            </div>

            {/* Loitering Warning Banner inside HUD if active */}
            {loiteringInfo.length > 0 && (
              <div className="absolute bottom-4 left-4 bg-amber-950/90 border border-amber-500/80 px-3 py-2 rounded-lg text-xs text-amber-200 backdrop-blur-md flex items-center gap-2 animate-pulse shadow-lg">
                <AlertCircle size={15} className="text-amber-400 shrink-0" />
                <span>
                  <strong>Loitering Track #{loiteringInfo[0].track_id}:</strong> {loiteringInfo[0].duration}s in {loiteringInfo[0].zone_name} (Threshold: {loiteringInfo[0].threshold}s)
                </span>
              </div>
            )}
          </>
        ) : (
          /* Standby / Offline Screen */
          <div className="flex flex-col items-center justify-center p-8 text-center space-y-4">
            <div className="w-20 h-20 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-500 shadow-inner">
              <Video size={36} />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-200">
                Camera Feed Offline / Standby
              </h3>
              <p className="text-xs text-slate-400 max-w-sm mt-1">
                Click <strong>"Start Monitoring"</strong> above to initialize camera capture, YOLO11n AI detection, and virtual perimeter fencing.
              </p>
            </div>
            <button
              onClick={handleStartMonitoring}
              disabled={isLoading}
              className="btn-primary"
            >
              <Play size={14} fill="currentColor" /> Start Monitoring
            </button>
          </div>
        )}
      </div>

      {/* Detection Cards Strip */}
      {isRunning && detections.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2">
          {detections.map((det) => (
            <div
              key={det.id || Math.random()}
              className="bg-slate-900/80 border border-slate-800 p-2.5 rounded-lg text-xs flex items-center justify-between"
            >
              <div>
                <div className="font-semibold text-white uppercase mono text-[11px]">
                  {det.class} #{det.id}
                </div>
                <div className="text-[10px] text-slate-400 mono">
                  Conf: {Math.round(det.conf * 100)}%
                </div>
              </div>
              <span className={`w-2 h-2 rounded-full ${det.class === 'person' ? 'bg-amber-400' : 'bg-cyan-400'}`} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default CameraFeed;
