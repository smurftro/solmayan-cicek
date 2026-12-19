import { useCallback, useMemo, useState } from 'react';
import {
  FLOWER_CATALOG,
  RIBBON_OPTIONS,
  STAGE_1_SHOWCASE_DESIGN,
  WRAPPING_OPTIONS,
} from './bouquet/catalog';
import type { SceneRenderMetrics } from './bouquet/renderer2d';
import type {
  AsciiGlyphStyle,
  BouquetDesign,
  BouquetLayerTexts,
} from './bouquet/types';
import { BouquetStage, type RenderBackendMode } from './components/BouquetStage';
import { SingleAssetCard } from './components/SingleAssetCard';

interface DensityPreset {
  id: string;
  label: string;
  flowers: BouquetDesign['flowers'];
}

interface QuickChip {
  label: string;
  value: string;
}

const FLOWER_WORD_CHIPS: readonly QuickChip[] = [
  { label: 'Seni Seviyorum', value: 'seni seviyorum' },
  { label: 'İyi ki Varsın', value: 'iyi ki varsın' },
  { label: 'İyi ki Doğdun', value: 'iyi ki doğdun' },
  { label: 'Canım Annem', value: 'canım annem' },
  { label: 'Çok Özledim', value: 'çok özledim' },
  { label: 'Çiçek İsimleri', value: '' },
];

const PAPER_WORD_CHIPS: readonly QuickChip[] = [
  { label: 'Sana Özel · Solmayan', value: 'sana özel solmayan' },
  { label: 'Sonsuza Dek', value: 'sonsuza dek' },
  { label: 'Mutlu Yıllar', value: 'mutlu yıllar' },
  { label: 'Kalbimden Sana', value: 'kalbimden sana' },
  { label: 'Varsayılan (Kâğıt)', value: '' },
];

const RIBBON_WORD_CHIPS: readonly QuickChip[] = [
  { label: 'Sevgiyle', value: 'sevgiyle' },
  { label: 'Aşkla', value: 'aşkla' },
  { label: 'İyi ki', value: 'iyi ki' },
  { label: 'Varsayılan (Kurdele)', value: '' },
];

const LEAF_WORD_CHIPS: readonly QuickChip[] = [
  { label: 'Umut · Bahar', value: 'umut bahar' },
  { label: 'Hep Gülümse', value: 'hep gülümse' },
  { label: 'Varsayılan (Yaprak)', value: '' },
];

const STAGE_1_DENSITY_PRESETS: readonly DensityPreset[] = [
  {
    id: 'reel-tulips-11',
    label: '11 Pembe Lale Buketi (360° Tam Kubbe)',
    flowers: [
      { assetId: 'flower-tulip', colorVariantId: 'tulip-coral', quantity: 8 },
      { assetId: 'flower-tulip', colorVariantId: 'tulip-ruby', quantity: 3 },
    ],
  },
  {
    id: 'showcase-8',
    label: '8 Çiçek Karışık (Gül + Lale + Zambak)',
    flowers: STAGE_1_SHOWCASE_DESIGN.flowers,
  },
  {
    id: 'trio-3',
    label: '3 Çiçek Sade (Gül + Lale + Zambak)',
    flowers: [
      { assetId: 'flower-lily', colorVariantId: 'lily-starlight', quantity: 1 },
      { assetId: 'flower-rose', colorVariantId: 'rose-crimson', quantity: 1 },
      { assetId: 'flower-tulip', colorVariantId: 'tulip-coral', quantity: 1 },
    ],
  },
  {
    id: 'lush-14',
    label: '14 Çiçek Dolgun 360° Buket',
    flowers: [
      { assetId: 'flower-lily', colorVariantId: 'lily-stargazer', quantity: 3 },
      { assetId: 'flower-rose', colorVariantId: 'rose-crimson', quantity: 5 },
      { assetId: 'flower-tulip', colorVariantId: 'tulip-coral', quantity: 4 },
      { assetId: 'flower-tulip', colorVariantId: 'tulip-amber', quantity: 2 },
    ],
  },
];

type ActiveTextTab = 'flowers' | 'paper' | 'ribbon' | 'leaves';

export function App() {
  const [densityId, setDensityId] = useState<string>('reel-tulips-11');
  const [wrappingId, setWrappingId] = useState<string>(STAGE_1_SHOWCASE_DESIGN.wrappingId);
  const [ribbonId, setRibbonId] = useState<string>(STAGE_1_SHOWCASE_DESIGN.ribbonId);

  // Per-layer customizable texts (flowers, wrapping paper, ribbon, leaves, plus optional per-species override!)
  const [activeTextTab, setActiveTextTab] = useState<ActiveTextTab>('flowers');
  const [perSpeciesMode, setPerSpeciesMode] = useState<boolean>(false);
  const [flowerWords, setFlowerWords] = useState<string>('seni seviyorum');
  const [roseWords, setRoseWords] = useState<string>('gül · aşk');
  const [tulipWords, setTulipWords] = useState<string>('seni seviyorum');
  const [lilyWords, setLilyWords] = useState<string>('iyi ki varsın');
  const [paperWords, setPaperWords] = useState<string>('sana özel solmayan');
  const [ribbonWords, setRibbonWords] = useState<string>('sevgiyle');
  const [leafWords, setLeafWords] = useState<string>('');
  const [glyphStyle, setGlyphStyle] = useState<AsciiGlyphStyle>('words');

  // 360° camera & zoom state
  const [renderMode, setRenderMode] = useState<RenderBackendMode>('canvas2d');
  const [zoom, setZoom] = useState<number>(1);
  const [yawDeg, setYawDeg] = useState<number>(0);
  const [pitchDeg, setPitchDeg] = useState<number>(6);
  const [autoSpin, setAutoSpin] = useState<boolean>(false);
  const [showGuides, setShowGuides] = useState<boolean>(false);

  const [metrics, setMetrics] = useState<SceneRenderMetrics & { domNodeCount: number }>({
    renderTimeMs: 0,
    totalGlyphCount: 0,
    flowerCount: 0,
    domNodeCount: 1,
  });

  const activePreset =
    STAGE_1_DENSITY_PRESETS.find((p) => p.id === densityId) ?? STAGE_1_DENSITY_PRESETS[0];

  const layerTexts: BouquetLayerTexts = useMemo(
    () => ({
      flowerWords: perSpeciesMode ? undefined : flowerWords.trim() || undefined,
      roseWords: perSpeciesMode ? roseWords.trim() || undefined : undefined,
      tulipWords: perSpeciesMode ? tulipWords.trim() || undefined : undefined,
      lilyWords: perSpeciesMode ? lilyWords.trim() || undefined : undefined,
      paperWords: paperWords.trim() || undefined,
      ribbonWords: ribbonWords.trim() || undefined,
      leafWords: leafWords.trim() || undefined,
    }),
    [perSpeciesMode, flowerWords, roseWords, tulipWords, lilyWords, paperWords, ribbonWords, leafWords]
  );

  const design: BouquetDesign = useMemo(
    () => ({
      schemaVersion: 1,
      seed: 20261218,
      wrappingId,
      ribbonId,
      flowers: activePreset.flowers,
      layerTexts,
      glyphStyle,
    }),
    [activePreset.flowers, wrappingId, ribbonId, layerTexts, glyphStyle]
  );

  const handleMetricsUpdate = useCallback(
    (next: SceneRenderMetrics & { domNodeCount: number }) => {
      setMetrics((prev) => {
        if (
          prev.totalGlyphCount === next.totalGlyphCount &&
          prev.domNodeCount === next.domNodeCount &&
          Math.abs(prev.renderTimeMs - next.renderTimeMs) < 0.25
        ) {
          return prev;
        }
        return next;
      });
    },
    []
  );

  const handleAngleChange = useCallback((nextYaw: number, nextPitch: number) => {
    setYawDeg(nextYaw);
    setPitchDeg(nextPitch);
  }, []);

  const getCardWordsForSpecies = (species: string): string | undefined => {
    if (perSpeciesMode) {
      if (species === 'rose') return roseWords.trim() || undefined;
      if (species === 'tulip') return tulipWords.trim() || undefined;
      if (species === 'lily') return lilyWords.trim() || undefined;
    }
    return flowerWords.trim() || undefined;
  };

  return (
    <div className="page-shell">
      <header className="hero-header">
        <div className="eyebrow">Aşama 1 · 360° 3D Buket & Tüm Katman Yazıları</div>
        <h1>Solmayan Dijital Çiçek</h1>
        <p className="hero-subtitle">
          Her açıdan (0°–360°) gerçek 3D hacimli çiçek buketi: çiçeklerin, ambalaj kâğıdının,
          kurdelenin ve yaprakların üzerinde yazan tüm kelimeleri ayrı ayrı seçebilir veya yazabilirsin.
        </p>
      </header>

      <main className="main-grid">
        <section className="stage-column" aria-label="360 derece 3D buket önizleme sahnesi">
          <BouquetStage
            design={design}
            mode={renderMode}
            zoom={zoom}
            yawDeg={yawDeg}
            pitchDeg={pitchDeg}
            autoSpin={autoSpin}
            onAutoSpinChange={setAutoSpin}
            onZoomChange={setZoom}
            onAngleChange={handleAngleChange}
            onMetricsUpdate={handleMetricsUpdate}
          />
        </section>

        <aside className="controls-column" aria-label="360 derece görünüm ve katman yazıları kontrolleri">
          <div className="panel-card highlight-card">
            <h2>1. Buketin Üstündeki Tüm Yazıları Sen Seç</h2>
            <p className="panel-note">
              Çiçeklerin, kâğıdın, kurdelenin ve yaprakların dokusundaki yazıları ayrı ayrı belirle;
              yakınlaştırdığında her parçada kendi yazdığın kelimeler okunur.
            </p>

            <div className="layer-tabs" role="tablist" aria-label="Yazı katmanı seçimi">
              <button
                type="button"
                role="tab"
                aria-selected={activeTextTab === 'flowers'}
                className={`tab-btn ${activeTextTab === 'flowers' ? 'active' : ''}`}
                onClick={() => setActiveTextTab('flowers')}
              >
                Çiçekler
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTextTab === 'paper'}
                className={`tab-btn ${activeTextTab === 'paper' ? 'active' : ''}`}
                onClick={() => setActiveTextTab('paper')}
              >
                Ambalaj Kâğıdı
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTextTab === 'ribbon'}
                className={`tab-btn ${activeTextTab === 'ribbon' ? 'active' : ''}`}
                onClick={() => setActiveTextTab('ribbon')}
              >
                Kurdele
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTextTab === 'leaves'}
                className={`tab-btn ${activeTextTab === 'leaves' ? 'active' : ''}`}
                onClick={() => setActiveTextTab('leaves')}
              >
                Yaprak & Sap
              </button>
            </div>

            {activeTextTab === 'flowers' && (
              <div className="tab-body">
                <div className="toggle-line">
                  <span className="field-label" style={{ margin: 0 }}>
                    Çiçeklerin Üstünde Ne Yazsın?
                  </span>
                  <button
                    type="button"
                    className={`mini-toggle ${perSpeciesMode ? 'active' : ''}`}
                    onClick={() => setPerSpeciesMode((v) => !v)}
                  >
                    {perSpeciesMode ? 'Türlere Göre Ayrı (Açık)' : 'Gül/Lale/Zambak Ayrı Yaz'}
                  </button>
                </div>

                {!perSpeciesMode ? (
                  <>
                    <div className="btn-row">
                      {FLOWER_WORD_CHIPS.map((ch) => (
                        <button
                          key={ch.label}
                          type="button"
                          className={`pill-btn ${flowerWords.trim().toLocaleLowerCase('tr-TR') === ch.value && glyphStyle === 'words' ? 'active' : ''}`}
                          onClick={() => {
                            setGlyphStyle('words');
                            setFlowerWords(ch.value);
                          }}
                        >
                          {ch.label}
                        </button>
                      ))}
                    </div>
                    <div className="input-row">
                      <input
                        id="flower-words-input"
                        type="text"
                        className="text-input"
                        maxLength={64}
                        value={flowerWords}
                        placeholder="Çiçeklerin üstündeki yazıyı gir..."
                        onChange={(e) => {
                          setGlyphStyle('words');
                          setFlowerWords(e.target.value);
                        }}
                      />
                    </div>
                  </>
                ) : (
                  <div className="species-inputs">
                    <div>
                      <label className="field-label" htmlFor="rose-words-input">
                        Güllerin Üstündeki Yazı
                      </label>
                      <input
                        id="rose-words-input"
                        type="text"
                        className="text-input"
                        maxLength={50}
                        value={roseWords}
                        placeholder="Örn: gül · aşk"
                        onChange={(e) => {
                          setGlyphStyle('words');
                          setRoseWords(e.target.value);
                        }}
                      />
                    </div>
                    <div>
                      <label className="field-label" htmlFor="tulip-words-input">
                        Lalelerin Üstündeki Yazı
                      </label>
                      <input
                        id="tulip-words-input"
                        type="text"
                        className="text-input"
                        maxLength={50}
                        value={tulipWords}
                        placeholder="Örn: seni seviyorum"
                        onChange={(e) => {
                          setGlyphStyle('words');
                          setTulipWords(e.target.value);
                        }}
                      />
                    </div>
                    <div>
                      <label className="field-label" htmlFor="lily-words-input">
                        Zambakların Üstündeki Yazı
                      </label>
                      <input
                        id="lily-words-input"
                        type="text"
                        className="text-input"
                        maxLength={50}
                        value={lilyWords}
                        placeholder="Örn: iyi ki varsın"
                        onChange={(e) => {
                          setGlyphStyle('words');
                          setLilyWords(e.target.value);
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTextTab === 'paper' && (
              <div className="tab-body">
                <span className="field-label">Ambalaj Kâğıdının Üstünde Ne Yazsın?</span>
                <div className="btn-row">
                  {PAPER_WORD_CHIPS.map((ch) => (
                    <button
                      key={ch.label}
                      type="button"
                      className={`pill-btn ${paperWords.trim().toLocaleLowerCase('tr-TR') === ch.value ? 'active' : ''}`}
                      onClick={() => {
                        setGlyphStyle('words');
                        setPaperWords(ch.value);
                      }}
                    >
                      {ch.label}
                    </button>
                  ))}
                </div>
                <div className="input-row">
                  <input
                    id="paper-words-input"
                    type="text"
                    className="text-input"
                    maxLength={64}
                    value={paperWords}
                    placeholder="Kâğıdın üstündeki yazıyı gir (Örn: Deniz'e özel · 18.12.2026)..."
                    onChange={(e) => {
                      setGlyphStyle('words');
                      setPaperWords(e.target.value);
                    }}
                  />
                </div>
              </div>
            )}

            {activeTextTab === 'ribbon' && (
              <div className="tab-body">
                <span className="field-label">Kurdelenin Üstünde Ne Yazsın?</span>
                <div className="btn-row">
                  {RIBBON_WORD_CHIPS.map((ch) => (
                    <button
                      key={ch.label}
                      type="button"
                      className={`pill-btn ${ribbonWords.trim().toLocaleLowerCase('tr-TR') === ch.value ? 'active' : ''}`}
                      onClick={() => {
                        setGlyphStyle('words');
                        setRibbonWords(ch.value);
                      }}
                    >
                      {ch.label}
                    </button>
                  ))}
                </div>
                <div className="input-row">
                  <input
                    id="ribbon-words-input"
                    type="text"
                    className="text-input"
                    maxLength={50}
                    value={ribbonWords}
                    placeholder="Kurdelenin üstündeki yazıyı gir (Örn: Sevgiyle)..."
                    onChange={(e) => {
                      setGlyphStyle('words');
                      setRibbonWords(e.target.value);
                    }}
                  />
                </div>
              </div>
            )}

            {activeTextTab === 'leaves' && (
              <div className="tab-body">
                <span className="field-label">Sap ve Yaprakların Üstünde Ne Yazsın?</span>
                <div className="btn-row">
                  {LEAF_WORD_CHIPS.map((ch) => (
                    <button
                      key={ch.label}
                      type="button"
                      className={`pill-btn ${leafWords.trim().toLocaleLowerCase('tr-TR') === ch.value ? 'active' : ''}`}
                      onClick={() => {
                        setGlyphStyle('words');
                        setLeafWords(ch.value);
                      }}
                    >
                      {ch.label}
                    </button>
                  ))}
                </div>
                <div className="input-row">
                  <input
                    id="leaf-words-input"
                    type="text"
                    className="text-input"
                    maxLength={50}
                    value={leafWords}
                    placeholder="Yaprak ve saplardaki yazıyı gir..."
                    onChange={(e) => {
                      setGlyphStyle('words');
                      setLeafWords(e.target.value);
                    }}
                  />
                </div>
              </div>
            )}

            <div className="active-words-summary">
              <div>
                <strong>Çiçek:</strong>{' '}
                {perSpeciesMode
                  ? `Gül(${roseWords || 'gül'}) · Lale(${tulipWords || 'lale'}) · Zambak(${lilyWords || 'zambak'})`
                  : flowerWords || 'gül · lale · zambak'}
              </div>
              <div>
                <strong>Kâğıt:</strong> {paperWords || 'kâğıt · buket'} ·{' '}
                <strong>Kurdele:</strong> {ribbonWords || 'kurdele · bağ'}
              </div>
            </div>
          </div>

          <div className="panel-card">
            <h2>2. 360° & Tepeden 3D Bakış + Yakınlaştırma</h2>

            <div className="field-group">
              <div className="slider-header">
                <span className="field-label" style={{ margin: 0 }}>
                  360° Yatay Dönüş: <strong>{Math.round(yawDeg)}°</strong>
                </span>
                <button
                  type="button"
                  className={`mini-toggle ${autoSpin ? 'active' : ''}`}
                  onClick={() => {
                    if (!autoSpin && zoom > 1.1) setZoom(1);
                    setAutoSpin((s) => !s);
                  }}
                >
                  {autoSpin ? '⏸ Durdur' : '↻ 360° Otomatik Tur'}
                </button>
              </div>

              <input
                type="range"
                min={0}
                max={359}
                value={Math.round(yawDeg)}
                aria-label="360 derece yatay dönüş açısı"
                className="angle-slider"
                onChange={(e) => {
                  setAutoSpin(false);
                  setYawDeg(Number(e.target.value));
                }}
              />

              <div className="slider-header" style={{ marginTop: '6px' }}>
                <span className="field-label" style={{ margin: 0 }}>
                  Dikey Eğim (Tepeden Bakış): <strong>{Math.round(pitchDeg)}°</strong>
                </span>
                <button
                  type="button"
                  className={`mini-toggle ${pitchDeg >= 75 ? 'active' : ''}`}
                  onClick={() => {
                    setPitchDeg(pitchDeg >= 75 ? 8 : 86);
                  }}
                >
                  {pitchDeg >= 75 ? 'Karşıdan Bak (8°)' : '⬇ Tam Tepeden Bak (86°)'}
                </button>
              </div>

              <input
                type="range"
                min={-35}
                max={88}
                value={Math.round(pitchDeg)}
                aria-label="Dikey eğim ve tepeden bakış açısı"
                className="angle-slider"
                onChange={(e) => {
                  setPitchDeg(Number(e.target.value));
                }}
              />

              <div className="btn-row">
                {[
                  { yaw: 0, pitch: 8, label: 'Ön (0°)' },
                  { yaw: 90, pitch: 8, label: 'Sağ (90°)' },
                  { yaw: 180, pitch: 8, label: 'Arka (180°)' },
                  { yaw: 270, pitch: 8, label: 'Sol (270°)' },
                  { yaw: 25, pitch: 45, label: 'Üst Çapraz (+45°)' },
                  { yaw: 0, pitch: 86, label: 'Tam Tepeden (+86°)' },
                ].map((ang) => (
                  <button
                    key={ang.label}
                    type="button"
                    className={`pill-btn ${Math.abs(yawDeg - ang.yaw) < 4 && Math.abs(pitchDeg - ang.pitch) < 5 ? 'active' : ''}`}
                    onClick={() => {
                      setAutoSpin(false);
                      setYawDeg(ang.yaw);
                      setPitchDeg(ang.pitch);
                    }}
                  >
                    {ang.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="field-group split-two">
              <div>
                <span className="field-label">Yakınlaştırma (Yazıları Oku)</span>
                <div className="btn-row">
                  {[
                    { z: 1, label: '1x Buket' },
                    { z: 2.3, label: '2.3x' },
                    { z: 3.6, label: '3.6x Yazı Oku' },
                  ].map((item) => (
                    <button
                      key={item.z}
                      type="button"
                      className={`pill-btn ${Math.abs(zoom - item.z) < 0.18 ? 'active' : ''}`}
                      onClick={() => {
                        if (item.z > 1.1) setAutoSpin(false);
                        setZoom(item.z);
                      }}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="field-label">Karakter Görünümü</span>
                <div className="btn-row">
                  <button
                    type="button"
                    className={`pill-btn ${glyphStyle === 'words' ? 'active' : ''}`}
                    onClick={() => setGlyphStyle('words')}
                  >
                    Kelime Dokuma
                  </button>
                  <button
                    type="button"
                    className={`pill-btn ${glyphStyle === 'classic-ascii' ? 'active' : ''}`}
                    onClick={() => setGlyphStyle('classic-ascii')}
                  >
                    ASCII (@#*.)
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="panel-card">
            <h2>3. Buket Yoğunluğu, Kâğıt & Performans</h2>
            <div className="field-group">
              <span className="field-label">Örnek 360° Buket</span>
              <div className="btn-stack">
                {STAGE_1_DENSITY_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className={`pill-btn ${densityId === preset.id ? 'active' : ''}`}
                    onClick={() => setDensityId(preset.id)}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="field-group">
              <span className="field-label">360° Ambalaj Kâğıdı</span>
              <div className="btn-row">
                {WRAPPING_OPTIONS.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    className={`pill-btn ${wrappingId === w.id ? 'active' : ''}`}
                    onClick={() => setWrappingId(w.id)}
                  >
                    {w.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="field-group">
              <span className="field-label">360° Kurdele</span>
              <div className="btn-row">
                {RIBBON_OPTIONS.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    className={`pill-btn ${ribbonId === r.id ? 'active' : ''}`}
                    onClick={() => setRibbonId(r.id)}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="field-group">
              <span className="field-label">Render Katmanı</span>
              <div className="btn-row">
                <button
                  type="button"
                  className={`pill-btn ${renderMode === 'canvas2d' ? 'active' : ''}`}
                  onClick={() => setRenderMode('canvas2d')}
                >
                  HTML5 Canvas (60 FPS 360°)
                </button>
                <button
                  type="button"
                  className={`pill-btn ${renderMode === 'svg-layers' ? 'active' : ''}`}
                  onClick={() => {
                    setAutoSpin(false);
                    setRenderMode('svg-layers');
                  }}
                >
                  Katmanlı SVG (&lt;text&gt;)
                </button>
              </div>

              <dl className="telemetry-grid">
                <div>
                  <dt>Çiçek Sayısı</dt>
                  <dd>{metrics.flowerCount} adet</dd>
                </div>
                <div>
                  <dt>Aktif 3D Hücre</dt>
                  <dd>{metrics.totalGlyphCount.toLocaleString('tr-TR')}</dd>
                </div>
                <div>
                  <dt>DOM Düğümü</dt>
                  <dd className={metrics.domNodeCount > 500 ? 'warn-text' : 'good-text'}>
                    {metrics.domNodeCount.toLocaleString('tr-TR')} düğüm
                  </dd>
                </div>
                <div>
                  <dt>Kare Süresi</dt>
                  <dd>{metrics.renderTimeMs} ms</dd>
                </div>
              </dl>
            </div>
          </div>
        </aside>
      </main>

      <section className="asset-standard-section" aria-label="Tekil 360 derece 3D çiçek modelleri">
        <div className="section-head">
          <div>
            <h2>Tekil 360° 3D Çiçek Modelleri (Gül · Lale · Zambak)</h2>
            <p>
              Her kartın üzerinde sağa-sola sürükleyerek tekil çiçeği de 360° çevirebilirsin.
            </p>
          </div>
          <button
            type="button"
            className={`pill-btn ${showGuides ? 'active' : ''}`}
            onClick={() => setShowGuides((v) => !v)}
          >
            {showGuides ? '3D Ankraj Kılavuzunu Gizle' : '3D Ankraj Kılavuzunu Göster'}
          </button>
        </div>

        <div className="asset-cards-grid">
          {FLOWER_CATALOG.map((asset) => (
            <SingleAssetCard
              key={asset.id}
              asset={asset}
              showGuides={showGuides}
              customWords={getCardWordsForSpecies(asset.species)}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
