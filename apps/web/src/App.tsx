import { useCallback, useEffect, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { NightSky } from "./components/sky/NightSky";
import { RooftopScene } from "./components/rooftop/RooftopScene";
import { CuteAvatar } from "./components/avatar/CuteAvatar";
import { PlayerController } from "./components/player/PlayerController";
import { HudOverlay } from "./components/ui/HudOverlay";
import { AdminTimePanel } from "./components/ui/AdminTimePanel";
import { TelescopeView } from "./components/telescope/TelescopeView";
import { useObservatoryStore } from "./store/useObservatoryStore";
import { useMultiplayer } from "./hooks/useMultiplayer";
import { getVisibleTelescopes } from "./utils/astronomy";
import type { VisibleTelescope } from "./types/observatory";

export function App() {
  const {
    sendMove,
    sendChat,
    sendEmote,
    sendAvatarUpdate,
    sendTelescopeToggle,
  } = useMultiplayer();

  const isAdmin = useObservatoryStore((s) => s.isAdmin);
  const adminTimeOverride = useObservatoryStore((s) => s.adminTimeOverride);
  const setIsAdmin = useObservatoryStore((s) => s.setIsAdmin);

  // Secret admin activation via URL parameter (?admin=starlight2026)
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("admin") === "starlight2026") {
        sessionStorage.setItem("starlight_admin", "1");
        setIsAdmin(true);
      } else if (sessionStorage.getItem("starlight_admin") === "1") {
        setIsAdmin(true);
      }
    } catch {
      // ignore storage errors
    }
  }, [setIsAdmin]);

  const [visibleTelescopes, setVisibleTelescopes] = useState<VisibleTelescope[]>(() =>
    getVisibleTelescopes(useObservatoryStore.getState().getEffectiveDate())
  );

  // Immediately refresh telescopes when admin time override changes, and every 60s
  useEffect(() => {
    setVisibleTelescopes(
      getVisibleTelescopes(useObservatoryStore.getState().getEffectiveDate())
    );
    const id = window.setInterval(() => {
      setVisibleTelescopes(
        getVisibleTelescopes(useObservatoryStore.getState().getEffectiveDate())
      );
    }, 60_000);
    return () => window.clearInterval(id);
  }, [isAdmin, adminTimeOverride]);

  const selfId = useObservatoryStore((s) => s.selfId);
  const localAvatar = useObservatoryStore((s) => s.localAvatar);
  const localPosition = useObservatoryStore((s) => s.localPosition);
  const isSkyGazing = useObservatoryStore((s) => s.isSkyGazing);
  const players = useObservatoryStore((s) => s.players);
  const activeBubbles = useObservatoryStore((s) => s.activeBubbles);
  const activeTelescopeId = useObservatoryStore((s) => s.activeTelescopeId);
  const setActiveTelescopeId = useObservatoryStore((s) => s.setActiveTelescopeId);
  const setTelescopeTarget = useObservatoryStore((s) => s.setTelescopeTarget);

  const activeTelescope = visibleTelescopes.find((t) => t.id === activeTelescopeId) ?? null;

  const handleActivateTelescope = useCallback(
    (tel: VisibleTelescope) => {
      setActiveTelescopeId(tel.id);
      setTelescopeTarget({
        name: tel.koName,
        type: tel.type,
        ra: tel.raDeg,
        dec: tel.decDeg,
        updatedBy: useObservatoryStore.getState().localAvatar.nickname,
        updatedAt: Date.now(),
      });
      sendTelescopeToggle(true);
    },
    [sendTelescopeToggle, setActiveTelescopeId, setTelescopeTarget]
  );

  const handleCloseTelescope = useCallback(() => {
    setActiveTelescopeId(null);
    sendTelescopeToggle(false);
  }, [sendTelescopeToggle, setActiveTelescopeId]);

  // Global Escape key to exit telescope overlay
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Escape" && useObservatoryStore.getState().activeTelescopeId !== null) {
        handleCloseTelescope();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleCloseTelescope]);

  const now = Date.now();
  const selfBubble =
    (selfId && activeBubbles[selfId]?.expiresAt > now ? activeBubbles[selfId].text : undefined) ??
    (activeBubbles["self-local"]?.expiresAt > now ? activeBubbles["self-local"].text : undefined);

  const remotePlayers = Object.values(players).filter((p) => p.id !== selfId);

  return (
    <div className="relative w-full h-full bg-[#050816]">
      {/* Main 3D World */}
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ fov: 55, near: 0.1, far: 400, position: [0, 3.2, 9.5] }}
      >
        <NightSky />
        <RooftopScene
          visibleTelescopes={visibleTelescopes}
          onSelectTelescope={handleActivateTelescope}
        />

        {/* Local cute avatar */}
        <CuteAvatar
          avatar={localAvatar}
          x={localPosition.x}
          y={localPosition.y}
          z={localPosition.z}
          rotY={localPosition.rotY}
          isMoving={localPosition.isMoving}
          isLying={localPosition.isLying}
          isSelf
          hidden={isSkyGazing}
          chatBubble={selfBubble}
          lastEmote={selfId ? players[selfId]?.lastEmote : undefined}
        />

        {/* Remote players */}
        {remotePlayers.map((p) => {
          const bubble =
            activeBubbles[p.id]?.expiresAt > now ? activeBubbles[p.id].text : undefined;
          return (
            <CuteAvatar
              key={p.id}
              avatar={p.avatar}
              x={p.x}
              y={p.y}
              z={p.z}
              rotY={p.rotY}
              isMoving={p.isMoving}
              isLying={p.isLying}
              chatBubble={bubble}
              lastEmote={p.lastEmote}
            />
          );
        })}

        <PlayerController
          visibleTelescopes={visibleTelescopes}
          onSendMove={sendMove}
          onActivateTelescope={handleActivateTelescope}
        />
      </Canvas>

      {/* HUD Overlay (hidden when telescope overlay is active) */}
      {!activeTelescope && (
        <>
          <HudOverlay
            visibleTelescopes={visibleTelescopes}
            onSendChat={sendChat}
            onSendEmote={sendEmote}
            onSaveAvatar={sendAvatarUpdate}
            onSelectTelescope={handleActivateTelescope}
          />
          <AdminTimePanel />
        </>
      )}

      {/* Full-screen Telescope Overlay — procedural planet renderer */}
      {activeTelescope && (
        <TelescopeView telescope={activeTelescope} onClose={handleCloseTelescope} />
      )}
    </div>
  );
}

export default App;
