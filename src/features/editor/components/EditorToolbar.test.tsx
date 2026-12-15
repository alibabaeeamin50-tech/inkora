// @vitest-environment jsdom

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { EditorToolbar } from "./EditorToolbar";

describe("EditorToolbar ink opacity", () => {
  it("allows changing opacity for the highlighter", () => {
    const onOpacityChange = vi.fn();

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
        toolsOpen={false}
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
  });
});
