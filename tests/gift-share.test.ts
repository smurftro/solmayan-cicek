import { describe, expect, it } from 'vitest';
import {
  ALL_WORLD_LOVE_TEXT,
  buildGiftShareUrl,
  decodeGiftPayload,
  encodeGiftPayload,
  type GiftPayload,
} from '../src/bouquet/giftShare';

describe('Hediye paylaşım linki kodlama / çözme', () => {
  const samplePayload: GiftPayload = {
    v: 1,
    bouquetId: 'mixed-8',
    wrappingId: 'wrap-kraft',
    customWrappingHex: '#8a5a3c',
    ribbonId: 'ribbon-crimson',
    customRibbonHex: '#d946ef',
    speciesColors: {
      rose: { colorVariantId: 'rose-crimson', customColorHex: '#e11d48' },
      tulip: { colorVariantId: 'tulip-coral' },
      lily: { colorVariantId: 'lily-starlight' },
    },
    layerTexts: {
      flowerWords: ALL_WORLD_LOVE_TEXT,
      paperWords: 'kâğıt · şapkalı · ğüşiöç',
      ribbonWords: 'sevgiyle',
    },
    gift: {
      recipientName: 'Deniz',
      senderName: 'Serkan',
      title: 'İyi ki varsın 🌸',
      note: 'Sana hiç solmayan bir buket hazırladım, yakınlaştırıp içindeki yazıları oku!',
    },
  };

  it('Türkçe karakterler, özel renkler ve emojilerle kayıpsız gidiş-dönüş (round-trip) yapar', () => {
    const encoded = encodeGiftPayload(samplePayload);
    expect(encoded).not.toContain('+');
    expect(encoded).not.toContain('/');
    expect(encoded).not.toContain('=');

    const decoded = decodeGiftPayload(encoded);
    expect(decoded).not.toBeNull();
    expect(decoded?.gift.recipientName).toBe('Deniz');
    expect(decoded?.gift.title).toBe('İyi ki varsın 🌸');
    expect(decoded?.layerTexts.flowerWords).toBe(ALL_WORLD_LOVE_TEXT);
    expect(decoded?.layerTexts.paperWords).toBe('kâğıt · şapkalı · ğüşiöç');
    expect(decoded?.customRibbonHex).toBe('#d946ef');
  });

  it('geçerli ?hediye= paylaşım URL\'si üretir ve bozuk kodlarda güvenle null döner', () => {
    const url = buildGiftShareUrl(samplePayload, 'https://solmayan.example/');
    expect(url).toContain('https://solmayan.example/?hediye=');
    expect(decodeGiftPayload('bozuk-veri-!!!')).toBeNull();
  });
});
