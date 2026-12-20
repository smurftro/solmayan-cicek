import { useMemo, useState } from 'react';
import {
  buildGiftShareUrl,
  buildWhatsAppShareUrl,
  type GiftMessageData,
  type GiftPayload,
} from '../bouquet/giftShare';

export const PUBLIC_PAGES_BASE_URL = 'https://smurftro.github.io/solmayan-cicek/';

interface SendGiftModalProps {
  basePayload: Omit<GiftPayload, 'gift'>;
  giftMessage: GiftMessageData;
  onGiftMessageChange: (next: GiftMessageData) => void;
  onPreviewAsRecipient: (fullPayload: GiftPayload) => void;
  onClose: () => void;
}

export function SendGiftModal({
  basePayload,
  giftMessage,
  onGiftMessageChange,
  onPreviewAsRecipient,
  onClose,
}: SendGiftModalProps) {
  const [copied, setCopied] = useState(false);

  const isLocalHost =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1' ||
      window.location.hostname.startsWith('192.168.') ||
      window.location.hostname.startsWith('10.'));

  const [usePublicLink, setUsePublicLink] = useState<boolean>(true);

  const fullPayload: GiftPayload = useMemo(
    () => ({
      ...basePayload,
      gift: giftMessage,
    }),
    [basePayload, giftMessage]
  );

  const shareUrl = useMemo(() => {
    if (isLocalHost && usePublicLink) {
      return buildGiftShareUrl(fullPayload, PUBLIC_PAGES_BASE_URL);
    }
    return buildGiftShareUrl(fullPayload);
  }, [fullPayload, isLocalHost, usePublicLink]);

  const whatsappUrl = useMemo(
    () => buildWhatsAppShareUrl(shareUrl, giftMessage),
    [shareUrl, giftMessage]
  );

  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
    } catch {
      const input = document.createElement('textarea');
      input.value = shareUrl;
      input.style.position = 'fixed';
      input.style.opacity = '0';
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopied(true);
    }
    window.setTimeout(() => setCopied(false), 2400);
  };

  const handleNativeShare = async () => {
    if (!canNativeShare) return;
    try {
      const greeting = giftMessage.recipientName.trim()
        ? `${giftMessage.recipientName.trim()}, sana solmayan bir dijital çiçek hazırladım 🌸`
        : 'Sana solmayan bir dijital çiçek hazırladım 🌸';
      await navigator.share({
        title: giftMessage.title.trim() || 'Solmayan Dijital Çiçek',
        text: greeting,
        url: shareUrl,
      });
    } catch {
      // User cancelled share sheet
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="send-gift-title"
      onClick={onClose}
    >
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 id="send-gift-title">Çiçeğini Hediye Olarak Gönder</h2>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Kapat"
          >
            ✕
          </button>
        </div>

        <div className="modal-form">
          <div className="split-two">
            <div>
              <label className="field-label" htmlFor="gift-to">
                Kime (Opsiyonel)
              </label>
              <input
                id="gift-to"
                type="text"
                className="text-input"
                maxLength={60}
                value={giftMessage.recipientName}
                placeholder="Örn: Deniz"
                onChange={(e) =>
                  onGiftMessageChange({ ...giftMessage, recipientName: e.target.value })
                }
              />
            </div>

            <div>
              <label className="field-label" htmlFor="gift-from">
                Kimden (Opsiyonel)
              </label>
              <input
                id="gift-from"
                type="text"
                className="text-input"
                maxLength={60}
                value={giftMessage.senderName}
                placeholder="Örn: Serkan"
                onChange={(e) =>
                  onGiftMessageChange({ ...giftMessage, senderName: e.target.value })
                }
              />
            </div>
          </div>

          <div>
            <label className="field-label" htmlFor="gift-title">
              Kısa Başlık
            </label>
            <input
              id="gift-title"
              type="text"
              className="text-input"
              maxLength={80}
              value={giftMessage.title}
              placeholder="Örn: Sana hiç solmayan bir buket"
              onChange={(e) => onGiftMessageChange({ ...giftMessage, title: e.target.value })}
            />
          </div>

          <div>
            <div className="toggle-line">
              <label className="field-label" htmlFor="gift-note" style={{ margin: 0 }}>
                Hediye Notun
              </label>
              <span className="char-counter">{giftMessage.note.length}/400</span>
            </div>
            <textarea
              id="gift-note"
              className="text-input gift-textarea"
              rows={3}
              maxLength={400}
              value={giftMessage.note}
              placeholder="Çiçeğin altında görünecek mesajını yaz..."
              onChange={(e) => onGiftMessageChange({ ...giftMessage, note: e.target.value })}
            />
          </div>

          {isLocalHost && (
            <div className="toggle-line">
              <span className="field-label" style={{ margin: 0 }}>
                Paylaşım Adresi
              </span>
              <div className="btn-row">
                <button
                  type="button"
                  className={`mini-toggle ${usePublicLink ? 'active' : ''}`}
                  onClick={() => setUsePublicLink(true)}
                >
                  Herkese Açık (GitHub Pages)
                </button>
                <button
                  type="button"
                  className={`mini-toggle ${!usePublicLink ? 'active' : ''}`}
                  onClick={() => setUsePublicLink(false)}
                >
                  Yerel Ağ Testi
                </button>
              </div>
            </div>
          )}

          <div className="share-actions-grid">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="share-action-btn whatsapp-btn"
            >
              WhatsApp ile Gönder
            </a>

            <button
              type="button"
              className="share-action-btn copy-btn"
              onClick={handleCopyLink}
            >
              {copied ? 'Link Kopyalandı ✓' : 'Hediye Linkini Kopyala'}
            </button>

            {canNativeShare && (
              <button
                type="button"
                className="share-action-btn native-share-btn"
                onClick={handleNativeShare}
              >
                Diğer Uygulamalarla Paylaş
              </button>
            )}

            <button
              type="button"
              className="share-action-btn preview-btn"
              onClick={() => onPreviewAsRecipient(fullPayload)}
            >
              Alıcı Gözüyle Önizle
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
