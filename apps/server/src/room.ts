import { Server, type Connection, type ConnectionContext } from "partyserver";

export interface AvatarConfig {
  nickname: string;
  earStyle: "cat" | "bunny" | "bear" | "star";
  bodyColor: string;
  scarfColor: string;
  accessory: "star-pin" | "glasses" | "headphones" | "none";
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
  lastEmote?: { kind: string; at: number };
}

export interface TelescopeTarget {
  name: string;
  type: "star" | "planet" | "moon";
  ra?: number;
  dec?: number;
  updatedBy: string;
  updatedAt: number;
}

type ClientMessage =
  | { type: "join"; avatar: AvatarConfig; x?: number; z?: number }
  | { type: "move"; x: number; y: number; z: number; rotY: number; isMoving: boolean; isLying?: boolean }
  | { type: "avatar"; avatar: AvatarConfig }
  | { type: "chat"; text: string }
  | { type: "emote"; kind: "heart" | "star" | "wave" | "sparkles" }
  | { type: "telescope:toggle"; active: boolean }
  | { type: "telescope:aim"; target: Omit<TelescopeTarget, "updatedBy" | "updatedAt"> };

const MAX_PLAYERS = 100;

export class ObservatoryRoom extends Server {
  static options = {
    hibernate: true,
  };

  private players = new Map<string, PlayerState>();
  private telescopeTarget: TelescopeTarget = {
    name: "Sirius",
    type: "star",
    ra: 101.2872,
    dec: -16.7161,
    updatedBy: "천문대지기",
    updatedAt: Date.now(),
  };

  onConnect(connection: Connection, _ctx: ConnectionContext) {
    if (this.players.size >= MAX_PLAYERS) {
      connection.send(
        JSON.stringify({
          type: "error",
          code: "ROOM_FULL",
          message: "천문대 옥상이 가득 찼어요 (최대 100명).",
        })
      );
      connection.close(1008, "Room full");
      return;
    }

    connection.send(
      JSON.stringify({
        type: "snapshot",
        selfId: connection.id,
        players: Array.from(this.players.values()),
        telescopeTarget: this.telescopeTarget,
      })
    );
  }

  onMessage(connection: Connection, rawMessage: string | ArrayBuffer) {
    if (typeof rawMessage !== "string") return;

    let msg: ClientMessage;
    try {
      msg = JSON.parse(rawMessage) as ClientMessage;
    } catch {
      return;
    }

    switch (msg.type) {
      case "join": {
        const spawnX = typeof msg.x === "number" ? msg.x : (Math.random() - 0.5) * 6;
        const spawnZ = typeof msg.z === "number" ? msg.z : 2 + Math.random() * 4;
        const player: PlayerState = {
          id: connection.id,
          x: spawnX,
          y: 0,
          z: spawnZ,
          rotY: 0,
          isMoving: false,
          isUsingTelescope: false,
          avatar: this.sanitizeAvatar(msg.avatar),
        };
        this.players.set(connection.id, player);
        this.broadcast(
          JSON.stringify({ type: "player:joined", player }),
          [connection.id]
        );
        break;
      }

      case "move": {
        const player = this.players.get(connection.id);
        if (!player) return;
        player.x = Math.max(-13, Math.min(13, msg.x));
        player.y = Math.max(0, Math.min(3, msg.y));
        player.z = Math.max(-13, Math.min(13, msg.z));
        player.rotY = msg.rotY;
        player.isMoving = Boolean(msg.isMoving);
        player.isLying = Boolean(msg.isLying);

        this.broadcast(
          JSON.stringify({
            type: "player:moved",
            id: connection.id,
            x: player.x,
            y: player.y,
            z: player.z,
            rotY: player.rotY,
            isMoving: player.isMoving,
            isLying: player.isLying,
          }),
          [connection.id]
        );
        break;
      }

      case "avatar": {
        const player = this.players.get(connection.id);
        if (!player) return;
        player.avatar = this.sanitizeAvatar(msg.avatar);
        this.broadcast(
          JSON.stringify({
            type: "player:avatar",
            id: connection.id,
            avatar: player.avatar,
          }),
          [connection.id]
        );
        break;
      }

      case "chat": {
        const player = this.players.get(connection.id);
        if (!player) return;
        const text = (msg.text ?? "").trim().slice(0, 120);
        if (!text) return;

        this.broadcast(
          JSON.stringify({
            type: "chat:message",
            id: `${Date.now()}-${connection.id.slice(0, 6)}`,
            playerId: connection.id,
            nickname: player.avatar.nickname,
            text,
            createdAt: Date.now(),
          })
        );
        break;
      }

      case "emote": {
        const player = this.players.get(connection.id);
        if (!player) return;
        const allowed = new Set(["heart", "star", "wave", "sparkles"]);
        if (!allowed.has(msg.kind)) return;
        const at = Date.now();
        player.lastEmote = { kind: msg.kind, at };

        this.broadcast(
          JSON.stringify({
            type: "player:emote",
            id: connection.id,
            kind: msg.kind,
            at,
          })
        );
        break;
      }

      case "telescope:toggle": {
        const player = this.players.get(connection.id);
        if (!player) return;
        player.isUsingTelescope = Boolean(msg.active);
        this.broadcast(
          JSON.stringify({
            type: "player:telescope",
            id: connection.id,
            active: player.isUsingTelescope,
          }),
          [connection.id]
        );
        break;
      }

      case "telescope:aim": {
        const player = this.players.get(connection.id);
        if (!player || !msg.target?.name) return;
        this.telescopeTarget = {
          name: String(msg.target.name).slice(0, 48),
          type: msg.target.type,
          ra: msg.target.ra,
          dec: msg.target.dec,
          updatedBy: player.avatar.nickname,
          updatedAt: Date.now(),
        };
        this.broadcast(
          JSON.stringify({
            type: "telescope:target",
            target: this.telescopeTarget,
          })
        );
        break;
      }
    }
  }

  onClose(connection: Connection) {
    if (this.players.delete(connection.id)) {
      this.broadcast(
        JSON.stringify({
          type: "player:left",
          id: connection.id,
        })
      );
    }
  }

  private sanitizeAvatar(input: AvatarConfig): AvatarConfig {
    const validEars = new Set(["cat", "bunny", "bear", "star"]);
    const validAcc = new Set(["star-pin", "glasses", "headphones", "none"]);
    const nickname = (input?.nickname || "별빛친구").trim().slice(0, 14) || "별빛친구";
    return {
      nickname,
      earStyle: validEars.has(input?.earStyle) ? input.earStyle : "cat",
      bodyColor: /^#[0-9a-fA-F]{6}$/.test(input?.bodyColor) ? input.bodyColor : "#ffd6e8",
      scarfColor: /^#[0-9a-fA-F]{6}$/.test(input?.scarfColor) ? input.scarfColor : "#a8d8ff",
      accessory: validAcc.has(input?.accessory) ? input.accessory : "star-pin",
    };
  }
}
