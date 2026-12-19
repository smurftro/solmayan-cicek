import { describe, expect, it } from 'vitest';
import { FLOWER_CATALOG, getFlowerMeta, STAGE_1_SHOWCASE_DESIGN } from '../src/bouquet/catalog';
import {
  buildWordStream,
  createSeededRng,
  extractSupportedGraphemes,
  normalizeTurkishText,
  toTurkishLower,
  toTurkishUpper,
} from '../src/bouquet/text';

describe('Türkçe metin normalizasyon hattı', () => {
  it('ayrık (NFD) Türkçe karakterleri NFC formuna birleştirir ve görünmez karakterleri temizler', () => {
    const decomposed = 'g\u0306u\u0308l\u200B  c\u0327ic\u0327ek';
    expect(normalizeTurkishText(decomposed)).toBe('ğül çiçek');
  });

  it('tr-TR kurallarına göre İ/i ve I/ı dönüşümünü doğru yapar', () => {
    expect(toTurkishLower('İYİ Kİ VARSIN IŞIK')).toBe('iyi ki varsın ışık');
    expect(toTurkishUpper('iyi ki varsın ışık')).toBe('İYİ Kİ VARSIN IŞIK');
  });

  it('şapkalı Türkçe harfleri korur ve emojileri glif akışından güvenle atlar', () => {
    const graphemes = extractSupportedGraphemes('kâğıt 🌸 hâlâ');
    expect(graphemes.join('')).toBe('kâğıt··hâlâ');
  });

  it('kelime akışını orta nokta ayırıcılarıyla üretir', () => {
    const stream = buildWordStream(['Gül', 'Sevgi']);
    expect(stream.join('')).toBe('gül·sevgi·');
  });

  it('seed tabanlı PRNG deterministik sayı dizisi üretir', () => {
    const rngA = createSeededRng(42);
    const rngB = createSeededRng(42);
    expect([rngA(), rngA(), rngA()]).toEqual([rngB(), rngB(), rngB()]);
  });
});

describe('Çiçek kataloğu varlık standardı', () => {
  it('Gül, Lale ve Zambak türlerini eksiksiz ve geçerli lisansla içerir', () => {
    const species = FLOWER_CATALOG.map((f) => f.species);
    expect(species).toEqual(['rose', 'tulip', 'lily']);

    for (const asset of FLOWER_CATALOG) {
      expect(asset.license).toBe('project-procedural');
      expect(asset.supportedColors.length).toBeGreaterThanOrEqual(2);
      expect(asset.headAnchor.x).toBeGreaterThan(0);
      expect(asset.headAnchor.y).toBeGreaterThan(0.5);
    }
  });

  it('Aşama 1 vitrin buketi üç çiçek türünü de bir arada içerir', () => {
    expect(STAGE_1_SHOWCASE_DESIGN.flowers.length).toBe(3);
    for (const item of STAGE_1_SHOWCASE_DESIGN.flowers) {
      const meta = getFlowerMeta(item.assetId);
      expect(meta).toBeDefined();
    }
  });
});
