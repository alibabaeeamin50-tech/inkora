
export interface InfiniteCanvasBounds {
  left: number;
  top: number;
  width: number;
  height: number;

  originX: number;
  originY: number;
}

export function calculateInfiniteCanvasBounds(
  baseWidth: number,
  baseHeight: number,
  horizontalExtent: number,
  verticalExtent: number
): InfiniteCanvasBounds {
  const left = Math.max(0, Math.round(horizontalExtent));
  const top = Math.max(0, Math.round(verticalExtent));

  return {
    left,
    top,

    width: Math.max(1, baseWidth + left * 2),
    height: Math.max(1, baseHeight + top * 2),

    originX: left,
    originY: top
  };
}
