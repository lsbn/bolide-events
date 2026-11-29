import clsx from "clsx";
import { useLayoutEffect, useRef } from "react";

import { useGestures } from "../../hooks/gestures.ts";
import { STEP, useAnimationStep } from "../../hooks/loop.ts";
import { tip } from "../../hooks/tooltip.ts";
import { useResize } from "../../hooks/useResize.ts";
import { DISC, ZOOM } from "../../lib/constants.ts";
import { engine } from "../../state/engine.ts";
import { refreshMarks } from "../../state/filter.ts";
import { useSettings } from "../../state/settings.ts";
import { useSnapshot } from "../../state/snapshot.ts";
import { spinStep } from "../../state/steps.ts";
import { effectsStep, fxLayers } from "../effects.ts";
import { PlaybackDate } from "../PlaybackBar.tsx";
import { EventTip, TunguskaTip } from "../tips.tsx";
import { Tooltip } from "../Tooltip.tsx";
import { createMapRenderer, type MapNodes, type MapRenderer, TG } from "./mapRenderer.ts";

/* largest first, so smaller discs sit on top and stay hoverable; drawn once per dataset */
function MapDots() {
  const set = useSettings((s) => s.data.set);
  const ref = useRef<SVGGElement>(null);
  useLayoutEffect(() => {
    const dots: SVGElement[] = [];
    ref.current!.querySelectorAll<SVGElement>(".ev").forEach((c) => (dots[+c.dataset.i!] = c));
    engine.nodes.dots = dots;
    refreshMarks();
  }, [set]);
  return (
    <g id="dots" ref={ref}>
      {set.order.map((i) => {
        const e = set.ev[i];
        return (
          <circle
            key={i}
            className={clsx("ev", e.day ? "d" : "n", e.notable && "w")}
            id={`ev${i}`}
            data-i={i}
          />
        );
      })}
    </g>
  );
}

/* the playback effects on the map; the loop animates them */
function FxLayer() {
  useAnimationStep((t) => effectsStep(t), STEP.effects);
  return <g id="fx" ref={(el) => void (fxLayers.fx = el)}></g>;
}

export function MapView() {
  const tab = useSettings((s) => s.tab),
    tunguska = useSettings((s) => s.tunguska),
    data = useSettings((s) => s.data);
  const bigLabel = useSnapshot((s) => s.bigLabel);
  const host = useRef<HTMLDivElement>(null),
    svg = useRef<SVGSVGElement>(null),
    hiG = useRef<SVGGElement>(null),
    r = useRef<MapRenderer | null>(null);
  const q = (sel: string) => svg.current!.querySelector(sel);

  useLayoutEffect(() => {
    const el = svg.current!,
      zb = host.current!.querySelector(".zbtns")!;
    const nodes = {
      svg: el,
      zg: q("#zg"),
      clipP: q("#clipP"),
      seaP: q("#seaP"),
      gratP: q("#gratP"),
      landP: q("#landP"),
      antP: q("#ant"),
      capP: q("#antcap"),
      tgG: q("#tg"),
      tgC: q(".tg"),
      tgDot: q(".tgc"),
      tgLab: q("#tgLab"),
      bigLab: q("#chel"),
      zIn: zb.children[0],
      zOut: zb.children[1],
      zReset: zb.children[2],
    } as MapNodes;
    r.current = createMapRenderer(nodes);
    r.current.setView();
    /* settings that change what the map draws, not what the filter shows */
    return useSettings.subscribe((s, prev) => {
      const m = r.current!;
      if (s.view !== prev.view) {
        tip.hide();
        m.setView();
      }
      if (s.discScale !== prev.discScale) m.applySizes();
      if (s.pbOn !== prev.pbOn) el.classList.toggle("playing", s.pbOn);
      if (!s.tunguska && prev.tunguska && tip.get().key === "tg") tip.hide();
    });
  }, []);
  /* a new dataset: size and place the new discs */
  useLayoutEffect(() => {
    const m = r.current!;
    engine.draw.placedView = "";
    engine.draw.placedDiv = 0;
    m.applySizes();
    m.render(false);
  }, [data]);

  /* measured once the tab is shown again, after the commit that unhides it */
  useLayoutEffect(() => {
    if (tab !== "map") return;
    r.current!.measured();
    r.current!.render(false);
  }, [tab]);

  useResize(svg, () => r.current?.measured());
  useAnimationStep((t, dt) => spinStep(t, dt, tip.get().pinned), STEP.spin);
  useAnimationStep(
    (t) => (useSettings.getState().tab === "map" ? r.current!.flushRender(t) : false),
    STEP.render,
  );

  /* discs: highlight as an overlay copy so the disc order (and what can be hovered) never changes */
  const showTip = (c: SVGElement, cx: number, cy: number) => {
    const isTg = c.classList.contains("tg"),
      key = isTg ? "tg" : c.id;
    const fresh = tip.get().key !== key || !tip.get().visible;
    tip.show(
      "map",
      key,
      isTg ? <TunguskaTip day={TG.day} /> : <EventTip e={data.set.ev[+c.dataset.i!]} />,
      cx,
      cy,
      {
        clear: () => {
          c.classList.remove("hi");
          hiG.current!.innerHTML = "";
        },
        stillShown: () => !c.classList.contains("off"),
      },
    );
    if (fresh) {
      c.classList.add("hi");
      hiG.current!.innerHTML = isTg ? "" : `<use href="#${c.id}"/>`;
    }
  };
  const item = (e: Event) => (e.target as Element).closest<SVGElement>(".ev,.tg");
  const gestures = useGestures(svg, {
    canPan: () => r.current!.canPan(),
    pan: (dx, dy) => r.current!.panBy(dx, dy),
    zoom: (f, x, y) => r.current!.zoomAt(f, x, y),
    zoomRange: () => r.current!.zoomRange(),
    onItem: (d) => !!item(d),
    hover: (p) => {
      const c = item(p);
      if (c) showTip(c, p.clientX, p.clientY);
      else if (p.pointerType === "mouse") tip.hide();
    },
    click: (p) => {
      const c = item(p);
      if (c) {
        showTip(c, p.clientX, p.clientY);
        tip.pin();
      } else tip.hide();
    },
  });
  useLayoutEffect(() => {
    engine.mapHeld = () => !!gestures.current.drag;
  }, [gestures]);

  const big = data.set.big;
  return (
    <div
      className="map"
      id="map"
      data-tab="map"
      role="tabpanel"
      aria-labelledby="tabMap"
      hidden={tab !== "map"}
      ref={host}
      onPointerEnter={(p) => {
        if (p.pointerType === "mouse") engine.hovering = true;
      }}
      onPointerLeave={() => {
        engine.hovering = false;
        engine.hooks.wake();
      }}
    >
      <svg id="svg" role="img" aria-label="World map of fireball events" ref={svg}>
        <defs>
          <clipPath id="clip">
            <path id="clipP" d="" />
          </clipPath>
        </defs>
        <g id="zg">
          <g id="base" clipPath="url(#clip)">
            <path className="sea" id="seaP" d="" />
            <path className="grat" id="gratP" d="" />
            <path className="land" id="landP" d="" />
            <path className="ant" id="ant" d="" />
            <path className="ant" id="antcap" d="" />
          </g>
          <g id="tg" style={{ display: tunguska ? undefined : "none" }}>
            <circle className="tg" data-i="t" r="10" clipPath="url(#clip)" />
            <circle className="tgc" r={DISC.tgDot} />
          </g>
          <MapDots key={data.id} />
          <FxLayer />
          <g id="hiG" aria-hidden="true" ref={hiG}></g>
        </g>
        <g id="labs">
          <text
            className="lab"
            id="tgLab"
            textAnchor="middle"
            style={{ display: tunguska ? undefined : "none" }}
          >
            Tunguska, 1908
          </text>
          <text
            className="lab"
            id="chel"
            textAnchor="end"
            x="0"
            y="0"
            style={{ display: bigLabel ? undefined : "none" }}
          >
            {big.ds.startsWith("2013-02-15")
              ? "Chelyabinsk, 2013"
              : "Largest, " + big.ds.slice(0, 4)}
          </text>
          <g id="fxLab" ref={(el) => void (fxLayers.fxLab = el)}></g>
        </g>
      </svg>
      <div className="zbtns">
        <button
          type="button"
          id="zIn"
          aria-label="Zoom in"
          onClick={() => r.current!.zoomAt(ZOOM.button)}
        >
          +
        </button>
        <button
          type="button"
          id="zOut"
          aria-label="Zoom out"
          onClick={() => r.current!.zoomAt(1 / ZOOM.button)}
        >
          −
        </button>
        <button
          type="button"
          id="zReset"
          aria-label="Reset zoom"
          title="Reset zoom"
          onClick={() => r.current!.resetZoom()}
        >
          ⟲
        </button>
      </div>
      <Tooltip owner="map" />
      <PlaybackDate tab="map" />
    </div>
  );
}
