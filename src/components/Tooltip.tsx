import clsx from "clsx";
import { useLayoutEffect, useRef } from "react";

import { tip, type TipOwner, useTip } from "../hooks/tooltip.ts";

/* rendered inside each view; only the owner's copy exists */
export function Tooltip({ owner }: { owner: TipOwner }) {
  const { owner: current, content, visible, pinned } = useTip();
  const ref = useRef<HTMLDivElement>(null);
  const mine = current === owner;
  useLayoutEffect(() => {
    if (!mine) return;
    tip.layout(ref.current);
    return () => tip.layout(null);
  }, [mine, content, visible]);
  if (!mine) return null;
  return (
    <div
      ref={ref}
      className={clsx("tip", pinned && "pin")}
      id="tip"
      role="status"
      inert={!visible}
      aria-hidden={visible ? undefined : "true"}
      style={{ opacity: visible ? 1 : 0 }}
    >
      <button type="button" className="x" aria-label="Close" onClick={tip.hide}>
        ×
      </button>
      <div id="tipBody">{content}</div>
    </div>
  );
}
