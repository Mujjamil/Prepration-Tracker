import Room from "./Room";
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

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
let requestedTheme: "light" | "dark";

function apply(preference: Preference) {
  const dark =
    preference === "dark" || (preference === "system" && systemDark.matches);
  const theme = dark ? "dark" : "light";
  const root = document.documentElement;
  requestedTheme = theme;
  if (root.dataset.theme === theme) return;

  const update = () => {
    // A second selection can arrive while the browser captures the old view.
    if (requestedTheme !== theme) return;
    root.dataset.theme = theme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", dark ? "#10100f" : "#c3ddee");
  };

  if (
    root.dataset.theme &&
    document.visibilityState === "visible" &&
    !reducedMotion.matches &&
    document.startViewTransition
  ) {
    document.startViewTransition(update);
  } else {
    update();
  }
}
apply(readPreference());

export default function ThemePicker({ signedIn }: { signedIn: boolean }) {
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
    <div className="appearance" title="Appearance">
      <Room signedIn={signedIn}>
        <Icon aria-hidden="true" size={16} />
      </Room>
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
    </div>
  );
}
