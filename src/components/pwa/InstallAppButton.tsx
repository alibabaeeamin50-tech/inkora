import { useEffect, useRef, useState } from "react";
import { Download, X } from "lucide-react";

import styles from "./InstallAppButton.module.css";

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

function isAppleMobileDevice() {
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

function isAppInstalled() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function InstallAppButton() {
  const promptEventRef = useRef<InstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(isAppInstalled);
  const isIOS = isAppleMobileDevice();
  const [showInstructions, setShowInstructions] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isAppInstalled() || isAppleMobileDevice()) return;

    const handleInstallPrompt = (event: Event) => {
      event.preventDefault();
      promptEventRef.current = event as InstallPromptEvent;
    };

    const handleInstalled = () => {
      promptEventRef.current = null;
      setIsInstalled(true);
      setShowInstructions(false);
    };

    window.addEventListener("beforeinstallprompt", handleInstallPrompt);
    window.addEventListener("appinstalled", handleInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleInstallPrompt);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (isIOS) {
      setShowInstructions((visible) => !visible);
      return;
    }

    const promptEvent = promptEventRef.current;
    if (!promptEvent) {
      setShowInstructions((visible) => !visible);
      return;
    }

    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      promptEventRef.current = null;
      setIsInstalled(outcome === "accepted");
    } catch {
      promptEventRef.current = null;
      setErrorMessage("شروع نصب ممکن نشد. صفحه را تازه‌سازی کنید و دوباره تلاش کنید.");
    }
  };

  if (isInstalled) return null;

  return (
    <div className={styles.installRoot}>
      <button
        type="button"
        className={styles.installButton}
        onClick={handleInstallClick}
        aria-expanded={showInstructions}
        aria-controls="inkora-install-instructions"
      >
        <Download size={18} aria-hidden="true" />
        <span>{isIOS ? "راهنمای نصب" : "نصب اینکورا"}</span>
      </button>

      {(showInstructions || errorMessage) && (
        <section
          id="inkora-install-instructions"
          className={styles.installPanel}
          aria-label="راهنمای نصب اینکورا"
        >
          <button
            type="button"
            className={styles.closeButton}
            onClick={() => {
              setShowInstructions(false);
              setErrorMessage(null);
            }}
            aria-label="بستن راهنمای نصب"
          >
            <X size={17} aria-hidden="true" />
          </button>
          <h2>نصب اینکورا</h2>
          {showInstructions && (
            <p>
              {isIOS
                ? "از منوی اشتراک‌گذاری مرورگر، گزینهٔ «افزودن به صفحهٔ اصلی» را انتخاب کنید."
                : "در منوی مرورگر (⋮)، گزینهٔ «نصب اینکورا» یا «نصب این صفحه» را انتخاب کنید. برای نصب، سایت باید با HTTPS باز شده باشد."}
            </p>
          )}
          {errorMessage && <p role="alert">{errorMessage}</p>}
        </section>
      )}
    </div>
  );
}
