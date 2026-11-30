import { useState } from "react";
import { ChevronDown, ChevronUp, Clock, RotateCcw, Shield, Sparkles } from "lucide-react";
import { useObservatoryStore } from "../../store/useObservatoryStore";
import { findMostPlanetsTime, findPlanetBestViewingTime } from "../../utils/astronomy";

const PLANET_JUMP_BUTTONS = [
  { id: "mercury", label: "수성" },
  { id: "venus", label: "금성" },
  { id: "mars", label: "화성" },
  { id: "jupiter", label: "목성" },
  { id: "saturn", label: "토성" },
  { id: "uranus", label: "천왕성" },
  { id: "neptune", label: "해왕성" },
];

function toDatetimeLocalValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export function AdminTimePanel() {
  const [collapsed, setCollapsed] = useState(false);

  const isAdmin = useObservatoryStore((s) => s.isAdmin);
  const adminTimeOverride = useObservatoryStore((s) => s.adminTimeOverride);
  const setAdminTimeOverride = useObservatoryStore((s) => s.setAdminTimeOverride);
  const setIsAdmin = useObservatoryStore((s) => s.setIsAdmin);

  if (!isAdmin) return null;

  const effectiveDate = adminTimeOverride ?? new Date();
  const isOverridden = adminTimeOverride !== null;

  const shiftHours = (hours: number) => {
    const base = adminTimeOverride ?? new Date();
    setAdminTimeOverride(new Date(base.getTime() + hours * 3600_000));
  };

  const shiftDays = (days: number) => {
    const base = adminTimeOverride ?? new Date();
    setAdminTimeOverride(new Date(base.getTime() + days * 86400_000));
  };

  return (
    <div className="pointer-events-auto fixed left-4 top-20 z-20 w-72 rounded-2xl bg-slate-950/88 backdrop-blur-md border border-amber-400/40 shadow-2xl text-xs text-slate-100 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 bg-amber-500/15 border-b border-amber-400/25">
        <div className="flex items-center gap-1.5 font-bold text-amber-200">
          <Shield className="w-3.5 h-3.5 text-amber-300" />
          <span>관리자 시간 제어</span>
          {isOverridden && (
            <span className="px-1.5 py-0.5 rounded-full bg-amber-400/25 text-[10px] text-amber-100">
              고정됨
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setCollapsed((v) => !v)}
            className="p-1 rounded-lg hover:bg-white/10 text-amber-200 cursor-pointer"
            title={collapsed ? "펼치기" : "접기"}
          >
            {collapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="p-3 space-y-3">
          {/* Current effective time */}
          <div className="flex items-center justify-between text-[11px] bg-white/5 rounded-xl px-2.5 py-1.5 border border-white/10">
            <span className="flex items-center gap-1 text-slate-300">
              <Clock className="w-3 h-3 text-amber-300" />
              {isOverridden ? "적용 시간" : "실시간"}
            </span>
            <span className="font-mono text-amber-100 font-semibold">
              {effectiveDate.toLocaleString("ko-KR", {
                month: "2-digit",
                day: "2-digit",
                hour: "2-digit",
                minute: "2-digit",
                hour12: false,
              })}
            </span>
          </div>

          {/* Datetime picker */}
          <div>
            <label className="text-[11px] text-slate-400 block mb-1">날짜 / 시각 직접 지정</label>
            <input
              type="datetime-local"
              value={toDatetimeLocalValue(effectiveDate)}
              onChange={(e) => {
                if (!e.target.value) return;
                const parsed = new Date(e.target.value);
                if (!Number.isNaN(parsed.getTime())) {
                  setAdminTimeOverride(parsed);
                }
              }}
              className="w-full px-2.5 py-1.5 rounded-xl bg-slate-900 border border-white/15 text-xs text-white focus:outline-none focus:border-amber-400"
            />
          </div>

          {/* Quick time shifts */}
          <div className="grid grid-cols-4 gap-1">
            {[
              { label: "-6h", fn: () => shiftHours(-6) },
              { label: "-1h", fn: () => shiftHours(-1) },
              { label: "+1h", fn: () => shiftHours(1) },
              { label: "+6h", fn: () => shiftHours(6) },
              { label: "-1일", fn: () => shiftDays(-1) },
              { label: "+1일", fn: () => shiftDays(1) },
              { label: "+1달", fn: () => shiftDays(30) },
              { label: "+3달", fn: () => shiftDays(90) },
            ].map((btn) => (
              <button
                key={btn.label}
                onClick={btn.fn}
                className="py-1 rounded-lg bg-white/8 hover:bg-amber-500/25 border border-white/10 text-[11px] font-medium transition cursor-pointer"
              >
                {btn.label}
              </button>
            ))}
          </div>

          {/* Jump to planet's highest-altitude time */}
          <div>
            <div className="text-[11px] text-slate-400 mb-1.5">행성 관측 최적 시간으로 이동</div>
            <div className="flex flex-wrap gap-1">
              {PLANET_JUMP_BUTTONS.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setAdminTimeOverride(findPlanetBestViewingTime(p.id, effectiveDate))}
                  className="px-2 py-1 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/40 border border-indigo-400/30 text-[11px] text-indigo-100 transition cursor-pointer"
                >
                  🪐 {p.label}
                </button>
              ))}
            </div>
            <button
              onClick={() => setAdminTimeOverride(findMostPlanetsTime(effectiveDate))}
              className="mt-1.5 w-full py-1.5 rounded-xl bg-gradient-to-r from-amber-500/25 to-pink-500/25 hover:from-amber-500/40 hover:to-pink-500/40 border border-amber-300/35 text-[11px] font-semibold text-amber-100 flex items-center justify-center gap-1 cursor-pointer"
            >
              <Sparkles className="w-3 h-3" /> 가장 많은 행성 뜨는 시간 찾기
            </button>
          </div>

          {/* Reset & Exit admin */}
          <div className="flex items-center gap-1.5 pt-1 border-t border-white/10">
            <button
              onClick={() => setAdminTimeOverride(null)}
              disabled={!isOverridden}
              className="flex-1 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-40 text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer disabled:cursor-not-allowed"
            >
              <RotateCcw className="w-3 h-3" /> 현재 시간 복귀
            </button>
            <button
              onClick={() => {
                setAdminTimeOverride(null);
                setIsAdmin(false);
                try {
                  sessionStorage.removeItem("starlight_admin");
                } catch {
                  // ignore
                }
              }}
              className="px-2.5 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/30 text-[11px] text-rose-200 cursor-pointer"
              title="관리자 모드 종료"
            >
              종료
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
