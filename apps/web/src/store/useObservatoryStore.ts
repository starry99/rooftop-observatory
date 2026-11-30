import { create } from "zustand";
import type {
  AvatarConfig,
  ChatMessage,
  EmoteKind,
  MeteorFrequency,
  PlayerState,
  SkyClarityLevel,
  TelescopeTarget,
} from "../types/observatory";

const PROFILE_ID_KEY = "starlight_profile_id";
const AVATAR_LOCAL_KEY = "starlight_avatar_config";

function getOrCreateProfileId(): string {
  const existing = localStorage.getItem(PROFILE_ID_KEY);
  if (existing) return existing;
  const created =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `st-${Math.random().toString(36).slice(2, 11)}`;
  localStorage.setItem(PROFILE_ID_KEY, created);
  return created;
}

function loadInitialAvatar(): AvatarConfig {
  try {
    const raw = localStorage.getItem(AVATAR_LOCAL_KEY);
    if (raw) return JSON.parse(raw) as AvatarConfig;
  } catch {
    // ignore invalid local storage
  }
  return {
    nickname: "별빛토끼",
    earStyle: "bunny",
    bodyColor: "#ffd6e8",
    scarfColor: "#a8d8ff",
    accessory: "star-pin",
  };
}

interface ObservatoryStore {
  profileId: string;
  selfId: string | null;
  connected: boolean;
  localAvatar: AvatarConfig;
  localPosition: { x: number; y: number; z: number; rotY: number; isMoving: boolean; isLying: boolean };
  players: Record<string, PlayerState>;
  chatMessages: ChatMessage[];
  activeBubbles: Record<string, { text: string; expiresAt: number }>;
  isChatFocused: boolean;
  nearTelescopeId: string | null;
  activeTelescopeId: string | null;
  telescopeTarget: TelescopeTarget;
  selectedSkyObject: {
    name: string;
    subtitle: string;
    description?: string;
    ra?: number;
    dec?: number;
    type: "star" | "planet" | "moon";
  } | null;
  activeModal: "none" | "avatar" | "guestbook";
  skyClarityLevel: SkyClarityLevel;
  meteorFrequency: MeteorFrequency;
  showConstellations: boolean;
  isSkyGazing: boolean;

  // Admin mode: time override for viewing all planets
  isAdmin: boolean;
  adminTimeOverride: Date | null; // null = use real-time

  setSelfId: (id: string | null) => void;
  setConnected: (connected: boolean) => void;
  setLocalAvatar: (avatar: AvatarConfig) => void;
  setLocalPosition: (pos: { x: number; y: number; z: number; rotY: number; isMoving: boolean; isLying: boolean }) => void;
  setIsLying: (lying: boolean) => void;
  setIsSkyGazing: (gazing: boolean) => void;
  setIsAdmin: (admin: boolean) => void;
  setAdminTimeOverride: (date: Date | null) => void;
  getEffectiveDate: () => Date;
  setPlayersSnapshot: (players: PlayerState[]) => void;
  upsertPlayer: (player: PlayerState) => void;
  updateRemoteMove: (id: string, x: number, y: number, z: number, rotY: number, isMoving: boolean, isLying?: boolean) => void;
  updateRemoteAvatar: (id: string, avatar: AvatarConfig) => void;
  updateRemoteEmote: (id: string, kind: EmoteKind, at: number) => void;
  updateRemoteTelescope: (id: string, active: boolean) => void;
  removePlayer: (id: string) => void;
  addChatMessage: (msg: ChatMessage) => void;
  setChatFocused: (focused: boolean) => void;
  setNearTelescopeId: (id: string | null) => void;
  setActiveTelescopeId: (id: string | null) => void;
  setTelescopeTarget: (target: TelescopeTarget) => void;
  setSelectedSkyObject: (obj: ObservatoryStore["selectedSkyObject"]) => void;
  setActiveModal: (modal: ObservatoryStore["activeModal"]) => void;
  setSkyClarityLevel: (level: SkyClarityLevel) => void;
  setMeteorFrequency: (freq: MeteorFrequency) => void;
  setShowConstellations: (show: boolean) => void;
}

export const useObservatoryStore = create<ObservatoryStore>((set, get) => ({
  profileId: getOrCreateProfileId(),
  selfId: null,
  connected: false,
  localAvatar: loadInitialAvatar(),
  localPosition: { x: 0, y: 0, z: 3.5, rotY: Math.PI, isMoving: false, isLying: false },
  players: {},
  chatMessages: [],
  activeBubbles: {},
  isChatFocused: false,
  nearTelescopeId: null,
  activeTelescopeId: null,
  telescopeTarget: {
    name: "Moon",
    type: "moon",
    updatedBy: "천문대",
    updatedAt: Date.now(),
  },
  selectedSkyObject: null,
  activeModal: "none",
  // Default slightly dimmer/fewer stars than full 6.5 mag sky
  skyClarityLevel: 3,
  meteorFrequency: 1,
  showConstellations: true,
  isSkyGazing: false,
  isAdmin: false,
  adminTimeOverride: null,

  setSelfId: (selfId) => set({ selfId }),
  setConnected: (connected) => set({ connected }),
  setLocalAvatar: (localAvatar) => {
    localStorage.setItem(AVATAR_LOCAL_KEY, JSON.stringify(localAvatar));
    set({ localAvatar });
  },
  setLocalPosition: (localPosition) => set({ localPosition }),
  setIsLying: (isLying) =>
    set((state) => ({
      localPosition: { ...state.localPosition, isLying, isMoving: isLying ? false : state.localPosition.isMoving },
    })),
  setIsSkyGazing: (isSkyGazing) => set({ isSkyGazing }),
  setIsAdmin: (isAdmin) => set({ isAdmin }),
  setAdminTimeOverride: (adminTimeOverride) => set({ adminTimeOverride }),
  getEffectiveDate: () => {
    const state = get();
    return state.isAdmin && state.adminTimeOverride ? state.adminTimeOverride : new Date();
  },
  setPlayersSnapshot: (list) =>
    set(() => {
      const map: Record<string, PlayerState> = {};
      for (const p of list) map[p.id] = p;
      return { players: map };
    }),
  upsertPlayer: (player) =>
    set((state) => ({
      players: { ...state.players, [player.id]: player },
    })),
  updateRemoteMove: (id, x, y, z, rotY, isMoving, isLying) =>
    set((state) => {
      const prev = state.players[id];
      if (!prev) return state;
      return {
        players: {
          ...state.players,
          [id]: { ...prev, x, y, z, rotY, isMoving, isLying: isLying ?? prev.isLying },
        },
      };
    }),
  updateRemoteAvatar: (id, avatar) =>
    set((state) => {
      const prev = state.players[id];
      if (!prev) return state;
      return {
        players: {
          ...state.players,
          [id]: { ...prev, avatar },
        },
      };
    }),
  updateRemoteEmote: (id, kind, at) =>
    set((state) => {
      const prev = state.players[id];
      if (!prev) return state;
      return {
        players: {
          ...state.players,
          [id]: { ...prev, lastEmote: { kind, at } },
        },
      };
    }),
  updateRemoteTelescope: (id, active) =>
    set((state) => {
      const prev = state.players[id];
      if (!prev) return state;
      return {
        players: {
          ...state.players,
          [id]: { ...prev, isUsingTelescope: active },
        },
      };
    }),
  removePlayer: (id) =>
    set((state) => {
      const next = { ...state.players };
      delete next[id];
      return { players: next };
    }),
  addChatMessage: (msg) =>
    set((state) => ({
      chatMessages: [...state.chatMessages.slice(-49), msg],
      activeBubbles: {
        ...state.activeBubbles,
        [msg.playerId]: { text: msg.text, expiresAt: Date.now() + 5500 },
      },
    })),
  setChatFocused: (isChatFocused) => set({ isChatFocused }),
  setNearTelescopeId: (nearTelescopeId) => set({ nearTelescopeId }),
  setActiveTelescopeId: (activeTelescopeId) => set({ activeTelescopeId }),
  setTelescopeTarget: (telescopeTarget) => set({ telescopeTarget }),
  setSelectedSkyObject: (selectedSkyObject) => set({ selectedSkyObject }),
  setActiveModal: (activeModal) => set({ activeModal }),
  setSkyClarityLevel: (skyClarityLevel) => set({ skyClarityLevel }),
  setMeteorFrequency: (meteorFrequency) => set({ meteorFrequency }),
  setShowConstellations: (showConstellations) => set({ showConstellations }),
}));
