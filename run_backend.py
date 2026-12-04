import os
import sys

# Add backend directory to python path
backend_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "backend")
sys.path.insert(0, backend_dir)

from main import app, logger

if __name__ == "__main__":
    port = int(os.getenv("PORT", 5000))
    host = os.getenv("HOST", "0.0.0.0")
    print("=" * 65)
    print("AI-BASED CCTV FENCING & PERIMETER INTRUSION DETECTION SYSTEM")
    print("=" * 65)
    print(f"Backend Server starting on http://localhost:{port}")
    print(f"Health API Status: http://localhost:{port}/api/status")
    print(f"Video Feed URL:    http://localhost:{port}/api/video_feed")
    print("=" * 65)
    app.run(host=host, port=port, threaded=True, debug=False)
