import { useRef } from "react";

import type {
  DocumentElement,
  MediaElement
} from "../../documents/models/element.types";

import { AudioPlayerCard } from "./AudioPlayerCard";

import styles from "./DocumentAudioLayer.module.css";

interface DocumentAudioLayerProps {
  pageId: string;
  elements: DocumentElement[];

  pageWidth: number;
  pageHeight: number;

  onMove: (
    pageId: string,
    elementId: string,
    deltaX: number,
    deltaY: number
  ) => void;

  onDelete: (
    pageId: string,
    elementId: string
  ) => void;

  onUpdate: (
    pageId: string,
    elementId: string,
    changes: Partial<DocumentElement>
  ) => void;
}

export function DocumentAudioLayer({
  pageId,
  elements,
  pageWidth,
  pageHeight,
  onMove,
  onDelete,
  onUpdate
}: DocumentAudioLayerProps) {
  const layerRef =
    useRef<HTMLDivElement>(null);

  const audioElements = elements.filter(
    (element): element is MediaElement =>
      element.type === "media" &&
      element.mediaType === "audio" &&
      !element.hidden
  );

  const getPageRect = () => {
    return layerRef.current?.getBoundingClientRect() ?? null;
  };

  return (
    <div
      ref={layerRef}
      className={styles.layer}
      aria-label="کارت‌های صوتی صفحه"
    >
      {audioElements.map((element) => (
        <div
          key={element.id}
          className={styles.cardPosition}
          data-element-id={element.id}
          style={{
            left: `${(element.position.x / pageWidth) * 100}%`,
            top: `${(element.position.y / pageHeight) * 100}%`,
            width: `${(element.size.width / pageWidth) * 100}%`,
            height: `${(element.size.height / pageHeight) * 100}%`
          }}
        >
          <AudioPlayerCard
            element={element}
            pageId={pageId}
            pageWidth={pageWidth}
            pageHeight={pageHeight}
            getPageRect={getPageRect}
            onMove={onMove}
            onDelete={onDelete}
            onUpdate={onUpdate}
          />
        </div>
      ))}
    </div>
  );
}