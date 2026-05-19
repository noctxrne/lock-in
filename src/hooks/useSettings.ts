import { useAppContext } from "@/context/AppContext";

export function useSettings() {
  const { state, updateAppSetting, saveAppSettings } = useAppContext();
  return { settings: state.settings, updateSetting: updateAppSetting, saveSettings: saveAppSettings };
}
