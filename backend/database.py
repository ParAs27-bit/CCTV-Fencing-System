import sqlite3
import os
import json
from datetime import datetime

DB_PATH = os.path.join(os.path.dirname(__file__), "..", "data", "cctv_fencing.db")

def get_connection():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_connection()
    cursor = conn.cursor()

    # Intrusions table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS intrusions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        object_type TEXT NOT NULL,
        tracking_id INTEGER,
        intrusion_direction TEXT NOT NULL,
        alert_priority TEXT NOT NULL,
        zone_name TEXT NOT NULL,
        timestamp TEXT NOT NULL,
        screenshot_path TEXT,
        event_type TEXT NOT NULL,
        extra_data TEXT
    )
    """)

    # Zones table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS zones (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        type TEXT NOT NULL DEFAULT 'polygon',
        points TEXT NOT NULL,
        color TEXT DEFAULT '#ef4444',
        is_active INTEGER DEFAULT 1,
        created_at TEXT NOT NULL
    )
    """)

    # Settings table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
    )
    """)

    # Populate default settings if empty
    default_settings = {
        "confidence_threshold": "0.45",
        "loitering_threshold": "20",
        "security_schedule_enabled": "true",
        "security_start_time": "18:00",
        "security_end_time": "06:00",
        "camera_source": "0",
        "rtsp_url": "",
        "alarm_enabled": "true",
        "alarm_volume": "80"
    }

    for k, v in default_settings.items():
        cursor.execute("INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)", (k, v))

    # Populate default zone if no zones exist
    cursor.execute("SELECT COUNT(*) as count FROM zones")
    if cursor.fetchone()["count"] == 0:
        # Default restricted zone (polygon normalized coordinates: 0.2,0.2 to 0.8,0.8)
        default_pts = json.dumps([
            {"x": 0.25, "y": 0.25},
            {"x": 0.75, "y": 0.25},
            {"x": 0.75, "y": 0.75},
            {"x": 0.25, "y": 0.75}
        ])
        cursor.execute(
            "INSERT INTO zones (name, type, points, color, is_active, created_at) VALUES (?, ?, ?, ?, ?, ?)",
            ("Main Perimeter Zone", "polygon", default_pts, "#ef4444", 1, datetime.now().strftime("%Y-%m-%d %H:%M:%S"))
        )

    conn.commit()
    conn.close()

def log_intrusion(object_type, tracking_id, intrusion_direction, alert_priority, zone_name, screenshot_path, event_type, extra_data=None):
    conn = get_connection()
    cursor = conn.cursor()
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    cursor.execute("""
        INSERT INTO intrusions (object_type, tracking_id, intrusion_direction, alert_priority, zone_name, timestamp, screenshot_path, event_type, extra_data)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        object_type,
        tracking_id,
        intrusion_direction,
        alert_priority,
        zone_name,
        now_str,
        screenshot_path,
        event_type,
        json.dumps(extra_data) if extra_data is not None else None
    ))
    new_id = cursor.lastrowid
    conn.commit()
    conn.close()
    return new_id

def get_intrusions(limit=100, offset=0, object_type=None, priority=None, direction=None, date=None):
    conn = get_connection()
    cursor = conn.cursor()

    query = "SELECT * FROM intrusions WHERE 1=1"
    params = []

    if object_type and object_type != "all":
        query += " AND lower(object_type) = lower(?)"
        params.append(object_type)

    if priority and priority != "all":
        query += " AND alert_priority = ?"
        params.append(priority)

    if direction and direction != "all":
        query += " AND lower(intrusion_direction) = lower(?)"
        params.append(direction)

    if date:
        query += " AND timestamp LIKE ?"
        params.append(f"{date}%")

    query += " ORDER BY id DESC LIMIT ? OFFSET ?"
    params.extend([limit, offset])

    cursor.execute(query, params)
    rows = cursor.fetchall()
    results = [dict(row) for row in rows]
    conn.close()
    return results

def get_intrusion_by_id(intrusion_id):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM intrusions WHERE id = ?", (intrusion_id,))
    row = cursor.fetchone()
    conn.close()
    return dict(row) if row else None

def delete_intrusion(intrusion_id):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM intrusions WHERE id = ?", (intrusion_id,))
    conn.commit()
    conn.close()

def clear_screenshot_reference(rel_path):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("UPDATE intrusions SET screenshot_path = NULL WHERE screenshot_path = ?", (rel_path,))
    conn.commit()
    conn.close()

def clear_all_screenshot_references():
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("UPDATE intrusions SET screenshot_path = NULL WHERE screenshot_path IS NOT NULL")
    conn.commit()
    conn.close()

def clear_intrusions():
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM intrusions")
    conn.commit()
    conn.close()

def get_stats():
    conn = get_connection()
    cursor = conn.cursor()

    today_str = datetime.now().strftime("%Y-%m-%d")

    cursor.execute("SELECT COUNT(*) as total FROM intrusions")
    total_intrusions = cursor.fetchone()["total"]

    cursor.execute("SELECT COUNT(*) as humans FROM intrusions WHERE lower(object_type) = 'person'")
    human_count = cursor.fetchone()["humans"]

    cursor.execute("SELECT COUNT(*) as vehicles FROM intrusions WHERE lower(object_type) IN ('car', 'motorcycle', 'bus', 'truck')")
    vehicle_count = cursor.fetchone()["vehicles"]

    cursor.execute("SELECT COUNT(*) as critical FROM intrusions WHERE alert_priority = 'CRITICAL'")
    critical_count = cursor.fetchone()["critical"]

    cursor.execute("SELECT COUNT(*) as high FROM intrusions WHERE alert_priority = 'HIGH'")
    high_count = cursor.fetchone()["high"]

    cursor.execute("SELECT COUNT(*) as warning FROM intrusions WHERE alert_priority = 'WARNING'")
    warning_count = cursor.fetchone()["warning"]

    cursor.execute("SELECT COUNT(*) as today FROM intrusions WHERE timestamp LIKE ?", (f"{today_str}%",))
    today_count = cursor.fetchone()["today"]

    conn.close()
    return {
        "total_intrusions": total_intrusions,
        "human_count": human_count,
        "vehicle_count": vehicle_count,
        "critical_count": critical_count,
        "high_count": high_count,
        "warning_count": warning_count,
        "today_count": today_count
    }

def get_zones():
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM zones WHERE is_active = 1 ORDER BY id ASC")
    rows = cursor.fetchall()
    zones = []
    for row in rows:
        item = dict(row)
        try:
            item["points"] = json.loads(item["points"])
        except Exception:
            item["points"] = []
        zones.append(item)
    conn.close()
    return zones

def save_zone(name, zone_type, points, color="#ef4444"):
    conn = get_connection()
    cursor = conn.cursor()
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    points_str = json.dumps(points)
    cursor.execute("""
        INSERT INTO zones (name, type, points, color, is_active, created_at)
        VALUES (?, ?, ?, ?, 1, ?)
    """, (name, zone_type, points_str, color, now_str))
    new_id = cursor.lastrowid
    conn.commit()
    conn.close()
    return new_id

def update_zones(zones_list):
    """Replaces current active zones with zones_list"""
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM zones")
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    for z in zones_list:
        name = z.get("name", "Restricted Zone")
        zone_type = z.get("type", "polygon")
        points = z.get("points", [])
        color = z.get("color", "#ef4444")
        cursor.execute("""
            INSERT INTO zones (name, type, points, color, is_active, created_at)
            VALUES (?, ?, ?, ?, 1, ?)
        """, (name, zone_type, json.dumps(points), color, now_str))
    conn.commit()
    conn.close()

def delete_zone(zone_id):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM zones WHERE id = ?", (zone_id,))
    conn.commit()
    conn.close()

def clear_zones():
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM zones")
    conn.commit()
    conn.close()

def get_all_settings():
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT key, value FROM settings")
    rows = cursor.fetchall()
    settings = {row["key"]: row["value"] for row in rows}
    conn.close()
    return settings

def set_setting(key, value):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)", (key, str(value)))
    conn.commit()
    conn.close()

def update_settings(settings_dict):
    conn = get_connection()
    cursor = conn.cursor()
    for k, v in settings_dict.items():
        cursor.execute("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)", (k, str(v)))
    conn.commit()
    conn.close()
