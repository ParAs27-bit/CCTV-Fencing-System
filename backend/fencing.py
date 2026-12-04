import cv2
import numpy as np
import time
import os
import json
import logging
from datetime import datetime
import database

logger = logging.getLogger("Fencing")

class FencingEngine:
    def __init__(self, evidence_dir=None):
        if evidence_dir is None:
            base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
            self.evidence_dir = os.path.join(base_dir, "data", "screenshots")
        else:
            self.evidence_dir = evidence_dir
            
        os.makedirs(self.evidence_dir, exist_ok=True)

        # Track history: {track_id: {"positions": [(x, y), ...], "last_seen": timestamp, "inside_zones": {zone_name: entry_time}, "alerted_zones": set(), "loitering_alerted": set()}}
        self.tracks = {}
        
        # Cooldown to avoid duplicate alerts (in seconds)
        self.alert_cooldown = 3.0
        self.last_alerts = {}  # {(track_id, zone_name, event_type): timestamp}

        # Active zones cached from DB
        self.zones = []
        self.refresh_zones()

        # Settings
        self.loitering_threshold = 20.0
        self.schedule_enabled = True
        self.schedule_start = "18:00"
        self.schedule_end = "06:00"
        self.refresh_settings()

    def refresh_zones(self):
        try:
            self.zones = database.get_zones()
            logger.info(f"Loaded {len(self.zones)} active zones from DB")
        except Exception as e:
            logger.error(f"Error loading zones: {e}")

    def refresh_settings(self):
        try:
            settings = database.get_all_settings()
            self.loitering_threshold = float(settings.get("loitering_threshold", 20.0))
            self.schedule_enabled = settings.get("security_schedule_enabled", "true").lower() == "true"
            self.schedule_start = settings.get("security_start_time", "18:00")
            self.schedule_end = settings.get("security_end_time", "06:00")
        except Exception as e:
            logger.error(f"Error loading settings in fencing engine: {e}")

    def is_strict_schedule_active(self):
        """Checks if computer's local time falls within configured security schedule"""
        if not self.schedule_enabled:
            return False

        try:
            now = datetime.now().time()
            start_parts = [int(p) for p in self.schedule_start.split(":")]
            end_parts = [int(p) for p in self.schedule_end.split(":")]
            
            start_time = datetime.now().replace(hour=start_parts[0], minute=start_parts[1], second=0, microsecond=0).time()
            end_time = datetime.now().replace(hour=end_parts[0], minute=end_parts[1], second=0, microsecond=0).time()

            # Handle cross-midnight schedule (e.g. 18:00 to 06:00)
            if start_time <= end_time:
                return start_time <= now <= end_time
            else:
                return now >= start_time or now <= end_time
        except Exception as e:
            logger.error(f"Error checking schedule: {e}")
            return False

    def process_frame_and_events(self, frame, detections):
        """
        Processes detected tracks against virtual boundaries.
        Draws zones and alert banners on the frame.
        Generates alerts, saves evidence screenshots, and records in SQLite.
        Returns: (annotated_frame, list_of_new_alerts, active_loitering_info)
        """
        if frame is None:
            return frame, [], []

        h, w = frame.shape[:2]
        now = time.time()
        new_alerts = []
        active_loitering_info = []

        # Draw zones on frame
        annotated_frame = self._draw_zones(frame.copy(), w, h)

        # Cleanup old tracks that haven't been seen for 5 seconds
        dead_tracks = [t_id for t_id, data in self.tracks.items() if now - data["last_seen"] > 5.0]
        for t_id in dead_tracks:
            del self.tracks[t_id]

        strict_mode = self.is_strict_schedule_active()

        # Process each detection
        current_frame_track_ids = set()

        for det in detections:
            track_id = det["id"]
            if track_id is None:
                continue

            current_frame_track_ids.add(track_id)
            obj_class = det["class"]
            bx, by = det["bottom_center"]
            norm_bx, norm_by = det["normalized_bottom_center"]
            bbox = det.get("bbox")

            # Secondary visible-torso center point when legs/bottom edge are cropped at bottom of webcam frame
            clipped_bottom_pt = None
            if bbox and len(bbox) == 4 and by >= h - 10:
                _, y1, _, y2 = bbox
                torso_y = (y1 + y2) * 0.5
                clipped_bottom_pt = (round(bx / w, 4), round(torso_y / h, 4))

            # Initialize track history
            if track_id not in self.tracks:
                self.tracks[track_id] = {
                    "positions": [(norm_bx, norm_by)],
                    "last_seen": now,
                    "inside_zones": {},       # {zone_name: entry_time}
                    "prev_inside": {},        # {zone_name: bool}
                    "alerted_zones": set(),   # {zone_name} where entry alert was already generated
                    "loitering_alerted": set()# {zone_name} where loitering alert was already generated
                }
            else:
                self.tracks[track_id]["positions"].append((norm_bx, norm_by))
                # Keep last 20 positions
                if len(self.tracks[track_id]["positions"]) > 20:
                    self.tracks[track_id]["positions"].pop(0)
                self.tracks[track_id]["last_seen"] = now

            track_info = self.tracks[track_id]
            curr_pos = (norm_bx, norm_by)

            # Check track against every active zone
            for zone in self.zones:
                zone_name = zone.get("name", "Restricted Area")
                zone_type = zone.get("type", "polygon")
                points = zone.get("points", [])

                if len(points) < 2:
                    continue

                # Point-in-polygon check for current position (and clipped lower-body fallback on webcam)
                curr_inside = self._is_point_in_zone(curr_pos, points, zone_type)
                if not curr_inside and clipped_bottom_pt is not None:
                    curr_inside = self._is_point_in_zone(clipped_bottom_pt, points, zone_type)

                prev_inside = track_info["prev_inside"].get(zone_name, False)
                track_info["prev_inside"][zone_name] = curr_inside

                # CASE 1: ENTRY INTRUSION (Crossed into zone or newly detected inside zone)
                if curr_inside and zone_name not in track_info["alerted_zones"]:
                    track_info["inside_zones"][zone_name] = now
                    track_info["alerted_zones"].add(zone_name)

                    # Determine Alert Priority
                    if obj_class == "person":
                        priority = "CRITICAL"
                        event_type = "Unauthorized Human Entry"
                    else:
                        priority = "HIGH"
                        event_type = f"Vehicle Entry ({obj_class.capitalize()})"

                    if strict_mode:
                        priority = "CRITICAL"
                        event_type += " [Night/Strict Mode]"

                    logger.info(f"INTRUSION ENTRY [{priority}]: Track #{track_id} ({obj_class}) entered '{zone_name}'")
                    alert = self._record_intrusion_event(
                        annotated_frame,
                        obj_class=obj_class,
                        track_id=track_id,
                        direction="entry",
                        priority=priority,
                        zone_name=zone_name,
                        event_type=event_type,
                        extra_data={"bottom_center": [bx, by], "strict_mode": strict_mode}
                    )
                    if alert:
                        new_alerts.append(alert)

                # Already inside & entry already alerted: track loitering dwell duration
                elif curr_inside and zone_name in track_info["alerted_zones"]:
                    if zone_name not in track_info["inside_zones"]:
                        track_info["inside_zones"][zone_name] = now

                    entry_time = track_info["inside_zones"][zone_name]
                    dwell_duration = now - entry_time

                    if obj_class == "person":
                        active_loitering_info.append({
                            "track_id": track_id,
                            "zone_name": zone_name,
                            "duration": round(dwell_duration, 1),
                            "threshold": self.loitering_threshold,
                            "exceeded": dwell_duration >= self.loitering_threshold
                        })

                        # Draw loitering timer tag on frame
                        cv2.putText(
                            annotated_frame,
                            f"LOITERING: {int(dwell_duration)}s / {int(self.loitering_threshold)}s",
                            (bx - 40, by + 18),
                            cv2.FONT_HERSHEY_SIMPLEX,
                            0.45,
                            (0, 0, 255) if dwell_duration >= self.loitering_threshold else (0, 255, 255),
                            1,
                            cv2.LINE_AA
                        )

                        # CASE 2: LOITERING THRESHOLD EXCEEDED
                        if dwell_duration >= self.loitering_threshold and zone_name not in track_info["loitering_alerted"]:
                            track_info["loitering_alerted"].add(zone_name)
                            priority = "HIGH"
                            if strict_mode:
                                priority = "CRITICAL"

                            alert = self._record_intrusion_event(
                                annotated_frame,
                                obj_class="person",
                                track_id=track_id,
                                direction="loitering",
                                priority=priority,
                                zone_name=zone_name,
                                event_type=f"Human Loitering ({int(dwell_duration)}s)",
                                extra_data={"dwell_duration": round(dwell_duration, 1), "threshold": self.loitering_threshold}
                            )
                            if alert:
                                new_alerts.append(alert)

                # CASE 3: EXIT EVENT (Crossed from inside -> outside)
                elif not curr_inside and prev_inside:
                    dwell = round(now - track_info["inside_zones"].get(zone_name, now), 1)
                    track_info["inside_zones"].pop(zone_name, None)
                    track_info["alerted_zones"].discard(zone_name)
                    track_info["loitering_alerted"].discard(zone_name)

                    # Log exit event without sounding alarm
                    logger.info(f"Track #{track_id} ({obj_class}) exited zone '{zone_name}' after {dwell}s")
                    database.log_intrusion(
                        object_type=obj_class,
                        tracking_id=track_id,
                        intrusion_direction="exit",
                        alert_priority="WARNING",
                        zone_name=zone_name,
                        screenshot_path=None,
                        event_type=f"Zone Exit ({dwell}s inside)",
                        extra_data={"dwell_time": dwell}
                    )

        # Draw HUD banner if any critical intrusion is active
        if new_alerts:
            self._draw_alert_banner(annotated_frame, new_alerts[0])

        return annotated_frame, new_alerts, active_loitering_info

    def _is_point_in_zone(self, point, points, zone_type):
        """point: (norm_x, norm_y). points: list of dicts {'x': float, 'y': float}"""
        try:
            pts_array = np.array([[float(p["x"]), float(p["y"])] for p in points], dtype=np.float32)

            if zone_type == "line" or len(points) == 2:
                # Line crossing check: proximity threshold
                p1 = pts_array[0]
                p2 = pts_array[1]
                # Distance from point to line segment
                line_vec = p2 - p1
                line_len = np.linalg.norm(line_vec)
                if line_len == 0:
                    return False
                u = np.clip(np.dot(np.array(point) - p1, line_vec) / (line_len ** 2), 0.0, 1.0)
                proj = p1 + u * line_vec
                dist = np.linalg.norm(np.array(point) - proj)
                return dist < 0.05  # Within 5% normalized screen distance
            else:
                # Polygon test
                res = cv2.pointPolygonTest(pts_array, point, False)
                return res >= 0
        except Exception as e:
            logger.error(f"Error checking point in zone: {e}")
            return False

    def _draw_zones(self, frame, w, h):
        """Renders virtual fences, boundaries, and labels on frame"""
        for zone in self.zones:
            name = zone.get("name", "Zone")
            zone_type = zone.get("type", "polygon")
            points = zone.get("points", [])
            color_hex = zone.get("color", "#ef4444")
            
            # Convert hex to BGR
            r = int(color_hex[1:3], 16) if len(color_hex) == 7 else 239
            g = int(color_hex[3:5], 16) if len(color_hex) == 7 else 68
            b = int(color_hex[5:7], 16) if len(color_hex) == 7 else 68
            bgr_color = (b, g, r)

            pixel_pts = []
            for p in points:
                px = int(float(p["x"]) * w)
                py = int(float(p["y"]) * h)
                pixel_pts.append([px, py])

            if len(pixel_pts) < 2:
                continue

            pts_np = np.array(pixel_pts, dtype=np.int32)

            if zone_type == "line" or len(pixel_pts) == 2:
                # Virtual Line Tripwire
                cv2.line(frame, tuple(pixel_pts[0]), tuple(pixel_pts[1]), bgr_color, 2, cv2.LINE_AA)
                mid_x = (pixel_pts[0][0] + pixel_pts[1][0]) // 2
                mid_y = (pixel_pts[0][1] + pixel_pts[1][1]) // 2
                cv2.putText(frame, f"[FENCE] {name}", (mid_x - 30, mid_y - 8), cv2.FONT_HERSHEY_SIMPLEX, 0.45, bgr_color, 1, cv2.LINE_AA)
            else:
                # Restricted Polygon Zone
                overlay = frame.copy()
                cv2.fillPoly(overlay, [pts_np], bgr_color)
                # Blend with 20% opacity for semi-transparent zone fill
                cv2.addWeighted(overlay, 0.22, frame, 0.78, 0, frame)
                
                # Zone border outline
                cv2.polylines(frame, [pts_np], isClosed=True, color=bgr_color, thickness=2, lineType=cv2.LINE_AA)
                
                # Corner nodes
                for pt in pixel_pts:
                    cv2.circle(frame, tuple(pt), 4, bgr_color, -1)
                    cv2.circle(frame, tuple(pt), 6, (255, 255, 255), 1)

                # Zone label badge
                first_pt = pixel_pts[0]
                label = f" RESTRICTED ZONE: {name} "
                (lw, lh), _ = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, 0.4, 1)
                cv2.rectangle(frame, (first_pt[0], max(0, first_pt[1] - lh - 6)), (first_pt[0] + lw, first_pt[1]), bgr_color, -1)
                cv2.putText(frame, label, (first_pt[0], first_pt[1] - 4), cv2.FONT_HERSHEY_SIMPLEX, 0.4, (255, 255, 255), 1, cv2.LINE_AA)

        return frame

    def _draw_alert_banner(self, frame, alert):
        h, w = frame.shape[:2]
        color = (0, 0, 255) if alert["alert_priority"] == "CRITICAL" else (0, 140, 255)
        # Top alert banner
        banner_h = 32
        overlay = frame.copy()
        cv2.rectangle(overlay, (0, 0), (w, banner_h), color, -1)
        cv2.addWeighted(overlay, 0.75, frame, 0.25, 0, frame)

        msg = f"SECURITY ALERT [{alert['alert_priority']}]: {alert['event_type']} in '{alert['zone_name']}' - ID #{alert['tracking_id']}"
        cv2.putText(frame, msg, (15, 21), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 2, cv2.LINE_AA)

    def _record_intrusion_event(self, frame, obj_class, track_id, direction, priority, zone_name, event_type, extra_data=None):
        now_ts = time.time()
        cooldown_key = (track_id, zone_name, event_type)
        if cooldown_key in self.last_alerts:
            if now_ts - self.last_alerts[cooldown_key] < self.alert_cooldown:
                return None  # Suppress duplicate alert within cooldown period

        self.last_alerts[cooldown_key] = now_ts

        # Save Evidence Screenshot
        timestamp_str = datetime.now().strftime("%Y%m%d_%H%M%S_%f")[:19]
        filename = f"evidence_{track_id}_{timestamp_str}.jpg"
        full_path = os.path.join(self.evidence_dir, filename)
        rel_path = f"screenshots/{filename}"

        try:
            cv2.imwrite(full_path, frame)
            logger.info(f"Saved intrusion screenshot: {full_path}")
        except Exception as e:
            logger.error(f"Failed to save screenshot: {e}")
            rel_path = None

        # Insert record into SQLite DB
        new_id = database.log_intrusion(
            object_type=obj_class,
            tracking_id=track_id,
            intrusion_direction=direction,
            alert_priority=priority,
            zone_name=zone_name,
            screenshot_path=rel_path,
            event_type=event_type,
            extra_data=extra_data
        )

        alert_data = {
            "id": new_id,
            "object_type": obj_class,
            "tracking_id": track_id,
            "intrusion_direction": direction,
            "alert_priority": priority,
            "zone_name": zone_name,
            "timestamp": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            "screenshot_path": rel_path,
            "event_type": event_type,
            "extra_data": extra_data
        }
        return alert_data
