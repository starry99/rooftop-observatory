import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  METEOR_FREQUENCY_PRESETS,
  OBSERVER_LAT,
  SKY_CLARITY_PRESETS,
  bvToRgb,
  equatorialAtZeroLstToVector3,
  getCelestialPoleAxis,
  getLocalSiderealTimeRadians,
  getSolarSystemBodies,
} from "../../utils/astronomy";
import { SOLAR_SYSTEM_DESCRIPTIONS, getStarDescription } from "../../utils/skyDescriptions";
import { useObservatoryStore } from "../../store/useObservatoryStore";
import { ConstellationLines } from "./ConstellationLines";
import type { NamedStar, StarCatalogPayload } from "../../types/observatory";

const SKY_RADIUS = 190;

const SKY_DOME_VERT = /* glsl */ `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_DOME_FRAG = /* glsl */ `
  uniform float uMilkyWay;
  uniform float uSkyGlow;
  varying vec3 vWorldPos;

  float hash31(vec3 p) {
    p = fract(p * vec3(443.897, 441.423, 437.195));
    p += dot(p, p.yzx + 19.19);
    return fract((p.x + p.y) * p.z);
  }

  float noise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);

    float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
    float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash31(i + vec3(1.0, 1.0, 1.0));

    float nx00 = mix(n000, n100, f.x);
    float nx10 = mix(n010, n110, f.x);
    float nx01 = mix(n001, n101, f.x);
    float nx11 = mix(n011, n111, f.x);

    float nxy0 = mix(nx00, nx10, f.y);
    float nxy1 = mix(nx01, nx11, f.y);

    return mix(nxy0, nxy1, f.z);
  }

  float fbm3(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      v += a * noise3(p);
      p = p * 2.03 + vec3(13.7, 7.3, 19.1);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldPos);
    float h = clamp(dir.y, -0.15, 1.0);

    // Clear night sky palette vs urban light-polluted glow
    vec3 darkZenith = vec3(0.010, 0.018, 0.068);
    vec3 darkMid = vec3(0.032, 0.055, 0.160);
    vec3 darkHorizon = vec3(0.095, 0.095, 0.215);

    vec3 cityZenith = vec3(0.07, 0.09, 0.22);
    vec3 cityMid = vec3(0.16, 0.17, 0.34);
    vec3 cityHorizon = vec3(0.32, 0.26, 0.42);

    vec3 zenith = mix(darkZenith, cityZenith, uSkyGlow * 0.85);
    vec3 midSky = mix(darkMid, cityMid, uSkyGlow * 0.9);
    vec3 horizon = mix(darkHorizon, cityHorizon, uSkyGlow);

    vec3 col = mix(horizon, midSky, smoothstep(-0.02, 0.28, h));
    col = mix(col, zenith, smoothstep(0.22, 0.85, h));

    // Seamless 3D Milky Way band (zero UV seams, zero grid dots)
    vec3 galacticNormal = normalize(vec3(0.62, 0.48, -0.62));
    float planeDist = dot(dir, galacticNormal);

    // Domain-warped 3D clouds for organic cosmic structure
    float warp = fbm3(dir * 3.2);
    float clouds = fbm3(dir * 5.8 + vec3(warp * 1.15));
    float fineWisps = fbm3(dir * 11.5 - vec3(warp * 0.7));

    float band = exp(-pow((planeDist + (warp - 0.5) * 0.11) * 3.3, 2.0));
    float wideHalo = exp(-pow(planeDist * 1.9, 2.0));

    // Soft dark dust lane (Great Rift) along galactic equator
    float riftWave = (clouds - 0.5) * 0.09;
    float darkRift = smoothstep(0.0, 0.11, abs(planeDist + riftWave));
    float dustMask = mix(0.28, 1.0, darkRift);

    // Warm galactic core bulge toward southern sky
    vec3 coreDir = normalize(vec3(0.45, 0.42, 0.78));
    float coreGlow = exp(-pow(length(dir - coreDir) * 2.1, 2.0));

    // Astrophotography palette: deep cosmic blue -> violet-teal -> warm amber core
    vec3 outerGlow = vec3(0.06, 0.11, 0.26);
    vec3 midNebula = vec3(0.18, 0.22, 0.44);
    vec3 roseDust = vec3(0.30, 0.20, 0.40);
    vec3 warmCore = vec3(0.45, 0.34, 0.36);

    vec3 mwColor = mix(outerGlow, midNebula, smoothstep(0.32, 0.68, clouds));
    mwColor = mix(mwColor, roseDust, smoothstep(0.45, 0.80, fineWisps) * 0.65);
    mwColor = mix(mwColor, warmCore, coreGlow * 0.68);

    float intensity = (band * (0.45 + 0.95 * clouds) + wideHalo * 0.22) * dustMask;
    float horizonFade = smoothstep(-0.02, 0.24, h);
    col += mwColor * intensity * uMilkyWay * horizonFade;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const STAR_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute float aMag;
  attribute vec3 aColor;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uMaxMag;
  varying vec3 vColor;
  varying float vTwinkle;
  varying float vVisible;

  void main() {
    vColor = aColor;
    // Filter stars smoothly by apparent magnitude limit
    float vis = smoothstep(uMaxMag + 0.3, uMaxMag - 0.55, aMag);
    vVisible = vis;

    float twinkle = 0.78 + 0.22 * sin(uTime * 1.9 + aPhase);
    vTwinkle = twinkle;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = vis > 0.01 ? aSize * twinkle * uPixelRatio * (260.0 / max(1.0, -mvPosition.z)) : 0.0;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const STAR_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vTwinkle;
  varying float vVisible;

  void main() {
    if (vVisible <= 0.01) discard;
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    float core = exp(-d * d * 24.0);
    float halo = smoothstep(0.5, 0.05, d) * 0.45;
    float alpha = (core + halo) * vTwinkle * vVisible;

    gl_FragColor = vec4(vColor, alpha);
  }
`;

function ShootingStar({
  slotIndex,
  enabled,
  minDelay,
  maxDelay,
}: {
  slotIndex: number;
  enabled: boolean;
  minDelay: number;
  maxDelay: number;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const stateRef = useRef({
    active: false,
    progress: 0,
    nextAt: 0.8 + slotIndex * 1.3,
    start: new THREE.Vector3(),
    dir: new THREE.Vector3(),
  });

  useEffect(() => {
    if (!enabled) {
      stateRef.current.active = false;
      if (meshRef.current) meshRef.current.visible = false;
    } else {
      stateRef.current.nextAt = Math.min(
        stateRef.current.nextAt,
        minDelay + Math.random() * Math.max(0.2, maxDelay - minDelay)
      );
    }
  }, [enabled, minDelay, maxDelay]);

  useFrame((_, delta) => {
    const s = stateRef.current;
    const mesh = meshRef.current;
    if (!mesh) return;

    if (!enabled && !s.active) {
      mesh.visible = false;
      return;
    }

    if (!s.active) {
      s.nextAt -= delta;
      mesh.visible = false;
      if (s.nextAt <= 0 && enabled) {
        const theta = Math.random() * Math.PI * 2;
        const y = 55 + Math.random() * 62;
        s.start.set(Math.cos(theta) * 115, y, Math.sin(theta) * 115);
        s.dir
          .set(
            (Math.random() - 0.5) * 0.95,
            -0.32 - Math.random() * 0.34,
            (Math.random() - 0.5) * 0.95
          )
          .normalize();
        s.progress = 0;
        s.active = true;
      }
      return;
    }

    s.progress += delta * 1.35;
    if (s.progress >= 1) {
      s.active = false;
      s.nextAt = minDelay + Math.random() * Math.max(0.2, maxDelay - minDelay);
      mesh.visible = false;
      return;
    }

    mesh.visible = true;
    const pos = s.start.clone().addScaledVector(s.dir, s.progress * 44);
    mesh.position.copy(pos);
    mesh.lookAt(pos.clone().add(s.dir));
    const mat = mesh.material as THREE.MeshBasicMaterial;
    mat.opacity = Math.sin(s.progress * Math.PI) * 0.95;
  });

  return (
    <mesh ref={meshRef} visible={false}>
      <boxGeometry args={[0.14, 0.14, 5.8]} />
      <meshBasicMaterial color="#e8f4ff" transparent opacity={0.9} />
    </mesh>
  );
}

export function NightSky() {
  const [catalog, setCatalog] = useState<StarCatalogPayload | null>(null);
  const starGroupRef = useRef<THREE.Group>(null);
  const starMaterialRef = useRef<THREE.ShaderMaterial>(null);
  const skyDomeMaterialRef = useRef<THREE.ShaderMaterial>(null);

  const skyClarityLevel = useObservatoryStore((s) => s.skyClarityLevel);
  const meteorFrequency = useObservatoryStore((s) => s.meteorFrequency);
  const setSelectedSkyObject = useObservatoryStore((s) => s.setSelectedSkyObject);
  const isAdmin = useObservatoryStore((s) => s.isAdmin);
  const adminTimeOverride = useObservatoryStore((s) => s.adminTimeOverride);
  const effectiveTimeMs = isAdmin && adminTimeOverride ? adminTimeOverride.getTime() : null;

  const clarityPreset = SKY_CLARITY_PRESETS[skyClarityLevel];
  const meteorPreset = METEOR_FREQUENCY_PRESETS[meteorFrequency];

  useEffect(() => {
    let cancelled = false;
    fetch("/data/stars_mag65.json")
      .then((r) => r.json())
      .then((data: StarCatalogPayload) => {
        if (!cancelled) setCatalog(data);
      })
      .catch((err) => console.error("Failed to load star catalog:", err));
    return () => {
      cancelled = true;
    };
  }, []);

  const starGeometry = useMemo(() => {
    if (!catalog) return null;
    const count = catalog.stars.length;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const mags = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const [raDeg, decDeg, mag, ci] = catalog.stars[i];
      const vec = equatorialAtZeroLstToVector3(raDeg, decDeg, OBSERVER_LAT, SKY_RADIUS);
      positions[i * 3] = vec.x;
      positions[i * 3 + 1] = vec.y;
      positions[i * 3 + 2] = vec.z;

      const [r, g, b] = bvToRgb(ci);
      colors[i * 3] = r;
      colors[i * 3 + 1] = g;
      colors[i * 3 + 2] = b;

      const brightness = Math.max(0.18, (6.7 - mag) / 8.0);
      sizes[i] = 1.6 + Math.pow(brightness, 1.55) * 9.5;
      phases[i] = (i * 1.61803) % (Math.PI * 2);
      mags[i] = mag;
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geom.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));
    geom.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    geom.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
    geom.setAttribute("aMag", new THREE.BufferAttribute(mags, 1));
    return geom;
  }, [catalog]);

  // Bright named stars (all mag <= 2.0 + Polaris always included, plus clarity limit)
  const brightNamedMarkers = useMemo(() => {
    if (!catalog) return [];
    return catalog.named
      .filter((s) => s.mag <= 2.05 || s.name === "Polaris" || s.mag <= clarityPreset.maxMag)
      .map((star: NamedStar) => ({
        ...star,
        vec: equatorialAtZeroLstToVector3(star.ra, star.dec, OBSERVER_LAT, SKY_RADIUS - 2),
      }));
  }, [catalog, clarityPreset.maxMag]);

  const poleAxis = useMemo(() => getCelestialPoleAxis(OBSERVER_LAT), []);
  const solarBodies = useMemo(
    () =>
      getSolarSystemBodies(
        effectiveTimeMs !== null ? new Date(effectiveTimeMs) : new Date(),
        SKY_RADIUS - 12
      ),
    [effectiveTimeMs]
  );

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.1);
    if (starMaterialRef.current) {
      starMaterialRef.current.uniforms.uTime.value = clock.getElapsedTime();
      starMaterialRef.current.uniforms.uMaxMag.value = THREE.MathUtils.lerp(
        starMaterialRef.current.uniforms.uMaxMag.value,
        clarityPreset.maxMag,
        Math.min(1, dt * 6)
      );
    }
    if (skyDomeMaterialRef.current) {
      skyDomeMaterialRef.current.uniforms.uMilkyWay.value = THREE.MathUtils.lerp(
        skyDomeMaterialRef.current.uniforms.uMilkyWay.value,
        clarityPreset.milkyWay,
        Math.min(1, dt * 5)
      );
      skyDomeMaterialRef.current.uniforms.uSkyGlow.value = THREE.MathUtils.lerp(
        skyDomeMaterialRef.current.uniforms.uSkyGlow.value,
        clarityPreset.skyGlow,
        Math.min(1, dt * 5)
      );
    }
    if (starGroupRef.current) {
      const obsDate = useObservatoryStore.getState().getEffectiveDate();
      const lstRad = getLocalSiderealTimeRadians(obsDate);
      starGroupRef.current.setRotationFromAxisAngle(poleAxis, -lstRad);
    }
  });

  const starUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uMaxMag: { value: SKY_CLARITY_PRESETS[3].maxMag },
    }),
    []
  );

  const skyDomeUniforms = useMemo(
    () => ({
      uMilkyWay: { value: SKY_CLARITY_PRESETS[3].milkyWay },
      uSkyGlow: { value: SKY_CLARITY_PRESETS[3].skyGlow },
    }),
    []
  );

  return (
    <group>
      {/* Night sky atmospheric dome */}
      <mesh>
        <sphereGeometry args={[230, 32, 24]} />
        <shaderMaterial
          ref={skyDomeMaterialRef}
          side={THREE.BackSide}
          depthWrite={false}
          uniforms={skyDomeUniforms}
          vertexShader={SKY_DOME_VERT}
          fragmentShader={SKY_DOME_FRAG}
        />
      </mesh>

      {/* Real-time rotating celestial sphere (mag <= 6.5, dynamically gated by uMaxMag) */}
      <group ref={starGroupRef}>
        {starGeometry && (
          <points geometry={starGeometry} frustumCulled={false}>
            <shaderMaterial
              ref={starMaterialRef}
              transparent
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              uniforms={starUniforms}
              vertexShader={STAR_VERT}
              fragmentShader={STAR_FRAG}
            />
          </points>
        )}

        {/* Constellation lines (toggled by user) */}
        <ConstellationLines skyRadius={SKY_RADIUS - 1} />

        {/* Clickable bright named stars (no floating labels; show info on click) */}
        {brightNamedMarkers.map((star) => (
          <group key={star.name} position={[star.vec.x, star.vec.y, star.vec.z]}>
            <mesh
              onClick={(e) => {
                e.stopPropagation();
                const info = getStarDescription(star.name, star.con, star.mag);
                setSelectedSkyObject({
                  name: info.displayName,
                  subtitle: info.subtitle,
                  description: info.description,
                  ra: star.ra,
                  dec: star.dec,
                  type: "star",
                });
              }}
            >
              <sphereGeometry args={[3.0, 8, 8]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Real-time Solar System bodies (Moon & Planets via astronomy-engine) */}
      {solarBodies.map((body) => {
        if (body.altitude < -2) return null;
        return (
          <group key={body.id} position={body.position}>
            <mesh
              onClick={(e) => {
                e.stopPropagation();
                setSelectedSkyObject({
                  name: `${body.koName} (${body.name})`,
                  subtitle: `고도 ${body.altitude.toFixed(1)}° · 방위각 ${body.azimuth.toFixed(1)}°`,
                  description: SOLAR_SYSTEM_DESCRIPTIONS[body.id],
                  ra: body.raDeg,
                  dec: body.decDeg,
                  type: body.type,
                });
              }}
            >
              <sphereGeometry args={[body.size, 24, 24]} />
              <meshBasicMaterial color={body.color} />
            </mesh>

            {/* Jupiter subtle equatorial stripes */}
            {body.id === "jupiter" && (
              <mesh rotation={[0.1, 0, 0.2]}>
                <torusGeometry args={[body.size * 0.99, 0.14, 8, 32]} />
                <meshBasicMaterial color="#d98a5f" transparent opacity={0.65} />
              </mesh>
            )}

            {/* Saturn cute ring */}
            {body.id === "saturn" && (
              <mesh rotation={[Math.PI / 2.6, 0.3, 0]}>
                <ringGeometry args={[body.size * 1.45, body.size * 2.25, 32]} />
                <meshBasicMaterial color="#f9e6ba" side={THREE.DoubleSide} transparent opacity={0.85} />
              </mesh>
            )}
          </group>
        );
      })}

      {/* Configurable shooting star pool */}
      {[0, 1, 2, 3, 4, 5].map((slot) => (
        <ShootingStar
          key={slot}
          slotIndex={slot}
          enabled={slot < meteorPreset.activeCount}
          minDelay={meteorPreset.minDelay}
          maxDelay={meteorPreset.maxDelay}
        />
      ))}
    </group>
  );
}
