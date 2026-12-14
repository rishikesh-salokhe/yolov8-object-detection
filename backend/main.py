import hmac
import io
import os
import time

from dotenv import load_dotenv

load_dotenv()  # must run before reading any env var below

from fastapi import Depends, FastAPI, File, Header, HTTPException, Query, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image, UnidentifiedImageError
from ultralytics import YOLO

MODEL_NAME = os.getenv("MODEL_NAME", "yolov8n.pt")  # yolov8s.pt = slower, more accurate
MAX_UPLOAD_MB = int(os.getenv("MAX_UPLOAD_MB", "10"))
ALLOWED_ORIGINS = [
    o.strip()
    for o in os.getenv("ALLOWED_ORIGINS", "http://localhost:3000").split(",")
    if o.strip()
]

ACCESS_CODE = os.getenv("ACCESS_CODE", "")  # empty means no code is asked for


def check_access(x_access_code: str = Header(default="")):
    if ACCESS_CODE and not hmac.compare_digest(x_access_code.encode(), ACCESS_CODE.encode()):
        raise HTTPException(status_code=401, detail="Access code required")


app = FastAPI(title="YOLOv8 Object Detection API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Loaded once at startup, not on every request.
model = YOLO(MODEL_NAME)


def run_detection(image: Image.Image, confidence: float) -> list[dict]:
    result = model.predict(image, conf=confidence, verbose=False)[0]
    detections = []
    for box in result.boxes:
        x1, y1, x2, y2 = box.xyxy[0].tolist()  # corner format
        detections.append(
            {
                "label": result.names[int(box.cls)],
                "confidence": round(float(box.conf), 4),
                "bbox": [round(x1, 1), round(y1, 1), round(x2, 1), round(y2, 1)],
            }
        )
    return detections


@app.get("/health")
def health():
    return {"status": "ok", "model": MODEL_NAME, "classes": len(model.names)}


@app.post("/detect", dependencies=[Depends(check_access)])
async def detect(
    file: UploadFile = File(...),
    confidence: float = Query(0.5, ge=0.0, le=1.0),
):
    if not (file.content_type or "").startswith("image/"):
        raise HTTPException(status_code=415, detail="Please upload an image file.")

    data = await file.read()
    if len(data) > MAX_UPLOAD_MB * 1024 * 1024:
        raise HTTPException(
            status_code=413, detail=f"Image is larger than {MAX_UPLOAD_MB} MB."
        )

    try:
        image = Image.open(io.BytesIO(data)).convert("RGB")
    except (UnidentifiedImageError, OSError):
        raise HTTPException(status_code=400, detail="Could not read that image.")

    start = time.perf_counter()
    detections = await run_in_threadpool(run_detection, image, confidence)
    elapsed_ms = round((time.perf_counter() - start) * 1000, 1)

    return {
        "detections": detections,
        "count": len(detections),
        "inference_ms": elapsed_ms,
        "image": {"width": image.width, "height": image.height},
        "model": MODEL_NAME,
    }