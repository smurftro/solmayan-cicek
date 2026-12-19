import { useEffect, useMemo, useRef, useState } from 'react';
import { clamp } from '../bouquet/color';
import {
  buildSvgComparisonGlyphs,
  MONO_FONT_STACK,
  renderBouquetToCanvas,
  type SceneRenderMetrics,
} from '../bouquet/renderer2d';
import type { BouquetDesign } from '../bouquet/types';

export type RenderBackendMode = 'canvas2d' | 'svg-layers';

interface BouquetStageProps {
  design: BouquetDesign;
  mode: RenderBackendMode;
  zoom: number;
  yawDeg: number;
  pitchDeg: number;
  autoSpin: boolean;
  onAutoSpinChange: (spin: boolean) => void;
  onZoomChange: (nextZoom: number) => void;
  onAngleChange: (yawDeg: number, pitchDeg: number) => void;
  onMetricsUpdate: (metrics: SceneRenderMetrics & { domNodeCount: number }) => void;
}

function wrap360(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

export function BouquetStage({
  design,
  mode,
  zoom,
  yawDeg,
  pitchDeg,
  autoSpin,
  onAutoSpinChange,
  onZoomChange,
  onAngleChange,
  onMetricsUpdate,
}: BouquetStageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [size, setSize] = useState({ width: 360, height: 440 });
  const [pan, setPan] = useState({ x: 0, y: 0 });

  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const yawRef = useRef(yawDeg);
  yawRef.current = yawDeg;
  const pitchRef = useRef(pitchDeg);
  pitchRef.current = pitchDeg;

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

  // Smooth 360° turntable auto-rotation loop
  useEffect(() => {
    if (!autoSpin) return;
    let rafId = 0;
    let lastTs = performance.now();

    const step = (now: number) => {
      const dtSec = Math.min(0.08, (now - lastTs) / 1000);
      lastTs = now;
      if (!dragRef.current.active) {
        const nextYaw = Number(wrap360(yawRef.current + dtSec * 38).toFixed(1));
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
        const h = Math.floor(clamp(w * 1.22, 390, 640));
        setSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handleNativeWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.3 : -0.3;
      const next = Number(clamp(zoomRef.current + delta, 1, 4.5).toFixed(2));
      if (next > 1.3 && autoSpin) {
        onAutoSpinChange(false);
      }
      onZoomChange(next);
    };

    el.addEventListener('wheel', handleNativeWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleNativeWheel);
  }, [autoSpin, onAutoSpinChange, onZoomChange]);

  const yawRad = (yawDeg * Math.PI) / 180;
  const pitchRad = (pitchDeg * Math.PI) / 180;

  useEffect(() => {
    if (mode !== 'canvas2d') return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const metrics = renderBouquetToCanvas(canvas, design, {
      cssWidth: size.width,
      cssHeight: size.height,
      zoom,
      panX: pan.x,
      panY: pan.y,
      yawRad,
      pitchRad,
    });

    onMetricsUpdate({
      ...metrics,
      domNodeCount: 1,
    });
  }, [mode, design, size.width, size.height, zoom, pan.x, pan.y, yawRad, pitchRad, onMetricsUpdate]);

  const svgData = useMemo(() => {
    if (mode !== 'svg-layers') return null;
    const t0 = performance.now();
    const built = buildSvgComparisonGlyphs(design, { yawRad, pitchRad });
    const computeMs = Number((performance.now() - t0).toFixed(2));
    return { ...built, computeMs };
  }, [mode, design, yawRad, pitchRad]);

  useEffect(() => {
    if (mode !== 'svg-layers' || !svgData) return;
    onMetricsUpdate({
      renderTimeMs: svgData.computeMs,
      totalGlyphCount: svgData.glyphs.length,
      flowerCount: svgData.flowerCount,
      domNodeCount: svgData.glyphs.length + 4,
    });
  }, [mode, svgData, onMetricsUpdate]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    if (zoom > 1.08) {
      dragRef.current = {
        active: true,
        mode: 'pan',
        startX: e.clientX,
        startY: e.clientY,
        origX: pan.x,
        origY: pan.y,
      };
    } else {
      if (autoSpin) {
        onAutoSpinChange(false);
      }
      dragRef.current = {
        active: true,
        mode: 'orbit360',
        startX: e.clientX,
        startY: e.clientY,
        origX: yawDeg,
        origY: pitchDeg,
      };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;

    if (dragRef.current.mode === 'pan') {
      const maxOffset = (zoom - 1) * 230;
      const nextX = clamp(dragRef.current.origX + dx, -maxOffset, maxOffset);
      const nextY = clamp(dragRef.current.origY + dy, -maxOffset, maxOffset);
      setPan({ x: nextX, y: nextY });
    } else {
      // Full unrestricted 360° horizontal spin + vertical tilt from -35° (below) all the way to +88° (straight top-down!)
      const nextYaw = Math.round(wrap360(dragRef.current.origX + dx * 0.55));
      const nextPitch = Math.round(clamp(dragRef.current.origY + dy * 0.42, -35, 88));
      onAngleChange(nextYaw, nextPitch);
    }
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const handleDoubleClick = () => {
    if (zoom > 1.4) {
      onZoomChange(1);
    } else {
      if (autoSpin) onAutoSpinChange(false);
      onZoomChange(3.4);
    }
  };

  return (
    <div
      ref={containerRef}
      className="bouquet-stage-frame"
      style={{ height: `${size.height}px`, cursor: 'grab' }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onDoubleClick={handleDoubleClick}
      role="img"
      aria-label="360 derece döndürülebilen 3D dijital çiçek buketi"
    >
      <div className="stage-top-bar">
        <span className="angle-pill">
          360° Açı: {Math.round(yawDeg)}° · Eğim: {Math.round(pitchDeg)}°
        </span>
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
          {autoSpin ? '⏸ 360° Dönüşü Durdur' : '↻ 360° Otomatik Döndür'}
        </button>
      </div>

      {mode === 'canvas2d' ? (
        <canvas ref={canvasRef} className="bouquet-canvas" />
      ) : (
        svgData && (
          <svg
            className="bouquet-svg"
            viewBox={`0 0 ${svgData.sceneWidth} ${svgData.sceneHeight}`}
          >
            <rect x={0} y={0} width={svgData.sceneWidth} height={svgData.sceneHeight} fill="#080607" />
            <g
              transform={`translate(${svgData.sceneWidth / 2 + pan.x} ${svgData.sceneHeight / 2 + pan.y}) scale(${zoom}) translate(${-svgData.sceneWidth / 2} ${-svgData.sceneHeight / 2})`}
              fontFamily={MONO_FONT_STACK}
              fontWeight={700}
              textAnchor="middle"
              dominantBaseline="central"
            >
              {svgData.glyphs.map((g) => (
                <text
                  key={g.key}
                  x={g.x}
                  y={g.y}
                  fill={g.colorHex}
                  fillOpacity={g.alpha}
                  fontSize={g.fontSizePx}
                >
                  {g.char}
                </text>
              ))}
            </g>
          </svg>
        )
      )}

      <div className="stage-overlay-hint">
        {zoom > 1.08
          ? `${zoom.toFixed(1)}x yakınlaştırma · Sürükle: gez · Çift tıkla: 1x`
          : 'Sağa-sola: 360° çevir · Aşağı-yukarı: tepeden bak · Çift tıkla: yazı oku'}
      </div>
    </div>
  );
}
