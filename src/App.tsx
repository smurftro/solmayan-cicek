import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FLOWER_CATALOG,
  getFlowerMeta,
  RIBBON_OPTIONS,
  STAGE_1_SHOWCASE_DESIGN,
  WRAPPING_OPTIONS,
} from './bouquet/catalog';
import {
  ALL_WORLD_LOVE_TEXT,
  decodeGiftPayload,
  type GiftMessageData,
  type GiftPayload,
  type SpeciesColorMap,
} from './bouquet/giftShare';
import type {
  BouquetDesign,
  BouquetLayerTexts,
  FlowerSpecies,
} from './bouquet/types';
import { BouquetStage } from './components/BouquetStage';
import { GiftReceiverView } from './components/GiftReceiverView';
import { SendGiftModal } from './components/SendGiftModal';
import { SingleAssetCard } from './components/SingleAssetCard';

interface BouquetPreset {
  id: string;
  label: string;
  flowers: BouquetDesign['flowers'];
}

interface SavedStudioState {
  bouquetId: string;
  wrappingId: string;
  customWrappingHex?: string;
  ribbonId: string;
  customRibbonHex?: string;
  speciesColors: SpeciesColorMap;
  bouquetOverrideHex?: string;
  perSpeciesMode: boolean;
  flowerWords: string;
  roseWords: string;
  tulipWords: string;
  lilyWords: string;
  paperWords: string;
  ribbonWords: string;
  leafWords: string;
  giftMessage?: GiftMessageData;
}

const STORAGE_KEY = 'solmayan-cicek-studio-v1';

const DEFAULT_SPECIES_COLORS: SpeciesColorMap = {
  rose: { colorVariantId: 'rose-crimson' },
  tulip: { colorVariantId: 'tulip-coral' },
  lily: { colorVariantId: 'lily-starlight' },
};

const DEFAULT_GIFT_MESSAGE: GiftMessageData = {
  recipientName: '',
  senderName: '',
  title: 'Sana hiç solmayan bir buket',
  note: '',
};

const BOUQUET_PRESETS: readonly BouquetPreset[] = [
  {
    id: 'tulips-11',
    label: 'Lale Buketi',
    flowers: [
      { assetId: 'flower-tulip', colorVariantId: 'tulip-coral', quantity: 8 },
      { assetId: 'flower-tulip', colorVariantId: 'tulip-ruby', quantity: 3 },
    ],
  },
  {
    id: 'mixed-8',
    label: 'Karışık Buket (Gül · Lale · Zambak)',
    flowers: STAGE_1_SHOWCASE_DESIGN.flowers,
  },
  {
    id: 'simple-3',
    label: 'Sade Buket',
    flowers: [
      { assetId: 'flower-lily', colorVariantId: 'lily-starlight', quantity: 1 },
      { assetId: 'flower-rose', colorVariantId: 'rose-crimson', quantity: 1 },
      { assetId: 'flower-tulip', colorVariantId: 'tulip-coral', quantity: 1 },
    ],
  },
  {
    id: 'lush-14',
    label: 'Dolgun Buket',
    flowers: [
      { assetId: 'flower-lily', colorVariantId: 'lily-stargazer', quantity: 3 },
      { assetId: 'flower-rose', colorVariantId: 'rose-crimson', quantity: 5 },
      { assetId: 'flower-tulip', colorVariantId: 'tulip-coral', quantity: 4 },
      { assetId: 'flower-tulip', colorVariantId: 'tulip-amber', quantity: 2 },
    ],
  },
];

function resolveDesignFromPayload(payload: GiftPayload): BouquetDesign {
  const preset =
    BOUQUET_PRESETS.find((p) => p.id === payload.bouquetId) ?? BOUQUET_PRESETS[0];

  const flowers = preset.flowers.map((item) => {
    const meta = getFlowerMeta(item.assetId);
    const savedChoice = payload.speciesColors[meta.species];
    if (payload.bouquetOverrideHex) {
      return { ...item, customColorHex: payload.bouquetOverrideHex };
    }
    return {
      ...item,
      colorVariantId: savedChoice.colorVariantId,
      customColorHex: savedChoice.customColorHex,
    };
  });

  return {
    schemaVersion: 1,
    seed: 20261218,
    wrappingId: payload.wrappingId,
    customWrappingHex: payload.customWrappingHex,
    ribbonId: payload.ribbonId,
    customRibbonHex: payload.customRibbonHex,
    flowers,
    layerTexts: payload.layerTexts,
    glyphStyle: 'words',
  };
}

function loadSavedStudioState(): Partial<SavedStudioState> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<SavedStudioState>;
  } catch {
    return {};
  }
}

function readGiftFromUrl(): GiftPayload | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const encoded = params.get('hediye');
    if (!encoded) return null;
    return decodeGiftPayload(encoded);
  } catch {
    return null;
  }
}

type ActivePage = 'studio' | 'flowers';
type ActiveTextTab = 'flowers' | 'paper' | 'ribbon' | 'leaves';

export function App() {
  const initial = useMemo(() => loadSavedStudioState(), []);
  const [incomingGift] = useState<GiftPayload | null>(() => readGiftFromUrl());
  const [previewGift, setPreviewGift] = useState<GiftPayload | null>(null);
  const [isSendModalOpen, setIsSendModalOpen] = useState(false);

  const [activePage, setActivePage] = useState<ActivePage>('studio');

  const [bouquetId, setBouquetId] = useState<string>(initial.bouquetId ?? 'tulips-11');
  const [wrappingId, setWrappingId] = useState<string>(
    initial.wrappingId ?? STAGE_1_SHOWCASE_DESIGN.wrappingId
  );
  const [customWrappingHex, setCustomWrappingHex] = useState<string | undefined>(
    initial.customWrappingHex
  );
  const [ribbonId, setRibbonId] = useState<string>(
    initial.ribbonId ?? STAGE_1_SHOWCASE_DESIGN.ribbonId
  );
  const [customRibbonHex, setCustomRibbonHex] = useState<string | undefined>(
    initial.customRibbonHex
  );
  const [speciesColors, setSpeciesColors] = useState<SpeciesColorMap>({
    rose: initial.speciesColors?.rose ?? DEFAULT_SPECIES_COLORS.rose,
    tulip: initial.speciesColors?.tulip ?? DEFAULT_SPECIES_COLORS.tulip,
    lily: initial.speciesColors?.lily ?? DEFAULT_SPECIES_COLORS.lily,
  });
  const [bouquetOverrideHex, setBouquetOverrideHex] = useState<string | undefined>(
    initial.bouquetOverrideHex
  );

  const [activeTextTab, setActiveTextTab] = useState<ActiveTextTab>('flowers');
  const [perSpeciesMode, setPerSpeciesMode] = useState<boolean>(initial.perSpeciesMode ?? false);
  const [flowerWords, setFlowerWords] = useState<string>(
    initial.flowerWords ?? ALL_WORLD_LOVE_TEXT
  );
  const [roseWords, setRoseWords] = useState<string>(initial.roseWords ?? ALL_WORLD_LOVE_TEXT);
  const [tulipWords, setTulipWords] = useState<string>(initial.tulipWords ?? ALL_WORLD_LOVE_TEXT);
  const [lilyWords, setLilyWords] = useState<string>(initial.lilyWords ?? ALL_WORLD_LOVE_TEXT);
  const [paperWords, setPaperWords] = useState<string>(initial.paperWords ?? ALL_WORLD_LOVE_TEXT);
  const [ribbonWords, setRibbonWords] = useState<string>(initial.ribbonWords ?? '');
  const [leafWords, setLeafWords] = useState<string>(initial.leafWords ?? '');
  const [giftMessage, setGiftMessage] = useState<GiftMessageData>(
    initial.giftMessage ?? DEFAULT_GIFT_MESSAGE
  );

  const [zoom, setZoom] = useState<number>(1);
  const [yawDeg, setYawDeg] = useState<number>(18);
  const [pitchDeg, setPitchDeg] = useState<number>(26);
  const [autoSpin, setAutoSpin] = useState<boolean>(false);

  useEffect(() => {
    try {
      const payload: SavedStudioState = {
        bouquetId,
        wrappingId,
        customWrappingHex,
        ribbonId,
        customRibbonHex,
        speciesColors,
        bouquetOverrideHex,
        perSpeciesMode,
        flowerWords,
        roseWords,
        tulipWords,
        lilyWords,
        paperWords,
        ribbonWords,
        leafWords,
        giftMessage,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage failures
    }
  }, [
    bouquetId,
    wrappingId,
    customWrappingHex,
    ribbonId,
    customRibbonHex,
    speciesColors,
    bouquetOverrideHex,
    perSpeciesMode,
    flowerWords,
    roseWords,
    tulipWords,
    lilyWords,
    paperWords,
    ribbonWords,
    leafWords,
    giftMessage,
  ]);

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

  const baseSharePayload: Omit<GiftPayload, 'gift'> = useMemo(
    () => ({
      v: 1,
      bouquetId,
      wrappingId,
      customWrappingHex,
      ribbonId,
      customRibbonHex,
      speciesColors,
      bouquetOverrideHex,
      layerTexts,
    }),
    [
      bouquetId,
      wrappingId,
      customWrappingHex,
      ribbonId,
      customRibbonHex,
      speciesColors,
      bouquetOverrideHex,
      layerTexts,
    ]
  );

  const design: BouquetDesign = useMemo(
    () => resolveDesignFromPayload({ ...baseSharePayload, gift: giftMessage }),
    [baseSharePayload, giftMessage]
  );

  const handleAngleChange = useCallback((nextYaw: number, nextPitch: number) => {
    setYawDeg(nextYaw);
    setPitchDeg(nextPitch);
  }, []);

  // Full-screen Gift Receiver Experience (either opened via ?hediye=... link OR via sender preview!)
  const activeGiftToView = previewGift ?? incomingGift;
  if (activeGiftToView) {
    const giftDesign = resolveDesignFromPayload(activeGiftToView);
    const isPreview = Boolean(previewGift);

    return (
      <GiftReceiverView
        design={giftDesign}
        gift={activeGiftToView.gift}
        isPreviewMode={isPreview}
        onBackToStudio={
          isPreview
            ? () => {
                setPreviewGift(null);
                setIsSendModalOpen(true);
              }
            : undefined
        }
      />
    );
  }

  const updateSpeciesColorId = (species: FlowerSpecies, colorVariantId: string) => {
    setBouquetOverrideHex(undefined);
    setSpeciesColors((prev) => ({
      ...prev,
      [species]: { colorVariantId, customColorHex: undefined },
    }));
  };

  const updateSpeciesCustomHex = (species: FlowerSpecies, hex: string) => {
    setBouquetOverrideHex(undefined);
    setSpeciesColors((prev) => ({
      ...prev,
      [species]: { ...prev[species], customColorHex: hex },
    }));
  };

  const getCardWordsForSpecies = (species: string): string | undefined => {
    if (perSpeciesMode) {
      if (species === 'rose') return roseWords.trim() || undefined;
      if (species === 'tulip') return tulipWords.trim() || undefined;
      if (species === 'lily') return lilyWords.trim() || undefined;
    }
    return flowerWords.trim() || undefined;
  };

  const applyWorldLoveToActiveLayer = () => {
    if (activeTextTab === 'flowers') {
      setPerSpeciesMode(false);
      setFlowerWords(ALL_WORLD_LOVE_TEXT);
    } else if (activeTextTab === 'paper') {
      setPaperWords(ALL_WORLD_LOVE_TEXT);
    } else if (activeTextTab === 'ribbon') {
      setRibbonWords(ALL_WORLD_LOVE_TEXT);
    } else {
      setLeafWords(ALL_WORLD_LOVE_TEXT);
    }
  };

  const renderWorldLoveButton = (currentValue: string) => (
    <div className="world-love-bar">
      <button
        type="button"
        className={`world-love-btn ${currentValue.trim().toLocaleLowerCase('tr-TR') === ALL_WORLD_LOVE_TEXT ? 'active' : ''}`}
        onClick={applyWorldLoveToActiveLayer}
      >
        Dünya Dillerinde &ldquo;Seni Seviyorum&rdquo;
      </button>
    </div>
  );

  const currentWrapHex =
    customWrappingHex ??
    WRAPPING_OPTIONS.find((w) => w.id === wrappingId)?.paperMidHex ??
    '#8f6d4f';

  const currentRibbonHex =
    customRibbonHex ??
    RIBBON_OPTIONS.find((r) => r.id === ribbonId)?.primaryHex ??
    '#b85468';

  const currentBouquetHex = bouquetOverrideHex ?? '#e26a82';

  return (
    <div className="page-shell">
      <header className="top-nav-bar">
        <div className="brand-title">Solmayan Dijital Çiçek</div>
        <div className="top-nav-actions">
          <nav className="page-nav" aria-label="Sayfa seçimi">
            <button
              type="button"
              className={`nav-btn ${activePage === 'studio' ? 'active' : ''}`}
              onClick={() => setActivePage('studio')}
            >
              Buket Stüdyosu
            </button>
            <button
              type="button"
              className={`nav-btn ${activePage === 'flowers' ? 'active' : ''}`}
              onClick={() => {
                setAutoSpin(false);
                setActivePage('flowers');
              }}
            >
              Çiçekler
            </button>
          </nav>

          <button
            type="button"
            className="send-gift-cta-btn compact-cta"
            onClick={() => {
              setAutoSpin(false);
              setIsSendModalOpen(true);
            }}
          >
            Hediye Gönder
          </button>
        </div>
      </header>

      {activePage === 'studio' ? (
        <main className="main-grid">
          <section className="stage-column" aria-label="Buket önizleme sahnesi">
            <BouquetStage
              design={design}
              replayTrigger={bouquetId}
              zoom={zoom}
              yawDeg={yawDeg}
              pitchDeg={pitchDeg}
              autoSpin={autoSpin}
              onAutoSpinChange={setAutoSpin}
              onZoomChange={setZoom}
              onAngleChange={handleAngleChange}
            />
          </section>

          <aside className="controls-column" aria-label="Buket özelleştirme kontrolleri">
            <div className="panel-card highlight-card">
              <h2>Buket Yazıları</h2>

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
                  Kâğıt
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
                  Yaprak
                </button>
              </div>

              {activeTextTab === 'flowers' && (
                <div className="tab-body">
                  <div className="toggle-line">
                    <span className="field-label" style={{ margin: 0 }}>
                      Çiçeklerin Üstündeki Yazı
                    </span>
                    <button
                      type="button"
                      className={`mini-toggle ${perSpeciesMode ? 'active' : ''}`}
                      onClick={() => setPerSpeciesMode((v) => !v)}
                    >
                      {perSpeciesMode ? 'Türlere Göre Ayrı (Açık)' : 'Gül / Lale / Zambak Ayrı'}
                    </button>
                  </div>

                  {!perSpeciesMode ? (
                    <>
                      {renderWorldLoveButton(flowerWords)}
                      <div className="input-row">
                        <input
                          id="flower-words-input"
                          type="text"
                          className="text-input"
                          maxLength={220}
                          value={flowerWords}
                          placeholder="Çiçeklerin üstüne istediğin yazıyı yaz..."
                          onChange={(e) => setFlowerWords(e.target.value)}
                        />
                      </div>
                    </>
                  ) : (
                    <div className="species-inputs">
                      <div>
                        <label className="field-label" htmlFor="rose-words-input">
                          Gül Yazısı
                        </label>
                        <input
                          id="rose-words-input"
                          type="text"
                          className="text-input"
                          maxLength={220}
                          value={roseWords}
                          onChange={(e) => setRoseWords(e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="field-label" htmlFor="tulip-words-input">
                          Lale Yazısı
                        </label>
                        <input
                          id="tulip-words-input"
                          type="text"
                          className="text-input"
                          maxLength={220}
                          value={tulipWords}
                          onChange={(e) => setTulipWords(e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="field-label" htmlFor="lily-words-input">
                          Zambak Yazısı
                        </label>
                        <input
                          id="lily-words-input"
                          type="text"
                          className="text-input"
                          maxLength={220}
                          value={lilyWords}
                          onChange={(e) => setLilyWords(e.target.value)}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {activeTextTab === 'paper' && (
                <div className="tab-body">
                  <span className="field-label">Ambalaj Kâğıdı Yazısı</span>
                  {renderWorldLoveButton(paperWords)}
                  <div className="input-row">
                    <input
                      id="paper-words-input"
                      type="text"
                      className="text-input"
                      maxLength={220}
                      value={paperWords}
                      placeholder="Ambalaj kâğıdına istediğin yazıyı yaz..."
                      onChange={(e) => setPaperWords(e.target.value)}
                    />
                  </div>
                </div>
              )}

              {activeTextTab === 'ribbon' && (
                <div className="tab-body">
                  <span className="field-label">Kurdele Yazısı</span>
                  {renderWorldLoveButton(ribbonWords)}
                  <div className="input-row">
                    <input
                      id="ribbon-words-input"
                      type="text"
                      className="text-input"
                      maxLength={220}
                      value={ribbonWords}
                      placeholder="Kurdeleye istediğin yazıyı yaz..."
                      onChange={(e) => setRibbonWords(e.target.value)}
                    />
                  </div>
                </div>
              )}

              {activeTextTab === 'leaves' && (
                <div className="tab-body">
                  <span className="field-label">Sap & Yaprak Yazısı</span>
                  {renderWorldLoveButton(leafWords)}
                  <div className="input-row">
                    <input
                      id="leaf-words-input"
                      type="text"
                      className="text-input"
                      maxLength={220}
                      value={leafWords}
                      placeholder="Yapraklara istediğin yazıyı yaz..."
                      onChange={(e) => setLeafWords(e.target.value)}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="panel-card">
              <h2>Buket, Ambalaj & Kurdele</h2>

              <div className="field-group">
                <span className="field-label">Buket Seçimi</span>
                <div className="btn-stack">
                  {BOUQUET_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      className={`pill-btn ${bouquetId === preset.id ? 'active' : ''}`}
                      onClick={() => setBouquetId(preset.id)}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field-group">
                <span className="field-label">Buket Çiçek Rengi (Özel Renk)</span>
                <div className="btn-row">
                  <label className={`pill-btn color-picker-chip ${bouquetOverrideHex ? 'active' : ''}`}>
                    <input
                      type="color"
                      className="native-color-input"
                      value={currentBouquetHex}
                      aria-label="Tüm buket çiçekleri için özel renk seç"
                      onChange={(e) => setBouquetOverrideHex(e.target.value)}
                    />
                    <span className="swatch-dot" style={{ background: currentBouquetHex }} />
                    <span>Tüm Buket Özel Renk</span>
                  </label>
                  {bouquetOverrideHex && (
                    <button
                      type="button"
                      className="pill-btn"
                      onClick={() => setBouquetOverrideHex(undefined)}
                    >
                      Çiçek Renklerine Dön
                    </button>
                  )}
                </div>
              </div>

              <div className="field-group">
                <span className="field-label">Ambalaj Kâğıdı</span>
                <div className="btn-row">
                  {WRAPPING_OPTIONS.map((w) => {
                    const isActive = !customWrappingHex && wrappingId === w.id;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        className={`pill-btn ${isActive ? 'active' : ''}`}
                        onClick={() => {
                          setCustomWrappingHex(undefined);
                          setWrappingId(w.id);
                        }}
                      >
                        {w.label}
                      </button>
                    );
                  })}
                  <label className={`pill-btn color-picker-chip ${customWrappingHex ? 'active' : ''}`}>
                    <input
                      type="color"
                      className="native-color-input"
                      value={currentWrapHex === '#000000' ? '#8f6d4f' : currentWrapHex}
                      aria-label="Ambalaj kâğıdı için özel renk seç"
                      onChange={(e) => {
                        if (wrappingId === 'wrap-none') {
                          setWrappingId('wrap-kraft');
                        }
                        setCustomWrappingHex(e.target.value);
                      }}
                    />
                    <span
                      className="swatch-dot"
                      style={{ background: currentWrapHex === '#000000' ? '#8f6d4f' : currentWrapHex }}
                    />
                    <span>Özel Renk</span>
                  </label>
                </div>
              </div>

              <div className="field-group">
                <span className="field-label">Kurdele</span>
                <div className="btn-row">
                  {RIBBON_OPTIONS.map((r) => {
                    const isActive = !customRibbonHex && ribbonId === r.id;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        className={`pill-btn ${isActive ? 'active' : ''}`}
                        onClick={() => {
                          setCustomRibbonHex(undefined);
                          setRibbonId(r.id);
                        }}
                      >
                        {r.label}
                      </button>
                    );
                  })}
                  <label className={`pill-btn color-picker-chip ${customRibbonHex ? 'active' : ''}`}>
                    <input
                      type="color"
                      className="native-color-input"
                      value={currentRibbonHex}
                      aria-label="Kurdele için özel renk seç"
                      onChange={(e) => setCustomRibbonHex(e.target.value)}
                    />
                    <span className="swatch-dot" style={{ background: currentRibbonHex }} />
                    <span>Özel Renk</span>
                  </label>
                </div>
              </div>
            </div>

            <button
              type="button"
              className="send-gift-cta-btn full-width-cta"
              onClick={() => {
                setAutoSpin(false);
                setIsSendModalOpen(true);
              }}
            >
              Bu Buketi Hediye Olarak Gönder
            </button>
          </aside>
        </main>
      ) : (
        <main className="flowers-page" aria-label="Çiçek modelleri sayfası">
          <div className="asset-cards-grid">
            {FLOWER_CATALOG.map((asset) => {
              const choice = speciesColors[asset.species];
              return (
                <SingleAssetCard
                  key={asset.id}
                  asset={asset}
                  selectedColorId={choice.colorVariantId}
                  customColorHex={choice.customColorHex}
                  customWords={getCardWordsForSpecies(asset.species)}
                  onSelectColorId={(colorId) => updateSpeciesColorId(asset.species, colorId)}
                  onSelectCustomColor={(hex) => updateSpeciesCustomHex(asset.species, hex)}
                />
              );
            })}
          </div>
        </main>
      )}

      {isSendModalOpen && (
        <SendGiftModal
          basePayload={baseSharePayload}
          giftMessage={giftMessage}
          onGiftMessageChange={setGiftMessage}
          onPreviewAsRecipient={(fullPayload) => {
            setIsSendModalOpen(false);
            setPreviewGift(fullPayload);
          }}
          onClose={() => setIsSendModalOpen(false)}
        />
      )}
    </div>
  );
}
