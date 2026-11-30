import { useCallback, useEffect, useRef } from "react";
import PartySocket from "partysocket";
import { useObservatoryStore } from "../store/useObservatoryStore";
import type { AvatarConfig, EmoteKind, PlayerState, TelescopeTarget } from "../types/observatory";

type ServerMessage =
  | { type: "snapshot"; selfId: string; players: PlayerState[]; telescopeTarget: TelescopeTarget }
  | { type: "player:joined"; player: PlayerState }
  | { type: "player:moved"; id: string; x: number; y: number; z: number; rotY: number; isMoving: boolean; isLying?: boolean }
  | { type: "player:avatar"; id: string; avatar: AvatarConfig }
  | { type: "player:emote"; id: string; kind: EmoteKind; at: number }
  | { type: "player:telescope"; id: string; active: boolean }
  | { type: "player:left"; id: string }
  | { type: "chat:message"; id: string; playerId: string; nickname: string; text: string; createdAt: number }
  | { type: "telescope:target"; target: TelescopeTarget };

export function useMultiplayer() {
  const socketRef = useRef<PartySocket | null>(null);
  const profileId = useObservatoryStore((s) => s.profileId);

  useEffect(() => {
    // Load saved cute avatar profile from Cloudflare D1 if available
    fetch(`/api/profile/${encodeURIComponent(profileId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { profile?: AvatarConfig | null } | null) => {
        if (data?.profile) {
          useObservatoryStore.getState().setLocalAvatar(data.profile);
          if (socketRef.current?.readyState === WebSocket.OPEN) {
            socketRef.current.send(JSON.stringify({ type: "avatar", avatar: data.profile }));
          }
        }
      })
      .catch(() => {
        // Offline / server not started yet - local storage fallback works seamlessly
      });
  }, [profileId]);

  useEffect(() => {
    const wsHost = import.meta.env.VITE_PARTY_HOST || window.location.host;
    const socket = new PartySocket({
      host: wsHost,
      party: "observatory-room",
      room: "main-rooftop",
    });

    socketRef.current = socket;

    socket.addEventListener("open", () => {
      const store = useObservatoryStore.getState();
      store.setConnected(true);
      socket.send(
        JSON.stringify({
          type: "join",
          avatar: store.localAvatar,
          x: store.localPosition.x,
          z: store.localPosition.z,
        })
      );
    });

    socket.addEventListener("close", () => {
      useObservatoryStore.getState().setConnected(false);
    });

    socket.addEventListener("message", (event) => {
      let msg: ServerMessage;
      try {
        msg = JSON.parse(event.data as string) as ServerMessage;
      } catch {
        return;
      }

      const store = useObservatoryStore.getState();
      switch (msg.type) {
        case "snapshot":
          store.setSelfId(msg.selfId);
          store.setPlayersSnapshot(msg.players);
          store.setTelescopeTarget(msg.telescopeTarget);
          break;
        case "player:joined":
          store.upsertPlayer(msg.player);
          break;
        case "player:moved":
          store.updateRemoteMove(msg.id, msg.x, msg.y, msg.z, msg.rotY, msg.isMoving, msg.isLying);
          break;
        case "player:avatar":
          store.updateRemoteAvatar(msg.id, msg.avatar);
          break;
        case "player:emote":
          store.updateRemoteEmote(msg.id, msg.kind, msg.at);
          break;
        case "player:telescope":
          store.updateRemoteTelescope(msg.id, msg.active);
          break;
        case "player:left":
          store.removePlayer(msg.id);
          break;
        case "chat:message":
          store.addChatMessage({
            id: msg.id,
            playerId: msg.playerId,
            nickname: msg.nickname,
            text: msg.text,
            createdAt: msg.createdAt,
          });
          break;
        case "telescope:target":
          store.setTelescopeTarget(msg.target);
          break;
      }
    });

    return () => {
      socket.close();
      socketRef.current = null;
    };
  }, []);

  const sendMove = useCallback(
    (x: number, y: number, z: number, rotY: number, isMoving: boolean, isLying = false) => {
      const ws = socketRef.current;
      if (ws?.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "move", x, y, z, rotY, isMoving, isLying }));
      }
    },
    []
  );

  const sendChat = useCallback((text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const ws = socketRef.current;
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: "chat", text: trimmed }));
    } else {
      // Local echo when testing frontend standalone without worker server
      const store = useObservatoryStore.getState();
      store.addChatMessage({
        id: `local-${Date.now()}`,
        playerId: "self-local",
        nickname: store.localAvatar.nickname,
        text: trimmed,
        createdAt: Date.now(),
      });
    }
  }, []);

  const sendEmote = useCallback((kind: EmoteKind) => {
    const ws = socketRef.current;
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: "emote", kind }));
    }
  }, []);

  const sendAvatarUpdate = useCallback(async (avatar: AvatarConfig) => {
    const store = useObservatoryStore.getState();
    store.setLocalAvatar(avatar);

    const ws = socketRef.current;
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: "avatar", avatar }));
    }

    try {
      await fetch(`/api/profile/${encodeURIComponent(store.profileId)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(avatar),
      });
    } catch {
      // ignore if running frontend-only
    }
  }, []);

  const sendTelescopeToggle = useCallback((active: boolean) => {
    const ws = socketRef.current;
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: "telescope:toggle", active }));
    }
  }, []);

  const sendTelescopeAim = useCallback(
    (target: { name: string; type: "star" | "planet" | "moon"; ra?: number; dec?: number }) => {
      const store = useObservatoryStore.getState();
      const ws = socketRef.current;
      if (ws?.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "telescope:aim", target }));
      } else {
        store.setTelescopeTarget({
          ...target,
          updatedBy: store.localAvatar.nickname,
          updatedAt: Date.now(),
        });
      }
    },
    []
  );

  return {
    sendMove,
    sendChat,
    sendEmote,
    sendAvatarUpdate,
    sendTelescopeToggle,
    sendTelescopeAim,
  };
}
