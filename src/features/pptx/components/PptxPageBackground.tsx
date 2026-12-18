import { useEffect, useRef, useState } from "react";

import {
  releasePptxPresentation,
  retainPptxPresentation
} from "../services/pptxPresentationCache";
import { ensurePptxAudioImported } from "../services/pptxAudioImport";
import { useNearViewport } from "../../documents/hooks/useNearViewport";
import type { DocumentElement } from "../../documents/models/element.types";

import styles from "./PptxPageBackground.module.css";

const MAX_DEVICE_RATIO = 1.5;

interface PresentationState {
  key: string;
  presentation: Awaited<ReturnType<typeof retainPptxPresentation>>;
}

interface ErrorState {
  key: string;
  message: string;
}

interface PptxPageBackgroundProps {
  documentId: string;
  attachmentId: string;
  pageId: string;
  slideIndex: number;
  logicalWidth: number;
  onHeightChange: (height: number) => void;
  onAddElements: (pageId: string, elements: DocumentElement[]) => void;
}

export function PptxPageBackground({
  documentId,
  attachmentId,
  pageId,
  slideIndex,
  logicalWidth,
  onHeightChange,
  onAddElements
}: PptxPageBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const lastHeightRef = useRef(0);
  const resourceKey = `${documentId}::${attachmentId}`;
  const [presentationState, setPresentationState] =
    useState<PresentationState | null>(null);
  const [errorState, setErrorState] =
    useState<ErrorState | null>(null);
  const presentation =
    presentationState?.key === resourceKey
      ? presentationState.presentation
      : null;
  const error =
    errorState?.key === resourceKey
      ? errorState.message
      : null;
  const { targetRef, isNearViewport } = useNearViewport<HTMLDivElement>(
    "900px 0px"
  );

  useEffect(() => {
    let cancelled = false;

    void ensurePptxAudioImported(documentId, attachmentId)
      .then((tracks) => {
        if (cancelled) return;
        const elements = tracks
          .filter((track) => track.slideIndex === slideIndex)
          .map((track) => track.element);
        if (elements.length) onAddElements(pageId, elements);
      })
      .catch(() => {
        console.error("Could not import embedded PowerPoint audio tracks.");
      });

    void retainPptxPresentation(documentId, attachmentId)
      .then((loaded) => {
        if (cancelled) return;
        const height = Math.ceil(
          logicalWidth * loaded.slideSize.height / loaded.slideSize.width
        );
        if (lastHeightRef.current !== height) {
          lastHeightRef.current = height;
          onHeightChange(height);
        }
        setPresentationState({
          key: resourceKey,
          presentation: loaded
        });
      })
      .catch((loadError: unknown) => {
        if (cancelled) return;
        console.error(
          `PowerPoint slide ${slideIndex + 1} could not be opened:`,
          loadError
        );
        setErrorState({
          key: resourceKey,
          message: "بارگذاری این اسلاید پاورپوینت ناموفق بود."
        });
      });

    return () => {
      cancelled = true;
      releasePptxPresentation(documentId, attachmentId);
    };
  }, [
    documentId,
    attachmentId,
    pageId,
    slideIndex,
    logicalWidth,
    onHeightChange,
    onAddElements,
    resourceKey
  ]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !presentation || !isNearViewport) return;

    let cancelled = false;
    let rendering = false;
    let renderAgain = false;

    const renderSlide = async () => {
      if (cancelled) return;
      if (rendering) {
        renderAgain = true;
        return;
      }

      rendering = true;
      renderAgain = false;
      try {
        const height = Math.ceil(
          logicalWidth *
          presentation.slideSize.height /
          presentation.slideSize.width
        );
        await presentation.render(slideIndex, canvas, {
          width: logicalWidth,
          height,
          dpr: Math.min(window.devicePixelRatio || 1, MAX_DEVICE_RATIO),
          fit: "contain"
        });
      } catch (renderError) {
        if (!cancelled) {
          console.error(
            `PowerPoint slide ${slideIndex + 1} rendering failed:`,
            renderError
          );
          setErrorState({
            key: resourceKey,
            message: "نمایش این اسلاید پاورپوینت ناموفق بود."
          });
        }
      } finally {
        rendering = false;
        if (renderAgain && !cancelled) {
          void renderSlide();
        }
      }
    };

    const unsubscribe = presentation.onAssetsReady(() => {
      void renderSlide();
    });
    void renderSlide();

    return () => {
      cancelled = true;
      unsubscribe();
      canvas.width = 0;
      canvas.height = 0;
    };
  }, [
    presentation,
    slideIndex,
    logicalWidth,
    isNearViewport,
    resourceKey
  ]);

  return (
    <div ref={targetRef} className={styles.host}>
      <canvas
        ref={canvasRef}
        className={styles.canvas}
        aria-label={`اسلاید ${slideIndex + 1} پاورپوینت`}
      />
      {!presentation && !error && (
        <div className={styles.loading}>در حال بارگذاری پاورپوینت...</div>
      )}
      {error && <div className={styles.error}>{error}</div>}
    </div>
  );
}
