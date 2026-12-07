import { useEffect, useState } from "react";
import { AppState } from "react-native";

/** Tracks whether the React Native app is currently in the foreground active state. */
export function useAppActive() {
  const [isActive, setIsActive] = useState(() => AppState.currentState === "active");

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      setIsActive(nextState === "active");
    });
    return () => {
      subscription.remove();
    };
  }, []);

  return isActive;
}
