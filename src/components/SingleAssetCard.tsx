import { useEffect, useRef, useState } from 'react';
import { renderSingleFlowerAssetCanvas } from '../bouquet/renderer2d';
import type { FlowerAssetMeta } from '../bouquet/types';

interface SingleAssetCardProps {
  asset: FlowerAssetMeta;
  showGuides: boolean;
  customWords?: string;
}

export function SingleAssetCard({ asset, showGuides, customWords }: SingleAssetCardProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [selectedColorId, setSelectedColorId] = useState(asset.defaultColorId);
  const [glyphCount, setGlyphCount] = useState(0);
  const [cardYawDeg, setCardYawDeg] = useState(12);
  const dragRef = useRef<{ active: boolean; startX: number; origYaw: number }>({
    active: false,
    startX: 0,
    origYaw: 12,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const res = renderSingleFlowerAssetCanvas(
      canvas,
      asset.id,
      selectedColorId,
      showGuides,
      customWords,
      (cardYawDeg * Math.PI) / 180
    );
    setGlyphCount(res.glyphCount);
  }, [asset.id, selectedColorId, showGuides, customWords, cardYawDeg]);

  const activeWordLabel = customWords?.trim() ? customWords.trim() : asset.defaultWords.join(' · ');

  return (
    <article className="asset-card">
      <div
        className="asset-card-canvas-wrap"
        style={{ cursor: 'grab' }}
        title="Sürükleyerek bu çiçeği 360° çevirebilirsin"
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
          <h3>3D {asset.displayName}</h3>
          <span className="asset-badge">
            {cardYawDeg}° · {glyphCount.toLocaleString('tr-TR')} krk
          </span>
        </div>

        <p className="asset-desc">{asset.description}</p>

        <div
          className="asset-swatches"
          role="group"
          aria-label={`${asset.displayName} renk seçenekleri`}
        >
          {asset.supportedColors.map((variant) => (
            <button
              key={variant.id}
              type="button"
              className={`swatch-btn ${selectedColorId === variant.id ? 'active' : ''}`}
              onClick={() => setSelectedColorId(variant.id)}
              title={variant.label}
              aria-pressed={selectedColorId === variant.id}
            >
              <span
                className="swatch-dot"
                style={{
                  background: `linear-gradient(135deg, ${variant.highlightHex}, ${variant.primaryHex})`,
                }}
              />
              <span>{variant.label}</span>
            </button>
          ))}
        </div>

        <dl className="asset-meta-list">
          <div>
            <dt>Ölçek / Yarıçap</dt>
            <dd>
              {asset.defaultScale}x · {asset.headRadiusPx}px
            </dd>
          </div>
          <div>
            <dt>Üstündeki Yazı</dt>
            <dd title={activeWordLabel}>{activeWordLabel}</dd>
          </div>
          <div>
            <dt>360° Model</dt>
            <dd>Sürükle Çevir</dd>
          </div>
        </dl>
      </div>
    </article>
  );
}
