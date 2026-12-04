import os
import cv2
import numpy as np
import logging

logger = logging.getLogger("Detection")

# Target COCO classes: person (0), car (2), motorcycle (3), bus (5), truck (7)
TARGET_CLASSES = {
    0: "person",
    2: "car",
    3: "motorcycle",
    5: "bus",
    7: "truck"
}

# Colors for bounding boxes (BGR)
CLASS_COLORS = {
    "person": (0, 215, 255),      # Neon Gold/Yellow
    "car": (255, 128, 0),         # Blue/Cyan
    "motorcycle": (255, 0, 128),  # Purple
    "bus": (0, 165, 255),         # Orange
    "truck": (204, 50, 153)       # Violet
}

class Detector:
    def __init__(self, model_path="models/yolo11n.pt", conf_thresh=0.45):
        self.model_path = model_path
        self.conf_thresh = conf_thresh
        self.model = None
        self.is_loaded = False
        self._load_model()

    def _load_model(self):
        try:
            from ultralytics import YOLO
            # If path doesn't exist locally, YOLO will download to current dir or path
            if not os.path.isabs(self.model_path):
                base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
                target_path = os.path.join(base_dir, self.model_path)
            else:
                target_path = self.model_path

            os.makedirs(os.path.dirname(target_path), exist_ok=True)
            logger.info(f"Loading YOLO model from: {target_path}")
            
            # Load yolo11n
            if os.path.exists(target_path):
                self.model = YOLO(target_path)
            else:
                # Use standard yolo11n identifier, ultralytics will auto-download
                self.model = YOLO("yolo11n.pt")
                # Try saving to target_path if possible
                try:
                    import shutil
                    if os.path.exists("yolo11n.pt") and target_path != "yolo11n.pt":
                        shutil.copy("yolo11n.pt", target_path)
                except Exception:
                    pass

            self.is_loaded = True
            logger.info("YOLO11n model loaded successfully")
        except Exception as e:
            self.is_loaded = False
            logger.error(f"Failed to load YOLO model: {e}")

    def set_confidence(self, conf):
        self.conf_thresh = max(0.1, min(0.95, float(conf)))

    def detect_and_track(self, frame):
        """
        Runs YOLO11n tracking on the frame and returns:
        - detections: list of dicts with track_id, class_name, confidence, bbox, bottom_center
        - annotated_frame: frame with bounding boxes & labels drawn
        """
        if not self.is_loaded or self.model is None or frame is None:
            return [], frame

        h, w = frame.shape[:2]
        detections = []
        annotated_frame = frame.copy()

        try:
            # Run tracker with persistence and target classes filter
            results = self.model.track(
                source=frame,
                persist=True,
                classes=list(TARGET_CLASSES.keys()),
                conf=self.conf_thresh,
                imgsz=480,
                verbose=False,
                tracker="bytetrack.yaml"
            )

            if results and len(results) > 0 and results[0].boxes is not None:
                boxes = results[0].boxes
                
                for box in boxes:
                    cls_id = int(box.cls[0].item())
                    if cls_id not in TARGET_CLASSES:
                        continue

                    class_name = TARGET_CLASSES[cls_id]
                    confidence = float(box.conf[0].item())
                    
                    # Track ID can be None if tracker hasn't assigned an ID yet
                    track_id = int(box.id[0].item()) if box.id is not None else None

                    # Bounding box coordinates
                    coords = box.xyxy[0].cpu().numpy()
                    x1, y1, x2, y2 = int(coords[0]), int(coords[1]), int(coords[2]), int(coords[3])

                    # Clip to frame boundary
                    x1, y1 = max(0, x1), max(0, y1)
                    x2, y2 = min(w - 1, x2), min(h - 1, y2)

                    # Bottom-center ground contact point
                    bx = int((x1 + x2) / 2)
                    by = int(y2)

                    det_info = {
                        "id": track_id,
                        "class": class_name,
                        "conf": round(confidence, 2),
                        "bbox": [x1, y1, x2, y2],
                        "bottom_center": (bx, by),
                        "normalized_bottom_center": (round(bx / w, 4), round(by / h, 4))
                    }
                    detections.append(det_info)

                    # Draw stylish security bounding box
                    color = CLASS_COLORS.get(class_name, (0, 255, 0))
                    
                    # Corner brackets for modern tactical HUD look
                    self._draw_tactical_box(annotated_frame, x1, y1, x2, y2, color, class_name, track_id, confidence)

                    # Draw ground contact tracking dot
                    cv2.circle(annotated_frame, (bx, by), 4, color, -1)
                    cv2.circle(annotated_frame, (bx, by), 6, (255, 255, 255), 1)

        except Exception as e:
            logger.error(f"Error in detect_and_track: {e}")

        return detections, annotated_frame

    def _draw_tactical_box(self, img, x1, y1, x2, y2, color, class_name, track_id, conf):
        # Semi-transparent box background fill
        overlay = img.copy()
        cv2.rectangle(overlay, (x1, y1), (x2, y2), color, -1)
        cv2.addWeighted(overlay, 0.12, img, 0.88, 0, img)

        # Main box outline
        cv2.rectangle(img, (x1, y1), (x2, y2), color, 1)

        # Corner highlights
        corner_len = min(18, (x2 - x1) // 3, (y2 - y1) // 3)
        thickness = 2
        # Top-left
        cv2.line(img, (x1, y1), (x1 + corner_len, y1), color, thickness)
        cv2.line(img, (x1, y1), (x1, y1 + corner_len), color, thickness)
        # Top-right
        cv2.line(img, (x2, y1), (x2 - corner_len, y1), color, thickness)
        cv2.line(img, (x2, y1), (x2, y1 + corner_len), color, thickness)
        # Bottom-left
        cv2.line(img, (x1, y2), (x1 + corner_len, y2), color, thickness)
        cv2.line(img, (x1, y2), (x1, y2 - corner_len), color, thickness)
        # Bottom-right
        cv2.line(img, (x2, y2), (x2 - corner_len, y2), color, thickness)
        cv2.line(img, (x2, y2), (x2, y2 - corner_len), color, thickness)

        # Label tag
        id_str = f"#{track_id} " if track_id is not None else ""
        label = f"{id_str}{class_name.upper()} {int(conf * 100)}%"
        
        font = cv2.FONT_HERSHEY_SIMPLEX
        font_scale = 0.45
        (lw, lh), _ = cv2.getTextSize(label, font, font_scale, 1)
        
        label_y1 = max(0, y1 - lh - 8)
        label_y2 = y1
        label_x2 = min(img.shape[1], x1 + lw + 8)

        cv2.rectangle(img, (x1, label_y1), (label_x2, label_y2), color, -1)
        cv2.putText(img, label, (x1 + 4, label_y2 - 4), font, font_scale, (0, 0, 0), 1, cv2.LINE_AA)
