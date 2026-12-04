import cv2
import threading
import time
import os
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("Camera")

class VideoCamera:
    def __init__(self, source=0):
        self.source = source
        self.cap = None
        self.is_running = False
        self.is_connected = False
        self.last_error = None
        self.current_frame = None
        self.lock = threading.Lock()
        self.thread = None
        self.fps = 0
        self.frame_count = 0
        self.width = 640
        self.height = 480
        self.last_frame_time = time.time()

    def set_source(self, source):
        was_running = self.is_running
        if was_running:
            self.stop()
        
        # Check if source is integer (webcam index)
        if isinstance(source, str) and source.isdigit():
            self.source = int(source)
        else:
            self.source = source

        if was_running:
            return self.start()
        return True

    def start(self):
        if self.is_running:
            return True

        logger.info(f"Connecting to camera source: {self.source}")
        self.last_error = None

        try:
            # On Windows, cv2.CAP_DSHOW can make webcam initialize much faster and more reliably
            if isinstance(self.source, int) and os.name == 'nt':
                self.cap = cv2.VideoCapture(self.source, cv2.CAP_DSHOW)
            else:
                self.cap = cv2.VideoCapture(self.source)

            if not self.cap.isOpened():
                # Fallback without CAP_DSHOW
                self.cap = cv2.VideoCapture(self.source)

            if not self.cap.isOpened():
                self.is_connected = False
                self.last_error = f"Unable to open camera source: {self.source}"
                logger.error(self.last_error)
                return False

            # Set desired capture dimensions
            self.cap.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
            self.cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)
            
            self.width = int(self.cap.get(cv2.CAP_PROP_FRAME_WIDTH) or 640)
            self.height = int(self.cap.get(cv2.CAP_PROP_FRAME_HEIGHT) or 480)
            
            self.is_connected = True
            self.is_running = True
            
            self.thread = threading.Thread(target=self._capture_loop, daemon=True)
            self.thread.start()
            logger.info("Camera capture thread started successfully")
            return True

        except Exception as e:
            self.is_connected = False
            self.last_error = f"Exception connecting to camera: {str(e)}"
            logger.error(self.last_error)
            return False

    def _capture_loop(self):
        consecutive_failures = 0
        last_stat_time = time.time()
        frames_in_second = 0

        while self.is_running:
            if self.cap is None or not self.cap.isOpened():
                self.is_connected = False
                self.last_error = "Camera device disconnected or closed"
                time.sleep(0.5)
                continue

            ret, frame = self.cap.read()
            if not ret or frame is None:
                consecutive_failures += 1
                if consecutive_failures > 15:
                    self.is_connected = False
                    self.last_error = "Failed to grab frame from video source"
                time.sleep(0.04)
                continue

            consecutive_failures = 0
            self.is_connected = True
            self.last_error = None

            # Mirror webcam/CCTV frames horizontally for a natural selfie/mirror view.
            # Apply this before storing frames so detection and virtual-fence coordinates
            # remain aligned with the displayed image.
            frame = cv2.flip(frame, 1)

            with self.lock:
                self.current_frame = frame.copy()
                self.height, self.width = frame.shape[:2]

            self.frame_count += 1
            frames_in_second += 1
            now = time.time()
            if now - last_stat_time >= 1.0:
                self.fps = frames_in_second
                frames_in_second = 0
                last_stat_time = now

            # Sleep slightly to prevent 100% CPU lock when grabbing high-FPS feeds
            time.sleep(0.01)

    def get_frame(self):
        with self.lock:
            if self.current_frame is not None:
                return self.current_frame.copy()
            return None

    def get_status(self):
        return {
            "source": self.source,
            "is_running": self.is_running,
            "is_connected": self.is_connected,
            "fps": self.fps,
            "resolution": f"{self.width}x{self.height}",
            "last_error": self.last_error
        }

    def stop(self):
        self.is_running = False
        if self.thread and self.thread.is_alive():
            self.thread.join(timeout=1.0)
        if self.cap:
            try:
                self.cap.release()
            except Exception as e:
                logger.warning(f"Error releasing camera: {e}")
        self.cap = None
        self.is_connected = False
        with self.lock:
            self.current_frame = None
        logger.info("Camera stopped and resources released")
