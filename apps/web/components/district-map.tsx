"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { cn } from "@ysb/ui";

export type MapDistrict = {
  id: string;
  name: string;
  nameBn: string;
  division: string;
  d: string;
  lat: number;
  founders: number;
  startups: number;
  clubs: number;
};

const TIERS = ["#dbe5e0", "#9fd2bd", "#3fa684", "#00573f"]; // none → most
const SUN = "#e4313f";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/**
 * Interactive dot map of the 64 districts. Shading comes from live counts; nothing is estimated.
 * Pointer users hover or tap a district; everyone can pick a district from the list in the panel.
 */
export function DistrictMap({ districts, width, height, dotRadius, pitch, extremes, lang = "en" }: { districts: MapDistrict[]; width: number; height: number; dotRadius: number; pitch: number; extremes: { tetulia: readonly [number, number]; teknaf: readonly [number, number] }; lang?: "en" | "bn" }) {
  const [hover, setHover] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const activeId = hover ?? pinned;
  const active = districts.find((d) => d.id === activeId) ?? null;

  const { max, reached } = useMemo(() => {
    const totals = districts.map((d) => d.founders + d.startups + d.clubs);
    return { max: Math.max(0, ...totals), reached: totals.filter((t) => t > 0).length };
  }, [districts]);
  const tier = (d: MapDistrict) => {
    const t = d.founders + d.startups + d.clubs;
    if (!t || !max) return 0;
    const r = t / max;
    return r > 0.66 ? 3 : r > 0.33 ? 2 : 1;
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setPinned(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const sorted = useMemo(() => [...districts].sort((a, b) => a.name.localeCompare(b.name)), [districts]);
  const name = (d: MapDistrict) => (lang === "bn" ? d.nameBn : d.name);

  return (
    <figure className="relative mx-auto w-full max-w-[480px] pb-6" aria-labelledby="district-map-caption">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full touch-manipulation select-none" role="img" aria-label={`Map of Bangladesh's 64 districts. Founders, startups or campus clubs are listed in ${reached} of them.`} onPointerLeave={() => setHover(null)}>
        {districts.map((d) => {
          const isActive = d.id === activeId;
          return (
            <g key={d.id} className="map-dot" style={{ animationDelay: `${Math.round((26.4 - d.lat) * 130)}ms` }}>
              <path d={d.d} stroke={isActive ? SUN : TIERS[tier(d)]} strokeWidth={dotRadius * 2} strokeLinecap="round" fill="none" className="transition-[stroke] duration-150" />
              <path
                d={d.d}
                stroke="transparent"
                strokeWidth={pitch * 1.2}
                strokeLinecap="round"
                fill="none"
                pointerEvents="stroke"
                className="cursor-pointer"
                onPointerEnter={(e) => e.pointerType === "mouse" && setHover(d.id)}
                onClick={() => setPinned((p) => (p === d.id ? null : d.id))}
              />
            </g>
          );
        })}
        <g className="pointer-events-none fill-ink-500 font-display text-[12px]" style={{ fontStretch: "100%" }} aria-hidden>
          <circle cx={extremes.tetulia[0]} cy={extremes.tetulia[1]} r="2.2" className="fill-ink-700" />
          <text x={extremes.tetulia[0] + 9} y={extremes.tetulia[1] - 6}>
            {lang === "bn" ? "তেঁতুলিয়া" : "Tetulia"}
          </text>
          <circle cx={extremes.teknaf[0]} cy={extremes.teknaf[1]} r="2.2" className="fill-ink-700" />
          <text x={extremes.teknaf[0] - 9} y={extremes.teknaf[1] + 18} textAnchor="end">
            {lang === "bn" ? "টেকনাফ" : "Teknaf"}
          </text>
        </g>
      </svg>

      {/* Legend sits in the empty north-east corner (Meghalaya) */}
      <div className="pointer-events-none absolute top-[2%] right-0 text-right text-meta text-ink-500" aria-hidden>
        <p>Listings per district</p>
        <p className="mt-1.5 flex items-center justify-end gap-1">
          <span>none</span>
          {TIERS.map((c) => (
            <span key={c} className="size-2.5 rounded-full" style={{ background: c }} />
          ))}
          <span>most</span>
        </p>
      </div>

      {/* Readout sits in the Bay of Bengal, below the coast and left of the Teknaf peninsula */}
      <figcaption id="district-map-caption" className="absolute bottom-0 left-0 w-[80%] rounded-[var(--radius-card)] border border-ink-200 bg-white/95 px-4 py-3 shadow-[var(--shadow-lift)] backdrop-blur-sm" aria-live="polite">
        {active ? (
          <>
            <p className="flex flex-wrap items-baseline gap-x-2">
              <span className="title-sm">{name(active)}</span>
              {lang !== "bn" && (
                <span lang="bn" className="text-small text-ink-500">
                  {active.nameBn}
                </span>
              )}
              <span className="ml-auto text-meta text-ink-500">{active.division} Division</span>
            </p>
            {active.founders + active.startups + active.clubs > 0 ? (
              <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-small">
                <DistrictRow n={active.founders} label={plural(active.founders, "founder")} href={`/founders?district=${active.id}`} />
                <DistrictRow n={active.startups} label={plural(active.startups, "startup")} href={`/startups?district=${active.id}`} />
                <DistrictRow n={active.clubs} label={plural(active.clubs, "club")} href={`/campus?district=${active.id}&clubStatus=active`} />
              </ul>
            ) : (
              <p className="mt-1.5 text-small text-ink-600">
                Nothing listed here yet.{" "}
                <Link href="/register" className="font-medium text-brand-700 link-underline">
                  Be the first
                </Link>
              </p>
            )}
            {pinned && (
              <button type="button" onClick={() => setPinned(null)} className="absolute -top-2.5 -right-2.5 flex size-6 items-center justify-center rounded-full border border-ink-200 bg-white text-ink-500 shadow-sm hover:text-ink-900" aria-label="Clear selection">
                ×
              </button>
            )}
          </>
        ) : (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <p className="title-sm min-w-0 flex-1">
              {reached > 0 ? (
                <>
                  Listings in <span className="numeral">{reached}</span> of 64 districts
                </>
              ) : (
                "64 districts, one network"
              )}
            </p>
            <label htmlFor="district-pick" className="sr-only">
              Choose a district
            </label>
            <select id="district-pick" className="h-9 w-full rounded-lg border border-ink-300 bg-white px-2 text-small text-ink-900 focus:border-brand-600 focus:outline-none sm:w-auto" value="" onChange={(e) => setPinned(e.target.value || null)}>
              <option value="">Find your district</option>
              {sorted.map((d) => (
                <option key={d.id} value={d.id}>
                  {name(d)}
                </option>
              ))}
            </select>
          </div>
        )}
      </figcaption>
    </figure>
  );
}

function DistrictRow({ n, label, href }: { n: number; label: string; href: string }) {
  return (
    <li className={cn(!n && "text-ink-400")}>
      {n > 0 ? (
        <Link href={href} className="text-ink-900 link-underline hover:text-brand-800">
          {label}
        </Link>
      ) : (
        <span>{label}</span>
      )}
    </li>
  );
}
