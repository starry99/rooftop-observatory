import { useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import type { AvatarConfig, EmoteKind } from "../../types/observatory";

interface CuteAvatarProps {
  avatar: AvatarConfig;
  x: number;
  y: number;
  z: number;
  rotY: number;
  isMoving: boolean;
  isLying?: boolean;
  isSelf?: boolean;
  hidden?: boolean;
  chatBubble?: string;
  lastEmote?: { kind: EmoteKind; at: number };
}

const EMOTE_EMOJI: Record<EmoteKind, string> = {
  heart: "💖",
  star: "⭐",
  wave: "👋",
  sparkles: "✨",
};

export function CuteAvatar({
  avatar,
  x,
  y,
  z,
  rotY,
  isMoving,
  isLying = false,
  isSelf = false,
  hidden = false,
  chatBubble,
  lastEmote,
}: CuteAvatarProps) {
  const rootRef = useRef<THREE.Group>(null);
  const bodyBounceRef = useRef<THREE.Group>(null);
  const leftFootRef = useRef<THREE.Mesh>(null);
  const rightFootRef = useRef<THREE.Mesh>(null);
  const leftArmRef = useRef<THREE.Mesh>(null);
  const rightArmRef = useRef<THREE.Mesh>(null);
  const eyesRef = useRef<THREE.Group>(null);

  const [blinkSeed] = useState(() => Math.random() * 10);

  useFrame(({ clock }, delta) => {
    const root = rootRef.current;
    if (!root) return;

    // Smooth network interpolation for remote players, immediate-ish for self
    const lerpSpeed = isSelf ? 24 : 11;
    const t = Math.min(1, delta * lerpSpeed);
    root.position.x = THREE.MathUtils.lerp(root.position.x, x, t);
    root.position.y = THREE.MathUtils.lerp(root.position.y, y, t);
    root.position.z = THREE.MathUtils.lerp(root.position.z, z, t);

    // Shortest-angle rotation lerp
    let diff = rotY - root.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    root.rotation.y += diff * Math.min(1, delta * 14);

    const time = clock.getElapsedTime();

    if (bodyBounceRef.current) {
      const targetLieX = isLying ? -Math.PI / 2 : 0;
      bodyBounceRef.current.rotation.x = THREE.MathUtils.lerp(
        bodyBounceRef.current.rotation.x,
        targetLieX,
        Math.min(1, delta * 10)
      );

      if (isLying) {
        bodyBounceRef.current.position.y = THREE.MathUtils.lerp(
          bodyBounceRef.current.position.y,
          0.32,
          Math.min(1, delta * 10)
        );
        bodyBounceRef.current.position.z = THREE.MathUtils.lerp(
          bodyBounceRef.current.position.z,
          0.35,
          Math.min(1, delta * 10)
        );
        bodyBounceRef.current.rotation.z = THREE.MathUtils.lerp(
          bodyBounceRef.current.rotation.z,
          0,
          0.15
        );
      } else {
        bodyBounceRef.current.position.z = THREE.MathUtils.lerp(
          bodyBounceRef.current.position.z,
          0,
          Math.min(1, delta * 10)
        );
        if (isMoving) {
          bodyBounceRef.current.position.y = Math.abs(Math.sin(time * 11)) * 0.09;
          bodyBounceRef.current.rotation.z = Math.sin(time * 11) * 0.06;
        } else {
          bodyBounceRef.current.position.y = Math.sin(time * 2.5 + blinkSeed) * 0.025;
          bodyBounceRef.current.rotation.z = THREE.MathUtils.lerp(
            bodyBounceRef.current.rotation.z,
            0,
            0.15
          );
        }
      }
    }

    // Waddle feet and mittens
    const swing = isMoving ? Math.sin(time * 11) * 0.45 : 0;
    if (leftFootRef.current) leftFootRef.current.position.z = swing * 0.16;
    if (rightFootRef.current) rightFootRef.current.position.z = -swing * 0.16;
    if (leftArmRef.current) leftArmRef.current.rotation.x = -swing * 0.7;
    if (rightArmRef.current) rightArmRef.current.rotation.x = swing * 0.7;

    // Cute periodic blinking
    if (eyesRef.current) {
      const cycle = (time + blinkSeed) % 4.2;
      const isBlinking = cycle > 4.04;
      eyesRef.current.scale.y = isBlinking ? 0.12 : 1;
    }
  });

  const showEmote = lastEmote && Date.now() - lastEmote.at < 3200;

  return (
    <group ref={rootRef} position={[x, y, z]} rotation={[0, rotY, 0]} visible={!hidden}>
      {/* Soft ground shadow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <circleGeometry args={[0.38, 20]} />
        <meshBasicMaterial color="#050816" transparent opacity={0.42} />
      </mesh>

      <group ref={bodyBounceRef}>
        {/* Stubby shoes */}
        <mesh ref={leftFootRef} position={[-0.14, 0.1, 0]} castShadow>
          <sphereGeometry args={[0.11, 14, 12]} />
          <meshStandardMaterial color="#3b3363" roughness={0.6} />
        </mesh>
        <mesh ref={rightFootRef} position={[0.14, 0.1, 0]} castShadow>
          <sphereGeometry args={[0.11, 14, 12]} />
          <meshStandardMaterial color="#3b3363" roughness={0.6} />
        </mesh>

        {/* Cozy hoodie body */}
        <mesh position={[0, 0.42, 0]} scale={[1.05, 1.05, 0.92]} castShadow>
          <capsuleGeometry args={[0.24, 0.24, 12, 18]} />
          <meshStandardMaterial color={avatar.bodyColor} roughness={0.75} />
        </mesh>

        {/* Little mittens/arms */}
        <mesh ref={leftArmRef} position={[-0.31, 0.45, 0.02]} rotation={[0, 0, 0.25]} castShadow>
          <capsuleGeometry args={[0.075, 0.14, 8, 12]} />
          <meshStandardMaterial color={avatar.bodyColor} roughness={0.75} />
        </mesh>
        <mesh ref={rightArmRef} position={[0.31, 0.45, 0.02]} rotation={[0, 0, -0.25]} castShadow>
          <capsuleGeometry args={[0.075, 0.14, 8, 12]} />
          <meshStandardMaterial color={avatar.bodyColor} roughness={0.75} />
        </mesh>

        {/* Cozy neck scarf */}
        <mesh position={[0, 0.67, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.21, 0.075, 10, 22]} />
          <meshStandardMaterial color={avatar.scarfColor} roughness={0.8} />
        </mesh>
        <mesh position={[0.14, 0.54, 0.21]} rotation={[0.18, 0, -0.2]} castShadow>
          <boxGeometry args={[0.12, 0.25, 0.05]} />
          <meshStandardMaterial color={avatar.scarfColor} roughness={0.8} />
        </mesh>

        {/* Big chibi head */}
        <group position={[0, 1.02, 0]}>
          {/* Pastel hoodie hood shell */}
          <mesh scale={[1.06, 0.98, 1.02]} castShadow>
            <sphereGeometry args={[0.37, 24, 20]} />
            <meshStandardMaterial color={avatar.bodyColor} roughness={0.72} />
          </mesh>

          {/* Cream face inner patch */}
          <mesh position={[0, -0.02, 0.11]} scale={[0.92, 0.85, 0.85]}>
            <sphereGeometry args={[0.32, 22, 18]} />
            <meshStandardMaterial color="#fff7ef" roughness={0.65} />
          </mesh>

          {/* Glossy eyes + catchlights */}
          <group ref={eyesRef} position={[0, 0.01, 0.35]}>
            {[-0.11, 0.11].map((ex, i) => (
              <group key={i} position={[ex, 0, 0]}>
                <mesh>
                  <sphereGeometry args={[0.044, 12, 12]} />
                  <meshBasicMaterial color="#1e1b2e" />
                </mesh>
                <mesh position={[0.015, 0.016, 0.036]}>
                  <sphereGeometry args={[0.014, 8, 8]} />
                  <meshBasicMaterial color="#ffffff" />
                </mesh>
              </group>
            ))}
          </group>

          {/* Rosy cheek blush */}
          {[-0.18, 0.18].map((bx, i) => (
            <mesh key={i} position={[bx, -0.055, 0.33]} scale={[1.35, 0.8, 0.4]}>
              <sphereGeometry args={[0.036, 10, 10]} />
              <meshBasicMaterial color="#ff9ebb" transparent opacity={0.85} />
            </mesh>
          ))}

          {/* Cute tiny smile */}
          <mesh position={[0, -0.065, 0.365]} rotation={[0, 0, Math.PI]}>
            <torusGeometry args={[0.026, 0.008, 8, 12, Math.PI]} />
            <meshBasicMaterial color="#4a3748" />
          </mesh>

          {/* Animal Hoodie Ears */}
          {avatar.earStyle === "cat" && (
            <group>
              {[-0.22, 0.22].map((ex, idx) => (
                <group key={idx} position={[ex, 0.33, 0]} rotation={[0, 0, idx === 0 ? 0.32 : -0.32]}>
                  <mesh castShadow>
                    <coneGeometry args={[0.11, 0.22, 12]} />
                    <meshStandardMaterial color={avatar.bodyColor} roughness={0.7} />
                  </mesh>
                  <mesh position={[0, -0.02, 0.05]}>
                    <coneGeometry args={[0.06, 0.13, 10]} />
                    <meshBasicMaterial color="#ffacc7" />
                  </mesh>
                </group>
              ))}
            </group>
          )}

          {avatar.earStyle === "bunny" && (
            <group>
              {[-0.14, 0.14].map((ex, idx) => (
                <group key={idx} position={[ex, 0.46, -0.02]} rotation={[0.1, 0, idx === 0 ? 0.16 : -0.16]}>
                  <mesh scale={[0.78, 1.85, 0.55]} castShadow>
                    <sphereGeometry args={[0.1, 14, 14]} />
                    <meshStandardMaterial color={avatar.bodyColor} roughness={0.72} />
                  </mesh>
                  <mesh position={[0, -0.01, 0.04]} scale={[0.45, 1.35, 0.25]}>
                    <sphereGeometry args={[0.09, 10, 10]} />
                    <meshBasicMaterial color="#ffb3c9" />
                  </mesh>
                </group>
              ))}
            </group>
          )}

          {avatar.earStyle === "bear" && (
            <group>
              {[-0.25, 0.25].map((ex, idx) => (
                <group key={idx} position={[ex, 0.29, 0]}>
                  <mesh castShadow>
                    <sphereGeometry args={[0.12, 14, 14]} />
                    <meshStandardMaterial color={avatar.bodyColor} roughness={0.75} />
                  </mesh>
                  <mesh position={[0, 0, 0.07]}>
                    <sphereGeometry args={[0.065, 10, 10]} />
                    <meshBasicMaterial color="#ffc4d6" />
                  </mesh>
                </group>
              ))}
            </group>
          )}

          {avatar.earStyle === "star" && (
            <group position={[0, 0.42, 0]}>
              <mesh position={[0, -0.05, 0]}>
                <cylinderGeometry args={[0.018, 0.018, 0.16, 8]} />
                <meshStandardMaterial color="#fde68a" />
              </mesh>
              <mesh position={[0, 0.07, 0]}>
                <octahedronGeometry args={[0.11, 0]} />
                <meshStandardMaterial color="#fef08a" emissive="#facc15" emissiveIntensity={1.1} />
              </mesh>
            </group>
          )}

          {/* Accessories */}
          {avatar.accessory === "star-pin" && (
            <mesh position={[0.25, 0.17, 0.24]} rotation={[0.2, 0.4, 0.2]}>
              <octahedronGeometry args={[0.055, 0]} />
              <meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={0.9} />
            </mesh>
          )}

          {avatar.accessory === "glasses" && (
            <group position={[0, 0.01, 0.39]}>
              {[-0.11, 0.11].map((gx, i) => (
                <mesh key={i} position={[gx, 0, 0]}>
                  <torusGeometry args={[0.068, 0.01, 8, 20]} />
                  <meshStandardMaterial color="#c4b5fd" metalness={0.4} />
                </mesh>
              ))}
              <mesh position={[0, 0.01, 0]}>
                <boxGeometry args={[0.08, 0.012, 0.012]} />
                <meshStandardMaterial color="#c4b5fd" />
              </mesh>
            </group>
          )}

          {avatar.accessory === "headphones" && (
            <group>
              <mesh rotation={[0, Math.PI / 2, 0]} position={[0, 0.08, 0]}>
                <torusGeometry args={[0.39, 0.032, 10, 24, Math.PI]} />
                <meshStandardMaterial color="#a5b4fc" roughness={0.4} />
              </mesh>
              {[-0.38, 0.38].map((hx, i) => (
                <mesh key={i} position={[hx, 0.02, 0]} rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.1, 0.1, 0.08, 16]} />
                  <meshStandardMaterial color="#f9a8d4" roughness={0.4} />
                </mesh>
              ))}
            </group>
          )}
        </group>
      </group>

      {/* Nickname, Emotes, and Floating Chat Bubble */}
      {!hidden && (
        <Html center position={[0, isLying ? 1.05 : 1.72, 0]} distanceFactor={11} style={{ pointerEvents: "none" }}>
          <div className="flex flex-col items-center gap-1 select-none">
            {showEmote && (
              <div className="text-2xl drop-shadow-md animate-bounce">{EMOTE_EMOJI[lastEmote.kind]}</div>
            )}
            {chatBubble && (
              <div className="bubble-float max-w-[190px] px-3 py-1.5 rounded-2xl bg-white/95 text-slate-900 text-xs font-medium shadow-lg border border-pink-200 break-words text-center">
                {chatBubble}
              </div>
            )}
            <div
              className={`px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap backdrop-blur-sm border ${
                isSelf
                  ? "bg-pink-500/80 text-white border-pink-200/70"
                  : "bg-slate-900/75 text-slate-100 border-white/15"
              }`}
            >
              {avatar.nickname}
            </div>
          </div>
        </Html>
      )}
    </group>
  );
}
