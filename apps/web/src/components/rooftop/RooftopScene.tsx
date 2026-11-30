import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { useObservatoryStore } from "../../store/useObservatoryStore";
import { getTargetWorldDirection } from "../../utils/astronomy";
import type { VisibleTelescope } from "../../types/observatory";

export const GUESTBOOK_POS = new THREE.Vector3(8.5, 0, -3.5);

function DedicatedTelescope({
  telescope,
  onSelectTelescope,
}: {
  telescope: VisibleTelescope;
  onSelectTelescope: (tel: VisibleTelescope) => void;
}) {
  const tubeRef = useRef<THREE.Group>(null);
  const nearTelescopeId = useObservatoryStore((s) => s.nearTelescopeId);
  const activeTelescopeId = useObservatoryStore((s) => s.activeTelescopeId);

  const isNear = nearTelescopeId === telescope.id;
  const isActive = activeTelescopeId === telescope.id;

  useFrame(() => {
    if (!tubeRef.current) return;
    const dir = getTargetWorldDirection(
      {
        name: telescope.name,
        type: telescope.type,
        ra: telescope.raDeg,
        dec: telescope.decDeg,
      },
      useObservatoryStore.getState().getEffectiveDate()
    );
    const lookPos = new THREE.Vector3(0, 1.55, 0).add(dir.multiplyScalar(10));
    tubeRef.current.lookAt(lookPos);
  });

  const icon = telescope.type === "moon" ? "🌙" : telescope.type === "planet" ? "🪐" : "⭐";

  return (
    <group position={telescope.rooftopPos}>
      {/* Observation mat under telescope */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} receiveShadow>
        <circleGeometry args={[1.45, 28]} />
        <meshStandardMaterial color="#2e295a" roughness={0.9} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]}>
        <ringGeometry args={[1.3, 1.43, 28]} />
        <meshBasicMaterial color={isNear ? "#fde68a" : telescope.accentColor} />
      </mesh>

      {/* Tripod legs */}
      {[0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map((angle, idx) => (
        <mesh
          key={idx}
          position={[Math.sin(angle) * 0.38, 0.72, Math.cos(angle) * 0.38]}
          rotation={[Math.cos(angle) * 0.34, 0, -Math.sin(angle) * 0.34]}
          castShadow
        >
          <cylinderGeometry args={[0.036, 0.05, 1.55, 10]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.5} roughness={0.35} />
        </mesh>
      ))}

      {/* Mount hub */}
      <mesh position={[0, 1.48, 0]} castShadow>
        <sphereGeometry args={[0.13, 16, 16]} />
        <meshStandardMaterial color="#fbbf24" metalness={0.6} roughness={0.3} />
      </mesh>

      {/* Fixed-target Telescope Tube */}
      <group ref={tubeRef} position={[0, 1.55, 0]}>
        <mesh
          rotation={[Math.PI / 2, 0, 0]}
          castShadow
          onClick={(e) => {
            e.stopPropagation();
            onSelectTelescope(telescope);
          }}
        >
          <cylinderGeometry args={[0.13, 0.1, 1.48, 20]} />
          <meshStandardMaterial color="#fff8eb" roughness={0.35} metalness={0.15} />
        </mesh>
        {/* Body-coded pastel collar */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.42]}>
          <cylinderGeometry args={[0.142, 0.142, 0.14, 20]} />
          <meshStandardMaterial color={telescope.accentColor} roughness={0.4} />
        </mesh>
        {/* Lens glow */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.75]}>
          <cylinderGeometry args={[0.115, 0.115, 0.03, 20]} />
          <meshStandardMaterial
            color="#93c5fd"
            emissive={telescope.accentColor}
            emissiveIntensity={0.65}
            roughness={0.1}
          />
        </mesh>
      </group>

      {!isActive && (
        <Html center position={[0, 2.3, 0]} style={{ pointerEvents: "none" }}>
          <div
            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold shadow-lg whitespace-nowrap border ${
              isNear
                ? "bg-slate-950/95 border-amber-300/75 text-amber-200 animate-bounce"
                : "bg-slate-950/75 border-white/15 text-slate-200"
            }`}
          >
            {isNear ? `🔭 [F] ${telescope.koName} 보기` : `${icon} ${telescope.koName} 망원경`}
          </div>
        </Html>
      )}
    </group>
  );
}

function ChristmasGarlandLights() {
  const { garlandGeometries, ornaments } = useMemo(() => {
    const palette = ["#ef4444", "#fbbf24", "#22c55e", "#f97316"];
    const corners: Array<[number, number]> = [
      [-12.5, -12.5],
      [12.5, -12.5],
      [12.5, 12.5],
      [-12.5, 12.5],
    ];

    const geoms: THREE.TubeGeometry[] = [];
    const items: Array<{ pos: [number, number, number]; color: string; isBauble: boolean }> = [];

    for (let side = 0; side < 4; side++) {
      const [x1, z1] = corners[side];
      const [x2, z2] = corners[(side + 1) % 4];
      const curvePts: THREE.Vector3[] = [];
      const segments = 16;

      for (let i = 0; i <= segments; i++) {
        const t = i / segments;
        const x = THREE.MathUtils.lerp(x1, x2, t);
        const z = THREE.MathUtils.lerp(z1, z2, t);
        const sag = Math.sin(t * Math.PI) * 0.6;
        curvePts.push(new THREE.Vector3(x, 3.12 - sag, z));
      }

      const curve = new THREE.CatmullRomCurve3(curvePts);
      geoms.push(new THREE.TubeGeometry(curve, 24, 0.055, 8, false));

      const count = 9;
      for (let i = 1; i < count; i++) {
        const t = i / count;
        const p = curve.getPoint(t);
        items.push({
          pos: [p.x, p.y - (i % 2 === 0 ? 0.14 : 0.07), p.z],
          color: palette[(side + i) % palette.length],
          isBauble: i % 2 === 0,
        });
      }
    }

    return { garlandGeometries: geoms, ornaments: items };
  }, []);

  const corners: Array<[number, number, number]> = [
    [-12.5, -12.5, Math.PI / 4],
    [12.5, -12.5, -Math.PI / 4],
    [12.5, 12.5, (-3 * Math.PI) / 4],
    [-12.5, 12.5, (3 * Math.PI) / 4],
  ];

  return (
    <group>
      {/* Corner posts with festive pine wreaths and red bows */}
      {corners.map(([x, z, rotY], idx) => (
        <group key={idx} position={[x, 0, z]}>
          <mesh position={[0, 1.6, 0]} castShadow>
            <cylinderGeometry args={[0.06, 0.08, 3.2, 10]} />
            <meshStandardMaterial color="#3b3561" roughness={0.6} />
          </mesh>
          {/* Gold finial on top */}
          <mesh position={[0, 3.26, 0]}>
            <octahedronGeometry args={[0.12, 0]} />
            <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={0.45} metalness={0.6} roughness={0.25} />
          </mesh>
          {/* Christmas Wreath */}
          <group position={[0, 2.55, 0]} rotation={[0, rotY, 0]}>
            <mesh>
              <torusGeometry args={[0.26, 0.075, 10, 22]} />
              <meshStandardMaterial color="#166534" roughness={0.85} />
            </mesh>
            {/* Red ribbon bow at bottom of wreath */}
            <mesh position={[0, -0.26, 0.06]}>
              <boxGeometry args={[0.16, 0.1, 0.06]} />
              <meshStandardMaterial color="#dc2626" roughness={0.45} />
            </mesh>
          </group>
        </group>
      ))}

      {/* Dark pine garland ropes connecting the posts */}
      {garlandGeometries.map((geom, i) => (
        <mesh key={`garland-${i}`} geometry={geom}>
          <meshStandardMaterial color="#14532d" roughness={0.9} />
        </mesh>
      ))}

      {/* Christmas baubles & warm festive bulbs hanging from the garland */}
      {ornaments.map((item, i) =>
        item.isBauble ? (
          <group key={`orn-${i}`} position={item.pos}>
            {/* Gold ornament cap */}
            <mesh position={[0, 0.12, 0]}>
              <cylinderGeometry args={[0.03, 0.035, 0.05, 8]} />
              <meshStandardMaterial color="#fbbf24" metalness={0.7} roughness={0.25} />
            </mesh>
            {/* Glossy Christmas bauble */}
            <mesh>
              <sphereGeometry args={[0.12, 14, 14]} />
              <meshStandardMaterial
                color={item.color}
                emissive={item.color}
                emissiveIntensity={0.35}
                metalness={0.35}
                roughness={0.2}
              />
            </mesh>
          </group>
        ) : (
          <mesh key={`bulb-${i}`} position={item.pos}>
            <coneGeometry args={[0.065, 0.14, 8]} />
            <meshStandardMaterial
              color={item.color}
              emissive={item.color}
              emissiveIntensity={0.95}
              roughness={0.25}
            />
          </mesh>
        )
      )}
    </group>
  );
}

function Beanbag({ position, color }: { position: [number, number, number]; color: string }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.25, 0]} scale={[1.2, 0.72, 1.2]} castShadow receiveShadow>
        <sphereGeometry args={[0.62, 18, 14]} />
        <meshStandardMaterial color={color} roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.52, -0.25]} scale={[0.85, 0.65, 0.6]} castShadow>
        <sphereGeometry args={[0.45, 14, 12]} />
        <meshStandardMaterial color={color} roughness={0.85} />
      </mesh>
    </group>
  );
}

export function RooftopScene({
  visibleTelescopes,
  onSelectTelescope,
}: {
  visibleTelescopes: VisibleTelescope[];
  onSelectTelescope: (tel: VisibleTelescope) => void;
}) {
  const setActiveModal = useObservatoryStore((s) => s.setActiveModal);

  return (
    <group>
      {/* Ambient & moonlight */}
      <ambientLight intensity={0.45} color="#8fa8ff" />
      <directionalLight
        position={[18, 28, 14]}
        intensity={0.95}
        color="#d8e6ff"
        castShadow
        shadow-mapSize={[1024, 1024]}
      />
      <pointLight position={[0, 3.4, -7.0]} intensity={3.5} distance={18} color="#fde68a" />
      <pointLight position={[8.5, 2.5, -3.5]} intensity={2.2} distance={10} color="#f9a8d4" />

      {/* Main rooftop wooden deck */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[28, 28]} />
        <meshStandardMaterial color="#1f2342" roughness={0.85} />
      </mesh>

      {/* Cozy inner star-observing mat */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 1.8]} receiveShadow>
        <circleGeometry args={[5.8, 48]} />
        <meshStandardMaterial color="#2a2d57" roughness={0.92} />
      </mesh>

      {/* Rooftop building base below deck */}
      <mesh position={[0, -6, 0]}>
        <boxGeometry args={[28.4, 12, 28.4]} />
        <meshStandardMaterial color="#11152c" roughness={0.9} />
      </mesh>

      {/* Glass safety railings */}
      {[
        { pos: [0, 0.65, -13.8] as [number, number, number], args: [27.6, 1.1, 0.12] as [number, number, number] },
        { pos: [0, 0.65, 13.8] as [number, number, number], args: [27.6, 1.1, 0.12] as [number, number, number] },
        { pos: [-13.8, 0.65, 0] as [number, number, number], args: [0.12, 1.1, 27.6] as [number, number, number] },
        { pos: [13.8, 0.65, 0] as [number, number, number], args: [0.12, 1.1, 27.6] as [number, number, number] },
      ].map((rail, i) => (
        <mesh key={i} position={rail.pos}>
          <boxGeometry args={rail.args} />
          <meshStandardMaterial color="#93c5fd" transparent opacity={0.18} roughness={0.15} />
        </mesh>
      ))}

      {/* Christmas garland & ornaments around rooftop */}
      <ChristmasGarlandLights />

      {/* One dedicated telescope per currently visible Moon / Planet */}
      {visibleTelescopes.map((tel) => (
        <DedicatedTelescope
          key={tel.id}
          telescope={tel}
          onSelectTelescope={onSelectTelescope}
        />
      ))}

      {/* Cozy beanbags for stargazing */}
      <Beanbag position={[-4.5, 0, 1.8]} color="#f9a8d4" />
      <Beanbag position={[-3.2, 0, 3.6]} color="#a5b4fc" />
      <Beanbag position={[4.2, 0, 2.6]} color="#99f6e4" />
      <Beanbag position={[2.8, 0, 4.4]} color="#fde68a" />

      {/* Cute warm star lantern post in center-left */}
      <group position={[-8.6, 0, -3.6]}>
        <mesh position={[0, 1.0, 0]} castShadow>
          <cylinderGeometry args={[0.08, 0.12, 2.0, 12]} />
          <meshStandardMaterial color="#475569" />
        </mesh>
        <mesh position={[0, 2.15, 0]}>
          <octahedronGeometry args={[0.38, 0]} />
          <meshStandardMaterial color="#fef08a" emissive="#facc15" emissiveIntensity={1.4} />
        </mesh>
        <pointLight position={[0, 2.2, 0]} intensity={2.4} distance={11} color="#fef08a" />
      </group>

      {/* Interactive Guestbook Kiosk */}
      <group
        position={[GUESTBOOK_POS.x, 0, GUESTBOOK_POS.z]}
        onClick={(e) => {
          e.stopPropagation();
          setActiveModal("guestbook");
        }}
      >
        <mesh position={[0, 0.7, 0]} castShadow>
          <boxGeometry args={[0.9, 1.4, 0.5]} />
          <meshStandardMaterial color="#3b3363" roughness={0.5} />
        </mesh>
        <mesh position={[0, 1.2, 0.27]} rotation={[-0.2, 0, 0]}>
          <planeGeometry args={[0.7, 0.55]} />
          <meshStandardMaterial color="#fdf2f8" emissive="#f472b6" emissiveIntensity={0.45} />
        </mesh>
        <Html center position={[0, 1.95, 0]} style={{ pointerEvents: "none" }}>
          <div className="px-2.5 py-1 rounded-full bg-pink-950/85 border border-pink-300/40 text-pink-100 text-[11px] font-medium whitespace-nowrap">
            💌 클릭해서 별빛 방명록
          </div>
        </Html>
      </group>
    </group>
  );
}
