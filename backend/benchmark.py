"""Compare YOLOv8 model sizes by inference speed.

Usage:  python benchmark.py test.jpg
"""
import statistics
import sys
import time

from ultralytics import YOLO

MODELS = ["yolov8n.pt", "yolov8s.pt", "yolov8m.pt", "yolov8m-oiv7.pt"]
WARMUP, RUNS = 5, 100

if len(sys.argv) != 2:
    sys.exit("Usage: python benchmark.py path/to/test.jpg")

image = sys.argv[1]
print(f"{'model':<12}{'mean ms':>10}{'p95 ms':>10}")
for name in MODELS:
    model = YOLO(name)
    for _ in range(WARMUP):
        model.predict(image, verbose=False)
    times = []
    for _ in range(RUNS):
        start = time.perf_counter()
        model.predict(image, verbose=False)
        times.append((time.perf_counter() - start) * 1000)
    times.sort()
    print(f"{name:<12}{statistics.mean(times):>10.1f}{times[int(RUNS * 0.95) - 1]:>10.1f}")