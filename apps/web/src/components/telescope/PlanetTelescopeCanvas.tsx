import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import {
  SAFE_TELESCOPE_DISTANCE,
  getPlanetTelescopeState,
  type PlanetTelescopeState,
} from "../../utils/astronomy";
import { useObservatoryStore } from "../../store/useObservatoryStore";
import type { VisibleTelescope } from "../../types/observatory";

export interface PlanetShaderPreset {
  bodyType: number;
  limbStrength: number;
  edgeSoftness: number;
  polarDarkening: number;
  hazeColor: string;
  hazeStrength: number;
  saturation: number;
  contrast: number;
  brightness: number;
}

export const PLANET_CONFIG: Record<string, PlanetShaderPreset> = {
  mercury: {
    bodyType: 0,
    limbStrength: 0.15,
    edgeSoftness: 0.015,
    polarDarkening: 0.05,
    hazeColor: "#9ca3af",
    hazeStrength: 0.0,
    saturation: 0.25,
    contrast: 1.15,
    brightness: 0.72,
  },
  venus: {
    bodyType: 1,
    limbStrength: 0.45,
    edgeSoftness: 0.07,
    polarDarkening: 0.1,
    hazeColor: "#fff8e7",
    hazeStrength: 0.18,
    saturation: 0.28,
    contrast: 0.72,
    brightness: 1.28,
  },
  mars: {
    bodyType: 2,
    limbStrength: 0.35,
    edgeSoftness: 0.025,
    polarDarkening: 0.08,
    hazeColor: "#ffd8c4",
    hazeStrength: 0.14,
    saturation: 0.85,
    contrast: 1.08,
    brightness: 0.96,
  },
  jupiter: {
    bodyType: 3,
    limbStrength: 0.6,
    edgeSoftness: 0.08,
    polarDarkening: 0.35,
    hazeColor: "#f5ebd6",
    hazeStrength: 0.12,
    saturation: 0.58,
    contrast: 0.84,
    brightness: 1.06,
  },
  saturn: {
    bodyType: 4,
    limbStrength: 0.6,
    edgeSoftness: 0.08,
    polarDarkening: 0.3,
    hazeColor: "#f2e5c6",
    hazeStrength: 0.1,
    saturation: 0.6,
    contrast: 0.85,
    brightness: 1.02,
  },
  uranus: {
    bodyType: 5,
    limbStrength: 0.55,
    edgeSoftness: 0.1,
    polarDarkening: 0.25,
    hazeColor: "#b8f0eb",
    hazeStrength: 0.16,
    saturation: 0.55,
    contrast: 0.82,
    brightness: 1.0,
  },
  neptune: {
    bodyType: 6,
    limbStrength: 0.55,
    edgeSoftness: 0.1,
    polarDarkening: 0.25,
    hazeColor: "#8fb8ff",
    hazeStrength: 0.18,
    saturation: 0.68,
    contrast: 0.88,
    brightness: 0.92,
  },
};

const GLSL_NOISE_3D = /* glsl */ `
  float hash31(vec3 p) {
    p = fract(p * vec3(443.897, 441.423, 437.195));
    p += dot(p, p.yzx + 19.19);
    return fract((p.x + p.y) * p.z);
  }
  float noise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash31(i), hash31(i + vec3(1,0,0)), f.x),
          mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x),
          mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }
  float fbm3(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      v += a * noise3(p);
      p = p * 2.07 + vec3(11.3, 7.1, 17.9);
      a *= 0.5;
    }
    return v;
  }
`;

const PLANET_VERT = /* glsl */ `
  varying vec3 vObjPos;
  varying vec3 vLocalNormal;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  uniform float uYScale;

  void main() {
    vObjPos = position;
    vLocalNormal = normalize(normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    // Correct normal for non-uniform oblate Y scaling
    vec3 correctedNormal = normalize(normal / vec3(1.0, uYScale, 1.0));
    vWorldNormal = normalize(mat3(modelMatrix) * correctedNormal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const PLANET_FRAG = /* glsl */ `
  ${GLSL_NOISE_3D}
  uniform int uBodyType; // 0: mercury, 1: venus, 2: mars, 3: jupiter, 4: saturn, 5: uranus, 6: neptune
  uniform vec3 uSunDir;
  uniform vec3 uLocalSunDir;
  uniform float uYScale;
  uniform float uLimbStrength;
  uniform float uEdgeSoftness;
  uniform float uPolarDarkening;
  uniform vec3 uHazeColor;
  uniform float uHazeStrength;
  uniform float uSaturation;
  uniform float uContrast;
  uniform float uBrightness;

  varying vec3 vObjPos;
  varying vec3 vLocalNormal;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  float saturnRingDensity(float t) {
    if (t < 0.0 || t > 1.0) return 0.0;
    if (t > 0.60 && t < 0.675) return 0.04; // Cassini Division
    if (t < 0.16) return 0.28; // C Ring
    if (t < 0.60) return 0.85; // B Ring
    return 0.62; // A Ring
  }

  vec3 gradeColor(vec3 col, float sat, float con, float bri) {
    float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col = mix(vec3(luma), col, sat);
    col = (col - 0.5) * con + 0.5;
    col *= bri;
    return clamp(col, 0.0, 1.5);
  }

  void main() {
    vec3 p = normalize(vObjPos);
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);

    float NdotL = clamp(dot(N, uSunDir), 0.0, 1.0);
    float NdotV = clamp(dot(N, V), 0.0, 1.0);

    vec3 albedo = vec3(0.8);

    if (uBodyType == 0) {
      // Mercury: cratered rocky gray-brown surface
      float baseN = fbm3(p * 4.5 + vec3(2.1));
      float craters = smoothstep(0.62, 0.74, noise3(p * 11.0));
      float fine = fbm3(p * 18.0);
      vec3 lightRock = vec3(0.64, 0.60, 0.56);
      vec3 darkRock = vec3(0.36, 0.33, 0.31);
      albedo = mix(darkRock, lightRock, smoothstep(0.32, 0.68, baseN));
      albedo *= 0.86 + 0.24 * fine;
      albedo = mix(albedo, vec3(0.26, 0.24, 0.22), craters * 0.38);
    } else if (uBodyType == 1) {
      // Venus: soft creamy-yellow sulfuric cloud deck
      float swirl = fbm3(p * 3.2 + vec3(0.0, p.y * 1.8, 0.0));
      vec3 c1 = vec3(0.95, 0.91, 0.80);
      vec3 c2 = vec3(0.86, 0.81, 0.68);
      albedo = mix(c2, c1, smoothstep(0.25, 0.75, swirl));
    } else if (uBodyType == 2) {
      // Mars: rusty ochre highlands, dark basaltic maria, white polar ice cap
      float n = fbm3(p * 3.8 + vec3(4.2));
      float detail = fbm3(p * 10.5);
      vec3 highland = vec3(0.80, 0.45, 0.28);
      vec3 maria = vec3(0.39, 0.22, 0.16);
      albedo = mix(highland, maria, smoothstep(0.45, 0.62, n));
      albedo *= 0.88 + 0.24 * detail;
      float polarCap = smoothstep(0.84, 0.92, abs(p.y) + (detail - 0.5) * 0.08);
      albedo = mix(albedo, vec3(0.95, 0.94, 0.93), polarCap);
    } else if (uBodyType == 3) {
      // Jupiter: soft cream/beige/taupe equatorial belts + subtle Great Red Spot
      float turb = fbm3(vec3(p.x * 3.8, p.y * 11.0, p.z * 3.8));
      float lat = p.y + (turb - 0.5) * 0.055;

      vec3 eqZone = vec3(0.93, 0.90, 0.84);
      vec3 belt = vec3(0.76, 0.62, 0.50);
      vec3 darkBelt = vec3(0.62, 0.48, 0.39);

      float bandWave = sin(lat * 20.0) * 0.5 + 0.5;
      float fineWave = sin(lat * 42.0 + turb * 2.5) * 0.5 + 0.5;
      albedo = mix(belt, eqZone, smoothstep(0.25, 0.75, bandWave));
      albedo = mix(albedo, darkBelt, smoothstep(0.65, 0.95, fineWave) * 0.42);
      // Brighten equatorial zone gently
      float eqGlow = exp(-pow(p.y * 5.2, 2.0));
      albedo = mix(albedo, vec3(0.96, 0.93, 0.87), eqGlow * 0.35);

      // Subtle Great Red Spot
      vec3 grsCenter = normalize(vec3(0.6, -0.36, 0.72));
      vec3 d = p - grsCenter;
      float grsDist = length(vec3(d.x * 0.85, d.y * 1.8, d.z * 0.85));
      float grsMask = 1.0 - smoothstep(0.08, 0.17, grsDist);
      albedo = mix(albedo, vec3(0.76, 0.46, 0.36), grsMask * 0.78);
    } else if (uBodyType == 4) {
      // Saturn: calm pastel butterscotch/beige bands
      float turb = fbm3(vec3(p.x * 3.0, p.y * 9.0, p.z * 3.0));
      float lat = p.y + (turb - 0.5) * 0.025;
      vec3 pale = vec3(0.92, 0.87, 0.75);
      vec3 ochre = vec3(0.80, 0.72, 0.57);
      float band = sin(lat * 18.0) * 0.5 + 0.5;
      albedo = mix(ochre, pale, smoothstep(0.25, 0.75, band));
    } else if (uBodyType == 5) {
      // Uranus: pale cyan-teal ice giant disc
      float band = sin(p.y * 8.0) * 0.5 + 0.5;
      albedo = mix(vec3(0.58, 0.82, 0.82), vec3(0.68, 0.89, 0.88), band);
    } else {
      // Neptune: deep pastel azure-cobalt with faint cloud streaks
      float streaks = fbm3(vec3(p.x * 2.5, p.y * 10.0, p.z * 2.5));
      albedo = mix(vec3(0.28, 0.46, 0.78), vec3(0.42, 0.62, 0.89), smoothstep(0.42, 0.75, streaks));
    }

    // Polar darkening & desaturation
    float polarFactor = pow(abs(vLocalNormal.y), 2.2) * uPolarDarkening;
    float albedoLuma = dot(albedo, vec3(0.2126, 0.7152, 0.0722));
    albedo = mix(albedo, vec3(albedoLuma * 0.68), clamp(polarFactor, 0.0, 0.85));

    // Telescope color grading (remove cartoony oversaturation)
    albedo = gradeColor(albedo, uSaturation, uContrast, uBrightness);

    // 1. Correct positive-exponent Limb Darkening: center bright, limb dark
    float limbDark = pow(max(NdotV, 0.0001), uLimbStrength);

    // 2. Solar diffuse lighting with near-zero ambient for crisp phases
    float diffuse = 0.012 + 1.05 * NdotL;

    // Saturn ring shadow cast onto Saturn's globe
    float ringShadow = 1.0;
    if (uBodyType == 4 && abs(uLocalSunDir.y) > 0.001) {
      vec3 objSurf = vObjPos * vec3(1.0, uYScale, 1.0);
      float tPlane = -objSurf.y / uLocalSunDir.y;
      if (tPlane > 0.0) {
        vec3 hit = objSurf + uLocalSunDir * tPlane;
        float rHit = length(hit.xz);
        float tRing = (rHit - 1.23) / (2.27 - 1.23);
        float dens = saturnRingDensity(tRing);
        ringShadow = 1.0 - dens * 0.72;
      }
    }

    // 3. Atmospheric rim haze on sunlit limb
    float haze = pow(1.0 - NdotV, 2.4) * uHazeStrength * (0.15 + 0.85 * NdotL);

    vec3 color = albedo * diffuse * limbDark * ringShadow + uHazeColor * haze;

    // 4. Outer silhouette feathering
    float edgeAlpha = smoothstep(0.0, uEdgeSoftness, NdotV);

    gl_FragColor = vec4(color, edgeAlpha);
  }
`;

const SATURN_RING_VERT = /* glsl */ `
  varying vec3 vLocalRingPos;

  void main() {
    vLocalRingPos = position;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SATURN_RING_FRAG = /* glsl */ `
  uniform float uInnerR;
  uniform float uOuterR;
  uniform float uPlanetR;
  uniform float uYScale;
  uniform vec3 uLocalSunDir;
  varying vec3 vLocalRingPos;

  void main() {
    float r = length(vLocalRingPos.xy);
    float t = (r - uInnerR) / (uOuterR - uInnerR);
    if (t < 0.0 || t > 1.0) discard;

    vec3 ringCol = vec3(0.84, 0.78, 0.67);
    float alpha = 0.0;

    if (t < 0.16) {
      ringCol = vec3(0.62, 0.57, 0.50);
      alpha = mix(0.08, 0.30, t / 0.16);
    } else if (t < 0.60) {
      float ringlets = 0.88 + 0.12 * sin(t * 240.0) * cos(t * 95.0);
      ringCol = vec3(0.90, 0.85, 0.75) * ringlets;
      alpha = 0.85 * (0.9 + 0.1 * sin(t * 160.0));
    } else if (t < 0.675) {
      // Cassini Division
      ringCol = vec3(0.25, 0.23, 0.20);
      alpha = 0.04;
    } else {
      float ringlets = 0.90 + 0.10 * sin(t * 210.0);
      ringCol = vec3(0.80, 0.75, 0.66) * ringlets;
      alpha = 0.62;
      if (t > 0.90 && t < 0.918) {
        alpha = 0.06; // Encke Gap
      }
      if (t > 0.97) {
        alpha *= (1.0 - t) / 0.03;
      }
    }

    // Ray-Sphere (Oblate Ellipsoid) intersection for razor-sharp shadow
    vec3 rayOrig = vec3(vLocalRingPos.x, 0.0, -vLocalRingPos.y);
    vec3 invScale = vec3(1.0, 1.0 / uYScale, 1.0);
    vec3 ro = rayOrig * invScale;
    vec3 rd = normalize(uLocalSunDir * invScale);

    float b = dot(ro, rd);
    float c = dot(ro, ro) - uPlanetR * uPlanetR;
    float disc = b * b - c;
    float shadow = 1.0;
    if (disc >= 0.0) {
      float tHit = -b - sqrt(disc);
      if (tHit > 0.0) {
        shadow = mix(0.03, 1.0, 1.0 - smoothstep(0.0, 0.015 * uPlanetR * uPlanetR, disc));
      }
    }

    gl_FragColor = vec4(ringCol * (0.02 + 0.98 * shadow), alpha);
  }
`;

const OPTICAL_EYEPIECE_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uSeeingStrength: { value: 0.0012 },
    uChromaticStrength: { value: 0.0016 },
    uAspect: { value: 1.0 },
    uTexelSize: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uSeeingStrength;
    uniform float uChromaticStrength;
    uniform float uAspect;
    uniform vec2 uTexelSize;
    varying vec2 vUv;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float noise2(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
        mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
        f.y
      );
    }

    vec3 sampleSoft(vec2 uv) {
      // Subtle 5-tap optical softening so CG details feel like real optics
      vec2 off = uTexelSize * 0.75;
      vec3 c = texture2D(tDiffuse, uv).rgb * 0.52;
      c += texture2D(tDiffuse, uv + vec2(off.x, 0.0)).rgb * 0.12;
      c += texture2D(tDiffuse, uv - vec2(off.x, 0.0)).rgb * 0.12;
      c += texture2D(tDiffuse, uv + vec2(0.0, off.y)).rgb * 0.12;
      c += texture2D(tDiffuse, uv - vec2(0.0, off.y)).rgb * 0.12;
      return c;
    }

    void main() {
      vec2 centered = vUv - 0.5;
      centered.x *= uAspect;
      float dist = length(centered);

      // Circular Eyepiece Field Stop Vignette
      float radius = 0.41;
      float fieldStop = 1.0 - smoothstep(radius - 0.015, radius + 0.005, dist);
      if (fieldStop <= 0.001) {
        gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
        return;
      }

      // 1. Atmospheric Seeing shimmer
      float nx = noise2(vUv * 18.0 + vec2(uTime * 3.8, uTime * 2.1)) - 0.5;
      float ny = noise2(vUv * 18.0 + vec2(-uTime * 2.9, uTime * 4.3)) - 0.5;
      vec2 seeingOffset = vec2(nx, ny) * uSeeingStrength;

      // 2. Subtle Chromatic Aberration + Optical Softening
      vec2 dir = normalize(centered + vec2(1e-5));
      float ca = uChromaticStrength * (0.25 + dist * 2.0);
      vec2 uvBase = vUv + seeingOffset;

      float r = sampleSoft(uvBase + dir * ca).r;
      float g = sampleSoft(uvBase).g;
      float b = sampleSoft(uvBase - dir * ca).b;

      float edgeDark = 1.0 - smoothstep(radius * 0.68, radius, dist) * 0.35;
      vec3 col = vec3(r, g, b) * edgeDark * fieldStop;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

function EyepiecePostProcessing({
  magnification,
  altitudeDeg,
}: {
  magnification: number;
  altitudeDeg: number;
}) {
  const { gl, scene, camera, size } = useThree();
  const opticalPassRef = useRef<ShaderPass | null>(null);

  const composer = useMemo(() => {
    const comp = new EffectComposer(gl);
    comp.setSize(size.width, size.height);

    const renderPass = new RenderPass(scene, camera);
    comp.addPass(renderPass);

    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(size.width, size.height),
      0.3,
      0.55,
      0.72
    );
    comp.addPass(bloomPass);

    const opticalPass = new ShaderPass(OPTICAL_EYEPIECE_SHADER);
    opticalPassRef.current = opticalPass;
    comp.addPass(opticalPass);

    const outputPass = new OutputPass();
    comp.addPass(outputPass);

    return comp;
  }, [gl, scene, camera]);

  useEffect(() => {
    composer.setSize(size.width, size.height);
    if (opticalPassRef.current) {
      opticalPassRef.current.uniforms.uAspect.value = size.width / Math.max(1, size.height);
      opticalPassRef.current.uniforms.uTexelSize.value.set(
        1 / Math.max(1, size.width),
        1 / Math.max(1, size.height)
      );
    }
  }, [composer, size.width, size.height]);

  useEffect(() => {
    return () => {
      composer.dispose();
    };
  }, [composer]);

  useFrame(({ clock }) => {
    if (opticalPassRef.current) {
      const sinAlt = Math.max(0.18, Math.sin(THREE.MathUtils.degToRad(Math.max(5, altitudeDeg))));
      const airmass = 1.0 / sinAlt;
      const magFactor = magnification / 100;
      opticalPassRef.current.uniforms.uTime.value = clock.getElapsedTime();
      opticalPassRef.current.uniforms.uSeeingStrength.value = THREE.MathUtils.clamp(
        0.00055 * magFactor * airmass,
        0.0002,
        0.0032
      );
      opticalPassRef.current.uniforms.uAspect.value = size.width / Math.max(1, size.height);
    }
    composer.render();
  }, 1);

  return null;
}

function EyepieceCameraController({
  planetPos,
  visualRadius,
  bodyId,
  magnification,
  pan,
}: {
  planetPos: THREE.Vector3;
  visualRadius: number;
  bodyId: string;
  magnification: number;
  pan: { x: number; y: number };
}) {
  const { camera } = useThree();

  const baseFov = useMemo(() => {
    const spanMultiplier = bodyId === "saturn" ? 6.2 : bodyId === "jupiter" ? 5.0 : 3.6;
    const halfAngleRad = Math.atan((visualRadius * spanMultiplier) / SAFE_TELESCOPE_DISTANCE);
    return THREE.MathUtils.radToDeg(halfAngleRad * 2);
  }, [visualRadius, bodyId]);

  useFrame((_, delta) => {
    const persp = camera as THREE.PerspectiveCamera;
    const targetFov = THREE.MathUtils.clamp(baseFov * (100 / magnification), 0.0005, 15);
    persp.fov = THREE.MathUtils.lerp(persp.fov, targetFov, Math.min(1, delta * 12));
    persp.updateProjectionMatrix();

    persp.position.set(0, 0, 0);
    const dir = planetPos.clone().normalize();
    const worldUp = new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(dir, worldUp).normalize();
    const up = new THREE.Vector3().crossVectors(right, dir).normalize();

    const panWorldScale =
      SAFE_TELESCOPE_DISTANCE *
      Math.tan(THREE.MathUtils.degToRad(persp.fov * 0.5)) *
      0.0025;
    const target = planetPos
      .clone()
      .addScaledVector(right, -pan.x * panWorldScale)
      .addScaledVector(up, pan.y * panWorldScale);

    persp.lookAt(target);
  });

  return null;
}

function PlanetSystem({
  bodyId,
  state,
}: {
  bodyId: string;
  state: PlanetTelescopeState;
}) {
  const preset = PLANET_CONFIG[bodyId] ?? PLANET_CONFIG.jupiter;

  const localSunDir = useMemo(() => {
    return state.sunDir.clone().applyQuaternion(state.axisQuat.clone().invert()).normalize();
  }, [state.sunDir, state.axisQuat]);

  const planetUniforms = useMemo(
    () => ({
      uBodyType: { value: preset.bodyType },
      uSunDir: { value: state.sunDir.clone() },
      uLocalSunDir: { value: localSunDir.clone() },
      uYScale: { value: state.yScale },
      uLimbStrength: { value: preset.limbStrength },
      uEdgeSoftness: { value: preset.edgeSoftness },
      uPolarDarkening: { value: preset.polarDarkening },
      uHazeColor: { value: new THREE.Color(preset.hazeColor) },
      uHazeStrength: { value: preset.hazeStrength },
      uSaturation: { value: preset.saturation },
      uContrast: { value: preset.contrast },
      uBrightness: { value: preset.brightness },
    }),
    [preset, state.sunDir, localSunDir, state.yScale]
  );

  const ringInnerR = state.visualRadius * 1.23;
  const ringOuterR = state.visualRadius * 2.27;

  const ringUniforms = useMemo(
    () => ({
      uInnerR: { value: ringInnerR },
      uOuterR: { value: ringOuterR },
      uPlanetR: { value: state.visualRadius },
      uYScale: { value: state.yScale },
      uLocalSunDir: { value: localSunDir.clone() },
    }),
    [ringInnerR, ringOuterR, state.visualRadius, state.yScale, localSunDir]
  );

  return (
    <group>
      {/* Solar directional light synced to HelioVector + near-zero ambient */}
      <ambientLight intensity={0.02} />
      <directionalLight
        position={[
          state.position.x + state.sunDir.x * 50,
          state.position.y + state.sunDir.y * 50,
          state.position.z + state.sunDir.z * 50,
        ]}
        intensity={2.4}
      />

      {/* Planet axial tilt group (true north pole aligned with Astronomy.RotationAxis) */}
      <group position={state.position} quaternion={state.axisQuat}>
        <group rotation={[0, state.spinRad, 0]}>
          <mesh scale={[1, state.yScale, 1]}>
            <sphereGeometry args={[state.visualRadius, 64, 48]} />
            <shaderMaterial
              transparent
              uniforms={planetUniforms}
              vertexShader={PLANET_VERT}
              fragmentShader={PLANET_FRAG}
            />
          </mesh>
        </group>

        {/* Saturn's Rings with radial 1D shader + razor-sharp Ray-Sphere shadow */}
        {bodyId === "saturn" && (
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[ringOuterR * 2.1, ringOuterR * 2.1, 1, 1]} />
            <shaderMaterial
              transparent
              side={THREE.DoubleSide}
              depthWrite={false}
              uniforms={ringUniforms}
              vertexShader={SATURN_RING_VERT}
              fragmentShader={SATURN_RING_FRAG}
            />
          </mesh>
        )}
      </group>

      {/* Jupiter's 4 Galilean Moons (Io, Europa, Ganymede, Callisto) */}
      {state.moons.map((moon) => (
        <group key={moon.name} position={moon.position}>
          <mesh>
            <sphereGeometry args={[moon.radius, 16, 16]} />
            <meshBasicMaterial color={moon.color} />
          </mesh>
          <mesh>
            <sphereGeometry args={[moon.radius * 2.5, 12, 12]} />
            <meshBasicMaterial
              color={moon.color}
              transparent
              opacity={0.3}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function EyepieceStarfield({ center }: { center: THREE.Vector3 }) {
  const geom = useMemo(() => {
    const count = 180;
    const positions = new Float32Array(count * 3);
    const dir = center.clone().normalize();
    const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
    const up = new THREE.Vector3().crossVectors(right, dir).normalize();

    for (let i = 0; i < count; i++) {
      const rx = (((Math.sin(i * 127.1) * 43758.5453) % 1 + 1) % 1 - 0.5) * 18;
      const ry = (((Math.sin(i * 269.5) * 43758.5453) % 1 + 1) % 1 - 0.5) * 18;
      const p = dir
        .clone()
        .multiplyScalar(140)
        .addScaledVector(right, rx)
        .addScaledVector(up, ry);
      positions[i * 3] = p.x;
      positions[i * 3 + 1] = p.y;
      positions[i * 3 + 2] = p.z;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return g;
  }, [center]);

  return (
    <points geometry={geom}>
      <pointsMaterial size={0.14} color="#dbeafe" transparent opacity={0.6} sizeAttenuation />
    </points>
  );
}

export function PlanetTelescopeCanvas({
  telescope,
  magnification,
  pan,
}: {
  telescope: VisibleTelescope;
  magnification: number;
  pan: { x: number; y: number };
}) {
  const isAdmin = useObservatoryStore((s) => s.isAdmin);
  const adminTimeOverride = useObservatoryStore((s) => s.adminTimeOverride);
  const effectiveTimeMs = isAdmin && adminTimeOverride ? adminTimeOverride.getTime() : null;

  const state = useMemo(
    () =>
      getPlanetTelescopeState(
        telescope.id,
        effectiveTimeMs !== null ? new Date(effectiveTimeMs) : new Date()
      ),
    [telescope.id, effectiveTimeMs]
  );

  if (!state) return null;

  return (
    <div className="absolute inset-0">
      <Canvas
        dpr={[1, 2]}
        camera={{ fov: 0.5, near: 1, far: 250, position: [0, 0, 0] }}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}
      >
        <color attach="background" args={["#000000"]} />
        <EyepieceCameraController
          planetPos={state.position}
          visualRadius={state.visualRadius}
          bodyId={telescope.id}
          magnification={magnification}
          pan={pan}
        />
        <EyepieceStarfield center={state.position} />
        <PlanetSystem bodyId={telescope.id} state={state} />
        <EyepiecePostProcessing
          magnification={magnification}
          altitudeDeg={telescope.altitude}
        />
      </Canvas>
    </div>
  );
}
