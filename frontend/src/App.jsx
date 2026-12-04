import React, { useState, useEffect, useRef } from 'react';
import { BrowserRouter, Routes, Route, useNavigate } from 'react-router-dom';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import AlertBox from './components/AlertBox';
import Dashboard from './pages/Dashboard';
import Monitoring from './pages/Monitoring';
import VirtualFence from './pages/VirtualFence';
import History from './pages/History';
import Evidence from './pages/Evidence';
import Settings from './pages/Settings';
import api from './services/api';
import { playAlarm, playNotification, unlockAudio } from './services/audioService';

function MainApp() {
  const navigate = useNavigate();

  // Global State
  const [status, setStatus] = useState(null);
  const [stats, setStats] = useState(null);
  const [activeAlerts, setActiveAlerts] = useState([]);

  // Audio settings with localStorage persistence
  const [isMuted, setIsMuted] = useState(() => {
    return localStorage.getItem('cctv_muted') === 'true';
  });
  const [volume, setVolume] = useState(() => {
    const saved = localStorage.getItem('cctv_volume');
    return saved !== null ? Number(saved) : 80;
  });

  // Track state in refs so polling callbacks always have latest values without re-creating interval
  const volumeRef = useRef(volume);
  const isMutedRef = useRef(isMuted);
  const processedAlertIdsRef = useRef(new Set());
  const initialLoadDoneRef = useRef(false);
  const lastSoundTimeRef = useRef(0);

  useEffect(() => {
    localStorage.setItem('cctv_muted', String(isMuted));
    isMutedRef.current = isMuted;
  }, [isMuted]);

  useEffect(() => {
    localStorage.setItem('cctv_volume', String(volume));
    volumeRef.current = volume;
  }, [volume]);

  // Periodic polling for system status & stats
  useEffect(() => {
    let isMounted = true;

    const fetchSystemInfo = async () => {
      try {
        const [statusRes, statsRes] = await Promise.all([
          api.getStatus(),
          api.getStats()
        ]);
        if (isMounted) {
          setStatus(statusRes.data);
          setStats(statsRes.data);
        }
      } catch (e) {
        // backend offline or starting
      }
    };

    fetchSystemInfo();
    const statusInterval = setInterval(fetchSystemInfo, 2500);

    return () => {
      isMounted = false;
      clearInterval(statusInterval);
    };
  }, []);

  // Live polling for recent intrusion alerts to trigger automatic alarms
  useEffect(() => {
    let isMounted = true;

    const checkRecentAlerts = async () => {
      try {
        const res = await api.getRecentAlerts();
        const incomingAlerts = res.data.recent_alerts || [];

        if (!isMounted || !Array.isArray(incomingAlerts)) {
          return;
        }

        // On first initial poll, mark any already-existing past alerts as processed so old alerts don't trigger siren on page load.
        // IMPORTANT: Always mark initialLoadDoneRef.current = true even when incomingAlerts is empty!
        if (!initialLoadDoneRef.current) {
          incomingAlerts.forEach((a) => {
            if (a && a.id) {
              processedAlertIdsRef.current.add(a.id);
            }
          });
          initialLoadDoneRef.current = true;
          console.log('[ALARM SUBSYSTEM INITIALIZED] Synced baseline alerts count:', incomingAlerts.length);
          return;
        }

        if (incomingAlerts.length === 0) {
          return;
        }

        // Filter for truly new, unhandled intrusion events
        const freshAlerts = incomingAlerts.filter(
          (alert) => alert && alert.id && !processedAlertIdsRef.current.has(alert.id)
        );

        if (freshAlerts.length === 0) {
          return;
        }

        // Process each fresh event
        freshAlerts.forEach((alert) => {
          // Record ID in processed set immediately to prevent duplicate triggers
          processedAlertIdsRef.current.add(alert.id);

          // Bound set size to prevent memory leaks over long sessions
          if (processedAlertIdsRef.current.size > 500) {
            const arr = Array.from(processedAlertIdsRef.current);
            processedAlertIdsRef.current = new Set(arr.slice(-250));
          }

          // Debugging logs required by Step 6
          console.log('[INTRUSION EVENT RECEIVED]', alert);
          console.log('[EVENT TYPE]', alert.event_type);
          console.log('[OBJECT TYPE]', alert.object_type);
          console.log('[INTRUSION DIRECTION]', alert.intrusion_direction);

          // Check if this is an Exit event (Normal exits must NOT trigger unauthorized-entry alarm)
          const isExit =
            alert.intrusion_direction === 'exit' ||
            (alert.event_type && alert.event_type.toLowerCase().includes('exit'));

          if (isExit) {
            console.log('[ALARM TRIGGER CONDITION] Normal exit event detected — alarm not triggered.');
            return;
          }

          // Check if alarm is muted by user
          if (isMutedRef.current) {
            console.log('[ALARM TRIGGER CONDITION] Intrusion detected but alarm is MUTED. Sound suppressed.');
            return;
          }

          // Check valid intrusion categories:
          // 1. Human Entry
          const isHumanEntry =
            alert.object_type === 'person' &&
            (alert.intrusion_direction === 'entry' ||
              alert.alert_priority === 'CRITICAL' ||
              (alert.event_type && alert.event_type.toLowerCase().includes('entry')));

          // 2. Vehicle Entry (car, motorcycle, bus, truck)
          const isVehicleEntry =
            ['car', 'motorcycle', 'bus', 'truck'].includes(alert.object_type?.toLowerCase()) &&
            (alert.intrusion_direction === 'entry' ||
              alert.alert_priority === 'HIGH' ||
              (alert.event_type && alert.event_type.toLowerCase().includes('entry')));

          // 3. Human Loitering
          const isLoitering =
            alert.intrusion_direction === 'loitering' ||
            (alert.event_type && alert.event_type.toLowerCase().includes('loitering'));

          if (isHumanEntry || isVehicleEntry || isLoitering || alert.alert_priority === 'CRITICAL' || alert.alert_priority === 'HIGH') {
            console.log(
              `[ALARM TRIGGER CONDITION] Authorized alert triggered for ID #${alert.id} (${alert.event_type}, Priority: ${alert.alert_priority})`
            );

            // Cooldown check between consecutive audio plays (minimum 1.2 seconds)
            const now = Date.now();
            if (now - lastSoundTimeRef.current > 1200) {
              lastSoundTimeRef.current = now;
              const targetVolume = volumeRef.current / 100;

              if (alert.alert_priority === 'CRITICAL' || isHumanEntry) {
                playAlarm(targetVolume);
              } else {
                playAlarm(targetVolume);
              }
            } else {
              console.log('[ALARM TRIGGER CONDITION] Audio cooldown active, sound queued.');
            }
          } else {
            console.log('[ALARM TRIGGER CONDITION] Event does not qualify for acoustic alarm.');
          }
        });

        // Add fresh alerts to user-facing notification banner
        setActiveAlerts((prev) => [...freshAlerts, ...prev].slice(0, 5));
      } catch (e) {
        // silent catch on network hiccups during polling
      }
    };

    const alertInterval = setInterval(checkRecentAlerts, 1000);
    return () => {
      isMounted = false;
      clearInterval(alertInterval);
    };
  }, []);

  const handleDismissAlert = (alertId) => {
    setActiveAlerts((prev) => prev.filter((a) => a.id !== alertId));
  };

  const handleViewDetails = (alert) => {
    navigate('/history');
  };

  return (
    <div className="h-screen flex flex-col bg-[#070b12] text-slate-100 font-sans selection:bg-rose-500 selection:text-white overflow-hidden">
      {/* Top Navigation */}
      <Navbar
        status={status}
        isMuted={isMuted}
        setIsMuted={setIsMuted}
        volume={volume}
        setVolume={setVolume}
      />

      {/* Main Container */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Sidebar */}
        <Sidebar alertCount={activeAlerts.length} />

        {/* Dynamic Route Pages View */}
        <main className="flex-1 p-6 overflow-y-auto max-w-[1700px] mx-auto w-full">
          <Routes>
            <Route path="/" element={<Dashboard status={status} stats={stats} />} />
            <Route path="/monitoring" element={<Monitoring onAlertTrigger={(al) => setActiveAlerts(p => [al, ...p])} />} />
            <Route path="/fence" element={<VirtualFence />} />
            <Route path="/history" element={<History />} />
            <Route path="/evidence" element={<Evidence />} />
            <Route path="/settings" element={
              <Settings
                isMuted={isMuted}
                setIsMuted={setIsMuted}
                volume={volume}
                setVolume={setVolume}
              />
            } />
          </Routes>
        </main>
      </div>

      {/* Global Real-time Alert Toast Notification Box */}
      <AlertBox
        alerts={activeAlerts}
        onDismiss={handleDismissAlert}
        onViewDetails={handleViewDetails}
      />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <MainApp />
    </BrowserRouter>
  );
}
