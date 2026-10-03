<script lang="ts">
  import type { Snippet } from "svelte";
  import { T, useTask, useThrelte } from "@threlte/core";
  import {
    EquirectangularReflectionMapping,
    Euler,
    MathUtils,
    type PerspectiveCamera,
    Quaternion,
    Vector2,
    Vector3,
  } from "three";
  import { EXRLoader } from "three/examples/jsm/loaders/EXRLoader.js";
  import Model from "./model.svelte";

  type Props = {
    screen: Snippet;
    playButton: Snippet;
  };

  let { screen, playButton }: Props = $props();

  const FOV = 30;
  const DESK_DISTANCE = 0.58;
  const IPOD_WIDTH = 0.062;
  const MIN_IPOD_PX = 250;
  const MAX_WIDTH_SHARE = 0.8;
  const SWAY = 0.02;
  const EASE = 5;
  const SETTLED = 0.00005;
  const TURN_PER_PIXEL = 0.006;
  const MAX_TURN = 0.75;

  const { scene, size, dom, canvas } = useThrelte();
  const lean = new Vector2();
  const turn = new Vector2();
  const grip = new Vector2();
  const prefersStill = matchMedia("(prefers-reduced-motion: reduce)").matches;

  let camera = $state<PerspectiveCamera>();
  let homeDistance = DESK_DISTANCE;
  let isTurning = false;

  const reflectStudio = async () => {
    const studio = await new EXRLoader().loadAsync("/models/studio.exr");
    studio.mapping = EquirectangularReflectionMapping;
    scene.environment = studio;
    scene.environmentIntensity = 0.5;
    scene.environmentRotation.x = Math.PI / 2;
  };

  const fitDistance = (width: number, height: number) => {
    const halfView = Math.tan(MathUtils.degToRad(FOV / 2));
    const readable = (IPOD_WIDTH * height) / (2 * halfView * MIN_IPOD_PX);
    const contained = (IPOD_WIDTH * height) / (2 * halfView * MAX_WIDTH_SHARE * width);
    return Math.max(contained, Math.min(DESK_DISTANCE, readable));
  };

  const orbit = () => {
    const goal = new Quaternion().setFromEuler(new Euler(turn.y, turn.x, 0));
    const sway = isTurning ? new Vector3() : new Vector3(lean.x * SWAY, lean.y * SWAY, 0);
    return {
      position: new Vector3(0, 0, homeDistance).add(sway).applyQuaternion(goal),
      up: new Vector3(0, 1, 0).applyQuaternion(goal),
    };
  };

  const swaying = useTask(
    (delta) => {
      if (!camera) return;
      const goal = orbit();
      const ease = 1 - Math.exp(-EASE * delta);
      camera.position.lerp(goal.position, ease);
      camera.up.lerp(goal.up, ease).normalize();
      camera.lookAt(0, 0, 0);
      if (camera.position.distanceTo(goal.position) < SETTLED) swaying.stop();
    },
    { autoStart: false },
  );

  const settleCamera = (distance: number) => {
    homeDistance = distance;
    swaying.start();
  };

  const followPointer = (event: PointerEvent) => {
    if (event.buttons || event.pointerType !== "mouse") return;
    lean.set((event.clientX / innerWidth) * 2 - 1, -(event.clientY / innerHeight) * 2 + 1);
    swaying.start();
  };

  const startTurning = (event: PointerEvent) => {
    if (event.target !== canvas) return;
    event.preventDefault();
    isTurning = true;
    grip.set(event.clientX, event.clientY);
    dom.setPointerCapture(event.pointerId);
    dom.style.cursor = "grabbing";
  };

  const keepTurning = (event: PointerEvent) => {
    if (!isTurning) return;
    const clamp = (angle: number) => MathUtils.clamp(angle, -MAX_TURN, MAX_TURN);
    turn.x = clamp(turn.x - (event.clientX - grip.x) * TURN_PER_PIXEL);
    turn.y = clamp(turn.y - (event.clientY - grip.y) * TURN_PER_PIXEL);
    grip.set(event.clientX, event.clientY);
    swaying.start();
  };

  const stopTurning = (event: PointerEvent) => {
    if (!isTurning) return;
    isTurning = false;
    dom.releasePointerCapture(event.pointerId);
    dom.style.cursor = "";
    turn.set(0, 0);
    swaying.start();
  };

  reflectStudio();

  $effect(() => settleCamera(fitDistance($size.width, $size.height)));

  $effect(() => {
    if (prefersStill) return;
    addEventListener("pointermove", followPointer);
    return () => removeEventListener("pointermove", followPointer);
  });

  $effect(() => {
    dom.addEventListener("pointerdown", startTurning);
    dom.addEventListener("pointermove", keepTurning);
    dom.addEventListener("pointerup", stopTurning);
    dom.addEventListener("pointercancel", stopTurning);
    return () => {
      dom.removeEventListener("pointerdown", startTurning);
      dom.removeEventListener("pointermove", keepTurning);
      dom.removeEventListener("pointerup", stopTurning);
      dom.removeEventListener("pointercancel", stopTurning);
    };
  });
</script>

<T.PerspectiveCamera
  makeDefault
  bind:ref={camera}
  fov={FOV}
  near={0.01}
  far={10}
  position={[0, 0, DESK_DISTANCE]}
/>

<T.SpotLight
  position={[-0.06, 0.09, 0.55]}
  angle={0.2}
  penumbra={1}
  decay={2}
  intensity={0.35}
  castShadow
  shadow.mapSize={[2048, 2048]}
  shadow.bias={-0.0002}
  shadow.radius={6}
  shadow.camera.near={0.1}
  shadow.camera.far={1}
/>

<T.DirectionalLight position={[0.3, 1, 0.15]} intensity={0.25} />

<T.Mesh position.z={-0.0106} receiveShadow>
  <T.PlaneGeometry args={[4, 4]} />
  <T.MeshStandardMaterial color="#3c3c3c" roughness={0.9} envMapIntensity={0} />
</T.Mesh>

<Model {screen} {playButton} />
