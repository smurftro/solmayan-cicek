import type { BouquetLayerTexts, FlowerSpecies } from './types';

export const ALL_WORLD_LOVE_TEXT =
  "seni seviyorum · i love you · je t'aime · te amo · ti amo · ich liebe dich · eu te amo · ik hou van jou · jag älskar dig · kocham cię · te iubesc · s'agapo · aishiteru · saranghae · wo ai ni · aku cinta kamu";

const WORLD_LOVE_TOKEN = '@WL';

export interface SpeciesColorChoice {
  colorVariantId: string;
  customColorHex?: string;
}

export type SpeciesColorMap = Record<FlowerSpecies, SpeciesColorChoice>;

export interface GiftMessageData {
  recipientName: string;
  senderName: string;
  title: string;
  note: string;
}

export interface GiftPayload {
  v: 1;
  bouquetId: string;
  wrappingId: string;
  customWrappingHex?: string;
  ribbonId: string;
  customRibbonHex?: string;
  speciesColors: SpeciesColorMap;
  bouquetOverrideHex?: string;
  layerTexts: BouquetLayerTexts;
  gift: GiftMessageData;
}

function compactText(val?: string): string | undefined {
  const trimmed = val?.trim();
  if (!trimmed) return undefined;
  if (trimmed.toLocaleLowerCase('tr-TR') === ALL_WORLD_LOVE_TEXT) {
    return WORLD_LOVE_TOKEN;
  }
  return trimmed;
}

function expandText(val?: string): string | undefined {
  if (!val) return undefined;
  if (val === WORLD_LOVE_TOKEN) return ALL_WORLD_LOVE_TEXT;
  return val;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(b64url: string): Uint8Array {
  const padded = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Encodes a complete 3D bouquet design + personal gift message into a compact,
 * UTF-8 / Turkish / emoji-safe URL parameter (`?hediye=...`).
 */
export function encodeGiftPayload(payload: GiftPayload): string {
  const compact: GiftPayload = {
    ...payload,
    layerTexts: {
      flowerWords: compactText(payload.layerTexts.flowerWords),
      roseWords: compactText(payload.layerTexts.roseWords),
      tulipWords: compactText(payload.layerTexts.tulipWords),
      lilyWords: compactText(payload.layerTexts.lilyWords),
      paperWords: compactText(payload.layerTexts.paperWords),
      ribbonWords: compactText(payload.layerTexts.ribbonWords),
      leafWords: compactText(payload.layerTexts.leafWords),
    },
    gift: {
      recipientName: payload.gift.recipientName.trim().slice(0, 60),
      senderName: payload.gift.senderName.trim().slice(0, 60),
      title: payload.gift.title.trim().slice(0, 80),
      note: payload.gift.note.trim().slice(0, 400),
    },
  };

  const json = JSON.stringify(compact);
  const bytes = new TextEncoder().encode(json);
  return bytesToBase64Url(bytes);
}

/**
 * Safely decodes and validates a `?hediye=...` URL payload; returns null if malformed.
 */
export function decodeGiftPayload(encoded: string): GiftPayload | null {
  try {
    if (!encoded || encoded.length > 6000) return null;
    const bytes = base64UrlToBytes(encoded);
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as Partial<GiftPayload>;

    if (parsed.v !== 1 || typeof parsed.bouquetId !== 'string' || !parsed.speciesColors) {
      return null;
    }

    const lt = parsed.layerTexts ?? {};
    const gift = parsed.gift ?? { recipientName: '', senderName: '', title: '', note: '' };

    return {
      v: 1,
      bouquetId: parsed.bouquetId,
      wrappingId: typeof parsed.wrappingId === 'string' ? parsed.wrappingId : 'wrap-kraft',
      customWrappingHex: parsed.customWrappingHex,
      ribbonId: typeof parsed.ribbonId === 'string' ? parsed.ribbonId : 'ribbon-crimson',
      customRibbonHex: parsed.customRibbonHex,
      speciesColors: {
        rose: parsed.speciesColors.rose ?? { colorVariantId: 'rose-crimson' },
        tulip: parsed.speciesColors.tulip ?? { colorVariantId: 'tulip-coral' },
        lily: parsed.speciesColors.lily ?? { colorVariantId: 'lily-starlight' },
      },
      bouquetOverrideHex: parsed.bouquetOverrideHex,
      layerTexts: {
        flowerWords: expandText(lt.flowerWords),
        roseWords: expandText(lt.roseWords),
        tulipWords: expandText(lt.tulipWords),
        lilyWords: expandText(lt.lilyWords),
        paperWords: expandText(lt.paperWords),
        ribbonWords: expandText(lt.ribbonWords),
        leafWords: expandText(lt.leafWords),
      },
      gift: {
        recipientName: typeof gift.recipientName === 'string' ? gift.recipientName : '',
        senderName: typeof gift.senderName === 'string' ? gift.senderName : '',
        title: typeof gift.title === 'string' ? gift.title : '',
        note: typeof gift.note === 'string' ? gift.note : '',
      },
    };
  } catch {
    return null;
  }
}

export function buildGiftShareUrl(payload: GiftPayload, baseUrl?: string): string {
  const originAndPath =
    baseUrl ??
    (typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'http://localhost:5173/');
  const encoded = encodeGiftPayload(payload);
  const url = new URL(originAndPath);
  url.searchParams.set('hediye', encoded);
  return url.toString();
}

export function buildWhatsAppShareUrl(shareUrl: string, gift: GiftMessageData): string {
  const greeting = gift.recipientName.trim()
    ? `${gift.recipientName.trim()}, sana hiç solmayan dijital bir çiçek buketi hazırladım 🌸`
    : 'Sana hiç solmayan dijital bir çiçek buketi hazırladım 🌸';
  const text = `${greeting}\n\nÇiçeğini açmak için tıkla:\n${shareUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
