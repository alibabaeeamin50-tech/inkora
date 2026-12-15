import {
  useEffect,
  useRef,
  useState
} from "react";

export function useNearViewport<T extends HTMLElement>(
  rootMargin = "850px 0px"
) {
  const targetRef = useRef<T>(null);

  const [isNearViewport, setIsNearViewport] =
    useState(false);

  useEffect(() => {
    const target = targetRef.current;

    if (!target) return;

    if (typeof IntersectionObserver === "undefined") {
      setIsNearViewport(true);
      return;
    }

    // Use the editor's scroll container instead of
    // the browser viewport when one is available.
    const root = target.closest("main");

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];

        if (entry) {
          setIsNearViewport(entry.isIntersecting);
        }
      },
      {
        root,
        rootMargin,
        threshold: 0
      }
    );

    observer.observe(target);

    return () => {
      observer.disconnect();
    };
  }, [rootMargin]);

  return {
    targetRef,
    isNearViewport
  };
}