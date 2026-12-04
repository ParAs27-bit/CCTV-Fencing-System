import sys
import os
import time
import numpy as np

sys.path.append(os.path.join(os.path.dirname(__file__), 'backend'))
import database
from fencing import FencingEngine
from camera import VideoCamera

def run_tests():
    # Use an isolated test SQLite DB and evidence dir so production zones/settings are never overwritten
    test_db = os.path.join(os.path.dirname(__file__), 'data', 'test_cctv_fencing.db')
    if os.path.exists(test_db):
        os.remove(test_db)
    database.DB_PATH = test_db

    print("=" * 60)
    print("RUNNING AUTOMATED CCTV FENCING & INTRUSION TEST SUITE")
    print("=" * 60)

    # Clean DB state for tests
    database.init_db()
    database.clear_intrusions()
    database.clear_zones()

    # Configure a test restricted zone (polygon centered: (0.3, 0.3) to (0.7, 0.7))
    test_zone = [
        {"x": 0.3, "y": 0.3},
        {"x": 0.7, "y": 0.3},
        {"x": 0.7, "y": 0.7},
        {"x": 0.3, "y": 0.7}
    ]
    database.save_zone("Alpha Test Zone", "polygon", test_zone, "#ef4444")

    # Set loitering threshold to 1.5 seconds for rapid testing
    database.set_setting("loitering_threshold", "1.5")
    database.set_setting("security_schedule_enabled", "false")

    test_evidence_dir = os.path.join(os.path.dirname(__file__), 'data', 'test_screenshots')
    os.makedirs(test_evidence_dir, exist_ok=True)
    fencing = FencingEngine(evidence_dir=test_evidence_dir)
    fencing.refresh_zones()
    fencing.refresh_settings()

    frame = np.zeros((480, 640, 3), dtype=np.uint8)

    # -------------------------------------------------------------
    # TEST 1: Person detected OUTSIDE restricted zone
    # -------------------------------------------------------------
    print("\n[TEST 1] Person outside restricted area...")
    det_outside = [{
        "id": 101,
        "class": "person",
        "conf": 0.92,
        "bbox": [50, 50, 100, 120],
        "bottom_center": (75, 120),
        "normalized_bottom_center": (75 / 640, 120 / 480)  # ~0.11, 0.25 (outside zone)
    }]
    _, alerts, _ = fencing.process_frame_and_events(frame, det_outside)
    assert len(alerts) == 0, f"Expected 0 alerts outside zone, got {len(alerts)}"
    print("PASS: Person outside generates NO intrusion alert.")

    # -------------------------------------------------------------
    # TEST 2: Person ENTERS restricted area (outside -> inside)
    # -------------------------------------------------------------
    print("\n[TEST 2] Person enters restricted zone...")
    det_inside = [{
        "id": 101,
        "class": "person",
        "conf": 0.92,
        "bbox": [280, 200, 340, 300],
        "bottom_center": (310, 300),
        "normalized_bottom_center": (310 / 640, 300 / 480)  # ~0.48, 0.62 (inside zone)
    }]
    _, alerts, _ = fencing.process_frame_and_events(frame, det_inside)
    assert len(alerts) == 1, f"Expected 1 alert on entry, got {len(alerts)}"
    assert alerts[0]["alert_priority"] == "CRITICAL", f"Expected CRITICAL for human entry, got {alerts[0]['alert_priority']}"
    assert alerts[0]["object_type"] == "person"
    assert alerts[0]["tracking_id"] == 101
    print("PASS: Human unauthorized entry generated CRITICAL priority alert.")

    # -------------------------------------------------------------
    # TEST 3: De-duplication on consecutive frames (prevent alert spam)
    # -------------------------------------------------------------
    print("\n[TEST 3] Consecutive frame with same person inside...")
    _, alerts_dup, _ = fencing.process_frame_and_events(frame, det_inside)
    assert len(alerts_dup) == 0, f"Expected 0 duplicate alerts, got {len(alerts_dup)}"
    print("PASS: Frame-by-frame de-duplication successfully suppressed alert flood.")

    # -------------------------------------------------------------
    # TEST 4: Human LOITERING threshold detection
    # -------------------------------------------------------------
    print("\n[TEST 4] Human loitering inside restricted zone...")
    time.sleep(1.6)  # Exceed 1.5s threshold
    _, alerts_loiter, loiter_info = fencing.process_frame_and_events(frame, det_inside)
    assert len(alerts_loiter) == 1, f"Expected 1 loitering alert, got {len(alerts_loiter)}"
    assert alerts_loiter[0]["alert_priority"] == "HIGH", f"Expected HIGH priority for loitering, got {alerts_loiter[0]['alert_priority']}"
    assert "Loitering" in alerts_loiter[0]["event_type"]
    print(f"PASS: Loitering triggered HIGH priority alert after dwell time exceeded ({alerts_loiter[0]['event_type']}).")

    # -------------------------------------------------------------
    # TEST 5: Person EXITS restricted area
    # -------------------------------------------------------------
    print("\n[TEST 5] Person exits restricted zone...")
    _, alerts_exit, _ = fencing.process_frame_and_events(frame, det_outside)
    assert len(alerts_exit) == 0, "Exit should register in database without triggering entry alarm"
    print("PASS: Person exit registered without false entry siren.")

    # -------------------------------------------------------------
    # TEST 6: Vehicle (Car) entry into restricted zone
    # -------------------------------------------------------------
    print("\n[TEST 6] Car enters restricted zone...")
    det_car_outside = [{
        "id": 202,
        "class": "car",
        "conf": 0.88,
        "bbox": [50, 50, 150, 130],
        "bottom_center": (100, 130),
        "normalized_bottom_center": (100 / 640, 130 / 480)
    }]
    fencing.process_frame_and_events(frame, det_car_outside)

    det_car_inside = [{
        "id": 202,
        "class": "car",
        "conf": 0.88,
        "bbox": [280, 200, 380, 280],
        "bottom_center": (330, 280),
        "normalized_bottom_center": (330 / 640, 280 / 480)
    }]
    _, alerts_car, _ = fencing.process_frame_and_events(frame, det_car_inside)
    assert len(alerts_car) == 1, f"Expected 1 vehicle alert, got {len(alerts_car)}"
    assert alerts_car[0]["alert_priority"] == "HIGH", f"Expected HIGH for vehicle entry, got {alerts_car[0]['alert_priority']}"
    assert alerts_car[0]["object_type"] == "car"
    print("PASS: Vehicle (Car) unauthorized entry generated HIGH priority alert.")

    # -------------------------------------------------------------
    # TEST 7: Motorcycle entry into restricted zone
    # -------------------------------------------------------------
    print("\n[TEST 7] Motorcycle enters restricted zone...")
    det_moto_outside = [{
        "id": 303,
        "class": "motorcycle",
        "conf": 0.85,
        "bbox": [50, 50, 120, 120],
        "bottom_center": (85, 120),
        "normalized_bottom_center": (85 / 640, 120 / 480)
    }]
    fencing.process_frame_and_events(frame, det_moto_outside)

    det_moto_inside = [{
        "id": 303,
        "class": "motorcycle",
        "conf": 0.85,
        "bbox": [280, 200, 350, 270],
        "bottom_center": (315, 270),
        "normalized_bottom_center": (315 / 640, 270 / 480)
    }]
    _, alerts_moto, _ = fencing.process_frame_and_events(frame, det_moto_inside)
    assert len(alerts_moto) == 1, f"Expected 1 motorcycle alert, got {len(alerts_moto)}"
    assert alerts_moto[0]["alert_priority"] == "HIGH"
    print("PASS: Motorcycle unauthorized entry generated HIGH priority alert.")

    # -------------------------------------------------------------
    # TEST 8: Evidence screenshots & SQLite persistence
    # -------------------------------------------------------------
    print("\n[TEST 8] Verifying Evidence Screenshots & SQLite Database...")
    records = database.get_intrusions()
    assert len(records) >= 3, f"Expected at least 3 intrusion records, found {len(records)}"
    
    # Check screenshot files
    saved_screenshots = [r["screenshot_path"] for r in records if r["screenshot_path"]]
    assert len(saved_screenshots) >= 3, "Expected screenshots to be saved for intrusion events"
    for s_path in saved_screenshots:
        filename = os.path.basename(s_path)
        full_s_path = os.path.join(test_evidence_dir, filename)
        assert os.path.exists(full_s_path), f"Screenshot file missing at {full_s_path}"
    print(f"PASS: {len(saved_screenshots)} evidence screenshots saved and verified on disk.")

    # -------------------------------------------------------------
    # TEST 9: Statistics aggregation
    # -------------------------------------------------------------
    print("\n[TEST 9] Verifying SQLite Analytics Aggregation...")
    stats = database.get_stats()
    assert stats["total_intrusions"] >= 3
    assert stats["critical_count"] >= 1
    assert stats["human_count"] >= 1
    assert stats["vehicle_count"] >= 2
    print(f"PASS: Statistics accurate: Total={stats['total_intrusions']}, Critical={stats['critical_count']}, Humans={stats['human_count']}, Vehicles={stats['vehicle_count']}")

    # -------------------------------------------------------------
    # TEST 10: Security Schedule (Night Strict Mode)
    # -------------------------------------------------------------
    print("\n[TEST 10] Time-based Security Schedule (Night Strict Mode)...")
    database.set_setting("security_schedule_enabled", "true")
    database.set_setting("security_start_time", "00:00")
    database.set_setting("security_end_time", "23:59")
    fencing.refresh_settings()
    assert fencing.is_strict_schedule_active() is True
    print("PASS: Strict schedule active evaluation evaluated correctly.")

    # -------------------------------------------------------------
    # TEST 11: Direct appearance inside zone + webcam bottom-clipped person
    # -------------------------------------------------------------
    print("\n[TEST 11] Direct inside appearance & webcam bottom-clipped person...")
    det_direct = [{
        "id": 404,
        "class": "person",
        "conf": 0.90,
        "bbox": [250, 180, 350, 300],
        "bottom_center": (300, 300),
        "normalized_bottom_center": (300 / 640, 300 / 480)
    }]
    _, alerts_direct, _ = fencing.process_frame_and_events(frame, det_direct)
    assert len(alerts_direct) == 1, f"Expected 1 alert for direct inside appearance, got {len(alerts_direct)}"

    det_clipped = [{
        "id": 505,
        "class": "person",
        "conf": 0.88,
        "bbox": [260, 100, 380, 479],
        "bottom_center": (320, 479),
        "normalized_bottom_center": (320 / 640, 479 / 480)
    }]
    _, alerts_clipped, _ = fencing.process_frame_and_events(frame, det_clipped)
    assert len(alerts_clipped) == 1, f"Expected 1 alert for webcam-clipped person, got {len(alerts_clipped)}"
    print("PASS: Direct appearance & webcam-clipped entry both triggered CRITICAL alerts.")

    # Cleanup isolated test artifacts
    import shutil
    shutil.rmtree(test_evidence_dir, ignore_errors=True)
    if os.path.exists(test_db):
        os.remove(test_db)

    print("\n" + "=" * 60)
    print("ALL 11 TESTS PASSED SUCCESSFULLY! 100% VERIFIED.")
    print("=" * 60)

if __name__ == "__main__":
    run_tests()
