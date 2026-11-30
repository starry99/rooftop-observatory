export type EarStyle = "cat" | "bunny" | "bear" | "star";
export type AccessoryStyle = "star-pin" | "glasses" | "headphones" | "none";
export type EmoteKind = "heart" | "star" | "wave" | "sparkles";

export interface AvatarConfig {
  nickname: string;
  earStyle: EarStyle;
  bodyColor: string;
  scarfColor: string;
  accessory: AccessoryStyle;
}

export interface PlayerState {
  id: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  isMoving: boolean;
  isLying?: boolean;
  isUsingTelescope: boolean;
  avatar: AvatarConfig;
  lastEmote?: { kind: EmoteKind; at: number };
}

export interface ChatMessage {
  id: string;
  playerId: string;
  nickname: string;
  text: string;
  createdAt: number;
}

export interface TelescopeTarget {
  name: string;
  type: "star" | "planet" | "moon";
  ra?: number;
  dec?: number;
  updatedBy: string;
  updatedAt: number;
}

export interface NamedStar {
  name: string;
  con: string;
  ra: number;
  dec: number;
  mag: number;
  ci: number;
}

export interface StarCatalogPayload {
  meta: {
    source: string;
    maxMag: number;
    count: number;
    namedCount: number;
  };
  stars: [number, number, number, number][]; // [raDeg, decDeg, mag, bvColorIndex]
  named: NamedStar[];
}

export interface GuestbookNote {
  id: number;
  profile_id: string;
  nickname: string;
  star_name: string | null;
  mood: string;
  message: string;
  created_at: string;
}

export type SkyClarityLevel = 1 | 2 | 3 | 4 | 5;
export type MeteorFrequency = 0 | 1 | 2 | 3;

export interface VisibleTelescope {
  id: string;
  name: string;
  koName: string;
  type: "moon" | "planet" | "star";
  raDeg: number;
  decDeg: number;
  altitude: number;
  azimuth: number;
  rooftopPos: [number, number, number];
  accentColor: string;
}

