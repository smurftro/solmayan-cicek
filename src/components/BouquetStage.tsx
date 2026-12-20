import { useEffect, useRef, useState } from 'react';
import { clamp } from '../bouquet/color';
import { renderBouquetToCanvas } from '../bouquet/renderer2d';
import type { BouquetDesign } from '../bouquet/types';

interface BouquetStageProps {
  design: BouquetDesign;
  replayTrigger?: string;
  zoom: number;
  yawDeg: number;
  pitchDeg: number;
  autoSpin: boolean;
  onAutoSpinChange: (spin: boolean) => void;
  onZoomChange: (nextZoom: number) => void;
  onAngleChange: (yawDeg: number, pitchDeg: number) => void;
}

function wrap360(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

export function BouquetStage({
  design,
  replayTrigger,
  zoom,
  yawDeg,
  pitchDeg,
  autoSpin,
  onAutoSpinChange,
  onZoomChange,
  onAngleChange,
}: BouquetStageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [size, setSize] = useState({ width: 360, height: 320 });
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [replayNonce, setReplayNonce] = useState(0);
  const [introProgress, setIntroProgress] = useState(0);
  const [ambientTime, setAmbientTime] = useState(0);
  const userTouchedRef = useRef(false);
  const onAutoSpinChangeRef = useRef(onAutoSpinChange);
  onAutoSpinChangeRef.current = onAutoSpinChange;

  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const panRef = useRef(pan);
  panRef.current = pan;
  const yawRef = useRef(yawDeg);
  yawRef.current = yawDeg;
  const pitchRef = useRef(pitchDeg);
  pitchRef.current = pitchDeg;

  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{
    active: boolean;
    startDist: number;
    startZoom: number;
    startMidX: number;
    startMidY: number;
    origPanX: number;
    origPanY: number;
  }>({
    active: false,
    startDist: 1,
    startZoom: 1,
    startMidX: 0,
    startMidY: 0,
    origPanX: 0,
    origPanY: 0,
  });

  const dragRef = useRef<{
    active: boolean;
    mode: 'orbit360' | 'pan';
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({
    active: false,
    mode: 'orbit360',
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  useEffect(() => {
    if (zoom <= 1.05) {
      setPan({ x: 0, y: 0 });
    }
  }, [zoom]);

  useEffect(() => {
    if (!autoSpin) return;
    let rafId = 0;
    let lastTs = performance.now();

    const step = (now: number) => {
      const dtSec = Math.min(0.08, (now - lastTs) / 1000);
      lastTs = now;
      if (!dragRef.current.active && !pinchRef.current.active) {
        const nextYaw = Number(wrap360(yawRef.current + dtSec * 36).toFixed(1));
        onAngleChange(nextYaw, pitchRef.current);
      }
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [autoSpin, onAngleChange]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 40) {
        const w = Math.floor(rect.width);
        const isMobileViewport = window.innerWidth <= 920;
        const h = isMobileViewport
          ? Math.floor(clamp(window.innerHeight * 0.40, 240, 340))
          : Math.floor(clamp(w * 1.18, 440, 620));
        setSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    window.addEventListener('resize', updateSize);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handleNativeWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.3 : -0.3;
      const next = Number(clamp(zoomRef.current + delta, 1, 4.5).toFixed(2));
      if (next > 1.2 && autoSpin) {
        onAutoSpinChange(false);
      }
      onZoomChange(next);
    };

    el.addEventListener('wheel', handleNativeWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleNativeWheel);
  }, [autoSpin, onAutoSpinChange, onZoomChange]);

  // Reel-style staged particle-assembly & blooming intro animation (2.5s),
  // then smoothly starts 360° auto-rotation automatically!
  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setIntroProgress(1);
      return;
    }

    let rafId = 0;
    const durationMs = 2500;
    const startTs = performance.now();
    userTouchedRef.current = false;
    onAutoSpinChangeRef.current(false);
    setIntroProgress(0);

    const tick = (now: number) => {
      const elapsed = now - startTs;
      const p = clamp(elapsed / durationMs, 0, 1);
      setIntroProgress(p);
      if (p < 1) {
        rafId = requestAnimationFrame(tick);
      } else if (!userTouchedRef.current && zoomRef.current <= 1.08) {
        onAutoSpinChangeRef.current(true);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [replayTrigger, replayNonce]);

  // Subtle ~24 FPS ambient petal-confetti drift once intro completes (pauses when tab is hidden)
  useEffect(() => {
    if (introProgress < 0.999) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let rafId = 0;
    let lastDraw = 0;
    const startTs = performance.now();

    const loop = (now: number) => {
      if (!document.hidden && now - lastDraw >= 42) {
        lastDraw = now;
        setAmbientTime((now - startTs) / 1000);
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [introProgress]);

  const yawRad = (yawDeg * Math.PI) / 180;
  const pitchRad = (pitchDeg * Math.PI) / 180;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    renderBouquetToCanvas(canvas, design, {
      cssWidth: size.width,
      cssHeight: size.height,
      zoom,
      panX: pan.x,
      panY: pan.y,
      yawRad,
      pitchRad,
      introProgress,
      timeSec: ambientTime,
    });
  }, [design, size.width, size.height, zoom, pan.x, pan.y, yawRad, pitchRad, introProgress, ambientTime]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    userTouchedRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size === 2) {
      // Begin smooth two-finger pinch-to-zoom + midpoint pan!
      if (autoSpin) onAutoSpinChange(false);
      dragRef.current.active = false;
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchRef.current = {
        active: true,
        startDist: Math.max(12, dist),
        startZoom: zoomRef.current,
        startMidX: (pts[0].x + pts[1].x) / 2,
        startMidY: (pts[0].y + pts[1].y) / 2,
        origPanX: panRef.current.x,
        origPanY: panRef.current.y,
      };
      return;
    }

    if (activePointersRef.current.size === 1) {
      if (zoomRef.current > 1.08) {
        dragRef.current = {
          active: true,
          mode: 'pan',
          startX: e.clientX,
          startY: e.clientY,
          origX: panRef.current.x,
          origY: panRef.current.y,
        };
      } else {
        if (autoSpin) onAutoSpinChange(false);
        dragRef.current = {
          active: true,
          mode: 'orbit360',
          startX: e.clientX,
          startY: e.clientY,
          origX: yawRef.current,
          origY: pitchRef.current,
        };
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activePointersRef.current.has(e.pointerId)) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // Two-finger pinch-to-zoom on mobile/touchscreens
    if (activePointersRef.current.size === 2 && pinchRef.current.active) {
      const pts = Array.from(activePointersRef.current.values());
      const currDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const scaleRatio = currDist / pinchRef.current.startDist;
      const rawZoom = clamp(pinchRef.current.startZoom * scaleRatio, 1, 4.5);
      const nextZoom = rawZoom < 1.05 ? 1 : Number(rawZoom.toFixed(2));
      onZoomChange(nextZoom);

      if (nextZoom > 1.05) {
        const midX = (pts[0].x + pts[1].x) / 2;
        const midY = (pts[0].y + pts[1].y) / 2;
        const maxOffset = (nextZoom - 1) * 230;
        setPan({
          x: clamp(pinchRef.current.origPanX + (midX - pinchRef.current.startMidX), -maxOffset, maxOffset),
          y: clamp(pinchRef.current.origPanY + (midY - pinchRef.current.startMidY), -maxOffset, maxOffset),
        });
      }
      return;
    }

    if (!dragRef.current.active || activePointersRef.current.size !== 1) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;

    if (dragRef.current.mode === 'pan') {
      const maxOffset = (zoomRef.current - 1) * 230;
      setPan({
        x: clamp(dragRef.current.origX + dx, -maxOffset, maxOffset),
        y: clamp(dragRef.current.origY + dy, -maxOffset, maxOffset),
      });
    } else {
      const nextYaw = Math.round(wrap360(dragRef.current.origX + dx * 0.55));
      const nextPitch = Math.round(clamp(dragRef.current.origY + dy * 0.42, -35, 88));
      onAngleChange(nextYaw, nextPitch);
    }
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(e.pointerId);

    if (activePointersRef.current.size < 2) {
      pinchRef.current.active = false;
    }

    if (activePointersRef.current.size === 1) {
      // Smoothly hand off remaining single finger without jumping
      const [rem] = Array.from(activePointersRef.current.values());
      if (zoomRef.current > 1.08) {
        dragRef.current = {
          active: true,
          mode: 'pan',
          startX: rem.x,
          startY: rem.y,
          origX: panRef.current.x,
          origY: panRef.current.y,
        };
      } else {
        dragRef.current = {
          active: true,
          mode: 'orbit360',
          startX: rem.x,
          startY: rem.y,
          origX: yawRef.current,
          origY: pitchRef.current,
        };
      }
    } else if (activePointersRef.current.size === 0) {
      dragRef.current.active = false;
    }
  };

  const handleDoubleClick = () => {
    if (zoom > 1.35) {
      onZoomChange(1);
    } else {
      if (autoSpin) onAutoSpinChange(false);
      onZoomChange(3.2);
    }
  };

  return (
    <div
      ref={containerRef}
      className="bouquet-stage-frame"
      style={{ height: `${size.height}px`, cursor: 'grab' }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onDoubleClick={handleDoubleClick}
      role="img"
      aria-label="360 derece döndürülebilen ve iki parmakla yakınlaştırılabilen dijital çiçek buketi"
    >
      <div className="stage-top-bar">
        {zoom > 1.08 ? (
          <button
            type="button"
            className="spin-toggle-btn"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onZoomChange(1);
            }}
          >
            1x Sıfırla ({zoom.toFixed(1)}x)
          </button>
        ) : (
          <button
            type="button"
            className="spin-toggle-btn"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              setReplayNonce((n) => n + 1);
            }}
          >
            ▶ Tekrar Oynat
          </button>
        )}
        <button
          type="button"
          className={`spin-toggle-btn ${autoSpin ? 'spinning' : ''}`}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            if (!autoSpin && zoom > 1.1) {
              onZoomChange(1);
            }
            onAutoSpinChange(!autoSpin);
          }}
        >
          {autoSpin ? '⏸ Durdur' : '↻ Döndür'}
        </button>
      </div>

      <canvas ref={canvasRef} className="bouquet-canvas" />

      <div className="stage-overlay-hint">
        {zoom > 1.08
          ? 'İki parmakla yakınlaştır · Sürükle: gez · Çift tıkla: 1x'
          : 'Sürükle: çevir & tepeden bak · İki parmak: yakınlaştır'}
      </div>
    </div>
  );
}
