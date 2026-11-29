import { useRef } from "react";

import { tip, type TipOwner } from "../hooks/tooltip.ts";
import { engine } from "../state/engine.ts";
import { type Tab, useSettings } from "../state/settings.ts";

const TABS: { tab: Tab; id: string; controls: string; label: string; host: TipOwner }[] = [
  { tab: "map", id: "tabMap", controls: "map", label: "Impact map", host: "map" },
  { tab: "orb", id: "tabOrb", controls: "orbit", label: "Where they came from", host: "orbit" },
  { tab: "freq", id: "tabFreq", controls: "freq", label: "How often", host: "freq" },
];

function setTab(t: Tab) {
  tip.hide();
  tip.moveTo(TABS.find((x) => x.tab === t)!.host);
  useSettings.setState({ tab: t });
  engine.hooks.wake();
}

export function Tabs() {
  const current = useSettings((s) => s.tab);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKey = (k: React.KeyboardEvent) => {
    const st = ({ ArrowLeft: -1, ArrowRight: 1 } as Record<string, number>)[k.key];
    if (!st) return;
    const i = (TABS.findIndex((x) => x.tab === current) + st + TABS.length) % TABS.length;
    setTab(TABS[i].tab);
    refs.current[i]?.focus();
  };
  return (
    <div className="tabs" id="tabs" role="tablist" aria-label="View" onKeyDown={onKey}>
      {TABS.map((t, i) => (
        <button
          key={t.tab}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          role="tab"
          id={t.id}
          data-t={t.tab}
          aria-selected={t.tab === current}
          aria-controls={t.controls}
          tabIndex={t.tab === current ? 0 : -1}
          onClick={() => setTab(t.tab)}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
