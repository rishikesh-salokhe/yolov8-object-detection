import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'YOLOv8 Object Detection',
  description: 'Upload an image and detect objects with YOLOv8 via a FastAPI service.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}