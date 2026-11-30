import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useObservatoryStore } from "../../store/useObservatoryStore";
import type { VisibleTelescope } from "../../types/observatory";

interface PlayerControllerProps {
  visibleTelescopes: VisibleTelescope[];
  onSendMove: (
    x: number,
    y: number,
    z: number,
    rotY: number,
    isMoving: boolean,
    isLying: boolean
  ) => void;
  onActivateTelescope: (tel: VisibleTelescope) => void;
}

const ROOFTOP_LIMIT = 12.6;
const MOVE_SPEED = 4.6;

// Camera defaults & limits
const DEFAULT_CAM_AZIMUTH = 0; // behind character at +Z looking North (-Z)
const DEFAULT_CAM_PITCH = -0.32; // slight downward angle
const DEFAULT_CAM_DIST = 6.8;
const MIN_CAM_DIST = 2.6;
const MAX_CAM_DIST = 14.0;
const MIN_CAM_PITCH = -1.1; // looking down at rooftop
const MAX_CAM_PITCH = 1.42; // +81 deg looking almost straight up at zenith!

export function PlayerController({
  visibleTelescopes,
  onSendMove,
  onActivateTelescope,
}: PlayerControllerProps) {
  const { camera, gl } = useThree();
  const keysRef = useRef<Record<string, boolean>>({});
  const posRef = useRef(new THREE.Vector3(0, 0, 3.5));
  const velYRef = useRef(0);
  const rotYRef = useRef(Math.PI);
  const lastNetSentRef = useRef(0);
  const wasMovingRef = useRef(false);
  const prevLyingRef = useRef(false);
  const telescopesRef = useRef(visibleTelescopes);
  telescopesRef.current = visibleTelescopes;

  // WoW-style spherical camera state with sky-gazing pitch
  const camAzimuth = useRef(DEFAULT_CAM_AZIMUTH);
  const camPitch = useRef(DEFAULT_CAM_PITCH);
  const camDist = useRef(DEFAULT_CAM_DIST);
  const isDragging = useRef(false);
  const prevMouseX = useRef(0);
  const prevMouseY = useRef(0);

  const setLocalPosition = useObservatoryStore((s) => s.setLocalPosition);
  const setNearTelescopeId = useObservatoryStore((s) => s.setNearTelescopeId);
  const setIsLying = useObservatoryStore((s) => s.setIsLying);
  const setIsSkyGazing = useObservatoryStore((s) => s.setIsSkyGazing);
  const prevSkyGazingRef = useRef(false);

  // --- Mouse & Scroll handlers ---
  useEffect(() => {
    const canvas = gl.domElement;

    const onMouseDown = (e: MouseEvent) => {
      if (e.button === 0 || e.button === 2) {
        isDragging.current = true;
        prevMouseX.current = e.clientX;
        prevMouseY.current = e.clientY;
        if (e.button === 2) e.preventDefault();
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!isDragging.current) return;
      const dx = e.clientX - prevMouseX.current;
      const dy = e.clientY - prevMouseY.current;
      prevMouseX.current = e.clientX;
      prevMouseY.current = e.clientY;

      if (Math.abs(dx) + Math.abs(dy) > 0) {
        canvas.style.cursor = "grabbing";
      }

      camAzimuth.current -= dx * 0.006;
      // Dragging mouse up (dy < 0) tilts view UP toward the stars; dragging down (dy > 0) looks down
      camPitch.current = THREE.MathUtils.clamp(
        camPitch.current - dy * 0.0055,
        MIN_CAM_PITCH,
        MAX_CAM_PITCH
      );
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 0 || e.button === 2) {
        isDragging.current = false;
        canvas.style.cursor = "";
      }
    };

    const onWheel = (e: WheelEvent) => {
      const state = useObservatoryStore.getState();
      if (state.activeTelescopeId !== null) return;
      camDist.current = THREE.MathUtils.clamp(
        camDist.current + e.deltaY * 0.008,
        MIN_CAM_DIST,
        MAX_CAM_DIST
      );
      e.preventDefault();
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    canvas.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    canvas.addEventListener("wheel", onWheel, { passive: false });
    canvas.addEventListener("contextmenu", onContextMenu);

    return () => {
      canvas.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
      canvas.removeEventListener("wheel", onWheel);
      canvas.removeEventListener("contextmenu", onContextMenu);
    };
  }, [gl]);

  // --- Keyboard handlers ---
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const state = useObservatoryStore.getState();
      if (state.isChatFocused || state.activeModal !== "none") return;
      if (state.activeTelescopeId !== null) return;

      const code = e.code;
      keysRef.current[code] = true;

      // X key: toggle lying down to stargaze!
      if (code === "KeyX" && !e.repeat) {
        const nextLying = !state.localPosition.isLying;
        setIsLying(nextLying);
        if (nextLying && camPitch.current < 0.45) {
          camPitch.current = 0.92; // tilt up ~53 deg at night sky
        } else if (!nextLying && camPitch.current > 0.35) {
          camPitch.current = DEFAULT_CAM_PITCH;
        }
        onSendMove(
          posRef.current.x,
          posRef.current.y,
          posRef.current.z,
          rotYRef.current,
          false,
          nextLying
        );
      }

      if (code === "Space" && posRef.current.y <= 0.001 && !state.localPosition.isLying) {
        velYRef.current = 5.2;
      }

      if (code === "KeyF" && !e.repeat) {
        if (state.nearTelescopeId !== null) {
          const tel = telescopesRef.current.find((t) => t.id === state.nearTelescopeId);
          if (tel) onActivateTelescope(tel);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [onActivateTelescope, onSendMove, setIsLying]);

  // --- Per-frame update ---
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const store = useObservatoryStore.getState();
    if (store.activeTelescopeId !== null) return;

    const isLying = store.localPosition.isLying;
    if (isLying && !prevLyingRef.current && camPitch.current < 0.45) {
      camPitch.current = 0.92;
    }
    prevLyingRef.current = isLying;

    const keys = keysRef.current;
    let isMoving = false;

    if (!store.isChatFocused && store.activeModal === "none") {
      // WoW-style Q/E camera yaw rotation (works both standing and lying!)
      const turnSpeed = 2.0;
      if (keys["KeyQ"]) camAzimuth.current += turnSpeed * dt;
      if (keys["KeyE"]) camAzimuth.current -= turnSpeed * dt;

      if (isLying) {
        // While lying down, WASD/Arrows pan gaze smoothly across the night sky
        const skyPanSpeed = 1.4;
        if (keys["KeyW"] || keys["ArrowUp"]) {
          camPitch.current = Math.min(MAX_CAM_PITCH, camPitch.current + skyPanSpeed * dt);
        }
        if (keys["KeyS"] || keys["ArrowDown"]) {
          camPitch.current = Math.max(-0.1, camPitch.current - skyPanSpeed * dt);
        }
        if (keys["KeyA"] || keys["ArrowLeft"]) camAzimuth.current += skyPanSpeed * dt;
        if (keys["KeyD"] || keys["ArrowRight"]) camAzimuth.current -= skyPanSpeed * dt;
      } else {
        // Standing WASD movement relative to camera azimuth
        let inputX = 0;
        let inputZ = 0;
        if (keys["KeyW"] || keys["ArrowUp"]) inputZ -= 1;
        if (keys["KeyS"] || keys["ArrowDown"]) inputZ += 1;
        if (keys["KeyA"] || keys["ArrowLeft"]) inputX -= 1;
        if (keys["KeyD"] || keys["ArrowRight"]) inputX += 1;

        isMoving = inputX !== 0 || inputZ !== 0;

        if (isMoving) {
          const azimuth = camAzimuth.current;
          const forwardX = -Math.sin(azimuth);
          const forwardZ = -Math.cos(azimuth);
          const rightX = -forwardZ;
          const rightZ = forwardX;

          const moveX = forwardX * -inputZ + rightX * inputX;
          const moveZ = forwardZ * -inputZ + rightZ * inputX;
          const len = Math.hypot(moveX, moveZ) || 1;

          posRef.current.x = THREE.MathUtils.clamp(
            posRef.current.x + (moveX / len) * MOVE_SPEED * dt,
            -ROOFTOP_LIMIT,
            ROOFTOP_LIMIT
          );
          posRef.current.z = THREE.MathUtils.clamp(
            posRef.current.z + (moveZ / len) * MOVE_SPEED * dt,
            -ROOFTOP_LIMIT,
            ROOFTOP_LIMIT
          );

          rotYRef.current = Math.atan2(moveX / len, moveZ / len);
        }
      }
    }

    // Jump physics
    if (posRef.current.y > 0 || velYRef.current !== 0) {
      posRef.current.y += velYRef.current * dt;
      velYRef.current -= 15.5 * dt;
      if (posRef.current.y <= 0) {
        posRef.current.y = 0;
        velYRef.current = 0;
      }
    }

    // --- Camera positioning (supports looking straight up at zenith!) ---
    const az = camAzimuth.current;
    const pitch = camPitch.current;
    const forwardX = -Math.sin(az);
    const forwardZ = -Math.cos(az);
    const cosPitch = Math.cos(pitch);
    const sinPitch = Math.sin(pitch);

    const headPos = new THREE.Vector3(
      posRef.current.x,
      posRef.current.y + 1.15,
      posRef.current.z
    );

    const desiredCamPos = new THREE.Vector3();
    const lookTarget = new THREE.Vector3();

    if (isLying) {
      // Cozy stargazing camera slightly above lying character, looking straight into the sky
      desiredCamPos.set(
        posRef.current.x - forwardX * 0.45,
        0.78,
        posRef.current.z - forwardZ * 0.45
      );
      lookTarget.set(
        desiredCamPos.x + forwardX * cosPitch * 20,
        desiredCamPos.y + sinPitch * 20,
        desiredCamPos.z + forwardZ * cosPitch * 20
      );
    } else if (pitch <= 0) {
      // Looking level or down at rooftop: normal 3rd-person orbit behind character
      desiredCamPos.set(
        headPos.x - forwardX * cosPitch * camDist.current,
        headPos.y - sinPitch * camDist.current,
        headPos.z - forwardZ * cosPitch * camDist.current
      );
      lookTarget.copy(headPos);
    } else {
      // Looking UP at the night sky while standing: pull camera near shoulder & lift gaze up!
      const upFactor = Math.min(1, pitch / 0.85);
      const effectiveDist = THREE.MathUtils.lerp(camDist.current, 1.35, upFactor);
      desiredCamPos.set(
        headPos.x - forwardX * cosPitch * effectiveDist,
        Math.max(0.65, headPos.y - sinPitch * effectiveDist * 0.25),
        headPos.z - forwardZ * cosPitch * effectiveDist
      );
      const skyLook = new THREE.Vector3(
        desiredCamPos.x + forwardX * cosPitch * 20,
        desiredCamPos.y + sinPitch * 20,
        desiredCamPos.z + forwardZ * cosPitch * 20
      );
      const blend = Math.min(1, pitch / 0.25);
      lookTarget.lerpVectors(headPos, skyLook, blend);
    }

    camera.position.lerp(desiredCamPos, Math.min(1, dt * 12));
    camera.lookAt(lookTarget);

    // Hide self avatar/nametag when looking up at the night sky or lying down
    const skyGazing = isLying || pitch > 0.32;
    if (skyGazing !== prevSkyGazingRef.current) {
      prevSkyGazingRef.current = skyGazing;
      setIsSkyGazing(skyGazing);
    }

    // Telescope proximity check
    let closestId: string | null = null;
    let closestDist = 2.3;
    for (const tel of telescopesRef.current) {
      const dx = posRef.current.x - tel.rooftopPos[0];
      const dz = posRef.current.z - tel.rooftopPos[2];
      const d = Math.hypot(dx, dz);
      if (d < closestDist) {
        closestDist = d;
        closestId = tel.id;
      }
    }
    if (closestId !== store.nearTelescopeId) {
      setNearTelescopeId(closestId);
    }

    setLocalPosition({
      x: posRef.current.x,
      y: posRef.current.y,
      z: posRef.current.z,
      rotY: rotYRef.current,
      isMoving,
      isLying,
    });

    const now = state.clock.elapsedTime;
    if ((isMoving || posRef.current.y > 0 || wasMovingRef.current) && now - lastNetSentRef.current > 0.08) {
      lastNetSentRef.current = now;
      wasMovingRef.current = isMoving || posRef.current.y > 0;
      onSendMove(posRef.current.x, posRef.current.y, posRef.current.z, rotYRef.current, isMoving, isLying);
    }
  });

  return null;
}
