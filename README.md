# YOLOv8 Object Detection

Upload a photo and the app finds the objects in it and draws labelled boxes around them. The detector is **YOLOv8m trained on Open Images V7**, which recognises about 600 kinds of objects (more than the usual 80 everyday ones), served by a FastAPI backend and shown in a Next.js page.

**Live demo:** [yolov8-object-detection.vercel.app](https://yolov8-object-detection.vercel.app) — upload a photo to try it. An access code is required (available on request). The backend runs on Google Cloud Run and sleeps when idle, so the first request can be slow while the model loads.

## Features

- Drag and drop an image (up to 10 MB) and get labelled boxes drawn on top of it
- Confidence slider: only show detections above a chosen certainty
- Shows how long the model took, and every detection with its confidence
- Optional access code to protect a public deployment

## How it works

1. The browser sends the image to `POST /detect` (with the access code, if one is set).
2. The backend checks that it is an image, within the size limit, and readable.
3. YOLO resizes the image, runs it through the network once and returns boxes, labels and confidences. Overlapping duplicate boxes are removed.
4. The page draws the boxes on a canvas over your original photo.

## Tech stack

| Part | Built with |
|---|---|
| Frontend | Next.js, React, Tailwind CSS, canvas overlay |
| Backend | FastAPI, Uvicorn, Pillow |
| Model | Ultralytics YOLOv8 (PyTorch), `yolov8m-oiv7.pt` |
| Packaging | Docker (CPU-only PyTorch) |
| Hosting | Google Cloud Run (backend), Vercel (frontend) |

## Run it locally

You need Python 3.12 and Node.js.

```bash
# Backend
cd backend
pip install -r requirements.txt
cp .env.example .env            # then adjust if you like
uvicorn main:app --reload       # http://localhost:8000

# Frontend (second terminal)
cd frontend
npm install
npm run dev                     # http://localhost:3000
```

The model file is downloaded automatically the first time it is needed.

## Configuration

| Variable | Where | Purpose |
|---|---|---|
| `MODEL_NAME` | backend | Which weights to load. Default `yolov8n.pt`; the deployed app uses `yolov8m-oiv7.pt` |
| `ALLOWED_ORIGINS` | backend | Comma-separated web addresses allowed to call the API. Defaults to `http://localhost:3000` |
| `MAX_UPLOAD_MB` | backend | Largest image accepted (default 10) |
| `ACCESS_CODE` | backend | If set, `/detect` requires this code in the `X-Access-Code` header. Leave unset for local use |
| `NEXT_PUBLIC_API_URL` | frontend | Backend address. Defaults to `http://localhost:8000` |

## API

| Request | What it does |
|---|---|
| `GET /health` | Shows the model name and how many classes it knows |
| `POST /detect?confidence=0.5` | Takes an image (form field `file`) and returns the detections, their count, the inference time and the image size |

Errors: 401 missing or wrong access code, 413 image too large, 415 not an image, 400 unreadable image, 422 confidence outside 0 to 1.

## Limitations

- It runs on CPU in the cloud, so the first request after a quiet period is slow while the container starts and the model loads.
- Detection quality depends on the model: small, blurry or unusual objects are often missed, and some labels from the 600-class list are very specific.
- There is no login, only a shared access code, and no limit on how often someone can call the API.
- Nothing is stored: images are processed in memory and discarded.
