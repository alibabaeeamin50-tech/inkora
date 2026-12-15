interface PdfRenderContext {
  isCancelled: () => boolean;

  registerCancel: (
    callback: () => void
  ) => void;
}

interface PdfRenderJob<T> {
  run: (
    context: PdfRenderContext
  ) => Promise<T>;

  resolve: (value: T) => void;

  reject: (error: unknown) => void;

  cancelled: boolean;

  started: boolean;

  cancelCurrent?: () => void;
}

export class PdfRenderCancelledError extends Error {
  constructor() {
    super("PDF render operation cancelled.");
    this.name = "PdfRenderCancelledError";
  }
}

const queue: PdfRenderJob<unknown>[] = [];

let running = false;

function pumpQueue(): void {
  if (running) return;

  const job = queue.shift();

  if (!job) return;

  if (job.cancelled) {
    job.reject(new PdfRenderCancelledError());
    pumpQueue();
    return;
  }

  running = true;
  job.started = true;

  const context: PdfRenderContext = {
    isCancelled: () => job.cancelled,

    registerCancel: (callback) => {
      job.cancelCurrent = callback;

      if (job.cancelled) {
        callback();
      }
    }
  };

  void job.run(context)
    .then((result) => {
      if (job.cancelled) {
        job.reject(new PdfRenderCancelledError());
        return;
      }

      job.resolve(result);
    })
    .catch(job.reject)
    .finally(() => {
      job.cancelCurrent = undefined;
      running = false;

      pumpQueue();
    });
}

export function enqueuePdfRender<T>(
  run: (
    context: PdfRenderContext
  ) => Promise<T>
): {
  promise: Promise<T>;
  cancel: () => void;
} {
  let settled = false;

  let resolveJob!: (value: T) => void;
  let rejectJob!: (error: unknown) => void;

  const promise = new Promise<T>((resolve, reject) => {
    resolveJob = resolve;
    rejectJob = reject;
  });

  const job: PdfRenderJob<T> = {
    run,

    resolve: (value) => {
      if (settled) return;

      settled = true;
      resolveJob(value);
    },

    reject: (error) => {
      if (settled) return;

      settled = true;
      rejectJob(error);
    },

    cancelled: false,
    started: false
  };

  queue.push(job as PdfRenderJob<unknown>);

  pumpQueue();

  return {
    promise,

    cancel: () => {
      if (settled || job.cancelled) return;

      job.cancelled = true;

      if (job.started) {
        try {
          job.cancelCurrent?.();
        } catch {
          // The rendering task may already be finished.
        }

        return;
      }

      const index = queue.indexOf(
        job as PdfRenderJob<unknown>
      );

      if (index >= 0) {
        queue.splice(index, 1);
      }

      job.reject(new PdfRenderCancelledError());

      pumpQueue();
    }
  };
}