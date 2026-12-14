'use client';
import { useState, useRef, useCallback } from 'react';

const COLORS = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#FED766', '#A29BFE', '#FD79A8', '#55EFC4'];
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000';

type Detection = { label: string; confidence: number; bbox: [number, number, number, number] };

export default function Detect() {
  const [dets, setDets] = useState<Detection[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confidence, setConfidence] = useState(0.5);
  const [ms, setMs] = useState<number | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  function drawBoxes(img: HTMLImageElement, ds: Detection[]) {
    const c = canvasRef.current;
    if (!c) return;
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    // Scale line and font to image size so boxes stay readable on large photos.
    const scale = Math.max(1, Math.round(img.naturalWidth / 640));
    ds.forEach((d, i) => {
      const color = COLORS[i % COLORS.length];
      const [x1, y1, x2, y2] = d.bbox;
      ctx.strokeStyle = color;
      ctx.lineWidth = 3 * scale;
      ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);
      const lbl = `${d.label} ${(d.confidence * 100).toFixed(0)}%`;
      ctx.font = `bold ${14 * scale}px sans-serif`;
      const tw = ctx.measureText(lbl).width;
      const h = 22 * scale;
      const ly = y1 - h < 0 ? y1 : y1 - h; // keep label inside the canvas
      ctx.fillStyle = color;
      ctx.fillRect(x1, ly, tw + 10 * scale, h);
      ctx.fillStyle = '#fff';
      ctx.fillText(lbl, x1 + 5 * scale, ly + h - 6 * scale);
    });
  }

  const processFile = useCallback(
    async (file: File) => {
      if (!file.type.startsWith('image/')) {
        setError('Please choose an image file.');
        return;
      }
      setLoading(true);
      setDets(null);
      setError(null);
      setMs(null);
      const url = URL.createObjectURL(file);
      const form = new FormData();
      form.append('file', file);
      try {
        const send = (code: string) =>
          fetch(`${API_URL}/detect?confidence=${confidence}`, {
            method: 'POST',
            body: form,
            headers: { 'X-Access-Code': code },
          });
        let r = await send(localStorage.getItem('access_code') ?? '');
        if (r.status === 401) {
          const entered = window.prompt('Enter the access code');
          if (entered) {
            localStorage.setItem('access_code', entered);
            r = await send(entered);
          }
        }
        if (!r.ok) {
          const body = await r.json().catch(() => null);
          throw new Error(body?.detail ?? `Request failed (${r.status})`);
        }
        const d = await r.json();
        setDets(d.detections);
        setMs(d.inference_ms);
        const img = new Image();
        img.src = url;
        img.onload = () => {
          drawBoxes(img, d.detections);
          URL.revokeObjectURL(url);
        };
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not reach the backend.');
        setDets([]);
      } finally {
        setLoading(false);
      }
    },
    [confidence]
  );

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files[0];
    if (f) processFile(f);
  }

  return (
    <main className="min-h-screen bg-gray-900 text-white p-6">
      <h1 className="text-2xl font-bold mb-1">YOLOv8 Object Detection</h1>
      <p className="text-gray-400 text-sm mb-6">FastAPI · Ultralytics · Canvas overlay</p>
      <div className="flex gap-6 flex-wrap">
        <div className="flex-1 min-w-64">
          <label className="block text-sm text-gray-300 mb-2">
            Confidence threshold: {(confidence * 100).toFixed(0)}%
            <input
              type="range"
              min={0.1}
              max={0.9}
              step={0.05}
              value={confidence}
              onChange={(e) => setConfidence(Number(e.target.value))}
              className="w-full mt-1"
            />
          </label>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition ${dragging ? 'border-blue-400 bg-blue-900/20' : 'border-gray-600 hover:border-gray-400'
              }`}
            onClick={() => document.getElementById('fi')?.click()}
          >
            <input
              id="fi"
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) processFile(f);
              }}
            />
            {loading ? <p>Detecting…</p> : <p className="text-gray-400">Drop image or click to upload</p>}
          </div>

          {error && <p className="mt-4 text-red-400 text-sm">{error}</p>}
          {ms !== null && (
            <p className="mt-4 text-gray-400 text-xs">
              {dets?.length ?? 0} object(s) · inference {ms} ms
            </p>
          )}

          {dets && dets.length > 0 && (
            <div className="mt-4 space-y-2">
              {dets.map((d, i) => (
                <div key={i} className="bg-gray-800 rounded-xl p-3 flex items-center gap-3">
                  <span
                    className="w-3 h-3 rounded-full flex-shrink-0"
                    style={{ background: COLORS[i % COLORS.length] }}
                  />
                  <span className="text-sm font-medium flex-1">{d.label}</span>
                  <div className="w-24 h-2 bg-gray-700 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-500 rounded-full"
                      style={{ width: `${d.confidence * 100}%` }}
                    />
                  </div>
                  <span className="text-xs text-gray-400 w-10">{(d.confidence * 100).toFixed(0)}%</span>
                </div>
              ))}
            </div>
          )}
          {dets?.length === 0 && !error && (
            <div className="mt-4 text-center text-sm">
              <p className="text-gray-400">No objects detected.</p>
              {confidence > 0.15 && (
                <p className="text-gray-500 mt-1">
                  Try a lower confidence threshold (slider above) and release it to re-run.
                </p>
              )}
            </div>
          )}
        </div>

        <div className="flex-1 min-w-64 flex items-start justify-center">
          <canvas
            ref={canvasRef}
            className="max-w-full rounded-2xl"
            style={{ display: dets && dets.length > 0 ? 'block' : 'none' }}
          />
          {(!dets || dets.length === 0) && !loading && (
            <div className="border border-gray-700 rounded-2xl w-full h-64 flex items-center justify-center text-gray-600">
              Canvas preview here
            </div>
          )}
        </div>
      </div>
    </main>
  );
}