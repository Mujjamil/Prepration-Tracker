import { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";

type Preference = "system" | "light" | "dark";
const key = "prepration-tracker:appearance";
const systemDark = window.matchMedia("(prefers-color-scheme: dark)");

function readPreference(): Preference {
  try {
    const value = localStorage.getItem(key);
    if (value === "dark" || value === "light") return value;
  } catch {
    /* Private browsing may restrict storage. */
  }
  return "system";
}

function apply(preference: Preference) {
  const dark =
    preference === "dark" || (preference === "system" && systemDark.matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", dark ? "#141927" : "#e2e8f1");
}
apply(readPreference());

export default function ThemePicker() {
  const [preference, setPreference] = useState(readPreference);
  useEffect(() => {
    const update = () => apply(preference);
    update();
    systemDark.addEventListener("change", update);
    const sync = (e: StorageEvent) => {
      if (e.key === key || e.key === null) setPreference(readPreference());
    };
    window.addEventListener("storage", sync);
    return () => {
      systemDark.removeEventListener("change", update);
      window.removeEventListener("storage", sync);
    };
  }, [preference]);

  const Icon =
    preference === "system" ? Monitor : preference === "dark" ? Moon : Sun;
  return (
    <label className="appearance" title="Appearance">
      <Icon aria-hidden="true" size={16} />
      <select
        aria-label="Appearance"
        value={preference}
        onChange={(e) => {
          const choice = e.target.value as Preference;
          setPreference(choice);
          try {
            localStorage.setItem(key, choice);
          } catch {
            /* The choice still applies in this tab. */
          }
        }}
      >
        <option value="system">System</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
    </label>
  );
}
