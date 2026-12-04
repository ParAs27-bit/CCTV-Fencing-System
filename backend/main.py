import os
import time
import json
import threading
import logging
import cv2
from datetime import datetime
from flask import Flask, Response, request, jsonify, send_from_directory
from flask_cors import CORS
from dotenv import load_dotenv

import database
from camera import VideoCamera
from detection import Detector
from fencing import FencingEngine

# Load environment configuration
load_dotenv(os.path.join(os.path.dirname(__file__), ".env"))

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("CCTV-Fencing-Server")

app = Flask(__name__)
CORS(app)  # Allow React frontend to make requests

# Initialize Database
database.init_db()
db_settings = database.get_all_settings()

# Global components
camera_source_env = os.getenv("CAMERA_SOURCE", "0")
if camera_source_env.isdigit():
    camera_source = int(camera_source_env)
else:
    camera_source = camera_source_env

camera = VideoCamera(source=camera_source)
initial_conf = float(db_settings.get("confidence_threshold", os.getenv("CONFIDENCE_THRESHOLD", 0.45)))
detector = Detector(
    model_path=os.getenv("MODEL_PATH", "models/yolo11n.pt"),
    conf_thresh=initial_conf
)
fencing = FencingEngine()

# Processed stream state
latest_processed_jpeg = None
frame_lock = threading.Lock()
is_processing = False
processing_thread = None

# Real-time state cache
current_detections = []
current_loitering_info = []
recent_alerts_buffer = []  # Ring buffer of recent alerts for quick polling
fps_counter = 0

def video_processing_worker():
    global latest_processed_jpeg, current_detections, current_loitering_info, recent_alerts_buffer, is_processing, fps_counter
    logger.info("Video processing worker loop started")
    
    frame_count = 0
    stat_time = time.time()
    
    while is_processing:
        if not camera.is_running or not camera.is_connected:
            # Generate standby / offline placeholder frame if camera is off
            time.sleep(0.1)
            continue

        raw_frame = camera.get_frame()
        if raw_frame is None:
            time.sleep(0.02)
            continue

        # 1. Run YOLO detection and tracking
        detections, annotated_frame = detector.detect_and_track(raw_frame)
        current_detections = detections

        # 2. Run Virtual Fencing & Intrusion Analysis
        final_frame, new_alerts, loitering_info = fencing.process_frame_and_events(annotated_frame, detections)
        current_loitering_info = loitering_info

        # 3. Add any new alerts to the buffer
        if new_alerts:
            for al in new_alerts:
                recent_alerts_buffer.append(al)
                # Keep last 50 in memory
                if len(recent_alerts_buffer) > 50:
                    recent_alerts_buffer.pop(0)

        # 4. Encode to JPEG for MJPEG stream
        ret, jpeg = cv2.imencode('.jpg', final_frame, [int(cv2.IMWRITE_JPEG_QUALITY), 80])
        if ret:
            with frame_lock:
                latest_processed_jpeg = jpeg.tobytes()

        # Update FPS
        frame_count += 1
        now = time.time()
        if now - stat_time >= 1.0:
            fps_counter = frame_count
            frame_count = 0
            stat_time = now

        time.sleep(0.01)

    logger.info("Video processing worker loop terminated")

def start_processing():
    global is_processing, processing_thread
    if not is_processing:
        is_processing = True
        processing_thread = threading.Thread(target=video_processing_worker, daemon=True)
        processing_thread.start()

def stop_processing():
    global is_processing, processing_thread
    is_processing = False
    if processing_thread and processing_thread.is_alive():
        processing_thread.join(timeout=1.0)
    with frame_lock:
        global latest_processed_jpeg
        latest_processed_jpeg = None

# Automatically start processing worker
start_processing()

# ==========================================
# API ENDPOINTS
# ==========================================

@app.route("/api/status", methods=["GET"])
def get_system_status():
    cam_status = camera.get_status()
    settings = database.get_all_settings()
    stats = database.get_stats()
    strict_mode = fencing.is_strict_schedule_active()

    return jsonify({
        "status": "online",
        "timestamp": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "camera": cam_status,
        "detector": {
            "loaded": detector.is_loaded,
            "confidence": detector.conf_thresh,
            "fps": fps_counter
        },
        "active_tracks_count": len(current_detections),
        "loitering_active_count": len(current_loitering_info),
        "security_schedule": {
            "enabled": fencing.schedule_enabled,
            "is_strict_active": strict_mode,
            "start": fencing.schedule_start,
            "end": fencing.schedule_end
        },
        "stats": stats
    })

@app.route("/api/camera/status", methods=["GET"])
def get_camera_status():
    return jsonify(camera.get_status())

@app.route("/api/camera/start", methods=["POST"])
def start_camera():
    data = request.get_json(silent=True) or {}
    source = data.get("source")
    
    if source is not None and source != "":
        camera.set_source(source)
        database.set_setting("camera_source", str(source))
    
    success = camera.start()
    if not is_processing:
        start_processing()

    if success:
        return jsonify({"success": True, "message": "Camera started successfully", "status": camera.get_status()})
    else:
        # Log warning intrusion record
        database.log_intrusion(
            object_type="system",
            tracking_id=0,
            intrusion_direction="none",
            alert_priority="WARNING",
            zone_name="System",
            screenshot_path=None,
            event_type="Camera Connection Failed",
            extra_data={"error": camera.last_error}
        )
        return jsonify({"success": False, "error": camera.last_error or "Failed to connect to camera"}), 500

@app.route("/api/camera/stop", methods=["POST"])
def stop_camera():
    camera.stop()
    return jsonify({"success": True, "message": "Camera stopped and resources released", "status": camera.get_status()})

@app.route("/api/video_feed")
def video_feed():
    def generate():
        while True:
            with frame_lock:
                frame_bytes = latest_processed_jpeg

            if frame_bytes is not None:
                yield (b'--frame\r\n'
                       b'Content-Type: image/jpeg\r\n\r\n' + frame_bytes + b'\r\n')
            else:
                # Return 1x1 empty black frame or sleep
                time.sleep(0.05)
            time.sleep(0.033)  # Target ~30 FPS

    return Response(generate(), mimetype='multipart/x-mixed-replace; boundary=frame')

@app.route("/api/snapshot", methods=["GET"])
def get_snapshot():
    raw_frame = camera.get_frame()
    if raw_frame is None:
        # Return fallback blank image
        import numpy as np
        raw_frame = np.zeros((480, 640, 3), dtype=np.uint8)
        cv2.putText(raw_frame, "No Camera Signal", (180, 240), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (255, 255, 255), 2)

    ret, jpeg = cv2.imencode('.jpg', raw_frame)
    if ret:
        return Response(jpeg.tobytes(), mimetype='image/jpeg')
    return jsonify({"error": "Failed to create snapshot"}), 500

@app.route("/api/detections", methods=["GET"])
def get_detections():
    return jsonify({
        "detections": current_detections,
        "count": len(current_detections),
        "loitering": current_loitering_info
    })

@app.route("/api/alerts", methods=["GET"])
def get_alerts():
    limit = int(request.args.get("limit", 100))
    offset = int(request.args.get("offset", 0))
    obj_type = request.args.get("object_type", "all")
    priority = request.args.get("priority", "all")
    direction = request.args.get("direction", "all")
    date = request.args.get("date", None)

    alerts = database.get_intrusions(
        limit=limit,
        offset=offset,
        object_type=obj_type,
        priority=priority,
        direction=direction,
        date=date
    )
    return jsonify({"alerts": alerts, "count": len(alerts)})

@app.route("/api/alerts/recent", methods=["GET"])
def get_recent_alerts():
    global recent_alerts_buffer
    since_id = request.args.get("since_id", None)
    if since_id is not None:
        try:
            s_id = int(since_id)
            filtered = [a for a in recent_alerts_buffer if a.get("id", 0) > s_id]
            if not filtered:
                # Also check DB for any entries with id > s_id
                db_alerts = database.get_intrusions(limit=10)
                filtered = [a for a in db_alerts if a.get("id", 0) > s_id]
            return jsonify({"recent_alerts": filtered})
        except Exception:
            pass

    if not recent_alerts_buffer:
        db_alerts = database.get_intrusions(limit=10)
        return jsonify({"recent_alerts": db_alerts})

    alerts = list(recent_alerts_buffer[-20:])
    return jsonify({"recent_alerts": alerts})

@app.route("/api/alerts", methods=["DELETE"])
def clear_all_alerts():
    global recent_alerts_buffer
    recent_alerts_buffer.clear()
    database.clear_intrusions()
    return jsonify({"success": True, "message": "All intrusion records cleared"})

@app.route("/api/stats", methods=["GET"])
def get_stats():
    stats = database.get_stats()
    stats["live_detections"] = len(current_detections)
    stats["fps"] = fps_counter
    stats["camera_connected"] = camera.is_connected
    return jsonify(stats)

@app.route("/api/boundary", methods=["GET"])
def get_boundary():
    zones = database.get_zones()
    return jsonify({"zones": zones})

@app.route("/api/boundary", methods=["POST"])
def update_boundary():
    data = request.get_json()
    if not data or "zones" not in data:
        return jsonify({"error": "Missing 'zones' in request payload"}), 400

    zones_list = data["zones"]
    database.update_zones(zones_list)
    fencing.refresh_zones()
    return jsonify({"success": True, "message": "Boundaries updated successfully", "count": len(zones_list)})

@app.route("/api/settings", methods=["GET"])
def get_settings():
    settings = database.get_all_settings()
    return jsonify(settings)

@app.route("/api/settings", methods=["POST"])
def update_settings():
    data = request.get_json()
    if not data:
        return jsonify({"error": "No settings payload provided"}), 400

    database.update_settings(data)
    
    # Apply to in-memory engines
    if "confidence_threshold" in data:
        try:
            detector.set_confidence(float(data["confidence_threshold"]))
        except Exception:
            pass

    fencing.refresh_settings()
    return jsonify({"success": True, "message": "Settings updated successfully"})

@app.route("/api/evidence", methods=["GET"])
def get_evidence():
    evidence_dir = fencing.evidence_dir
    files = []
    if os.path.exists(evidence_dir):
        for f in os.listdir(evidence_dir):
            if f.lower().endswith(('.jpg', '.jpeg', '.png')):
                full_path = os.path.join(evidence_dir, f)
                stat = os.stat(full_path)
                files.append({
                    "filename": f,
                    "url": f"/api/evidence/{f}",
                    "size": stat.st_size,
                    "created_at": datetime.fromtimestamp(stat.st_mtime).strftime("%Y-%m-%d %H:%M:%S")
                })
    # Sort newest first
    files.sort(key=lambda x: x["created_at"], reverse=True)
    return jsonify({"evidence": files, "count": len(files)})

@app.route("/api/evidence/<path:filename>")
def serve_evidence_file(filename):
    evidence_dir = fencing.evidence_dir
    return send_from_directory(evidence_dir, filename)

@app.route("/api/evidence/<int:intrusion_id>", methods=["DELETE"])
def delete_evidence_item(intrusion_id):
    rec = database.get_intrusion_by_id(intrusion_id)
    if rec and rec.get("screenshot_path"):
        try:
            full_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", rec["screenshot_path"])
            if os.path.exists(full_path):
                os.remove(full_path)
        except Exception as e:
            logger.warning(f"Error removing screenshot file: {e}")
    database.delete_intrusion(intrusion_id)
    return jsonify({"success": True, "message": f"Evidence {intrusion_id} deleted"})

@app.route("/api/evidence/file/<string:filename>", methods=["DELETE"])
def delete_evidence_by_filename(filename):
    safe_name = os.path.basename(filename)
    evidence_dir = os.path.realpath(fencing.evidence_dir)
    target_path = os.path.realpath(os.path.join(evidence_dir, safe_name))

    if not target_path.startswith(evidence_dir + os.sep):
        return jsonify({"success": False, "error": "Invalid filename"}), 400

    if not os.path.exists(target_path):
        return jsonify({"success": False, "error": "Evidence file not found"}), 404

    try:
        os.remove(target_path)
        database.clear_screenshot_reference(f"screenshots/{safe_name}")
        logger.info(f"Deleted evidence screenshot: {safe_name}")
        return jsonify({"success": True, "message": f"Evidence '{safe_name}' deleted"})
    except Exception as e:
        logger.error(f"Failed to delete evidence file {safe_name}: {e}")
        return jsonify({"success": False, "error": "Failed to delete evidence file"}), 500

@app.route("/api/evidence", methods=["DELETE"])
def clear_all_evidence():
    evidence_dir = fencing.evidence_dir
    deleted_count = 0
    if os.path.exists(evidence_dir):
        for f in os.listdir(evidence_dir):
            if f.lower().endswith(('.jpg', '.jpeg', '.png')):
                full_path = os.path.join(evidence_dir, f)
                try:
                    os.remove(full_path)
                    deleted_count += 1
                except Exception as e:
                    logger.warning(f"Failed to remove {f}: {e}")
    database.clear_all_screenshot_references()
    logger.info(f"Cleared {deleted_count} evidence screenshots")
    return jsonify({"success": True, "deleted_count": deleted_count, "message": f"Deleted {deleted_count} evidence files"})

if __name__ == "__main__":
    port = int(os.getenv("PORT", 5000))
    host = os.getenv("HOST", "0.0.0.0")
    logger.info(f"Starting CCTV Fencing Flask Server on http://{host}:{port}")
    app.run(host=host, port=port, threaded=True, debug=False)
