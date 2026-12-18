// @vitest-environment jsdom

import {
  fireEvent,
  render,
  screen,
  within,
  cleanup
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { EditorToolbar } from "./EditorToolbar";

afterEach(cleanup);

describe("EditorToolbar ink opacity", () => {
  it("places drawing tools before insertion tools for faster access", () => {
    render(
      <EditorToolbar
        activeTool="ballpoint"
        style={{
          color: "#695CFA",
          width: 3,
          opacity: 1,
          smoothing: 0.85,
          thinning: 0,
          tool: "ballpoint"
        }}
        canUndo={false}
        canRedo={false}
        recentColors={[]}
        position="top"
        size="standard"
        toolsOpen
        eraserMode="stroke"
        eraserSize={24}
        shapeRecognitionEnabled={false}
        onToggleOpen={vi.fn()}
        onOpenIcons={vi.fn()}
        onOpenTables={vi.fn()}
        onOpenTreeDiagrams={vi.fn()}
        onOpenTimelines={vi.fn()}
        onOpenCharts={vi.fn()}
        onOpenRoadmaps={vi.fn()}
        onOpenShapes={vi.fn()}
        onOpenMedia={vi.fn()}
        onAddTaskList={vi.fn()}
        onOpenWeeklyPlanner={vi.fn()}
        onOpenTextCards={vi.fn()}
        audioOpen={false}
        onToggleAudio={vi.fn()}
        onToolChange={vi.fn()}
        onColorChange={vi.fn()}
        onWidthChange={vi.fn()}
        onOpacityChange={vi.fn()}
        onEraserModeChange={vi.fn()}
        onEraserSizeChange={vi.fn()}
        onShapeRecognitionChange={vi.fn()}
        onUndo={vi.fn()}
        onRedo={vi.fn()}
      />
    );

    const toolbar = within(
      screen.getByRole("group", { name: "ابزارهای یادداشت" })
    );
    const buttons = toolbar.getAllByRole("button");

    expect(buttons[0].textContent).toContain("انتخاب");
    expect(buttons[1].textContent).toContain("خودکار");
    expect(buttons[11].textContent).toContain("پاک‌کن");
    expect(buttons[12].textContent).toContain("آیکون‌ها");
  });

  it("allows changing opacity for the highlighter", () => {
    const onOpacityChange = vi.fn();
    const onOpenShapes = vi.fn();

    render(
      <EditorToolbar
        activeTool="highlighter"
        style={{
          color: "#695CFA",
          width: 23,
          opacity: 0.26,
          smoothing: 0.85,
          thinning: 0,
          tool: "highlighter"
        }}
        canUndo={false}
        canRedo={false}
        recentColors={[]}
        position="top"
        size="standard"
        toolsOpen
        eraserMode="stroke"
        eraserSize={24}
        shapeRecognitionEnabled
        onToggleOpen={vi.fn()}
        onOpenIcons={vi.fn()}
        onOpenTables={vi.fn()}
        onOpenTreeDiagrams={vi.fn()}
        onOpenTimelines={vi.fn()}
        onOpenCharts={vi.fn()}
        onOpenRoadmaps={vi.fn()}
        onOpenShapes={onOpenShapes}
        onOpenMedia={vi.fn()}
        onAddTaskList={vi.fn()}
        onOpenWeeklyPlanner={vi.fn()}
        onOpenTextCards={vi.fn()}
        audioOpen={false}
        onToggleAudio={vi.fn()}
        onToolChange={vi.fn()}
        onColorChange={vi.fn()}
        onWidthChange={vi.fn()}
        onOpacityChange={onOpacityChange}
        onEraserModeChange={vi.fn()}
        onEraserSizeChange={vi.fn()}
        onShapeRecognitionChange={vi.fn()}
        onUndo={vi.fn()}
        onRedo={vi.fn()}
      />
    );

    fireEvent.change(screen.getByRole("slider", { name: "شفافیت قلم" }), {
      target: { value: "0.5" }
    });

    expect(onOpacityChange).toHaveBeenCalledWith(0.5);

    fireEvent.click(screen.getByRole("button", { name: /افزودن شکل/ }));
    expect(onOpenShapes).toHaveBeenCalledOnce();
  });
});
