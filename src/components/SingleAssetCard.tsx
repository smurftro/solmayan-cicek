import { useEffect, useRef, useState } from 'react';
import { renderSingleFlowerAssetCanvas } from '../bouquet/renderer2d';
import type { FlowerAssetMeta } from '../bouquet/types';

interface SingleAssetCardProps {
  asset: FlowerAssetMeta;
  selectedColorId: string;
  customColorHex?: string;
  customWords?: string;
  onSelectColorId: (colorId: string) => void;
  onSelectCustomColor: (hex: string) => void;
}

export function SingleAssetCard({
  asset,
  selectedColorId,
  customColorHex,
  customWords,
  onSelectColorId,
  onSelectCustomColor,
}: SingleAssetCardProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [cardYawDeg, setCardYawDeg] = useState(12);
  const dragRef = useRef<{ active: boolean; startX: number; origYaw: number }>({
    active: false,
    startX: 0,
    origYaw: 12,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderSingleFlowerAssetCanvas(
      canvas,
      asset.id,
      selectedColorId,
      false,
      customWords,
      (cardYawDeg * Math.PI) / 180,
      customColorHex
    );
  }, [asset.id, selectedColorId, customColorHex, customWords, cardYawDeg]);

  const pickerValue =
    customColorHex ??
    asset.supportedColors.find((c) => c.id === selectedColorId)?.primaryHex ??
    asset.supportedColors[0].primaryHex;

  return (
    <article className="asset-card">
      <div
        className="asset-card-canvas-wrap"
        style={{ cursor: 'grab' }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          dragRef.current = { active: true, startX: e.clientX, origYaw: cardYawDeg };
        }}
        onPointerMove={(e) => {
          if (!dragRef.current.active) return;
          const dx = e.clientX - dragRef.current.startX;
          const next = (((dragRef.current.origYaw + dx * 0.8) % 360) + 360) % 360;
          setCardYawDeg(Math.round(next));
        }}
        onPointerUp={() => {
          dragRef.current.active = false;
        }}
        onPointerCancel={() => {
          dragRef.current.active = false;
        }}
      >
        <canvas
          ref={canvasRef}
          className="asset-card-canvas"
          style={{ width: '280px', height: '276px' }}
        />
      </div>

      <div className="asset-card-body">
        <div className="asset-card-header">
          <h3>{asset.displayName}</h3>
        </div>

        <p className="asset-desc">{asset.description}</p>

        <div
          className="asset-swatches"
          role="group"
          aria-label={`${asset.displayName} renk seçenekleri`}
        >
          {asset.supportedColors.map((variant) => {
            const isActive = !customColorHex && selectedColorId === variant.id;
            return (
              <button
                key={variant.id}
                type="button"
                className={`swatch-btn ${isActive ? 'active' : ''}`}
                onClick={() => onSelectColorId(variant.id)}
                title={variant.label}
                aria-pressed={isActive}
              >
                <span
                  className="swatch-dot"
                  style={{
                    background: `linear-gradient(135deg, ${variant.highlightHex}, ${variant.primaryHex})`,
                  }}
                />
                <span>{variant.label}</span>
              </button>
            );
          })}

          <label className={`swatch-btn color-picker-chip ${customColorHex ? 'active' : ''}`}>
            <input
              type="color"
              className="native-color-input"
              value={pickerValue}
              aria-label={`${asset.displayName} için özel renk seç`}
              onChange={(e) => onSelectCustomColor(e.target.value)}
            />
            <span className="swatch-dot" style={{ background: pickerValue }} />
            <span>Özel Renk</span>
          </label>
        </div>
      </div>
    </article>
  );
}
