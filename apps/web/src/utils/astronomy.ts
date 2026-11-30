import * as Astronomy from "astronomy-engine";
import * as THREE from "three";
import type { MeteorFrequency, SkyClarityLevel, VisibleTelescope } from "../types/observatory";

// Seoul rooftop observatory coordinates (default)
export const OBSERVER_LAT = 37.5665;
export const OBSERVER_LON = 126.978;
export const OBSERVER_ELEVATION_M = 120;

export const DEFAULT_OBSERVER = new Astronomy.Observer(
  OBSERVER_LAT,
  OBSERVER_LON,
  OBSERVER_ELEVATION_M
);

const DEG2RAD = Math.PI / 180;

export const SKY_CLARITY_PRESETS: Record<
  SkyClarityLevel,
  { label: string; shortDesc: string; maxMag: number; milkyWay: number; skyGlow: number }
> = {
  1: { label: "도심 한복판", shortDesc: "1~2등성만 보임", maxMag: 2.3, milkyWay: 0.0, skyGlow: 1.0 },
  2: { label: "주택가 하늘", shortDesc: "주요 별자리", maxMag: 3.4, milkyWay: 0.12, skyGlow: 0.65 },
  3: { label: "교외 천문대", shortDesc: "은은한 별빛", maxMag: 4.5, milkyWay: 0.32, skyGlow: 0.36 },
  4: { label: "산속 별빛", shortDesc: "은하수 시작", maxMag: 5.6, milkyWay: 0.78, skyGlow: 0.14 },
  5: { label: "은하수 천국", shortDesc: "은하수 + 6.5등성", maxMag: 6.5, milkyWay: 1.35, skyGlow: 0.04 },
};

export const METEOR_FREQUENCY_PRESETS: Record<
  MeteorFrequency,
  { label: string; activeCount: number; minDelay: number; maxDelay: number }
> = {
  0: { label: "꺼짐", activeCount: 0, minDelay: 999, maxDelay: 999 },
  1: { label: "가끔", activeCount: 1, minDelay: 6.5, maxDelay: 13.0 },
  2: { label: "자주", activeCount: 3, minDelay: 2.0, maxDelay: 4.8 },
  3: { label: "유성우", activeCount: 6, minDelay: 0.45, maxDelay: 1.4 },
};

export interface SolarSystemBodyInfo {
  id: string;
  name: string;
  koName: string;
  type: "moon" | "planet";
  raDeg: number;
  decDeg: number;
  altitude: number;
  azimuth: number;
  position: [number, number, number];
  color: string;
  accentColor: string;
  size: number;
  phaseFraction?: number;
}

/**
 * Convert Horizontal (altitude, azimuth) degrees to Three.js world vector
 * North = -Z, East = +X, Zenith = +Y
 */
export function horizontalToVector3(
  altitudeDeg: number,
  azimuthDeg: number,
  radius: number
): THREE.Vector3 {
  const alt = altitudeDeg * DEG2RAD;
  const az = azimuthDeg * DEG2RAD;
  const cosAlt = Math.cos(alt);
  return new THREE.Vector3(
    radius * cosAlt * Math.sin(az),
    radius * Math.sin(alt),
    -radius * cosAlt * Math.cos(az)
  );
}

/**
 * Convert Equatorial (RA deg, Dec deg) at LST=0 into Horizontal-frame 3D vector
 * for a given observer latitude. Rotating the resulting mesh around
 * getCelestialPoleAxis(lat) by -lstRadians yields exact real-time sky rotation.
 */
export function equatorialAtZeroLstToVector3(
  raDeg: number,
  decDeg: number,
  latDeg: number,
  radius: number
): THREE.Vector3 {
  const ha = -raDeg * DEG2RAD;
  const dec = decDeg * DEG2RAD;
  const lat = latDeg * DEG2RAD;

  const sinDec = Math.sin(dec);
  const cosDec = Math.cos(dec);
  const sinLat = Math.sin(lat);
  const cosLat = Math.cos(lat);

  const y = sinLat * sinDec + cosLat * cosDec * Math.cos(ha);
  const north = cosLat * sinDec - sinLat * cosDec * Math.cos(ha);
  const east = -cosDec * Math.sin(ha);

  return new THREE.Vector3(east * radius, y * radius, -north * radius);
}

export function getCelestialPoleAxis(latDeg: number): THREE.Vector3 {
  const lat = latDeg * DEG2RAD;
  return new THREE.Vector3(0, Math.sin(lat), -Math.cos(lat)).normalize();
}

export function getLocalSiderealTimeRadians(date: Date, lonDeg = OBSERVER_LON): number {
  const gmstHours = Astronomy.SiderealTime(date);
  const lstHours = (gmstHours + lonDeg / 15 + 24) % 24;
  return lstHours * 15 * DEG2RAD;
}

/**
 * Convert B-V color index (-0.4 to +2.0) to RGB starlight color.
 */
export function bvToRgb(bv: number): [number, number, number] {
  const t = Math.max(-0.4, Math.min(2.0, bv));
  if (t < 0.0) {
    const k = (t + 0.4) / 0.4;
    return [0.68 + 0.27 * k, 0.8 + 0.17 * k, 1.0];
  }
  if (t < 0.5) {
    const k = t / 0.5;
    return [0.95 + 0.05 * k, 0.97 - 0.02 * k, 1.0 - 0.14 * k];
  }
  if (t < 1.2) {
    const k = (t - 0.5) / 0.7;
    return [1.0, 0.95 - 0.2 * k, 0.86 - 0.36 * k];
  }
  const k = (t - 1.2) / 0.8;
  return [1.0, 0.75 - 0.18 * k, 0.5 - 0.16 * k];
}

const PLANET_LIST: Array<{
  body: Astronomy.Body;
  id: string;
  name: string;
  koName: string;
  type: "moon" | "planet";
  color: string;
  accentColor: string;
  size: number;
}> = [
  { body: Astronomy.Body.Moon, id: "moon", name: "Moon", koName: "달", type: "moon", color: "#fff7dc", accentColor: "#fde047", size: 4.2 },
  { body: Astronomy.Body.Mercury, id: "mercury", name: "Mercury", koName: "수성", type: "planet", color: "#cbd5e1", accentColor: "#94a3b8", size: 1.1 },
  { body: Astronomy.Body.Venus, id: "venus", name: "Venus", koName: "금성", type: "planet", color: "#fff3c4", accentColor: "#f9a8d4", size: 1.55 },
  { body: Astronomy.Body.Mars, id: "mars", name: "Mars", koName: "화성", type: "planet", color: "#ff9b7a", accentColor: "#fb7185", size: 1.35 },
  { body: Astronomy.Body.Jupiter, id: "jupiter", name: "Jupiter", koName: "목성", type: "planet", color: "#ffe2b8", accentColor: "#fdba74", size: 1.85 },
  { body: Astronomy.Body.Saturn, id: "saturn", name: "Saturn", koName: "토성", type: "planet", color: "#f7dfb0", accentColor: "#a5b4fc", size: 1.65 },
  { body: Astronomy.Body.Uranus, id: "uranus", name: "Uranus", koName: "천왕성", type: "planet", color: "#a5f3fc", accentColor: "#5eead4", size: 1.25 },
  { body: Astronomy.Body.Neptune, id: "neptune", name: "Neptune", koName: "해왕성", type: "planet", color: "#93c5fd", accentColor: "#60a5fa", size: 1.2 },
];

export function getSolarSystemBodies(date: Date, skyRadius = 180): SolarSystemBodyInfo[] {
  const bodies: SolarSystemBodyInfo[] = [];

  for (const item of PLANET_LIST) {
    const equ = Astronomy.Equator(item.body, date, DEFAULT_OBSERVER, true, true);
    const hor = Astronomy.Horizon(date, DEFAULT_OBSERVER, equ.ra, equ.dec, "normal");
    const vec = horizontalToVector3(hor.altitude, hor.azimuth, skyRadius);

    let phaseFraction: number | undefined;
    if (item.type === "moon") {
      phaseFraction = Astronomy.Illumination(Astronomy.Body.Moon, date).phase_fraction;
    }

    bodies.push({
      id: item.id,
      name: item.name,
      koName: item.koName,
      type: item.type,
      raDeg: equ.ra * 15,
      decDeg: equ.dec,
      altitude: hor.altitude,
      azimuth: hor.azimuth,
      position: [vec.x, vec.y, vec.z],
      color: item.color,
      accentColor: item.accentColor,
      size: item.size,
      phaseFraction,
    });
  }

  return bodies;
}

/**
 * Return one dedicated rooftop telescope for the Moon (always present) plus each
 * planet currently above the horizon.
 */
export function getVisibleTelescopes(date: Date): VisibleTelescope[] {
  const visibleBodies = getSolarSystemBodies(date).filter(
    (b) => b.id === "moon" || b.altitude > 0.5
  );

  if (visibleBodies.length === 0) {
    const hor = Astronomy.Horizon(date, DEFAULT_OBSERVER, 37.9546 / 15, 89.2641, "normal");
    return [
      {
        id: "polaris",
        name: "Polaris",
        koName: "북극성",
        type: "star",
        raDeg: 37.9546,
        decDeg: 89.2641,
        altitude: hor.altitude,
        azimuth: hor.azimuth,
        rooftopPos: [0, 0, -7.2],
        accentColor: "#93c5fd",
      },
    ];
  }

  const count = visibleBodies.length;
  const spacing = count <= 3 ? 4.2 : 3.6;
  const startX = -((count - 1) * spacing) / 2;

  return visibleBodies.map((body, idx) => {
    const x = startX + idx * spacing;
    // Slight arc curve on the rooftop observation deck
    const arcZ = -7.4 + Math.pow((idx - (count - 1) / 2) * 0.45, 2) * 0.45;
    return {
      id: body.id,
      name: body.name,
      koName: body.koName,
      type: body.type,
      raDeg: body.raDeg,
      decDeg: body.decDeg,
      altitude: body.altitude,
      azimuth: body.azimuth,
      rooftopPos: [x, 0, arcZ],
      accentColor: body.accentColor,
    };
  });
}

export function getTargetWorldDirection(
  target: { name: string; type: "star" | "planet" | "moon"; ra?: number; dec?: number },
  date: Date
): THREE.Vector3 {
  if (target.type === "moon" || target.type === "planet") {
    const bodyMap: Record<string, Astronomy.Body> = {
      Moon: Astronomy.Body.Moon,
      Mercury: Astronomy.Body.Mercury,
      Venus: Astronomy.Body.Venus,
      Mars: Astronomy.Body.Mars,
      Jupiter: Astronomy.Body.Jupiter,
      Saturn: Astronomy.Body.Saturn,
      Uranus: Astronomy.Body.Uranus,
      Neptune: Astronomy.Body.Neptune,
    };
    const body = bodyMap[target.name] ?? Astronomy.Body.Moon;
    const equ = Astronomy.Equator(body, date, DEFAULT_OBSERVER, true, true);
    const hor = Astronomy.Horizon(date, DEFAULT_OBSERVER, equ.ra, equ.dec, "normal");
    return horizontalToVector3(Math.max(2, hor.altitude), hor.azimuth, 1).normalize();
  }

  if (typeof target.ra === "number" && typeof target.dec === "number") {
    const hor = Astronomy.Horizon(
      date,
      DEFAULT_OBSERVER,
      target.ra / 15,
      target.dec,
      "normal"
    );
    return horizontalToVector3(Math.max(2, hor.altitude), hor.azimuth, 1).normalize();
  }

  return new THREE.Vector3(0, 0.55, -0.83).normalize();
}

// ─── Real-Time 3D Telescope Ephemeris & Coordinate Helpers ───

export const SAFE_TELESCOPE_DISTANCE = 100;
export const KM_PER_AU = 149597870.7;

/**
 * Convert astronomy-engine equatorial vector (EQJ: Z = celestial north)
 * to Three.js right-handed world space (Y = up).
 */
export function astroToThree(v: { x: number; y: number; z: number }): THREE.Vector3 {
  return new THREE.Vector3(v.x, v.z, -v.y);
}

export interface PlanetPhysicalParams {
  body: Astronomy.Body;
  radiusKm: number;
  yScale: number; // oblateness (polar / equatorial)
  primeMeridianOffsetDeg: number;
}

export const PLANET_PHYSICAL_PARAMS: Record<string, PlanetPhysicalParams> = {
  mercury: {
    body: Astronomy.Body.Mercury,
    radiusKm: 2439.7,
    yScale: 1.0,
    primeMeridianOffsetDeg: 0,
  },
  venus: {
    body: Astronomy.Body.Venus,
    radiusKm: 6051.8,
    yScale: 1.0,
    primeMeridianOffsetDeg: 0,
  },
  mars: {
    body: Astronomy.Body.Mars,
    radiusKm: 3389.5,
    yScale: 0.994,
    primeMeridianOffsetDeg: 0,
  },
  jupiter: {
    body: Astronomy.Body.Jupiter,
    radiusKm: 71492,
    yScale: 0.935,
    primeMeridianOffsetDeg: 0,
  },
  saturn: {
    body: Astronomy.Body.Saturn,
    radiusKm: 60268,
    yScale: 0.902,
    primeMeridianOffsetDeg: 0,
  },
  uranus: {
    body: Astronomy.Body.Uranus,
    radiusKm: 25559,
    yScale: 0.977,
    primeMeridianOffsetDeg: 0,
  },
  neptune: {
    body: Astronomy.Body.Neptune,
    radiusKm: 24764,
    yScale: 0.983,
    primeMeridianOffsetDeg: 0,
  },
};

export interface GalileanMoonPos {
  name: string;
  position: THREE.Vector3;
  radius: number;
  color: string;
}

export interface PlanetTelescopeState {
  position: THREE.Vector3;
  visualRadius: number;
  distAU: number;
  sunDir: THREE.Vector3;
  axisQuat: THREE.Quaternion;
  spinRad: number;
  yScale: number;
  moons: GalileanMoonPos[];
}

export function getPlanetTelescopeState(
  bodyId: string,
  date: Date
): PlanetTelescopeState | null {
  const params = PLANET_PHYSICAL_PARAMS[bodyId];
  if (!params) return null;

  const geo = Astronomy.GeoVector(params.body, date, true);
  const distAU = geo.Length();
  const dirThree = astroToThree(geo).normalize();
  const position = dirThree.clone().multiplyScalar(SAFE_TELESCOPE_DISTANCE);

  const planetRadiusAU = params.radiusKm / KM_PER_AU;
  const visualRadius = (planetRadiusAU / distAU) * SAFE_TELESCOPE_DISTANCE;

  // HelioVector points from Sun -> Planet, so -HelioVector points from Planet -> Sun
  const helio = Astronomy.HelioVector(params.body, date);
  const sunDir = astroToThree(helio).negate().normalize();

  // Rotation axis & spin
  const rot = Astronomy.RotationAxis(params.body, date);
  const raRad = THREE.MathUtils.degToRad(rot.ra * 15);
  const decRad = THREE.MathUtils.degToRad(rot.dec);
  const northEqj = {
    x: Math.cos(decRad) * Math.cos(raRad),
    y: Math.cos(decRad) * Math.sin(raRad),
    z: Math.sin(decRad),
  };
  const northThree = astroToThree(northEqj).normalize();
  const axisQuat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    northThree
  );
  const spinRad = THREE.MathUtils.degToRad(rot.spin + params.primeMeridianOffsetDeg);

  const moons: GalileanMoonPos[] = [];
  if (bodyId === "jupiter") {
    const jm = Astronomy.JupiterMoons(date);
    const scale = SAFE_TELESCOPE_DISTANCE / distAU;
    const moonSpecs: Array<{
      key: keyof typeof jm;
      name: string;
      radiusKm: number;
      color: string;
    }> = [
      { key: "io", name: "Io", radiusKm: 1821.6, color: "#ffe7a3" },
      { key: "europa", name: "Europa", radiusKm: 1560.8, color: "#eef4ff" },
      { key: "ganymede", name: "Ganymede", radiusKm: 2634.1, color: "#f5dec0" },
      { key: "callisto", name: "Callisto", radiusKm: 2410.3, color: "#cbd5e1" },
    ];
    for (const spec of moonSpecs) {
      const mVec = jm[spec.key];
      const rel = astroToThree(mVec).multiplyScalar(scale);
      const mRadius = Math.max(
        visualRadius * 0.035,
        ((spec.radiusKm / KM_PER_AU) / distAU) * SAFE_TELESCOPE_DISTANCE
      );
      moons.push({
        name: spec.name,
        position: position.clone().add(rel),
        radius: mRadius,
        color: spec.color,
      });
    }
  }

  return {
    position,
    visualRadius,
    distAU,
    sunDir,
    axisQuat,
    spinRad,
    yScale: params.yScale,
    moons,
  };
}

/**
 * Find the timestamp within the next 24 hours when a specific planet reaches
 * its highest altitude in the Seoul sky.
 */
export function findPlanetBestViewingTime(bodyId: string, baseDate = new Date()): Date {
  const params = PLANET_PHYSICAL_PARAMS[bodyId];
  if (!params) return baseDate;

  let bestDate = baseDate;
  let bestAlt = -90;

  for (let mins = 0; mins < 24 * 60; mins += 30) {
    const candidate = new Date(baseDate.getTime() + mins * 60_000);
    const equ = Astronomy.Equator(params.body, candidate, DEFAULT_OBSERVER, true, true);
    const hor = Astronomy.Horizon(candidate, DEFAULT_OBSERVER, equ.ra, equ.dec, "normal");
    if (hor.altitude > bestAlt) {
      bestAlt = hor.altitude;
      bestDate = candidate;
    }
  }

  return bestDate;
}

/**
 * Search the next 24 hours (in 30-min steps) for the time with the most planets
 * simultaneously above the horizon (altitude > 5 deg).
 */
export function findMostPlanetsTime(baseDate = new Date()): Date {
  let bestDate = baseDate;
  let bestCount = -1;
  let bestAvgAlt = -90;

  for (let mins = 0; mins < 24 * 60; mins += 30) {
    const candidate = new Date(baseDate.getTime() + mins * 60_000);
    const bodies = getSolarSystemBodies(candidate).filter((b) => b.type === "planet");
    const visible = bodies.filter((b) => b.altitude > 5);
    const avgAlt = visible.reduce((sum, b) => sum + b.altitude, 0) / Math.max(1, visible.length);

    if (visible.length > bestCount || (visible.length === bestCount && avgAlt > bestAvgAlt)) {
      bestCount = visible.length;
      bestAvgAlt = avgAlt;
      bestDate = candidate;
    }
  }

  return bestDate;
}
