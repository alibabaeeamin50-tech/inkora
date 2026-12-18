import { useCallback, useEffect, useRef, useState } from "react";

type RecorderStatus = "idle" | "recording" | "ready";

export function useVideoRecorder() {
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startTimeRef = useRef(0);
  const discardRef = useRef(false);
  const [status, setStatus] = useState<RecorderStatus>("idle");
  const [recordingBlob, setRecordingBlob] = useState<Blob | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const stopTracks = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }, []);

  const stopRecording = useCallback(() => {
    const recorder = recorderRef.current;
    if (recorder?.state === "recording") recorder.stop();
  }, []);

  const startRecording = useCallback(async () => {
    setError(null);
    setRecordingBlob(null);
    setElapsedMs(0);
    chunksRef.current = [];
    discardRef.current = false;
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
        throw new Error("ضبط ویدیو در این مرورگر پشتیبانی نمی‌شود.");
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 720 }, height: { ideal: 720 } },
        audio: { echoCancellation: true, noiseSuppression: true }
      });
      streamRef.current = stream;
      const types = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
      const mimeType = types.find((type) => MediaRecorder.isTypeSupported(type));
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunksRef.current.push(event.data);
      };
      recorder.onerror = () => {
        setError("هنگام ضبط ویدیو خطایی رخ داد.");
        stopTracks();
        setStatus("idle");
      };
      recorder.onstop = () => {
        stopTracks();
        if (discardRef.current) return;
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || mimeType || "video/webm" });
        chunksRef.current = [];
        if (!blob.size) {
          setError("ویدیوی ضبط‌شده خالی است.");
          setStatus("idle");
          return;
        }
        setElapsedMs(Math.min(Date.now() - startTimeRef.current, 60_000));
        setRecordingBlob(blob);
        setStatus("ready");
      };
      recorder.start(250);
      startTimeRef.current = Date.now();
      setStatus("recording");
    } catch (cause) {
      stopTracks();
      setStatus("idle");
      setError(cause instanceof Error ? cause.message : "شروع ضبط ویدیو ناموفق بود.");
    }
  }, [stopTracks]);

  useEffect(() => {
    if (status !== "recording") return;
    const timer = window.setInterval(() => {
      const elapsed = Date.now() - startTimeRef.current;
      setElapsedMs(Math.min(elapsed, 60_000));
      if (elapsed >= 60_000) stopRecording();
    }, 200);
    return () => window.clearInterval(timer);
  }, [status, stopRecording]);

  const discardRecording = useCallback(() => {
    discardRef.current = true;
    const recorder = recorderRef.current;
    if (recorder?.state === "recording") recorder.stop();
    stopTracks();
    chunksRef.current = [];
    setRecordingBlob(null);
    setElapsedMs(0);
    setError(null);
    setStatus("idle");
  }, [stopTracks]);

  useEffect(() => () => {
    const recorder = recorderRef.current;
    if (recorder?.state === "recording") recorder.stop();
    stopTracks();
  }, [stopTracks]);

  return { status, recordingBlob, elapsedMs, error, startRecording, stopRecording, discardRecording };
}
