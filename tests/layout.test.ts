import { describe, expect, it } from 'vitest';
import { FLOWER_CATALOG, MAX_BOUQUET_FLOWERS, STAGE_1_SHOWCASE_DESIGN } from '../src/bouquet/catalog';
import { getFlowerStamp } from '../src/bouquet/generators';
import { computeBouquetLayout, DEFAULT_SCENE_WIDTH } from '../src/bouquet/layout';
import type { BouquetDesign } from '../src/bouquet/types';

describe('2D ASCII çiçek üreticileri', () => {
  it('Gül, Lale ve Zambak için boş olmayan, sınırlar içinde karakter damgaları üretir', () => {
    for (const asset of FLOWER_CATALOG) {
      const stamp = getFlowerStamp(asset.species, asset.supportedColors[0], asset.defaultWords);
      expect(stamp.cells.length).toBeGreaterThan(250);
      expect(stamp.anchorCol).toBeGreaterThan(0);
      expect(stamp.anchorRow).toBeGreaterThan(stamp.rows * 0.5);

      for (const cell of stamp.cells) {
        expect(cell.col).toBeGreaterThanOrEqual(0);
        expect(cell.col).toBeLessThan(stamp.cols);
        expect(cell.row).toBeGreaterThanOrEqual(0);
        expect(cell.row).toBeLessThan(stamp.rows);
        expect(cell.char.length).toBeGreaterThan(0);
      }
    }
  });
});

describe('Otomatik buket kompozisyon motoru', () => {
  it('boş bukette hata vermeden boş sap listesi döndürür', () => {
    const emptyDesign: BouquetDesign = {
      schemaVersion: 1,
      seed: 1,
      wrappingId: 'wrap-kraft',
      ribbonId: 'ribbon-crimson',
      flowers: [],
    };
    const layout = computeBouquetLayout(emptyDesign);
    expect(layout.stems).toEqual([]);
  });

  it('tek çiçekli bukette çiçeği merkeze ve dik açıyla yerleştirir', () => {
    const singleDesign: BouquetDesign = {
      schemaVersion: 1,
      seed: 7,
      wrappingId: 'wrap-kraft',
      ribbonId: 'ribbon-crimson',
      flowers: [{ assetId: 'flower-rose', colorVariantId: 'rose-crimson', quantity: 1 }],
    };
    const layout = computeBouquetLayout(singleDesign);
    expect(layout.stems).toHaveLength(1);
    expect(layout.stems[0].headX).toBeCloseTo(DEFAULT_SCENE_WIDTH / 2, 1);
    expect(layout.stems[0].rotationRad).toBeCloseTo(0, 2);
  });

  it('aynı seed ile tamamen deterministik yerleşim üretir', () => {
    const layoutA = computeBouquetLayout(STAGE_1_SHOWCASE_DESIGN);
    const layoutB = computeBouquetLayout(STAGE_1_SHOWCASE_DESIGN);
    expect(layoutA.stems).toEqual(layoutB.stems);
  });

  it('maksimum çiçek sınırını korur ve tüm çiçek başlarını sahne güvenli alanında tutar', () => {
    const overflowDesign: BouquetDesign = {
      schemaVersion: 1,
      seed: 99,
      wrappingId: 'wrap-blush',
      ribbonId: 'ribbon-gold',
      flowers: [
        { assetId: 'flower-lily', colorVariantId: 'lily-stargazer', quantity: 8 },
        { assetId: 'flower-rose', colorVariantId: 'rose-crimson', quantity: 8 },
        { assetId: 'flower-tulip', colorVariantId: 'tulip-coral', quantity: 8 },
      ],
    };
    const layout = computeBouquetLayout(overflowDesign);
    expect(layout.stems).toHaveLength(MAX_BOUQUET_FLOWERS);

    for (const stem of layout.stems) {
      expect(stem.headX).toBeGreaterThanOrEqual(90);
      expect(stem.headX).toBeLessThanOrEqual(DEFAULT_SCENE_WIDTH - 90);
      expect(stem.headY).toBeGreaterThanOrEqual(140);
      expect(stem.headY).toBeLessThanOrEqual(340);
    }
  });
});
