import { useEffect, useState } from "react";
import { BookHeart, Send, Sparkles, Stars, Telescope, Users, X } from "lucide-react";
import { useObservatoryStore } from "../../store/useObservatoryStore";
import { METEOR_FREQUENCY_PRESETS, SKY_CLARITY_PRESETS } from "../../utils/astronomy";
import type {
  AccessoryStyle,
  AvatarConfig,
  EarStyle,
  EmoteKind,
  GuestbookNote,
  MeteorFrequency,
  SkyClarityLevel,
  VisibleTelescope,
} from "../../types/observatory";

interface HudOverlayProps {
  visibleTelescopes: VisibleTelescope[];
  onSendChat: (text: string) => void;
  onSendEmote: (kind: EmoteKind) => void;
  onSaveAvatar: (avatar: AvatarConfig) => void;
  onSelectTelescope: (tel: VisibleTelescope) => void;
}

const BODY_COLORS = ["#ffd6e8", "#dbeafe", "#e9d5ff", "#d1fae5", "#fef3c7", "#ffe4e6"];
const SCARF_COLORS = ["#a8d8ff", "#f9a8d4", "#fde047", "#c4b5fd", "#6ee7b7", "#fda4af"];
const EAR_OPTIONS: Array<{ id: EarStyle; label: string }> = [
  { id: "cat", label: "🐱 고양이" },
  { id: "bunny", label: "🐰 토끼" },
  { id: "bear", label: "🐻 곰돌이" },
  { id: "star", label: "⭐ 별안테나" },
];
const ACC_OPTIONS: Array<{ id: AccessoryStyle; label: string }> = [
  { id: "star-pin", label: "별핀" },
  { id: "glasses", label: "동글안경" },
  { id: "headphones", label: "헤드폰" },
  { id: "none", label: "없음" },
];

export function HudOverlay({
  visibleTelescopes,
  onSendChat,
  onSendEmote,
  onSaveAvatar,
  onSelectTelescope,
}: HudOverlayProps) {
  const [chatInput, setChatInput] = useState("");
  const [notes, setNotes] = useState<GuestbookNote[]>([]);
  const [noteInput, setNoteInput] = useState("");
  const [noteMood, setNoteMood] = useState("✨");

  const connected = useObservatoryStore((s) => s.connected);
  const players = useObservatoryStore((s) => s.players);
  const localAvatar = useObservatoryStore((s) => s.localAvatar);
  const profileId = useObservatoryStore((s) => s.profileId);
  const chatMessages = useObservatoryStore((s) => s.chatMessages);
  const activeTelescopeId = useObservatoryStore((s) => s.activeTelescopeId);
  const telescopeTarget = useObservatoryStore((s) => s.telescopeTarget);
  const selectedSkyObject = useObservatoryStore((s) => s.selectedSkyObject);
  const activeModal = useObservatoryStore((s) => s.activeModal);
  const skyClarityLevel = useObservatoryStore((s) => s.skyClarityLevel);
  const meteorFrequency = useObservatoryStore((s) => s.meteorFrequency);
  const showConstellations = useObservatoryStore((s) => s.showConstellations);
  const isLying = useObservatoryStore((s) => s.localPosition.isLying);

  const setChatFocused = useObservatoryStore((s) => s.setChatFocused);
  const setSelectedSkyObject = useObservatoryStore((s) => s.setSelectedSkyObject);
  const setActiveModal = useObservatoryStore((s) => s.setActiveModal);
  const setSkyClarityLevel = useObservatoryStore((s) => s.setSkyClarityLevel);
  const setMeteorFrequency = useObservatoryStore((s) => s.setMeteorFrequency);
  const setShowConstellations = useObservatoryStore((s) => s.setShowConstellations);
  const setIsLying = useObservatoryStore((s) => s.setIsLying);

  const [draftAvatar, setDraftAvatar] = useState<AvatarConfig>(localAvatar);

  useEffect(() => {
    if (activeModal === "avatar") setDraftAvatar(localAvatar);
    if (activeModal === "guestbook") {
      fetch("/api/guestbook")
        .then((r) => (r.ok ? r.json() : null))
        .then((data: { notes?: GuestbookNote[] } | null) => {
          if (data?.notes) setNotes(data.notes);
        })
        .catch(() => {});
    }
  }, [activeModal, localAvatar]);

  const totalOnline = Math.max(1, Object.keys(players).length + 1);
  const clarityPreset = SKY_CLARITY_PRESETS[skyClarityLevel];

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    onSendChat(chatInput);
    setChatInput("");
  };

  const handlePostGuestbook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteInput.trim()) return;
    try {
      const res = await fetch("/api/guestbook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profileId,
          nickname: localAvatar.nickname,
          starName: telescopeTarget.name,
          mood: noteMood,
          message: noteInput.trim(),
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { note: GuestbookNote };
        setNotes((prev) => [data.note, ...prev]);
        setNoteInput("");
      }
    } catch {
      // ignore if offline
    }
  };

  const matchingTelescopeForSelected = selectedSkyObject
    ? visibleTelescopes.find(
        (t) =>
          selectedSkyObject.type !== "star" &&
          selectedSkyObject.name.toLowerCase().includes(t.name.toLowerCase())
      )
    : undefined;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4">
      {/* Top HUD */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="pointer-events-auto flex items-center gap-3 px-4 py-2 rounded-2xl bg-slate-950/70 backdrop-blur-md border border-white/15 shadow-xl">
          <div className="text-lg">🔭</div>
          <div>
            <div className="text-sm font-bold text-pink-100">별마루 옥상 천문대</div>
            <div className="text-[11px] text-slate-300 flex items-center gap-2">
              <span className="inline-flex items-center gap-1">
                <span className={`w-2 h-2 rounded-full ${connected ? "bg-emerald-400" : "bg-amber-400"}`} />
                {connected ? "실시간 연결됨" : "솔로 관측 모드"}
              </span>
              <span>·</span>
              <span className="inline-flex items-center gap-1 text-sky-200">
                <Users className="w-3 h-3" /> {totalOnline}/100명
              </span>
            </div>
          </div>
        </div>

        {/* Light Pollution (Sky Clarity), Meteor Shower Frequency, & Today's Telescopes */}
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          <div className="flex flex-wrap items-center justify-end gap-2">
            {/* 5-step Light Pollution / Sky Clarity control */}
            <div className="flex items-center gap-2 px-3 py-2 rounded-2xl bg-slate-950/70 backdrop-blur-md border border-white/15 text-xs">
              <Stars className="w-3.5 h-3.5 text-sky-300" />
              <span className="text-slate-300">밤하늘 맑기</span>
              <div className="flex items-center gap-1">
                {([1, 2, 3, 4, 5] as SkyClarityLevel[]).map((lvl) => (
                  <button
                    key={lvl}
                    onClick={() => setSkyClarityLevel(lvl)}
                    title={`${SKY_CLARITY_PRESETS[lvl].label} (${SKY_CLARITY_PRESETS[lvl].shortDesc})`}
                    className={`w-6 h-6 rounded-lg font-bold text-[11px] transition cursor-pointer ${
                      skyClarityLevel === lvl
                        ? "bg-pink-500 text-white shadow"
                        : "bg-white/10 text-slate-300 hover:bg-white/20"
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-pink-200 font-medium hidden sm:inline">
                {clarityPreset.label} ({clarityPreset.shortDesc})
              </span>
            </div>

            {/* Constellation lines ON/OFF toggle */}
            <button
              onClick={() => setShowConstellations(!showConstellations)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-2xl backdrop-blur-md border text-xs font-medium transition cursor-pointer ${
                showConstellations
                  ? "bg-sky-500/25 border-sky-300/50 text-sky-100 shadow"
                  : "bg-slate-950/70 border-white/15 text-slate-300 hover:bg-white/10"
              }`}
              title="밤하늘 별자리 선 켜기/끄기"
            >
              <span>✨</span>
              <span>별자리선 {showConstellations ? "ON" : "OFF"}</span>
            </button>

            {/* Shooting star frequency control */}
            <div className="flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-slate-950/70 backdrop-blur-md border border-white/15 text-xs">
              <span className="text-slate-300 mr-0.5">🌠 별똥별</span>
              {([0, 1, 2, 3] as MeteorFrequency[]).map((freq) => (
                <button
                  key={freq}
                  onClick={() => setMeteorFrequency(freq)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-medium transition cursor-pointer ${
                    meteorFrequency === freq
                      ? "bg-indigo-500 text-white shadow"
                      : "bg-white/10 text-slate-300 hover:bg-white/20"
                  }`}
                >
                  {METEOR_FREQUENCY_PRESETS[freq].label}
                </button>
              ))}
            </div>
          </div>

          {/* Dedicated telescopes currently up in the sky */}
          <div className="flex flex-wrap items-center justify-end gap-1.5 px-3 py-1.5 rounded-2xl bg-slate-950/65 backdrop-blur-md border border-amber-300/20 text-[11px]">
            <Telescope className="w-3.5 h-3.5 text-amber-300" />
            <span className="text-amber-100 mr-1">
              지금 관측 가능 ({visibleTelescopes.length}대):
            </span>
            {visibleTelescopes.map((tel) => (
              <button
                key={tel.id}
                onClick={() => onSelectTelescope(tel)}
                className={`px-2 py-0.5 rounded-full border transition cursor-pointer ${
                  activeTelescopeId === tel.id
                    ? "bg-amber-400/25 border-amber-300 text-amber-100 font-semibold"
                    : "bg-white/5 border-white/15 text-slate-200 hover:bg-white/15"
                }`}
              >
                {tel.type === "moon" ? "🌙" : tel.type === "planet" ? "🪐" : "⭐"} {tel.koName}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Selected Sky Object Info Popup */}
      {selectedSkyObject && (
        <div className="pointer-events-auto self-center px-4 py-3 rounded-2xl bg-slate-950/85 backdrop-blur-md border border-sky-300/35 shadow-2xl flex items-start gap-4 max-w-md">
          <div className="flex-1">
            <div className="text-sm font-bold text-sky-100">✨ {selectedSkyObject.name}</div>
            <div className="text-[11px] text-sky-300/90 mt-0.5">{selectedSkyObject.subtitle}</div>
            {selectedSkyObject.description && (
              <div className="text-xs text-slate-200 mt-1.5 leading-relaxed">
                {selectedSkyObject.description}
              </div>
            )}
          </div>
          {matchingTelescopeForSelected && (
            <button
              onClick={() => {
                onSelectTelescope(matchingTelescopeForSelected);
                setSelectedSkyObject(null);
              }}
              className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-pink-500 to-indigo-500 hover:opacity-90 text-xs font-semibold text-white cursor-pointer"
            >
              {matchingTelescopeForSelected.koName} 망원경 보기
            </button>
          )}
          <button
            onClick={() => setSelectedSkyObject(null)}
            className="text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Bottom HUD: Chat & Actions */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        {/* Chat Panel */}
        <div className="pointer-events-auto w-full sm:w-88 rounded-2xl bg-slate-950/70 backdrop-blur-md border border-white/15 p-3 shadow-xl">
          <div className="h-32 overflow-y-auto space-y-1.5 pr-1 text-xs mb-2">
            {chatMessages.length === 0 ? (
              <div className="text-slate-400 py-8 text-center">
                옥상 망원경 앞으로 걸어가 [F]를 누르면 달과 행성을 볼 수 있어요 ✨
              </div>
            ) : (
              chatMessages.map((m) => (
                <div key={m.id} className="leading-relaxed">
                  <span className="font-semibold text-pink-300 mr-1.5">{m.nickname}:</span>
                  <span className="text-slate-100">{m.text}</span>
                </div>
              ))
            )}
          </div>

          {/* Quick Emotes */}
          <div className="flex items-center gap-1.5 mb-2">
            {(
              [
                ["heart", "💖"],
                ["star", "⭐"],
                ["wave", "👋"],
                ["sparkles", "✨"],
              ] as Array<[EmoteKind, string]>
            ).map(([kind, emoji]) => (
              <button
                key={kind}
                onClick={() => onSendEmote(kind)}
                className="px-2 py-1 rounded-xl bg-white/10 hover:bg-white/20 text-xs transition cursor-pointer"
              >
                {emoji}
              </button>
            ))}
          </div>

          <form onSubmit={handleChatSubmit} className="flex gap-1.5">
            <input
              type="text"
              value={chatInput}
              maxLength={120}
              onFocus={() => setChatFocused(true)}
              onBlur={() => setChatFocused(false)}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="친구들과 밤하늘 이야기하기..."
              className="flex-1 px-3 py-1.5 rounded-xl bg-white/10 border border-white/10 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-pink-400"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-xl bg-pink-500 hover:bg-pink-400 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>

        {/* Right Controls & Modals Triggers */}
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          <div className="flex flex-wrap justify-end gap-2">
            <button
              onClick={() => setIsLying(!isLying)}
              className={`px-3.5 py-2 rounded-2xl text-white text-xs font-semibold shadow-lg flex items-center gap-1.5 cursor-pointer transition ${
                isLying
                  ? "bg-amber-500 hover:bg-amber-400"
                  : "bg-slate-800/90 hover:bg-slate-700 border border-white/15"
              }`}
            >
              {isLying ? "🧍 일어나기 (X)" : "🛏️ 누워서 별 보기 (X)"}
            </button>
            <button
              onClick={() => setActiveModal("avatar")}
              className="px-3.5 py-2 rounded-2xl bg-pink-500/85 hover:bg-pink-400 text-white text-xs font-semibold shadow-lg flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" /> 캐릭터 꾸미기
            </button>
            <button
              onClick={() => setActiveModal("guestbook")}
              className="px-3.5 py-2 rounded-2xl bg-indigo-500/85 hover:bg-indigo-400 text-white text-xs font-semibold shadow-lg flex items-center gap-1.5 cursor-pointer"
            >
              <BookHeart className="w-3.5 h-3.5" /> 별빛 방명록
            </button>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-slate-950/65 border border-white/10 text-[11px] text-slate-300">
            WASD 이동 · Q/E·드래그 하늘/시점 · 휠 줌 · X 눕기 · Space 점프 · F 망원경
          </div>
        </div>
      </div>

      {/* Avatar Customizer Modal */}
      {activeModal === "avatar" && (
        <div className="pointer-events-auto fixed inset-0 z-30 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-slate-900 border border-pink-300/30 p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-pink-200">✨ 내 천문대 캐릭터 꾸미기</h2>
              <button onClick={() => setActiveModal("none")} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="text-xs text-slate-300 block mb-1">닉네임</label>
              <input
                type="text"
                maxLength={14}
                value={draftAvatar.nickname}
                onChange={(e) => setDraftAvatar({ ...draftAvatar, nickname: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-white/10 text-sm text-white"
              />
            </div>

            <div>
              <label className="text-xs text-slate-300 block mb-1.5">후드 귀 스타일</label>
              <div className="grid grid-cols-4 gap-1.5">
                {EAR_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => setDraftAvatar({ ...draftAvatar, earStyle: opt.id })}
                    className={`py-2 rounded-xl text-xs font-medium border cursor-pointer ${
                      draftAvatar.earStyle === opt.id
                        ? "bg-pink-500/30 border-pink-400 text-pink-100"
                        : "bg-slate-800 border-white/10 text-slate-300"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-300 block mb-1.5">후드 색상</label>
                <div className="flex flex-wrap gap-1.5">
                  {BODY_COLORS.map((col) => (
                    <button
                      key={col}
                      onClick={() => setDraftAvatar({ ...draftAvatar, bodyColor: col })}
                      style={{ backgroundColor: col }}
                      className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                        draftAvatar.bodyColor === col ? "border-white scale-110" : "border-transparent"
                      }`}
                    />
                  ))}
                </div>
              </div>
              <div>
                <label className="text-xs text-slate-300 block mb-1.5">목도리 색상</label>
                <div className="flex flex-wrap gap-1.5">
                  {SCARF_COLORS.map((col) => (
                    <button
                      key={col}
                      onClick={() => setDraftAvatar({ ...draftAvatar, scarfColor: col })}
                      style={{ backgroundColor: col }}
                      className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                        draftAvatar.scarfColor === col ? "border-white scale-110" : "border-transparent"
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="text-xs text-slate-300 block mb-1.5">액세서리</label>
              <div className="grid grid-cols-4 gap-1.5">
                {ACC_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => setDraftAvatar({ ...draftAvatar, accessory: opt.id })}
                    className={`py-2 rounded-xl text-xs font-medium border cursor-pointer ${
                      draftAvatar.accessory === opt.id
                        ? "bg-indigo-500/35 border-indigo-400 text-indigo-100"
                        : "bg-slate-800 border-white/10 text-slate-300"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={() => {
                onSaveAvatar(draftAvatar);
                setActiveModal("none");
              }}
              className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-pink-500 to-indigo-500 hover:opacity-95 text-sm font-bold text-white cursor-pointer"
            >
              저장하고 옥상에 적용하기
            </button>
          </div>
        </div>
      )}

      {/* Guestbook Modal */}
      {activeModal === "guestbook" && (
        <div className="pointer-events-auto fixed inset-0 z-30 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-3xl bg-slate-900 border border-indigo-300/30 p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-indigo-200">💌 별빛 방명록 (Cloudflare D1)</h2>
              <button onClick={() => setActiveModal("none")} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handlePostGuestbook} className="space-y-2">
              <div className="flex gap-1.5">
                {["✨", "🌙", "🔭", "💫"].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setNoteMood(m)}
                    className={`px-2.5 py-1 rounded-xl text-sm border cursor-pointer ${
                      noteMood === m
                        ? "bg-pink-500/30 border-pink-400"
                        : "bg-slate-800 border-white/10"
                    }`}
                  >
                    {m}
                  </button>
                ))}
                <span className="text-xs text-slate-400 self-center ml-2">
                  현재 관측 천체: <strong className="text-amber-200">{telescopeTarget.name}</strong>
                </span>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={200}
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="오늘 밤하늘을 본 소감을 남겨보세요!"
                  className="flex-1 px-3 py-2 rounded-xl bg-slate-800 border border-white/10 text-xs text-white"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-xs font-bold text-white cursor-pointer"
                >
                  남기기
                </button>
              </div>
            </form>

            <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
              {notes.length === 0 ? (
                <div className="text-xs text-slate-400 text-center py-6">
                  아직 방명록이 없어요. 첫 번째 별빛 메모를 남겨보세요!
                </div>
              ) : (
                notes.map((n) => (
                  <div key={n.id} className="p-3 rounded-2xl bg-slate-800/80 border border-white/10 text-xs space-y-1">
                    <div className="flex items-center justify-between text-slate-300">
                      <span className="font-semibold text-pink-200">
                        {n.mood} {n.nickname}
                      </span>
                      {n.star_name && (
                        <span className="px-2 py-0.5 rounded-full bg-indigo-950 text-sky-200 text-[10px]">
                          ★ {n.star_name}
                        </span>
                      )}
                    </div>
                    <p className="text-slate-100">{n.message}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
