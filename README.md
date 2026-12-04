# AI-Based Intelligent CCTV Fencing & Smart Perimeter Intrusion Detection System
### Built using Ultralytics YOLO11n, ByteTrack, OpenCV, Python Flask, SQLite, and React.js

---

## 1. Project Introduction

Physical security and perimeter surveillance traditionally rely on closed-circuit television (CCTV) cameras monitored by human security personnel. However, continuous human monitoring suffers from fatigue, delayed reactions, and high operational costs.

This project, **"AI-Based Intelligent CCTV Fencing and Smart Perimeter Intrusion Detection System,"** introduces an autonomous, real-time perimeter surveillance solution. Leveraging the state-of-the-art **YOLO11n (You Only Look Once)** computer vision model, **ByteTrack** multi-object tracking, and **OpenCV**, the system actively monitors video streams from standard webcams or commercial IP/CCTV cameras (via RTSP). 

Users can interactively define polygonal restricted zones or virtual tripwire lines directly onto the video feed via a modern React.js Security Operations Center (SOC) dashboard. The system autonomously detects unauthorized humans and vehicles, determines entry and exit vectors, monitors loitering durations, sounds an acoustic alarm, records high-resolution photographic evidence, and persists audit logs to an SQLite database.

---

## 2. Problem Statement

Conventional CCTV systems are **passive recording systems** rather than active detection systems. 
- **High Human Error:** Security guards experience a 95% drop in attention span after 20 minutes of watching multiple camera feeds.
- **False Alarms:** Traditional PIR (Passive Infrared) or simple frame-differencing motion sensors trigger false alarms from blowing leaves, shadows, lighting shifts, and small animals.
- **Lack of Direction Awareness:** Basic motion sensors cannot distinguish whether an authorized person is *exiting* a facility or an intruder is *breaching* a restricted perimeter.
- **Absence of Dwell/Loitering Intelligence:** Passive CCTV cannot track how long a suspicious individual has been standing next to a secure wall, vault, or gate.

---

## 3. Project Objectives

1. **Autonomous Real-Time Detection:** Accurately classify humans and vehicles (cars, motorcycles, buses, trucks) using the pretrained YOLO11n neural network.
2. **Interactive Virtual Fencing:** Allow security operators to draw custom polygonal restricted zones and linear tripwires on the live video stream without touching backend code.
3. **Direction-Sensitive Analysis:** Discriminate between unauthorized entry (alarm-triggering) and authorized exit (silent logging).
4. **Human Loitering Detection:** Measure dwell time inside restricted areas and trigger elevated alerts if a configurable threshold (e.g., 20 seconds) is exceeded.
5. **Multi-Tier Alert Prioritization:** Categorize security events into **CRITICAL** (unauthorized human entry), **HIGH** (vehicle intrusion / loitering), and **WARNING** (camera disconnection / exits).
6. **Acoustic Warning Engine:** Play automatic browser sirens with custom volume and mute controls, adhering to browser autoplay policies.
7. **Forensic Evidence Capture:** Automatically capture and archive timestamped, annotated screenshot evidence and metadata in a persistent SQLite database.
8. **Time-Based Security Schedule:** Implement configurable day/night strict surveillance modes that automatically adjust alert priorities across 24-hour periods (handling midnight transitions).

---

## 4. Existing System vs. Proposed System

| Feature | Existing Conventional CCTV | Proposed AI CCTV Fencing System |
| :--- | :--- | :--- |
| **Detection Method** | Passive video recording / Pixel motion | Deep Learning Object Detection (YOLO11n) |
| **Object Classification** | None (pixel change only) | Differentiates Persons, Cars, Bikes, Trucks |
| **False Alarm Rate** | High (insects, tree branches, rain) | Ultra-low (requires target class confidence) |
| **Perimeter Boundary** | Physical fences / static trip sensors | Interactive virtual polygons drawn in UI |
| **Direction Sensing** | None | Trajectory vector analysis (Entry vs Exit) |
| **Loitering Tracking** | Manual stopwatch | Timestamped multi-object tracking (ByteTrack) |
| **Alarm Triggering** | Manual guard intervention | Autonomous real-time acoustic siren + toast |
| **Evidence Retrieval** | Scrubbing through hours of video | Instant forensic gallery with screenshots & metadata |

---

## 5. Technology Stack

### Frontend:
- **React.js (v18.3)** with **Vite** for rapid hot module replacement and optimized production builds.
- **Lucide React** for professional security dashboard iconography.
- **Axios** for REST API communication.
- **HTML5 Canvas & Web Audio API** for interactive fence drawing and low-latency acoustic siren synthesis.
- **React Router (v6)** for seamless multi-page client-side routing.

### Backend:
- **Python 3.13** with **Flask** and **Flask-CORS** for a lightweight, modular RESTful architecture.
- **OpenCV (cv2)** for frame capture, color conversion, polygon geometry testing, and video annotation.
- **Ultralytics YOLO11n** for fast, high-accuracy object detection.
- **ByteTrack (via lapx)** for persistent multi-object tracking across frames.
- **SQLite 3** for relational event logs and system configuration storage.

---

## 6. System Architecture

```
                          +------------------------------------------+
                          |             VIDEO INPUT SOURCE           |
                          |  - Laptop Webcam (0, 1)                  |
                          |  - CCTV / IP Camera (RTSP Stream)        |
                          +---------------------+--------------------+
                                                |
                                                v
+-----------------------------------------------+------------------------------------+
|                                 PYTHON FLASK BACKEND                               |
|                                                                                    |
|  [ camera.py ] ----> Captures Raw BGR Frames (Thread-Safe Buffer)                  |
|          |                                                                         |
|          v                                                                         |
|  [ detection.py ] -> YOLO11n Model (Pretrained COCO)                               |
|                      Filters: Person, Car, Motorcycle, Bus, Truck                  |
|                      ByteTrack: Assigns Unique Persistent Tracking IDs             |
|          |                                                                         |
|          v                                                                         |
|  [ fencing.py ] ---> Bottom-Center Contact Point ( (x1+x2)/2, y2 )                  |
|                      Point-in-Polygon Check (cv2.pointPolygonTest)                 |
|                      Entry / Exit Vector Direction Analysis                        |
|                      Loitering Dwell Timer (time.time() - entry_time)              |
|                      Time-Based Schedule Evaluation (Day vs Night Strict)          |
|          |                                                                         |
|          +---------> Saves Forensic Screenshot Frame (/data/screenshots/)          |
|          |                                                                         |
|          +---------> Logs Event to SQLite Database (/data/cctv_fencing.db)         |
|          |                                                                         |
|  [ main.py ] ------> MJPEG Video Stream (/api/video_feed)                          |
|                      REST Endpoints (/api/status, /api/alerts, /api/boundary)      |
+-----------------------------------------------+------------------------------------+
                                                |
                                                v
+-----------------------------------------------+------------------------------------+
|                                REACT.JS SOC DASHBOARD                              |
|                                                                                    |
|  - Real-Time Live Monitoring View (MJPEG stream with tactical HUD)                 |
|  - Interactive Virtual Fence Canvas Editor (Click to draw polygons/tripwires)      |
|  - Forensic Evidence Gallery (Full-screen lightbox viewer & downloads)             |
|  - Intrusion History Audit Table (Filter by Severity, Object, Date, Direction)     |
|  - Web Audio Acoustic Alarm Engine (Auto-plays warble siren on CRITICAL alert)     |
+------------------------------------------------------------------------------------+
```

---

## 7. Project Folder Structure

```
CCTV-Fencing/
├── backend/
│   ├── main.py              # Flask server, MJPEG streaming & REST APIs
│   ├── camera.py            # Modular threaded camera reader (Webcam & RTSP)
│   ├── detection.py         # YOLO11n detector & ByteTrack tracker
│   ├── fencing.py           # Polygon math, direction & loitering engine
│   ├── database.py          # SQLite persistence & analytics queries
│   ├── requirements.txt     # Python backend dependencies
│   ├── .env.example         # Template configuration file
│   └── .env                 # Active environment configuration
│
├── frontend/
│   ├── public/
│   │   └── sounds/
│   │       ├── alarm.wav    # Fallback siren audio file
│   │       └── notification.wav # Fallback chime audio file
│   ├── src/
│   │   ├── components/
│   │   │   ├── Navbar.jsx       # Header with live stream status & clock
│   │   │   ├── Sidebar.jsx      # Navigation links and system specs
│   │   │   ├── CameraFeed.jsx   # Live stream viewer with tactical HUD
│   │   │   ├── AlertBox.jsx     # Floating real-time intrusion toasts
│   │   │   ├── StatsCard.jsx    # Metric cards with glowing accents
│   │   │   └── SoundControl.jsx # Web Audio synthesizer & mute control
│   │   ├── pages/
│   │   │   ├── Dashboard.jsx    # Overview metrics, snapshot & recent events
│   │   │   ├── Monitoring.jsx   # Live feed with classification details
│   │   │   ├── VirtualFence.jsx # Interactive boundary canvas editor
│   │   │   ├── History.jsx      # Searchable & filterable audit log
│   │   │   ├── Evidence.jsx     # Forensic photographic gallery
│   │   │   └── Settings.jsx     # Schedule, loitering & volume settings
│   │   ├── services/
│   │   │   └── api.js           # Axios API service client
│   │   ├── App.jsx              # Main routing & alert audio listener
│   │   ├── main.jsx             # React DOM root entrypoint
│   │   └── index.css            # Dark SOC theme styling & animations
│   ├── package.json
│   └── vite.config.js
│
├── models/
│   └── yolo11n.pt           # Ultralytics YOLO11n pretrained neural weights
│
├── data/
│   ├── screenshots/         # Captured intrusion evidence images
│   ├── clips/               # Video clips storage folder
│   └── cctv_fencing.db      # SQLite relational database
│
├── test_system.py           # Automated test suite covering 10 test cases
├── run_backend.py           # Backend startup script
├── start_backend.bat        # Windows batch launcher for backend
├── start_frontend.bat       # Windows batch launcher for frontend
├── start_system.bat         # Single-click launcher for both services
└── README.md                # Comprehensive documentation
```

---

## 8. Installation & Setup Instructions

### Prerequisites
- **Python 3.10+** (Python 3.13 tested and verified)
- **Node.js 18+** and **npm**
- Laptop webcam OR access to an IP Camera RTSP feed

### Step 1: Install Backend Dependencies
Open PowerShell or Command Prompt in the project root:
```bash
python -m pip install -r backend/requirements.txt
```

### Step 2: Install Frontend Dependencies
```bash
cd frontend
npm install
cd ..
```

### Step 3: Run the Automated System Verification Suite
Before starting the servers, run the comprehensive verification test:
```bash
python test_system.py
```
*Expected Output: `ALL 10 TESTS PASSED SUCCESSFULLY! 100% VERIFIED.`*

---

## 9. How to Run the Application

### Option A: One-Click Startup (Windows)
Double-click **`start_system.bat`**. This opens both the Python Flask backend and the React Vite development server simultaneously in two distinct terminal windows.

### Option B: Manual Startup

**Terminal 1 (Backend):**
```bash
python run_backend.py
```
*The backend starts at `http://localhost:5000`.*

**Terminal 2 (Frontend):**
```bash
cd frontend
npm run dev
```
*The frontend starts at `http://localhost:5173`.*

Open your web browser and navigate to:
**`http://localhost:5173`**

---

## 10. Core Algorithms & Working Principles

### A. Human & Vehicle Detection with YOLO11n
YOLO11n is the 11th-generation nano architecture from Ultralytics.
- **Inference Speed:** Runs at ~30 FPS on standard multi-core laptop CPUs with 640x480 resolution.
- **Target Filtering:** The model detects 80 standard COCO classes, but `backend/detection.py` strictly isolates target perimeter classes:
  - Class `0`: Person
  - Class `2`: Car
  - Class `3`: Motorcycle
  - Class `5`: Bus
  - Class `7`: Truck
- **Ground-Contact Reference Point:** Conventional bounding boxes check the center point `((x1+x2)/2, (y1+y2)/2)`. However, a person's torso or head may lean over a fence without trespassing. This project calculates the **bottom-center ground contact point**:
  $$\text{Reference Point} = \left( \frac{x_1 + x_2}{2}, y_2 \right)$$
  This guarantees that crossing is triggered only when feet or wheels touch the restricted boundary.

### B. Multi-Object Tracking with ByteTrack
ByteTrack maintains object identities across successive video frames even during partial occlusion. Each detected object is assigned a unique tracking ID (`track_id`), which persists across frames and enables accurate trajectory tracking.

### C. Virtual Fencing & Direction Detection
1. **Normalized Coordinates:** All vertices drawn in the frontend canvas are normalized between `0.0` and `1.0`:
   $$x_{\text{norm}} = \frac{x_{\text{pixel}}}{\text{width}}, \quad y_{\text{norm}} = \frac{y_{\text{pixel}}}{\text{height}}$$
   This makes the virtual fence independent of camera resolution or window resizing.
2. **Point-in-Polygon Testing:** Uses OpenCV's `cv2.pointPolygonTest`:
   - Returns $> 0$ if point is inside polygon.
   - Returns $0$ if point is on edge.
   - Returns $< 0$ if point is outside polygon.
3. **Direction State Machine:**
   - Position at time $t-1$: Outside, Position at time $t$: Inside $\rightarrow$ **ENTRY EVENT (Intrusion Alert)**
   - Position at time $t-1$: Inside, Position at time $t$: Outside $\rightarrow$ **EXIT EVENT (Silent Log)**
   - Position at time $t-1$: Inside, Position at time $t$: Inside $\rightarrow$ **DWELL (Check Loitering)**

### D. Loitering Detection
When a person enters a restricted zone:
$$\Delta t_{\text{dwell}} = t_{\text{current}} - t_{\text{entry}}$$
- If $\Delta t_{\text{dwell}} \ge \text{threshold}$ (default: 20 seconds, configurable in Settings), a **HIGH** priority loitering alert is triggered.
- A boolean flag `loitering_alerted` ensures the alarm sounds only once per dwell episode.
- When the person exits the zone, the timer is cleared and the final duration is logged.

### E. Time-Based Security Schedule
In `backend/fencing.py`, the system evaluates the computer's local time against user-configured operational hours:
- Supports midnight-crossing schedules (e.g., `18:00` to `06:00`).
- If current time falls within active hours:
  - All alerts automatically elevate to **CRITICAL**.
  - Dashboard and navbar highlight **STRICT NIGHT MODE**.

---

## 11. CCTV & IP Camera (RTSP) Integration

To connect an IP camera or CCTV NVR:
1. Open the **Security Settings** page or the Camera Source dropdown on the **Live Monitoring** page.
2. Select **CCTV / IP Camera (RTSP Stream)**.
3. Enter your camera's RTSP URL:
   ```text
   rtsp://<username>:<password>@<camera-ip>:<port>/h264Preview_01_main
   ```
4. **Security Best Practice:** Credentials entered in settings are saved securely in the backend environment/database and are never exposed in public client scripts.
5. Click **"Start Monitoring"**. The backend initializes `cv2.VideoCapture(rtsp_url)` in a dedicated thread. If the camera disconnects, the system logs a **WARNING** event and shows a reconnection prompt without crashing.

---

## 12. Database Schema (SQLite)

Located at `data/cctv_fencing.db`.

### Table: `intrusions`
| Column | Type | Description |
| :--- | :--- | :--- |
| `id` | INTEGER PRIMARY KEY | Unique auto-incrementing incident identifier |
| `object_type` | TEXT | Detected COCO class (`person`, `car`, `motorcycle`, etc.) |
| `tracking_id` | INTEGER | Persistent ByteTrack ID |
| `intrusion_direction` | TEXT | Movement direction (`entry`, `exit`, `loitering`) |
| `alert_priority` | TEXT | Severity tier (`CRITICAL`, `HIGH`, `WARNING`) |
| `zone_name` | TEXT | Name of breached virtual zone |
| `timestamp` | TEXT | Incident timestamp (`YYYY-MM-DD HH:MM:SS`) |
| `screenshot_path` | TEXT | Relative path to evidence image (`screenshots/...`) |
| `event_type` | TEXT | Description (`Unauthorized Human Entry`, etc.) |
| `extra_data` | TEXT | JSON string containing coordinates & dwell duration |

### Table: `zones`
Stores virtual boundary polygons and lines with serialized JSON vertex coordinates.

### Table: `settings`
Key-value store for loitering thresholds, schedule hours, and alarm volumes.

---

## 13. College Viva & Examination Q&A

**Q1: What is the benefit of YOLO11 over traditional Haar Cascades or HOG + SVM?**
> *Answer:* Haar cascades and HOG feature descriptors rely on handcrafted features and slide windows across the image, which is slow and produces numerous false positives under varying illumination. YOLO11 uses a deep convolutional backbone with cross-stage partial connections and self-attention, processing the entire frame in a single evaluation pass to predict bounding boxes and class probabilities simultaneously.

**Q2: Why do you use ByteTrack instead of a simple Euclidean distance tracker?**
> *Answer:* Simple centroid trackers break down during occlusions or when objects cross paths. ByteTrack preserves tracklets by utilizing low-confidence detection boxes that other trackers discard, using Kalman filtering and Hungarian matching (LAP) to maintain track IDs reliably.

**Q3: How does the system prevent repeated alerts on consecutive frames?**
> *Answer:* The system implements a state machine in `backend/fencing.py`. When an object with tracking ID $K$ crosses into a zone, its ID is added to `alerted_zones`. Subsequence frames verify that $K$ is already inside and suppress duplicate alarms. An alert can only re-trigger if the object exits and re-enters.

**Q4: How does the virtual fence remain accurate if the camera resolution changes?**
> *Answer:* Coordinates are stored in normalized space ($x \in [0, 1], y \in [0, 1]$). During inference, the engine scales normalized vertices by the actual frame dimensions ($w, h$) using NumPy, making fences resolution-agnostic.

---

## 14. Limitations & Future Enhancements

- **Current Limitations:**
  - Standard optical cameras depend on adequate ambient lighting; night monitoring requires cameras with infrared (IR) night vision.
  - Tracking through severe, prolonged occlusions (e.g., hidden behind a large pillar for $>5$ seconds) creates a new tracking ID upon emergence.
- **Future Enhancements:**
  - Integration with thermal imaging sensors for zero-light perimeter security.
  - Automated WhatsApp or Telegram push notifications with attached intrusion photos.
  - Pan-Tilt-Zoom (PTZ) camera auto-tracking to dynamically follow intruders.
