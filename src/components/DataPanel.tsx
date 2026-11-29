import { useEffect, useState } from "react";
import builtin from "virtual:fireballs";

import { API, STORE_KEY } from "../lib/constants.ts";
import { BUILTIN_META, latestOf, parseApi, storeRows } from "../lib/data.ts";
import { fmtDay, today } from "../lib/format.ts";
import { setData } from "../state/actions.ts";
import { useSettings } from "../state/settings.ts";
import { useSnapshot } from "../state/snapshot.ts";

type Msg = { cls: "ok" | "bad"; text: string } | null;
const storage = () => {
  try {
    return localStorage;
  } catch (_err) {
    return null;
  }
};

/* the viewer opens NASA's API and hands the JSON back; returns the message to show */
function loadText(txt: string): Msg {
  try {
    const rows = parseApi(txt),
      prev = useSettings.getState().data.rows,
      prevLatest = latestOf(prev);
    const added = rows.filter((r) => r[0] > prevLatest).length,
      diff = rows.length - prev.length,
      when = today();
    const store = storage(),
      saved = !!store && storeRows(store, STORE_KEY, rows, when);
    setData(rows, {
      custom: true,
      label:
        `refreshed by you from the NASA API on ${when}` + (saved ? " (kept in this browser)" : ""),
    });
    return {
      cls: "ok",
      text: `Loaded ${rows.length.toLocaleString("en")} events, latest ${fmtDay(latestOf(rows))}. ${added ? `${added} newer than the previous data` : "No events newer than the previous data"}${diff !== added ? `; total changed by ${diff >= 0 ? "+" : ""}${diff} (NASA also revises older entries)` : ""}.${saved ? "" : " This browser would not store it, so it lasts until you reload."}`,
    };
  } catch (err) {
    return { cls: "bad", text: (err as Error).message };
  }
}

/* download the events currently shown, in NASA's layout so the file can be loaded back */
function useDownloads() {
  const [dl, setDl] = useState<Downloads | null>(null);
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const d = await window.claude?.use?.("downloads");
        if (live && d) setDl(d);
      } catch (_err) {
        /* not in a host that can save files */
      }
    })();
    return () => {
      live = false;
    };
  }, []);
  return [dl, setDl] as const;
}

function DownloadRow() {
  const [dl, setDl] = useDownloads();
  const [msg, setMsg] = useState("");
  const n = useSnapshot((s) => s.n);
  const save = async () => {
    const { shown, shownDesc } = useSnapshot.getState(),
      meta = useSettings.getState().data.meta;
    const F = [
        "date",
        "energy",
        "impact-e",
        "lat",
        "lat-dir",
        "lon",
        "lon-dir",
        "alt",
        "vx",
        "vy",
        "vz",
      ],
      str = (v: number | null) => (v == null ? null : String(v));
    const rows = shown
      .slice()
      .sort((a, b) => (a.ds < b.ds ? 1 : -1))
      .map((e) => [
        e.ds,
        String(e.rE),
        String(e.kt),
        Math.abs(e.lat).toFixed(1),
        e.lat >= 0 ? "N" : "S",
        Math.abs(e.lon).toFixed(1),
        e.lon >= 0 ? "E" : "W",
        str(e.alt),
        str(e.vx),
        str(e.vy),
        str(e.vz),
      ]);
    const body = {
      note: `Bolide events exported ${today()} from the Bolide events page. Source: NASA JPL CNEOS fireball data (${meta.label}). Filters: ${shownDesc}.`,
      count: String(rows.length),
      fields: F,
      data: rows,
    };
    const d = new Date(),
      stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    setMsg("");
    try {
      await dl!.save({
        filename: `bolide-events-${stamp}-${rows.length}.json`,
        data: JSON.stringify(body, null, 1),
      });
      setMsg("Saved.");
    } catch (err) {
      const c = (err as { code?: string } | null)?.code;
      setMsg(
        c === "declined"
          ? "Download cancelled."
          : c === "rate_limited"
            ? "A download prompt is already open; try again in a moment."
            : c === "host_unavailable"
              ? "This app can’t save files; open the page in a browser to download."
              : "Downloads aren’t available here.",
      );
      if (
        ["unavailable", "not_granted", "capability_disabled", "capability_removed"].includes(
          c ?? "",
        )
      )
        setDl(null);
    }
  };
  return (
    <div className="row2 dl">
      <button type="button" className="btn" id="dlBtn" hidden={!dl} disabled={!n} onClick={save}>
        {`Download ${n.toLocaleString("en")} shown event${n === 1 ? "" : "s"} as JSON`}
      </button>
      <span id="dlMsg" className="m" role="status">
        {msg}
      </span>
    </div>
  );
}

export function DataPanel() {
  const { set, meta } = useSettings((s) => s.data);
  const [msg, setMsg] = useState<Msg>(null);
  const [paste, setPaste] = useState("");
  const [over, setOver] = useState(false);
  const load = (txt: string) => {
    const m = loadText(txt);
    setMsg(m);
    if (m?.cls === "ok") setPaste("");
  };
  const readFile = (fl: File) =>
    fl.text().then(load, () => setMsg({ cls: "bad", text: "That file could not be read." }));
  const count = set.ev.length.toLocaleString("en");
  return (
    <section className="ctl data" aria-labelledby="dh">
      <div className="ctlhead">
        <h2 id="dh">Data</h2>
        <div
          className="readout"
          id="dataRead"
        >{`${count} events · latest ${fmtDay(set.last.ds)}`}</div>
      </div>
      <p className="dsrc">
        Now showing: <span id="dataSrc">{meta.label}</span>. NASA adds events irregularly, usually
        weeks after they happen, and sometimes revises older ones.
      </p>
      <DownloadRow />
      <details className="refresh">
        <summary>Refresh data</summary>
        <p>This page can’t contact NASA directly, so the refresh takes two steps:</p>
        <ol>
          <li>
            <a id="apiLink" href={API} target="_blank" rel="noopener">
              Open the latest data from NASA ↗
            </a>{" "}
            in a new tab.
          </li>
          <li>
            Save that tab (Ctrl+S or Cmd+S) and drop the file here, or select all of its text, copy
            it, and paste it below.
          </li>
        </ol>
        <div
          className={over ? "drop over" : "drop"}
          id="drop"
          onDragEnter={(e) => (e.preventDefault(), setOver(true))}
          onDragOver={(e) => (e.preventDefault(), setOver(true))}
          onDragLeave={(e) => (e.preventDefault(), setOver(false))}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            const fl = e.dataTransfer.files?.[0];
            if (fl) readFile(fl);
            else {
              const t = e.dataTransfer.getData("text");
              if (t) load(t);
            }
          }}
        >
          <label className="btn">
            Choose saved file
            <input
              type="file"
              id="fileIn"
              accept=".json,.api,.txt,application/json,text/plain"
              onChange={(e) => {
                const fl = e.target.files?.[0];
                if (fl) readFile(fl);
                e.target.value = "";
              }}
            />
          </label>
          <span className="m">or drop it anywhere in this box</span>
          <textarea
            id="paste"
            rows={3}
            placeholder="…or paste the JSON text here"
            aria-label="Paste NASA API response"
            value={paste}
            onChange={(e) => setPaste(e.target.value)}
          ></textarea>
          <div className="row2">
            <button
              type="button"
              className="btn"
              id="pasteGo"
              onClick={() =>
                paste.trim() ? load(paste) : setMsg({ cls: "bad", text: "Paste the JSON first." })
              }
            >
              Load pasted data
            </button>
            <button
              type="button"
              className="btn ghost"
              id="resetData"
              hidden={!meta.custom}
              onClick={() => {
                try {
                  storage()?.removeItem(STORE_KEY);
                } catch (_err) {
                  /* storage blocked: nothing to remove */
                }
                setData(builtin, BUILTIN_META);
                setMsg({ cls: "ok", text: "Back to the built-in data." });
              }}
            >
              Back to built-in data
            </button>
          </div>
        </div>
        <p id="dataMsg" role="status" className={msg?.cls}>
          {msg?.text}
        </p>
      </details>
    </section>
  );
}
