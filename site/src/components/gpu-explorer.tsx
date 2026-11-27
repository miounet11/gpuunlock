"use client";

import { useMemo, useState } from "react";
import { Link } from "@/i18n/navigation";
import type { Device, DeviceStatus } from "@/data/devices";

type SortKey = "name" | "chip" | "status" | "gain" | "pciId";

export interface GpuExplorerLabels {
  searchPlaceholder: string;
  searchLabel: string;
  filterLabel: string;
  all: string;
  sortLabel: string;
  sortName: string;
  sortChip: string;
  sortStatus: string;
  sortGain: string;
  sortPci: string;
  resultOne: string;
  resultMany: string;
  emptyTitle: string;
  emptyBody: string;
  clear: string;
  noGain: string;
  filterVram: string;
  filterArch: string;
  filterTdp: string;
  vramAll: string;
  archAll: string;
  tdpAll: string;
  vramUnknown: string;
  tdpUnknown: string;
  tdpLe200: string;
  tdpMid: string;
  tdpHigh: string;
  colVram: string;
  colArch: string;
  colTdp: string;
  /** Null spec fields. Never a zero. */
  missing: string;
  status: Record<DeviceStatus, string>;
  /** Qualifier for a card whose rows are a transcription. The status badge alone reads
   *  "measured" for the 2080 Ti, which is what this table used to show on its own. */
  transcribed: string;
}

const STATUS_ORDER: Record<DeviceStatus, number> = {
  measured: 0,
  reported: 1,
  partial: 2,
  untested: 3,
  unsupported: 4,
};

/**
 * Client-side card index. The full device list is serialised into the server payload, so
 * filtering and sorting never hit the network and the same markup is crawlable without JS.
 */
/** `transcribed` is derived from BENCH_RUNS on the server rather than stored on `Device`,
 *  so there is still one source of truth for provenance. */
export type ExplorerDevice = Device & {
  transcribed?: boolean;
  vramGB: number | null;
  architecture: string | null;
  tdpW: number | null;
};

export function GpuExplorer({
  devices,
  labels,
}: {
  devices: ExplorerDevice[];
  labels: GpuExplorerLabels;
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<DeviceStatus | "all">("all");
  const [vram, setVram] = useState("all");
  const [arch, setArch] = useState("all");
  const [tdp, setTdp] = useState("all");
  const [sort, setSort] = useState<SortKey>("status");
  const [desc, setDesc] = useState(false);

  const vramOptions = useMemo(() => {
    const values = new Set<number>();
    for (const d of devices) if (d.vramGB !== null) values.add(d.vramGB);
    return [...values].sort((a, b) => a - b);
  }, [devices]);

  const archOptions = useMemo(() => {
    const values = new Set<string>();
    for (const d of devices) if (d.architecture) values.add(d.architecture);
    return [...values].sort();
  }, [devices]);

  const counts = useMemo(() => {
    const map = new Map<DeviceStatus, number>();
    for (const d of devices) map.set(d.status, (map.get(d.status) ?? 0) + 1);
    return map;
  }, [devices]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = devices.filter((d) => {
      if (status !== "all" && d.status !== status) return false;
      if (vram === "unknown" && d.vramGB !== null) return false;
      if (vram !== "all" && vram !== "unknown" && d.vramGB !== Number(vram)) return false;
      if (arch !== "all" && d.architecture !== arch) return false;
      if (tdp === "unknown" && d.tdpW !== null) return false;
      if (tdp === "le200" && !(d.tdpW !== null && d.tdpW <= 200)) return false;
      if (tdp === "mid" && !(d.tdpW !== null && d.tdpW > 200 && d.tdpW <= 300)) return false;
      if (tdp === "high" && !(d.tdpW !== null && d.tdpW > 300)) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.chip.toLowerCase().includes(q) ||
        d.pciId.toLowerCase().includes(q) ||
        d.notes.toLowerCase().includes(q) ||
        (d.architecture ?? "").toLowerCase().includes(q) ||
        String(d.vramGB ?? "").includes(q) ||
        String(d.tdpW ?? "").includes(q)
      );
    });

    const dir = desc ? -1 : 1;
    return [...filtered].sort((a, b) => {
      switch (sort) {
        case "name":
          return a.name.localeCompare(b.name) * dir;
        case "chip":
          return a.chip.localeCompare(b.chip) * dir;
        case "pciId":
          return a.pciId.localeCompare(b.pciId) * dir;
        case "gain":
          return ((a.gainMax ?? -1) - (b.gainMax ?? -1)) * dir;
        case "status":
        default:
          return (STATUS_ORDER[a.status] - STATUS_ORDER[b.status]) * dir || a.name.localeCompare(b.name);
      }
    });
  }, [devices, query, status, vram, arch, tdp, sort, desc]);

  const toggleSort = (key: SortKey) => {
    if (sort === key) {
      setDesc((v) => !v);
    } else {
      setSort(key);
      setDesc(key === "gain");
    }
  };

  const sortBtn = (key: SortKey, text: string) => (
    <button
      type="button"
      className="sort-btn"
      data-active={sort === key}
      onClick={() => toggleSort(key)}
    >
      {text}
      {sort === key ? <span className="arrow">{desc ? "▼" : "▲"}</span> : null}
    </button>
  );

  return (
    <>
      <div className="toolbar">
        <div className="search-field">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={labels.searchPlaceholder}
            aria-label={labels.searchLabel}
          />
        </div>
        <div className="chip-row" role="group" aria-label={labels.filterLabel}>
          <button
            type="button"
            className="chip"
            aria-pressed={status === "all"}
            onClick={() => setStatus("all")}
          >
            {labels.all}
            <span className="count">{devices.length}</span>
          </button>
          {(Object.keys(STATUS_ORDER) as DeviceStatus[])
            .filter((s) => (counts.get(s) ?? 0) > 0)
            .map((s) => (
              <button
                key={s}
                type="button"
                className="chip"
                aria-pressed={status === s}
                onClick={() => setStatus(s)}
              >
                {labels.status[s]}
                <span className="count">{counts.get(s)}</span>
              </button>
            ))}
        </div>
        <select aria-label={labels.filterVram} value={vram} onChange={(e) => setVram(e.target.value)}>
          <option value="all">{labels.vramAll}</option>
          {vramOptions.map((n) => (
            <option key={n} value={String(n)}>
              {n} GB
            </option>
          ))}
          <option value="unknown">{labels.vramUnknown}</option>
        </select>
        <select aria-label={labels.filterArch} value={arch} onChange={(e) => setArch(e.target.value)}>
          <option value="all">{labels.archAll}</option>
          {archOptions.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
        <select aria-label={labels.filterTdp} value={tdp} onChange={(e) => setTdp(e.target.value)}>
          <option value="all">{labels.tdpAll}</option>
          <option value="le200">{labels.tdpLe200}</option>
          <option value="mid">{labels.tdpMid}</option>
          <option value="high">{labels.tdpHigh}</option>
          <option value="unknown">{labels.tdpUnknown}</option>
        </select>
        <span className="result-count" aria-live="polite">
          {rows.length === 1
            ? labels.resultOne.replace("{count}", String(rows.length))
            : labels.resultMany.replace("{count}", String(rows.length))}
        </span>
      </div>

      {rows.length === 0 ? (
        <div className="empty-state">
          <strong>{labels.emptyTitle}</strong>
          {labels.emptyBody}
          <div style={{ marginTop: "0.9rem" }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setQuery("");
                setStatus("all");
                setVram("all");
                setArch("all");
                setTdp("all");
              }}
            >
              {labels.clear}
            </button>
          </div>
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">{sortBtn("name", labels.sortName)}</th>
                <th scope="col">{sortBtn("chip", labels.sortChip)}</th>
                <th scope="col">{sortBtn("pciId", labels.sortPci)}</th>
                <th scope="col">{labels.colVram}</th>
                <th scope="col">{labels.colArch}</th>
                <th scope="col">{labels.colTdp}</th>
                <th scope="col">{sortBtn("status", labels.sortStatus)}</th>
                <th scope="col" className="num">
                  {sortBtn("gain", labels.sortGain)}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((d) => (
                <tr key={d.slug}>
                  <td>
                    <Link href={`/gpus/${d.slug}`}>{d.name}</Link>
                  </td>
                  <td>
                    <span className="mono">{d.chip}</span>
                  </td>
                  <td>
                    <span className="mono">{d.pciId}</span>
                  </td>
                  <td>{d.vramGB === null ? labels.missing : `${d.vramGB} GB`}</td>
                  <td>{d.architecture ?? labels.missing}</td>
                  <td>{d.tdpW === null ? labels.missing : `${d.tdpW} W`}</td>
                  <td>
                    <span className={`badge ${d.status}`}>{labels.status[d.status]}</span>
                    {d.transcribed && (
                      <>
                        {" "}
                        <span className="badge source">{labels.transcribed}</span>
                      </>
                    )}
                  </td>
                  <td className="num">
                    {d.gainMin !== null ? (
                      <span className="gain-positive">
                        +{d.gainMin}
                        {d.gainMax !== null && d.gainMax !== d.gainMin ? `–${d.gainMax}` : ""}%
                      </span>
                    ) : (
                      <span className="gain-flat">{labels.noGain}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
