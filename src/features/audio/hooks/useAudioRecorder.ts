import {
  useCallback,
  useEffect,
  useRef,
  useState
} from "react";

import type {
  AudioRecorderStatus
} from "../models/audio.types";

const MIME_CANDIDATES = [
  "audio/webm;codecs=opus",
  "audio/mp4",
  "audio/ogg;codecs=opus",
  "audio/webm"
];

function getSupportedMimeType(): string | undefined {
  if (
    typeof MediaRecorder === "undefined"
  ) {
    return undefined;
  }

  return MIME_CANDIDATES.find((type) =>
    MediaRecorder.isTypeSupported(type)
  );
}

export function useAudioRecorder() {
  const recorderRef =
    useRef<MediaRecorder | null>(null);

  const streamRef =
    useRef<MediaStream | null>(null);

    const pausedRef = useRef(false);

  const chunksRef =
    useRef<Blob[]>([]);

  const startTimeRef =
    useRef(0);

  const accumulatedTimeRef =
    useRef(0);

  const discardRef =
    useRef(false);

  const [status, setStatus] =
    useState<AudioRecorderStatus>("idle");

  const [recordingBlob, setRecordingBlob] =
    useState<Blob | null>(null);

  const [mimeType, setMimeType] =
    useState("");

  const [elapsedMs, setElapsedMs] =
    useState(0);

  const [error, setError] =
    useState<string | null>(null);

  const stopMediaTracks = useCallback(() => {
    streamRef.current?.getTracks().forEach(
      (track) => track.stop()
    );

    streamRef.current = null;
  }, []);

  // ----------------------------------------
  // RECORDING TIMER
  // ----------------------------------------

  useEffect(() => {
    if (status !== "recording") return;

    const timer = window.setInterval(() => {
      const currentDuration =
        accumulatedTimeRef.current +
        (Date.now() - startTimeRef.current);

      setElapsedMs(currentDuration);
    }, 200);

    return () => {
      window.clearInterval(timer);
    };
  }, [status]);

  // ----------------------------------------
  // START
  // ----------------------------------------

  const startRecording = useCallback(async () => {
    try {
      setError(null);
      setRecordingBlob(null);
      setElapsedMs(0);

      accumulatedTimeRef.current = 0;
      chunksRef.current = [];
      discardRef.current = false;
      pausedRef.current = false;

      if (
        !navigator.mediaDevices?.getUserMedia
      ) {
        throw new Error(
          "دسترسی به میکروفون در این مرورگر امکان‌پذیر نیست."
        );
      }

      if (
        typeof MediaRecorder === "undefined"
      ) {
        throw new Error(
          "ضبط صدا در این مرورگر پشتیبانی نمی‌شود."
        );
      }

      const stream =
        await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true
          }
        });

      streamRef.current = stream;

      const supportedMimeType =
        getSupportedMimeType();

      const recorder = supportedMimeType
        ? new MediaRecorder(stream, {
            mimeType: supportedMimeType
          })
        : new MediaRecorder(stream);

      recorderRef.current = recorder;

      setMimeType(
        recorder.mimeType || supportedMimeType || "audio/webm"
      );

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onerror = () => {
        setError("هنگام ضبط صدا خطایی رخ داد.");
        stopMediaTracks();
        setStatus("idle");
      };

      recorder.onstop = () => {
        stopMediaTracks();

        if (discardRef.current) {
          return;
        }

        const actualMimeType =
          recorder.mimeType ||
          chunksRef.current[0]?.type ||
          "audio/webm";

        const blob = new Blob(
          chunksRef.current,
          {
            type: actualMimeType
          }
        );

        if (blob.size === 0) {
          setError("صدای ضبط‌شده خالی است.");
          setStatus("idle");
          return;
        }

        setMimeType(actualMimeType);
        setRecordingBlob(blob);

        const finalDuration =
  accumulatedTimeRef.current +
  (
    pausedRef.current
      ? 0
      : Date.now() - startTimeRef.current
  );

        accumulatedTimeRef.current = finalDuration;

        setElapsedMs(finalDuration);
        setStatus("ready");

        chunksRef.current = [];
      };

      recorder.start(250);

      startTimeRef.current = Date.now();

      setStatus("recording");

    } catch (recordingError) {
      console.error(
        "Starting audio recording failed:",
        recordingError
      );

      stopMediaTracks();

      setError(
        recordingError instanceof Error
          ? recordingError.message
          : "شروع ضبط صدا ناموفق بود."
      );

      setStatus("idle");
    }
  }, [stopMediaTracks]);

  // ----------------------------------------
  // PAUSE
  // ----------------------------------------

  const pauseRecording = useCallback(() => {
    const recorder = recorderRef.current;

    if (
      !recorder ||
      recorder.state !== "recording"
    ) {
      return;
    }

    accumulatedTimeRef.current +=
  Date.now() - startTimeRef.current;

recorder.pause();

pausedRef.current = true;

setElapsedMs(accumulatedTimeRef.current);

    setStatus("paused");
  }, []);

  // ----------------------------------------
  // RESUME
  // ----------------------------------------

  const resumeRecording = useCallback(() => {
    const recorder = recorderRef.current;

    if (
      !recorder ||
      recorder.state !== "paused"
    ) {
      return;
    }

    startTimeRef.current = Date.now();

    recorder.resume();

    pausedRef.current = false;

    setStatus("recording");
  }, []);

  // ----------------------------------------
  // STOP
  // ----------------------------------------

  const stopRecording = useCallback(() => {
    const recorder = recorderRef.current;

    if (
      !recorder ||
      recorder.state === "inactive"
    ) {
      return;
    }

    recorder.stop();
  }, []);

  // ----------------------------------------
  // DISCARD
  // ----------------------------------------

  const discardRecording = useCallback(() => {
    discardRef.current = true;

    const recorder = recorderRef.current;

    if (
      recorder &&
      recorder.state !== "inactive"
    ) {
      try {
        recorder.stop();
      } catch {
        // Recorder may already be stopped.
      }
    }

    stopMediaTracks();

    chunksRef.current = [];

    accumulatedTimeRef.current = 0;

    setRecordingBlob(null);
    setElapsedMs(0);
    setError(null);
    setStatus("idle");

    recorderRef.current = null;
  }, [stopMediaTracks]);

  // ----------------------------------------
  // UNMOUNT CLEANUP
  // ----------------------------------------

  useEffect(() => {
    return () => {
      discardRef.current = true;

      const recorder = recorderRef.current;

      if (
        recorder &&
        recorder.state !== "inactive"
      ) {
        try {
          recorder.stop();
        } catch {
          // Already stopped.
        }
      }

      stopMediaTracks();
    };
  }, [stopMediaTracks]);

  return {
    status,
    recordingBlob,
    mimeType,
    elapsedMs,
    error,

    startRecording,
    pauseRecording,
    resumeRecording,
    stopRecording,
    discardRecording
  };
}