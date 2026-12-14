FROM python:3.12-slim-bookworm

WORKDIR /app
ENV PYTHONUNBUFFERED=1 \
    YOLO_CONFIG_DIR=/tmp/Ultralytics

# OpenCV (used by Ultralytics) needs these system libraries
RUN apt-get update \
    && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

# CPU-only PyTorch: the default build bundles several GB of GPU libraries
RUN pip install --no-cache-dir torch torchvision --index-url https://download.pytorch.org/whl/cpu

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Download the model into the image at build time, so the server starts without fetching it
ARG MODEL_NAME=yolov8m-oiv7.pt
ENV MODEL_NAME=${MODEL_NAME}
RUN python -c "from ultralytics import YOLO; YOLO('${MODEL_NAME}')"

COPY . .

# Cloud Run sets PORT; default to 8000 for local Docker runs
CMD ["sh", "-c", "uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000}"]
