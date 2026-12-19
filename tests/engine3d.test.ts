import { describe, expect, it } from 'vitest';
import { STAGE_1_SHOWCASE_DESIGN } from '../src/bouquet/catalog';
import { evaluateBouquetScene3D } from '../src/bouquet/engine3d/bouquet3d';
import { SurfacePart } from '../src/bouquet/engine3d/zbuffer';
import { buildSvgComparisonGlyphs } from '../src/bouquet/renderer2d';
import type { BouquetDesign } from '../src/bouquet/types';

describe('360° 3D Z-buffer buket motoru ve tüm katman yazıları', () => {
  it('0°, 90°, 180° ve 270° açılarının tamamında dolu, kapalı 3D buket ve ambalaj üretir', () => {
    const anglesDeg = [0, 90, 180, 270];

    for (const deg of anglesDeg) {
      const { zbuffer, flowerCount } = evaluateBouquetScene3D(
        STAGE_1_SHOWCASE_DESIGN,
        132,
        166,
        520,
        640,
        { yawRad: (deg * Math.PI) / 180, pitchRad: 0.1 }
      );

      expect(flowerCount).toBe(8);

      let flowerCells = 0;
      let paperCells = 0;
      let ribbonCells = 0;

      for (let i = 0; i < zbuffer.partBuf.length; i++) {
        const p = zbuffer.partBuf[i];
        if (
          p === SurfacePart.Rose ||
          p === SurfacePart.Tulip ||
          p === SurfacePart.Lily ||
          p === SurfacePart.FlowerCenter
        ) {
          flowerCells++;
        } else if (p === SurfacePart.WrapFront || p === SurfacePart.WrapBack) {
          paperCells++;
        } else if (p === SurfacePart.Ribbon) {
          ribbonCells++;
        }
      }

      // Every single 360° angle must show rich 3D flowers, continuous paper cone, and 360° ribbon band!
      expect(flowerCells).toBeGreaterThan(820);
      expect(paperCells).toBeGreaterThan(800);
      expect(ribbonCells).toBeGreaterThan(80);
    }
  });

  it('çiçek, ambalaj kâğıdı, kurdele ve yaprak yazılarını ayrı ayrı dokur', () => {
    const multiLayerDesign: BouquetDesign = {
      ...STAGE_1_SHOWCASE_DESIGN,
      layerTexts: {
        roseWords: 'kırmızı aşk',
        tulipWords: 'bahar umut',
        lilyWords: 'yıldız ışık',
        paperWords: 'deniz özel buket',
        ribbonWords: 'kalbimden',
        leafWords: 'hep yeşer',
      },
      glyphStyle: 'words',
    };

    const { glyphs } = buildSvgComparisonGlyphs(multiLayerDesign);
    const joined = glyphs.map((g) => g.char).join('');

    expect(joined).toContain('kırmızı·aşk');
    expect(joined).toContain('bahar·umut');
    expect(joined).toContain('yıldız·ışık');
    expect(joined).toContain('deniz·özel·buket');
    expect(joined).toContain('kalbimden');
  });

  it('tam tepeden (+86° kuşbakışı) bakıldığında tüm çiçek kubbesini dolu rozet olarak çizer', () => {
    const { zbuffer } = evaluateBouquetScene3D(
      STAGE_1_SHOWCASE_DESIGN,
      132,
      166,
      520,
      640,
      { yawRad: 0, pitchRad: (86 * Math.PI) / 180 }
    );

    let flowerCells = 0;
    for (let i = 0; i < zbuffer.partBuf.length; i++) {
      const p = zbuffer.partBuf[i];
      if (
        p === SurfacePart.Rose ||
        p === SurfacePart.Tulip ||
        p === SurfacePart.Lily ||
        p === SurfacePart.FlowerCenter
      ) {
        flowerCells++;
      }
    }

    expect(flowerCells).toBeGreaterThan(1500);
  });
});
