import {
  useEffect,
  useRef,
  useState
} from "react";

import type {
  PDFPageProxy
} from "pdfjs-dist";

import {
  getCachedPdfDocument
} from "../services/pdfDocumentCache";

import {
  enqueuePdfRender,
  PdfRenderCancelledError
} from "../services/pdfRenderQueue";

import {
  useNearViewport
} from "../../documents/hooks/useNearViewport";

import styles from "./PdfPageBackground.module.css";

// ==========================================
// CONFIGURATION
// ==========================================

const MAX_DEVICE_RATIO = 1.35;

// Maximum number of pixels allocated
// to one rendered PDF page.
const MAX_PAGE_PIXELS = 1_600_000;

// ==========================================
// TYPES
// ==========================================

type PdfRenderTask =
  ReturnType<PDFPageProxy["render"]>;

interface PdfPageBackgroundProps {
  documentId: string;
  attachmentId: string;
  pageIndex: number;
  logicalWidth: number;
  onHeightChange: (height: number) => void;
}

// ==========================================
// CANVAS MEMORY MANAGEMENT
// ==========================================

function releaseCanvas(
  canvas: HTMLCanvasElement
): void {
  if (
    canvas.width === 0 &&
    canvas.height === 0
  ) {
    return;
  }

  canvas.width = 0;
  canvas.height = 0;
}

// ==========================================
// SAFE RENDER RESOLUTION
// ==========================================

function getSafePixelRatio(
  width: number,
  height: number
): number {
  const deviceRatio = Math.min(
    window.devicePixelRatio || 1,
    MAX_DEVICE_RATIO
  );

  const logicalPixels = Math.max(
    1,
    width * height
  );

  const memoryRatio = Math.sqrt(
    MAX_PAGE_PIXELS / logicalPixels
  );

  return Math.max(
    0.65,
    Math.min(
      deviceRatio,
      memoryRatio
    )
  );
}

// ==========================================
// PDF PAGE BACKGROUND
// ==========================================

export function PdfPageBackground({
  documentId,
  attachmentId,
  pageIndex,
  logicalWidth,
  onHeightChange
}: PdfPageBackgroundProps) {
  // ----------------------------------------
  // REFERENCES
  // ----------------------------------------

  const canvasRef =
    useRef<HTMLCanvasElement>(null);

  const lastHeightRef =
    useRef(0);

  // ----------------------------------------
  // STATES
  // ----------------------------------------

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState(false);

  // ----------------------------------------
  // VIEWPORT OBSERVER
  // ----------------------------------------

  const {
    targetRef,
    isNearViewport
  } = useNearViewport<HTMLDivElement>(
    "900px 0px"
  );

  // ========================================
  // PDF RENDER EFFECT
  // ========================================

  useEffect(() => {
    const canvas = canvasRef.current;

    if (!canvas) return;

    // --------------------------------------
    // PAGE OUTSIDE RENDER AREA
    // --------------------------------------

    if (!isNearViewport) {
      setLoading(false);

      releaseCanvas(canvas);

      return;
    }

    // --------------------------------------
    // INITIALIZE RENDER STATE
    // --------------------------------------

    let cancelled = false;

    let renderStarted = false;

    let renderFinished = false;

    let renderTask: PdfRenderTask | null = null;

    let pdfPage: PDFPageProxy | null = null;

    setLoading(true);

    setError(false);

    releaseCanvas(canvas);

    // ======================================
    // CREATE RENDER QUEUE JOB
    // ======================================

    const handle = enqueuePdfRender(
      async ({
        isCancelled,
        registerCancel
      }) => {
        try {
          // --------------------------------
          // LOAD SHARED PDF DOCUMENT
          // --------------------------------

          const pdf = await getCachedPdfDocument(
            documentId,
            attachmentId
          );

          if (
            cancelled ||
            isCancelled()
          ) {
            throw new PdfRenderCancelledError();
          }

          // --------------------------------
          // GET CURRENT PDF PAGE
          // --------------------------------

          pdfPage = await pdf.getPage(
            pageIndex + 1
          );

          if (
            cancelled ||
            isCancelled()
          ) {
            throw new PdfRenderCancelledError();
          }

          // --------------------------------
          // ORIGINAL PAGE DIMENSIONS
          // --------------------------------

          const originalViewport =
            pdfPage.getViewport({
              scale: 1
            });

          const logicalHeight =
            logicalWidth *
            originalViewport.height /
            originalViewport.width;

          const roundedHeight =
            Math.ceil(logicalHeight);

          // Notify the page surface only
          // when its actual height changes.
          if (
            lastHeightRef.current !== roundedHeight
          ) {
            lastHeightRef.current = roundedHeight;

            onHeightChange(roundedHeight);
          }

          // --------------------------------
          // MEMORY-SAFE RESOLUTION
          // --------------------------------

          const ratio = getSafePixelRatio(
            logicalWidth,
            logicalHeight
          );

          const scale =
            (
              logicalWidth /
              originalViewport.width
            ) * ratio;

          const viewport =
            pdfPage.getViewport({
              scale
            });

          if (
            cancelled ||
            isCancelled()
          ) {
            throw new PdfRenderCancelledError();
          }

          // --------------------------------
          // CANVAS CONTEXT
          // --------------------------------

          const context = canvas.getContext(
            "2d",
            {
              alpha: true
            }
          );

          if (!context) {
            throw new Error(
              "PDF canvas context is unavailable."
            );
          }

          // --------------------------------
          // PREPARE CANVAS
          // --------------------------------

          canvas.width = Math.ceil(
            viewport.width
          );

          canvas.height = Math.ceil(
            viewport.height
          );

          // --------------------------------
          // START PDF RENDERING
          // --------------------------------

          renderStarted = true;

          renderTask = pdfPage.render({
            canvas,
            canvasContext: context,
            viewport,
            background: "rgba(0, 0, 0, 0)"
          });

          // Register cancellation so that
          // leaving the viewport can stop
          // an active PDF rendering task.
          registerCancel(() => {
            try {
              renderTask?.cancel();
            } catch {
              // Render task may already be finished.
            }
          });

          // --------------------------------
          // WAIT FOR RENDER COMPLETION
          // --------------------------------

          await renderTask.promise;

          if (
            cancelled ||
            isCancelled()
          ) {
            throw new PdfRenderCancelledError();
          }

          setLoading(false);

        } finally {
          // --------------------------------
          // RELEASE PAGE RESOURCES
          // --------------------------------

          renderFinished = true;

          try {
            pdfPage?.cleanup();
          } catch {
            // The page may already be cleaned.
          }

          // --------------------------------
          // RELEASE CANCELLED CANVAS
          // --------------------------------

          if (
            cancelled ||
            isCancelled()
          ) {
            releaseCanvas(canvas);
          }
        }
      }
    );

    // ======================================
    // HANDLE RENDER RESULT
    // ======================================

    void handle.promise.catch(
      (renderError: unknown) => {
        // Cancellation is expected when
        // a page leaves the render area.
        if (
          cancelled ||
          renderError instanceof PdfRenderCancelledError
        ) {
          return;
        }

        setLoading(false);

        console.error(
          `PDF page ${pageIndex + 1} rendering failed:`,
          renderError
        );

        releaseCanvas(canvas);

        setError(true);
      }
    );

    // ======================================
    // CLEANUP
    // ======================================

    return () => {
      cancelled = true;

      // Cancel queued or active rendering.
      handle.cancel();

      // If rendering never started or has
      // already finished, release immediately.
      //
      // An active render releases its canvas
      // inside the finally block above.
      if (
        !renderStarted ||
        renderFinished
      ) {
        releaseCanvas(canvas);
      }
    };

  }, [
    documentId,
    attachmentId,
    pageIndex,
    logicalWidth,
    onHeightChange,
    isNearViewport
  ]);

  // ========================================
  // RENDER
  // ========================================

  return (
    <div
      ref={targetRef}
      className={styles.host}
    >
      {/* PDF PAGE CANVAS */}

      <canvas
        ref={canvasRef}
        className={styles.canvas}
        aria-label={`صفحه ${pageIndex + 1} فایل PDF`}
      />

      {/* LOADING INDICATOR */}

      {loading && !error && (
        <div className={styles.loading}>
          <span />

          <small>
            در حال بارگذاری صفحه...
          </small>
        </div>
      )}

      {/* ERROR STATE */}

      {error && (
        <div className={styles.error}>
          بارگذاری این صفحه PDF ناموفق بود.
        </div>
      )}
    </div>
  );
}