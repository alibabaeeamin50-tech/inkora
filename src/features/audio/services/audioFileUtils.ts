const MAX_AUDIO_SIZE = 100 * 1024 * 1024;

const SUPPORTED_AUDIO_EXTENSIONS = [
  "mp3",
  "wav",
  "m4a",
  "aac",
  "ogg",
  "opus",
  "webm",
  "flac",
  "weba"
];

export function getAudioExtension(
  fileName: string
): string {
  return (
    fileName
      .split(".")
      .pop()
      ?.toLowerCase() ?? ""
  );
}

export function isSupportedAudioFile(
  file: File
): boolean {
  const extension = getAudioExtension(file.name);

  return (
    file.type.startsWith("audio/") ||
    SUPPORTED_AUDIO_EXTENSIONS.includes(extension)
  );
}

export function validateAudioFile(
  file: File
): string | null {
  if (!file || file.size === 0) {
    return "فایل صوتی خالی است.";
  }

  if (!isSupportedAudioFile(file)) {
    return "فرمت فایل صوتی پشتیبانی نمی‌شود.";
  }

  if (file.size > MAX_AUDIO_SIZE) {
    return "حجم فایل صوتی نباید بیشتر از ۱۰۰ مگابایت باشد.";
  }

  return null;
}

export function createRecordingFileName(
  mimeType: string
): string {
  const extensionMap: Record<string, string> = {
    "audio/webm": "webm",
    "audio/mp4": "m4a",
    "audio/ogg": "ogg",
    "audio/mpeg": "mp3",
    "audio/wav": "wav",
    "audio/x-wav": "wav",
    "audio/aac": "aac"
  };

  const normalizedType = mimeType
    .split(";")[0]
    .trim()
    .toLowerCase();

  const extension =
    extensionMap[normalizedType] ?? "webm";

  const timestamp = new Date()
    .toISOString()
    .replace(/[:.]/g, "-");

  return `INKORA-Recording-${timestamp}.${extension}`;
}

export function formatAudioDuration(
  milliseconds: number
): string {
  const totalSeconds = Math.max(
    0,
    Math.floor(milliseconds / 1000)
  );

  const hours = Math.floor(totalSeconds / 3600);

  const minutes = Math.floor(
    (totalSeconds % 3600) / 60
  );

  const seconds = totalSeconds % 60;

  const pad = (value: number) =>
    String(value).padStart(2, "0");

  if (hours > 0) {
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }

  return `${pad(minutes)}:${pad(seconds)}`;
}

export function formatFileSize(
  bytes: number
): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}