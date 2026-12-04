import { useEffect, useState } from "react";
import { AccessibilityInfo, Platform } from "react-native";

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let active = true;

    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (active) {
        setReduced(enabled);
      }
    });

    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", (enabled) => {
      setReduced(enabled);
    });

    let mediaQuery: MediaQueryList | null = null;
    const handleMediaChange = (event: MediaQueryListEvent) => {
      setReduced(event.matches);
    };

    if (Platform.OS === "web" && typeof window !== "undefined" && typeof window.matchMedia === "function") {
      mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
      if (mediaQuery.matches) {
        setReduced(true);
      }
      mediaQuery.addEventListener("change", handleMediaChange);
    }

    return () => {
      active = false;
      subscription.remove();
      mediaQuery?.removeEventListener("change", handleMediaChange);
    };
  }, []);

  return reduced;
}
