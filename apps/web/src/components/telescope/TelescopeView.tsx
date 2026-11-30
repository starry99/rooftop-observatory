import { useEffect, useMemo, useState } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import * as Astronomy from "astronomy-engine";
import { PlanetTelescopeCanvas } from "./PlanetTelescopeCanvas";
import { getPlanetTelescopeState } from "../../utils/astronomy";
import { useObservatoryStore } from "../../store/useObservatoryStore";
import type { VisibleTelescope } from "../../types/observatory";

interface DialAMoonData {
  imageUrl: string;
  phase?: number;
  age?: number;
  distance?: number;
  time?: string;
}

function formatUtcTimestamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(
    date.getUTCDate()
  )}T${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`;
}

export function TelescopeView({
  telescope,
  onClose,
}: {
  telescope: VisibleTelescope;
  onClose: () => void;
}) {
  const [magnification, setMagnification] = useState(50);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  const [moonUrl, setMoonUrl] = useState<string | null>(null);
  const [moonMeta, setMoonMeta] = useState<{
    phase?: number;
    age?: number;
    distance?: number;
  } | null>(null);
  const [loading, setLoading] = useState(telescope.id === "moon");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isAdmin = useObservatoryStore((s) => s.isAdmin);
  const adminTimeOverride = useObservatoryStore((s) => s.adminTimeOverride);
  const effectiveTimeMs = isAdmin && adminTimeOverride ? adminTimeOverride.getTime() : null;

  const icon =
    telescope.type === "moon" ? "🌙" : telescope.type === "planet" ? "🪐" : "⭐";

  const planetDistAU = useMemo(() => {
    if (telescope.id === "moon") return null;
    const obsDate = effectiveTimeMs !== null ? new Date(effectiveTimeMs) : new Date();
    const st = getPlanetTelescopeState(telescope.id, obsDate);
    return st ? st.distAU : null;
  }, [telescope.id, effectiveTimeMs]);

  useEffect(() => {
    let cancelled = false;
    setErrorMsg(null);
    setMoonUrl(null);
    setMoonMeta(null);
    setPan({ x: 0, y: 0 });
    setMagnification(telescope.id === "moon" ? 50 : 100);

    if (telescope.id !== "moon") {
      setLoading(false);
      return;
    }

    setLoading(true);
    const now = effectiveTimeMs !== null ? new Date(effectiveTimeMs) : new Date();
    const utcStr = formatUtcTimestamp(now);
    const illum = Astronomy.Illumination(Astronomy.Body.Moon, now);
    const localPhasePct = Math.round(illum.phase_fraction * 100);

    fetch(`/api/dialamoon?at=${encodeURIComponent(utcStr)}`)
      .then((res) => {
        if (!res.ok) throw new Error("Proxy error");
        return res.json() as Promise<DialAMoonData>;
      })
      .then((data) => {
        if (cancelled) return;
        if (data.imageUrl) {
          setMoonUrl(data.imageUrl);
          setMoonMeta({
            phase: data.phase ?? localPhasePct,
            age: data.age,
            distance: data.distance,
          });
          setLoading(false);
        } else {
          throw new Error("No image URL");
        }
      })
      .catch(() => {
        if (cancelled) return;
        setMoonMeta({ phase: localPhasePct });
        setErrorMsg("NASA Dial-a-Moon 서버에 연결할 수 없어요.");
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [telescope.id, effectiveTimeMs]);

  const adjustZoom = (deltaMag: number) => {
    setMagnification((prev) => Math.max(25, Math.min(250, prev + deltaMag)));
  };

  // Map 25x..250x magnification to 0.78x..4.2x CSS scale for Moon 2D photo
  const moonScale = 0.78 + ((magnification - 25) / 225) * 3.42;

  const caption =
    telescope.id === "moon"
      ? "NASA SVS Dial-a-Moon · 실시간 달 관측 사진"
      : `${telescope.koName} · 실시간 천체력 기반 광학 시뮬레이션 (주연감광 · 대기 요동 · 색수차)`;

  return (
    <div
      className={`fixed inset-0 z-40 bg-black flex items-center justify-center select-none overflow-hidden ${
        dragging ? "cursor-grabbing" : "cursor-grab"
      }`}
      onWheel={(e) => {
        adjustZoom(e.deltaY < 0 ? 15 : -15);
      }}
      onMouseDown={(e) => {
        if (e.button !== 0) return;
        setDragging(true);
        setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
      }}
      onMouseMove={(e) => {
        if (!dragging) return;
        const limit = telescope.id === "moon" ? 240 * moonScale : 400;
        const nx = Math.max(-limit, Math.min(limit, e.clientX - dragStart.x));
        const ny = Math.max(-limit, Math.min(limit, e.clientY - dragStart.y));
        setPan({ x: nx, y: ny });
      }}
      onMouseUp={() => setDragging(false)}
      onMouseLeave={() => setDragging(false)}
    >
      {telescope.id === "moon" ? (
        /* Circular 2D Eyepiece Viewport for NASA Dial-a-Moon */
        <div className="relative w-[min(78vw,78vh)] h-[min(78vw,78vh)] rounded-full overflow-hidden bg-black border-4 border-zinc-900 shadow-[0_0_120px_rgba(0,0,0,1)] flex items-center justify-center">
          {loading && (
            <div className="flex flex-col items-center gap-3 text-slate-300">
              <div className="w-8 h-8 rounded-full border-2 border-amber-300/30 border-t-amber-300 animate-spin" />
              <span className="text-xs">NASA 실시간 달 사진 불러오는 중...</span>
            </div>
          )}

          {!loading && errorMsg && (
            <div className="text-center px-6 text-slate-300 text-xs space-y-1">
              <div className="text-3xl mb-2">🌙</div>
              <div className="font-semibold text-amber-200">{telescope.koName}</div>
              <div className="text-slate-400">{errorMsg}</div>
            </div>
          )}

          {!loading && moonUrl && (
            <img
              src={moonUrl}
              alt={telescope.koName}
              draggable={false}
              className="max-w-none w-[82%] h-[82%] object-contain transition-transform duration-100 ease-out mix-blend-lighten"
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${moonScale})`,
                maskImage:
                  "radial-gradient(circle at center, black 62%, transparent 98%)",
                WebkitMaskImage:
                  "radial-gradient(circle at center, black 62%, transparent 98%)",
              }}
            />
          )}

          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                "radial-gradient(circle at center, transparent 60%, rgba(0,0,0,0.45) 84%, rgba(0,0,0,0.98) 100%)",
            }}
          />
          <div className="absolute inset-0 pointer-events-none flex items-center justify-center opacity-15">
            <div className="w-6 h-px bg-amber-200" />
            <div className="h-6 w-px bg-amber-200 absolute" />
          </div>
        </div>
      ) : (
        /* Physically-accurate 3D + Optical Post-Processed Eyepiece for Planets */
        <PlanetTelescopeCanvas
          telescope={telescope}
          magnification={magnification}
          pan={pan}
        />
      )}

      {/* Top info bar */}
      <div className="absolute top-6 left-1/2 -translate-x-1/2 z-20 flex items-center gap-4 px-5 py-2.5 rounded-full bg-zinc-950/90 border border-amber-300/35 shadow-2xl">
        <span className="text-2xl">{icon}</span>
        <div>
          <div className="text-sm font-bold text-amber-100">
            {telescope.koName} ({telescope.name})
          </div>
          <div className="text-[11px] text-slate-300">
            고도 {telescope.altitude.toFixed(1)}° · 방위각 {telescope.azimuth.toFixed(1)}°
            {moonMeta?.phase !== undefined && ` · 월령 위상 ${moonMeta.phase.toFixed(0)}%`}
            {moonMeta?.age !== undefined && ` · 월령 ${moonMeta.age.toFixed(1)}일`}
            {moonMeta?.distance !== undefined &&
              ` · 거리 ${Math.round(moonMeta.distance).toLocaleString()}km`}
            {planetDistAU !== null && ` · 거리 ${planetDistAU.toFixed(3)} AU`}
          </div>
        </div>
        <button
          onClick={onClose}
          className="ml-2 px-4 py-1.5 rounded-full bg-pink-500/85 hover:bg-pink-400 text-white text-xs font-semibold cursor-pointer"
        >
          나가기 (Esc)
        </button>
      </div>

      {/* Attribution / Hint */}
      <div className="absolute bottom-20 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-full bg-zinc-950/80 border border-white/10 text-[11px] text-slate-300 whitespace-nowrap">
        {caption}
      </div>

      {/* Bottom Eyepiece Magnification Controls (Wheel + Buttons) */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center justify-center gap-2 px-4 py-2 rounded-2xl bg-zinc-950/90 border border-white/15 shadow-2xl">
        <span className="text-xs text-slate-300 mr-1">🔭 접안렌즈 배율</span>
        <button
          onClick={() => adjustZoom(-20)}
          className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          title="축소"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <span className="w-12 text-center font-mono text-xs font-bold text-amber-200">
          {magnification}x
        </span>
        <button
          onClick={() => adjustZoom(20)}
          className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          title="확대"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>

        <div className="h-4 w-px bg-white/15 mx-1" />

        {[25, 60, 120, 220].map((preset) => (
          <button
            key={preset}
            onClick={() => setMagnification(preset)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
              Math.abs(magnification - preset) <= 10
                ? "bg-amber-400/30 border border-amber-300/60 text-amber-100"
                : "bg-white/5 border border-white/10 text-slate-300 hover:bg-white/15"
            }`}
          >
            {preset}x
          </button>
        ))}

        {(pan.x !== 0 || pan.y !== 0) && (
          <button
            onClick={() => setPan({ x: 0, y: 0 })}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 cursor-pointer"
            title="시야 중앙으로"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        )}

        <span className="text-[10px] text-slate-400 ml-1 hidden sm:inline">
          (마우스 휠로도 조절 가능)
        </span>
      </div>
    </div>
  );
}
