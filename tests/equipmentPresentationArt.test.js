import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildEquipmentWheelSegments } from "../src/data/equipment.js";
import { drawEquipmentCanvasRotor } from "../src/render/equipmentCanvasRotorRenderer.js";
import { createEquipmentWheelGeometry, getEquipmentWheelBadgePosition } from "../src/ui/equipmentWheelGeometry.js";

const projectRoot = path.resolve(import.meta.dirname, "..");

describe("equipment presentation art", () => {
  it("keeps the painted badges in one geometry-driven rotor with no extra overlay", () => {
    const source = fs.readFileSync(
      path.join(projectRoot, "src/ui/equipmentRouletteScreen.js"),
      "utf8",
    );
    const rotorSource = fs.readFileSync(
      path.join(projectRoot, "src/render/equipmentCanvasRotorRenderer.js"),
      "utf8",
    );

    expect(source).toContain("drawEquipmentCanvasRotor");
    expect(source).not.toContain("drawWheelSlots");
    expect(source).not.toContain("ctx.drawImage(emblem");
    expect(rotorSource).toContain("drawRaritySector");
    expect(rotorSource).toContain("drawRarityGlyph");
    expect(rotorSource.match(/ctx\.drawImage\(/g)).toHaveLength(1);
    expect(rotorSource).toContain("ctx.drawImage(badge,");
    expect(source).not.toContain("slotCradle");
  });

  it.each([1, 2, 3, 4, 5])("centers each level %i badge as it turns and draws a glyph if art is missing", level => {
    const geometry = createEquipmentWheelGeometry({ wheel: { cx: 342, cy: 382, radius: 300 } });
    const segments = buildEquipmentWheelSegments(level);
    const emblems = Object.fromEntries(segments.map(({ rarity }) => [rarity, { rarity }]));
    const rotation = 0.713;
    const painted = [], stack = [];
    let pen = { x: 0, y: 0, angle: 0, clip: "" };
    let strokes = 0;
    const ctx = {
      save() { stack.push({ ...pen }); },
      restore() { pen = stack.pop(); },
      translate(x, y) {
        const cos = Math.cos(pen.angle), sin = Math.sin(pen.angle);
        pen.x += x * cos - y * sin;
        pen.y += x * sin + y * cos;
      },
      rotate(a) { pen.angle += a; },
      clip(rule) { pen.clip = rule; },
      stroke() { strokes++; },
      drawImage(badge, x, y, width, height) {
        expect(x + width / 2).toBe(0);
        expect(y + height / 2).toBe(0);
        expect(width).toBeLessThan(geometry.rotorOuterRadius - geometry.rotorInnerRadius);
        painted.push({ ...pen, badge });
      },
      createRadialGradient: () => ({ addColorStop() {} }),
      beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, arc() {}, fill() {}, setLineDash() {},
    };
    const paint = isImageReady => drawEquipmentCanvasRotor({ ctx, geometry, segments, emblems, rotation, isImageReady });
    expect(paint(Boolean)).toBe(true);
    expect(painted).toHaveLength(20);
    painted.forEach((mark, i) => {
      const target = getEquipmentWheelBadgePosition(geometry, i, segments.length, rotation);
      expect(mark.x).toBeCloseTo(target.x);
      expect(mark.y).toBeCloseTo(target.y);
      expect(mark.angle).toBeCloseTo(target.angle + Math.PI / 2);
      expect(mark.clip).toBe("evenodd");
      expect(mark.badge).toBe(emblems[segments[i].rarity]);
    });
    const normal = strokes;
    painted.length = strokes = 0;
    expect(paint(() => false)).toBe(true);
    expect(painted).toHaveLength(0);
    expect(strokes).toBeGreaterThanOrEqual(normal + segments.length);
    expect(pen).toEqual({ x: 0, y: 0, angle: 0, clip: "" });
    expect(stack).toHaveLength(0);
  });

  it("removes the persistent recent-draw panel from the roulette screen", () => {
    const source = fs.readFileSync(
      path.join(projectRoot, "src/ui/equipmentRouletteScreen.js"),
      "utf8",
    );
    const layoutSource = fs.readFileSync(
      path.join(projectRoot, "src/ui/equipmentLayout.js"),
      "utf8",
    );

    expect(source).not.toContain("drawRecentResult");
    expect(source).not.toContain("equipmentRecentResult");
    expect(layoutSource).not.toContain("recent:");
  });

  it("uses wheel-level reward panels instead of a procedural Canvas panel", () => {
    const source = fs.readFileSync(
      path.join(projectRoot, "src/ui/equipmentRewardReveal.js"),
      "utf8",
    );

    expect(source).toContain("equipmentRewardPanelArts");
    expect(source).toContain("motion.wheelLevel");
    expect(source).toContain("ctx.drawImage(panelArt");
    expect(source).not.toContain("ctx.strokeRect");
    expect(source).not.toContain("createLinearGradient");
  });

  it("layers the solid painted body beneath the rarity ring and the fixed pointer above both", () => {
    const source = fs.readFileSync(
      path.join(projectRoot, "src/ui/equipmentRouletteScreen.js"),
      "utf8",
    );
    const drawWheelStart = source.indexOf("  function drawWheel(wheel");
    const drawWheelEnd = source.indexOf(
      "  function drawWheelBackgroundGlow",
      drawWheelStart,
    );
    const drawWheelSource = source.slice(drawWheelStart, drawWheelEnd);
    const orderedCalls = [
      "drawWheelBackgroundGlow",
      "drawWheelBackgroundParticles",
      "drawEquipmentWheelBody",
      "drawEquipmentCanvasRotor",
      "drawRotorInterferenceUnderFrame",
      "drawPointerAuraUnderFrame",
      "drawFixedWheelPointer",
    ];
    const positions = orderedCalls.map((call) => drawWheelSource.indexOf(call));

    expect(positions.every((position) => position >= 0)).toBe(true);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });
});
