import { useCallback, useState } from 'react';
import type { GiftMessageData } from '../bouquet/giftShare';
import type { BouquetDesign } from '../bouquet/types';
import { BouquetStage } from './BouquetStage';

interface GiftReceiverViewProps {
  design: BouquetDesign;
  gift: GiftMessageData;
  isPreviewMode: boolean;
  onBackToStudio?: () => void;
}

export function GiftReceiverView({
  design,
  gift,
  isPreviewMode,
  onBackToStudio,
}: GiftReceiverViewProps) {
  const [isOpened, setIsOpened] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [yawDeg, setYawDeg] = useState(18);
  const [pitchDeg, setPitchDeg] = useState(26);
  const [autoSpin, setAutoSpin] = useState(false);

  const handleAngleChange = useCallback((nextYaw: number, nextPitch: number) => {
    setYawDeg(nextYaw);
    setPitchDeg(nextPitch);
  }, []);

  if (!isOpened) {
    return (
      <div className="gift-envelope-shell">
        <div className="gift-envelope-card">
          <div className="envelope-glow" aria-hidden="true" />
          <p className="envelope-eyebrow">Solmayan Dijital Çiçek</p>
          <h1 className="envelope-headline">
            {gift.recipientName.trim()
              ? `${gift.recipientName.trim()}, sana özel bir buket var`
              : 'Sana hiç solmayan bir çiçek geldi'}
          </h1>
          {gift.senderName.trim() && (
            <p className="envelope-sender">{gift.senderName.trim()} tarafından hazırlandı</p>
          )}

          <button
            type="button"
            className="open-gift-btn"
            onClick={() => setIsOpened(true)}
          >
            Çiçeğini Aç
          </button>

          {isPreviewMode && onBackToStudio && (
            <button type="button" className="envelope-back-link" onClick={onBackToStudio}>
              Stüdyoya Dön
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="gift-receiver-shell">
      <div className="gift-receiver-topbar">
        <span className="gift-receiver-brand">Solmayan Dijital Çiçek</span>
        {isPreviewMode && onBackToStudio && (
          <button type="button" className="pill-btn" onClick={onBackToStudio}>
            ← Stüdyoya Dön
          </button>
        )}
      </div>

      <div className="gift-receiver-stage">
        <BouquetStage
          design={design}
          replayTrigger="gift-opened"
          zoom={zoom}
          yawDeg={yawDeg}
          pitchDeg={pitchDeg}
          autoSpin={autoSpin}
          onAutoSpinChange={setAutoSpin}
          onZoomChange={setZoom}
          onAngleChange={handleAngleChange}
        />
      </div>

      <section className="gift-note-card" aria-label="Hediye notu">
        {gift.recipientName.trim() && (
          <div className="gift-note-to">Sevgili {gift.recipientName.trim()},</div>
        )}
        {gift.title.trim() && <h2 className="gift-note-title">{gift.title.trim()}</h2>}
        {gift.note.trim() ? (
          <p className="gift-note-body">{gift.note.trim()}</p>
        ) : (
          <p className="gift-note-body">
            Çiçeği çevirebilir ve iki parmağınla yakınlaştırıp yaprakların içindeki yazıları
            okuyabilirsin.
          </p>
        )}
        {gift.senderName.trim() && (
          <div className="gift-note-from">— {gift.senderName.trim()}</div>
        )}
      </section>
    </div>
  );
}
