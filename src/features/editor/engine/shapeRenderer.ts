import type {
  ShapeElement,
  Point
} from "../../documents/models/element.types";
import { SHAPE_DESIGNS } from "../../shapes/models/shapeCatalog";

function traceVertices(
  context: CanvasRenderingContext2D,
  vertices: Point[]
): void {
  if (vertices.length < 3) return;

  context.moveTo(vertices[0].x, vertices[0].y);

  for (let i = 1; i < vertices.length; i += 1) {
    context.lineTo(vertices[i].x, vertices[i].y);
  }

  context.closePath();
}

function traceHeart(
  context: CanvasRenderingContext2D,
  width: number,
  height: number
): void {
  context.moveTo(width * 0.5, height * 0.27);

  context.bezierCurveTo(
    width * 0.05,
    height * -0.02,
    width * -0.08,
    height * 0.57,
    width * 0.5,
    height * 0.96
  );

  context.bezierCurveTo(
    width * 1.08,
    height * 0.57,
    width * 0.95,
    height * -0.02,
    width * 0.5,
    height * 0.27
  );

  context.closePath();
}

function traceCloud(
  context: CanvasRenderingContext2D,
  width: number,
  height: number
): void {
  context.moveTo(width * 0.17, height * 0.77);

  context.quadraticCurveTo(
    width * 0.02,
    height * 0.77,
    width * 0.06,
    height * 0.57
  );

  context.quadraticCurveTo(
    width * 0.06,
    height * 0.38,
    width * 0.28,
    height * 0.36
  );

  context.quadraticCurveTo(
    width * 0.30,
    height * 0.12,
    width * 0.49,
    height * 0.27
  );

  context.quadraticCurveTo(
    width * 0.67,
    height * 0.08,
    width * 0.73,
    height * 0.35
  );

  context.quadraticCurveTo(
    width * 0.96,
    height * 0.34,
    width * 0.94,
    height * 0.57
  );

  context.quadraticCurveTo(
    width * 0.98,
    height * 0.79,
    width * 0.78,
    height * 0.77
  );

  context.closePath();
}

function traceSpeechBubble(
  context: CanvasRenderingContext2D,
  width: number,
  height: number
): void {
  context.moveTo(width * 0.1, height * 0.12);
  context.lineTo(width * 0.9, height * 0.12);
  context.lineTo(width * 0.9, height * 0.7);
  context.lineTo(width * 0.57, height * 0.7);
  context.lineTo(width * 0.34, height * 0.96);
  context.lineTo(width * 0.38, height * 0.7);
  context.lineTo(width * 0.1, height * 0.7);
  context.closePath();
}

function traceMoon(
  context: CanvasRenderingContext2D,
  width: number,
  height: number
): void {
  context.moveTo(width * 0.7, height * 0.08);

  context.bezierCurveTo(
    width * 0.2,
    height * 0.08,
    width * 0.08,
    height * 0.82,
    width * 0.55,
    height * 0.93
  );

  context.bezierCurveTo(
    width * 0.34,
    height * 0.72,
    width * 0.37,
    height * 0.36,
    width * 0.7,
    height * 0.08
  );

  context.closePath();
}

function traceLightning(
  context: CanvasRenderingContext2D,
  width: number,
  height: number
): void {
  context.moveTo(width * 0.57, height * 0.02);
  context.lineTo(width * 0.17, height * 0.56);
  context.lineTo(width * 0.44, height * 0.56);
  context.lineTo(width * 0.34, height * 0.98);
  context.lineTo(width * 0.84, height * 0.34);
  context.lineTo(width * 0.56, height * 0.34);
  context.closePath();
}

export function drawShape(
  context: CanvasRenderingContext2D,
  element: ShapeElement
): void {
  const {
    position,
    size,
    rotation,
    shapeKind,
    fill,
    stroke,
    strokeWidth,
    vertices
  } = element;
  const design = SHAPE_DESIGNS.find(
    (item) => item.id === element.designId
  );

  const width = Math.max(1, size.width);
  const height = Math.max(1, size.height);

  context.save();

  context.translate(
    position.x + width / 2,
    position.y + height / 2
  );

  context.rotate((rotation * Math.PI) / 180);

  context.translate(-width / 2, -height / 2);

  context.beginPath();

  if (vertices && vertices.length >= 3) {
    traceVertices(context, vertices);
  } else {
    switch (shapeKind) {
      case "rectangle":
      case "square":
        context.rect(0, 0, width, height);
        break;

      case "ellipse":
      case "circle":
        context.ellipse(
          width / 2,
          height / 2,
          width / 2,
          height / 2,
          0,
          0,
          Math.PI * 2
        );
        break;

      case "heart":
        traceHeart(context, width, height);
        break;

      case "cloud":
        traceCloud(context, width, height);
        break;

      case "speech-bubble":
        traceSpeechBubble(context, width, height);
        break;

      case "moon":
        traceMoon(context, width, height);
        break;

      case "lightning":
        traceLightning(context, width, height);
        break;

      default:
        context.rect(0, 0, width, height);
        break;
    }
  }

  context.fillStyle = fill;
  context.strokeStyle = stroke;
  context.lineWidth = strokeWidth * (design?.strokeScale ?? 1);
  context.lineJoin = "round";
  context.lineCap = "round";
  context.globalAlpha = design?.opacity ?? 1;
  context.setLineDash(
    design?.lineStyle === "dashed"
      ? [10, 6]
      : design?.lineStyle === "dotted"
        ? [2, 6]
        : []
  );
  if (design?.shadowBlur) {
    context.shadowColor = stroke;
    context.shadowBlur = design.shadowBlur;
  }

  if (
    fill !== "transparent" &&
    design?.fillMode !== "outline"
  ) {
    context.fill();
  }

  context.stroke();
  context.restore();
}