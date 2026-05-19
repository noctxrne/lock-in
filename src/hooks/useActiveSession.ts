import { useAppContext } from "@/context/AppContext";

export function useActiveSession() {
  return useAppContext().state.activeSession;
}
