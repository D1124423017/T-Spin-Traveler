import { translations } from "../data/i18n.js";
import { getAnimationDuration, getAnimationFrameInfo } from "../render/animationTiming.js";
import { getSpriteFrameRect } from "../render/drawUtils.js";
import { getWebAssetPath } from "../data/webAssetPaths.js";
import { ILLUSTRATED_SHEETS as SPRITE_SHEET_CATALOG } from "./spriteSheetCatalog.js";

const SAVE_KEY = "tspin-traveler-save-v1";
const CHECKER_SIZE = 16;
const DEFAULT_SCALE = 1.4;
const titles = {
  noa_cube: ["方塊把戲","Cube trick"],
  noa_meditate: ["靜心","Meditation"],
  noa_wayfinder: ["尋路","Wayfinding"],
  noa_map: ["聆聽星圖","Star chart"],
  noa_slash: ["單消斬","Single slash"],
  noa_double2: ["雙消斬","Double slash"],
  noa_triple: ["三消斬","Triple slash"],
  noa_combo1: ["連擊・起手","Chain opener"],
  noa_combo2: ["連擊・追擊","Chain follow-up"],
  noa_combo3: ["連擊・收勢","Chain finisher"],
  noa_spin: ["旋轉斬","Spin slash"],
  noa_quad2: ["四消斬","Quad slash"],
  noa_b2b: ["連續重擊","Back-to-back"],
  noa_ultimate: ["裂隙爆發","Rift surge"],
  noa_hit: ["受擊","Recoil"],
  fx_wave: ["劍波","Blade wave"],
  fx_burst: ["劍光","Impact burst"],
  fx_shot: ["裂隙彈","Rift bolt"],
  fx_claw: ["爪擊","Raking claws"],
  fx_arcane: ["秘術撞擊","Arcane strike"],
  fx_rock: ["落石","Rockfall"],
  fx_death: ["消散","Dissolution"],
  fx_sunbolt: ["太陽彈","Solar bolt"],
  fx_sunhit: ["日輪撞擊","Solar strike"],
  fx_level: ["升級","Level up"],
  fx_card: ["發牌","Dealing cards"],
};

function titleFor(id) {
  return id.startsWith("a_") ? t("enemy." + id.slice(2) + ".name")
    : titles[id]?.[language === "zh" ? 0 : 1] || id;
}

const elements = {
  title: document.querySelector("[data-i18n='spriteTestTitle']"),
  name: document.querySelector("[data-title]"),
  slug: document.querySelector("[data-slug]"),
  subtitle: document.querySelector("[data-i18n='spriteTestSubtitle']"),
  sheetList: document.querySelector("[data-sheet-list]"),
  canvas: document.querySelector("[data-preview-canvas]"),
  atlas: document.querySelector("[data-atlas-canvas]"),
  status: document.querySelector("[data-status]"),
  meta: document.querySelector("[data-meta]"),
  fps: document.querySelector("[data-fps]"),
  scale: document.querySelector("[data-scale]"),
  frame: document.querySelector("[data-frame]"),
  play: document.querySelector("[data-action='play']"),
  prev: document.querySelector("[data-action='prev']"),
  next: document.querySelector("[data-action='next']"),
  grid: document.querySelector("[data-action='grid']"),
  checker: document.querySelector("[data-action='checker']"),
  zh: document.querySelector("[data-lang='zh']"),
  en: document.querySelector("[data-lang='en']"),
};

const ctx = elements.canvas.getContext("2d");
const atlasCtx = elements.atlas.getContext("2d");

let language = readSavedLanguage();
let activeSheet = SPRITE_SHEET_CATALOG[0];
let activeImage = null;
let imageToken = 0;
let playing = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let showGrid = true;
let showChecker = true;
let selectedFrame = 0;
let animationStart = performance.now();
let lastFrameTime = animationStart;
let atlasBounds;
let drawn = -1;
function t(key) {
  const table = translations[language] || translations.zh;
  return table[key] || translations.en[key] || translations.zh[key] || key;
}

function readSavedLanguage() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(SAVE_KEY) || "{}");
    return parsed?.settings?.language === "en" ? "en" : "zh";
  } catch {
    return "zh";
  }
}

function applyI18n() {
  document.documentElement.lang = language === "zh" ? "zh-Hant" : "en";
  document.title = t("spriteTestTitle");
  for (const node of document.querySelectorAll("[data-i18n]")) {
    const key = node.dataset.i18n;
    if (key) node.textContent = t(key);
  }
  for (const node of document.querySelectorAll("[data-i18n-aria-label]")) {
    const key = node.dataset.i18nAriaLabel;
    if (key) node.setAttribute("aria-label", t(key));
  }
  elements.play.textContent = playing ? t("spriteTestPause") : t("spriteTestPlay");
  elements.grid.textContent = showGrid ? t("spriteTestGridOn") : t("spriteTestGridOff");
  elements.checker.textContent = showChecker ? t("spriteTestCheckerOn") : t("spriteTestCheckerOff");
  elements.zh.classList.toggle("active", language === "zh");
  elements.en.classList.toggle("active", language === "en");
  elements.zh.setAttribute("aria-pressed", String(language === "zh"));
  elements.en.setAttribute("aria-pressed", String(language === "en"));
  renderSheetButtons();
  updateStatus();
}

function renderSheetButtons() {
  elements.name.textContent = titleFor(activeSheet.id);
  elements.slug.textContent = activeSheet.id + "   ·   " + activeSheet.columns + " × " + activeSheet.rows;
  const hint = language === "zh" ? "點選右側任一格，或用方向鍵逐格檢查" : "Select any cell or use the arrow keys to step.";
  elements.atlas.title = hint;
  elements.atlas.setAttribute("aria-label", hint);
  elements.canvas.setAttribute("aria-label", elements.name.textContent);
  elements.sheetList.innerHTML = "";
  let currentGroup = "";
  for (const sheetDef of SPRITE_SHEET_CATALOG) {
    if (sheetDef.groupKey !== currentGroup) {
      currentGroup = sheetDef.groupKey;
      const heading = document.createElement("h2");
      heading.textContent = t(currentGroup);
      elements.sheetList.append(heading);
    }

    const button = document.createElement("button");
    button.type = "button";
    button.className = sheetDef.id === activeSheet.id ? "sheet-button active" : "sheet-button";
    button.dataset.sheetId = sheetDef.id;
    button.setAttribute("aria-pressed", String(sheetDef.id === activeSheet.id));
    button.title = sheetDef.path;
    const name = document.createElement("span");
    name.textContent = titleFor(sheetDef.id);
    const code = document.createElement("small");
    code.textContent = sheetDef.id;
    button.append(name, code);
    button.addEventListener("click", () => selectSheet(sheetDef.id));
    elements.sheetList.append(button);
  }
}

function selectSheet(id) {
  const nextSheet = SPRITE_SHEET_CATALOG.find((sheetDef) => sheetDef.id === id);
  if (!nextSheet || nextSheet.id === activeSheet.id) return;
  activeSheet = nextSheet;
  activeImage = null;
  selectedFrame = 0;
  animationStart = performance.now();
  elements.frame.max = String(activeSheet.frames.length - 1);
  elements.frame.value = "0";
  elements.fps.value = String(activeSheet.frameMs);
  loadActiveImage();
  elements.name.textContent = titleFor(activeSheet.id);
  elements.slug.textContent = activeSheet.id + "   ·   " + activeSheet.columns + " × " + activeSheet.rows;
  elements.canvas.setAttribute("aria-label", elements.name.textContent);
  for (const item of elements.sheetList.querySelectorAll("button")) {
    const active = item.dataset.sheetId === activeSheet.id;
    item.classList.toggle("active", active);
    item.setAttribute("aria-pressed", String(active));
  }
}

function loadActiveImage() {
  const token = imageToken + 1;
  imageToken = token;
  const image = new Image();
  image.decoding = "async";
  image.onload = () => {
    if (token !== imageToken) return;
    activeImage = image;
    drawn = -1;
    selectedFrame = 0;
    animationStart = performance.now();
    updateStatus();
    drawAtlas();
  };
  image.onerror = () => {
    if (token !== imageToken) return;
    activeImage = null;
    updateStatus(t("spriteTestLoadError"));
    clearCanvas(ctx, elements.canvas);
    clearCanvas(atlasCtx, elements.atlas);
  };
  updateStatus(t("spriteTestLoading"));
  const path = import.meta.env?.PROD ? getWebAssetPath(activeSheet.path) : activeSheet.path;
  image.src = new URL("../../" + path, document.baseURI).href;
}

function setFrame(index) {
  selectedFrame = Math.max(0, Math.min(activeSheet.frames.length - 1, index));
  elements.frame.value = String(selectedFrame);
  playing = false;
  elements.play.textContent = t("spriteTestPlay");
  drawPreview();
  drawAtlas();
  updateStatus();
}

function drawChecker(ctx2d, width, height) {
  ctx2d.fillStyle = "#111724";
  ctx2d.fillRect(0, 0, width, height);
  for (let y = 0; y < height; y += CHECKER_SIZE) {
    for (let x = 0; x < width; x += CHECKER_SIZE) {
      ctx2d.fillStyle = ((x / CHECKER_SIZE + y / CHECKER_SIZE) % 2) === 0
        ? "rgba(231, 246, 255, 0.12)"
        : "rgba(6, 9, 16, 0.56)";
      ctx2d.fillRect(x, y, CHECKER_SIZE, CHECKER_SIZE);
    }
  }
}

function clearCanvas(ctx2d, canvas) {
  ctx2d.clearRect(0, 0, canvas.width, canvas.height);
  if (showChecker) drawChecker(ctx2d, canvas.width, canvas.height);
}

function drawPreview() {
  clearCanvas(ctx, elements.canvas);
  if (!activeImage) return;

  const frame = activeSheet.frames[selectedFrame];
  const rect = getSpriteFrameRect({ ...activeSheet, image: activeImage }, frame);
  const scale = Number(elements.scale.value) || DEFAULT_SCALE;
  const fit = scale;
  const w = Math.max(1, rect.w * fit);
  const h = Math.max(1, rect.h * fit);
  const x = (elements.canvas.width - w) / 2;
  const y = (elements.canvas.height - h) / 2;

  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(activeImage, rect.x, rect.y, rect.w, rect.h, x, y, w, h);

  if (showGrid) {
    ctx.strokeStyle = "rgba(126, 232, 222, 0.86)";
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  }
}

function drawAtlas() {
  clearCanvas(atlasCtx, elements.atlas);
  if (!activeImage) return;

  const padding = 16;
  const maxW = elements.atlas.width - padding * 2;
  const maxH = elements.atlas.height - padding * 2;
  const scale = Math.min(maxW / activeImage.naturalWidth, maxH / activeImage.naturalHeight);
  const w = activeImage.naturalWidth * scale;
  const h = activeImage.naturalHeight * scale;
  const x = (elements.atlas.width - w) / 2;
  const y = (elements.atlas.height - h) / 2;

  atlasCtx.imageSmoothingEnabled = true;
  atlasCtx.drawImage(activeImage, x, y, w, h);

  const cellW = w / activeSheet.columns;
  const cellH = h / activeSheet.rows;
  atlasBounds = { x, y, w, h, cellW, cellH };
  if (showGrid) {
    atlasCtx.strokeStyle = "rgba(126, 232, 222, 0.72)";
    atlasCtx.lineWidth = 1;
    for (let col = 0; col <= activeSheet.columns; col += 1) {
      atlasCtx.beginPath();
      atlasCtx.moveTo(x + col * cellW, y);
      atlasCtx.lineTo(x + col * cellW, y + h);
      atlasCtx.stroke();
    }
    for (let row = 0; row <= activeSheet.rows; row += 1) {
      atlasCtx.beginPath();
      atlasCtx.moveTo(x, y + row * cellH);
      atlasCtx.lineTo(x + w, y + row * cellH);
      atlasCtx.stroke();
    }
  }

  const selectedCol = selectedFrame % activeSheet.columns;
  const selectedRow = Math.floor(selectedFrame / activeSheet.columns);
  atlasCtx.strokeStyle = "rgba(255, 226, 132, 0.96)";
  atlasCtx.lineWidth = 3;
  atlasCtx.strokeRect(x + selectedCol * cellW + 1, y + selectedRow * cellH + 1, cellW - 2, cellH - 2);
}

function updateStatus(override = "") {
  if (!activeImage && !override) return;
  const duration = getAnimationDuration(activeSheet);
  const fps = Math.round(1000 / activeSheet.frameMs);
  const dimensions = activeImage
    ? `${activeImage.naturalWidth} x ${activeImage.naturalHeight}`
    : "--";
  const frameW = activeImage ? Math.round(activeImage.naturalWidth / activeSheet.columns) : "--";
  const frameH = activeImage ? Math.round(activeImage.naturalHeight / activeSheet.rows) : "--";

  elements.status.textContent = override || `${t("spriteTestStatusFrame")} ${selectedFrame + 1} / ${activeSheet.frames.length}`;
  elements.meta.textContent = [
    `${t("spriteTestMetaImage")} ${dimensions}`,
    `${t("spriteTestMetaCell")} ${frameW} x ${frameH}`,
    `${t("spriteTestMetaTiming")} ${activeSheet.frameMs}ms / ${fps} FPS`,
    `${t("spriteTestMetaDuration")} ${duration}ms`,
  ].join("  |  ");
}

function tick(now) {
  if (playing && activeImage) {
    const duration = getAnimationDuration(activeSheet);
    const elapsed = duration > 0 ? (now - animationStart) % duration : 0;
    const frameInfo = getAnimationFrameInfo(activeSheet, elapsed);
    selectedFrame = frameInfo.frameIndex;
    elements.frame.value = String(selectedFrame);
  } else if (playing && !activeImage) {
    animationStart += now - lastFrameTime;
  }

  if (activeImage && selectedFrame !== drawn) {
    drawPreview();
    drawAtlas();
    updateStatus();
    drawn = selectedFrame;
  }
  lastFrameTime = now;
  requestAnimationFrame(tick);
}

elements.fps.addEventListener("change", () => {
  const value = Number(elements.fps.value);
  activeSheet = {
    ...activeSheet,
    frameMs: Number.isFinite(value) && value > 0 ? Math.min(500, Math.max(16, Math.round(value))) : activeSheet.frameMs,
  };
  elements.fps.value = String(activeSheet.frameMs);
  animationStart = performance.now();
  updateStatus();
});

elements.scale.addEventListener("input", drawPreview);
elements.frame.addEventListener("input", () => setFrame(Number(elements.frame.value)));
elements.play.addEventListener("click", () => {
  playing = !playing;
  animationStart = performance.now() - selectedFrame * activeSheet.frameMs;
  elements.play.textContent = playing ? t("spriteTestPause") : t("spriteTestPlay");
});
elements.prev.addEventListener("click", () => setFrame(selectedFrame - 1));
elements.next.addEventListener("click", () => setFrame(selectedFrame + 1));
elements.grid.addEventListener("click", () => {
  showGrid = !showGrid;
  drawn = -1;
  elements.grid.textContent = showGrid ? t("spriteTestGridOn") : t("spriteTestGridOff");
});
elements.checker.addEventListener("click", () => {
  showChecker = !showChecker;
  drawn = -1;
  elements.checker.textContent = showChecker ? t("spriteTestCheckerOn") : t("spriteTestCheckerOff");
});
elements.atlas.addEventListener("click", event => {
  if (!activeImage || !atlasBounds) return;
  const area = elements.atlas.getBoundingClientRect();
  const { x, y, w, h, cellW, cellH } = atlasBounds;
  const localX = (event.clientX - area.left) * elements.atlas.width / area.width - x;
  const localY = (event.clientY - area.top) * elements.atlas.height / area.height - y;
  if (localX < 0 || localY < 0 || localX >= w || localY >= h) return;
  setFrame(Math.floor(localX / cellW) + Math.floor(localY / cellH) * activeSheet.columns);
});
elements.atlas.addEventListener("keydown", event => {
  if (event.key === " ") {
    event.preventDefault();
    elements.play.click();
    return;
  }
  const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: activeSheet.columns, ArrowUp: -activeSheet.columns }[event.key];
  if (!step) return;
  event.preventDefault();
  const count = activeSheet.frames.length;
  setFrame((selectedFrame + count + step) % count);
});
elements.zh.addEventListener("click", () => {
  language = "zh";
  applyI18n();
});
elements.en.addEventListener("click", () => {
  language = "en";
  applyI18n();
});

applyI18n();
elements.fps.value = String(activeSheet.frameMs);
loadActiveImage();
requestAnimationFrame(tick);
