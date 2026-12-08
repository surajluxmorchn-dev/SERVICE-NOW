import { useEffect, useState } from "react";
import {
  readWorkspaceSettings,
  workspaceSettingsUpdatedEvent
} from "../utils/settingsStore";

export function useWorkspaceSettings() {
  const [settings, setSettings] = useState(readWorkspaceSettings);

  useEffect(() => {
    const refreshSettings = () => setSettings(readWorkspaceSettings());
    window.addEventListener(workspaceSettingsUpdatedEvent, refreshSettings);
    window.addEventListener("storage", refreshSettings);

    return () => {
      window.removeEventListener(workspaceSettingsUpdatedEvent, refreshSettings);
      window.removeEventListener("storage", refreshSettings);
    };
  }, []);

  return settings;
}
