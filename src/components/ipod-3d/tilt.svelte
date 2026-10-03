<script lang="ts">
  import type { Snippet } from "svelte";
  import { T, useTask, useThrelte } from "@threlte/core";
  import { type Box3, Euler, type Group, MathUtils, Quaternion, Raycaster, Vector2, Vector3 } from "three";
  import { aimRay } from "./aim";

  type Props = {
    body: Box3;
    parts: Box3[];
    children: Snippet;
  };

  let { body, parts, children }: Props = $props();

  const LEAN = 0.06;
  const EASE = 5;
  const SETTLED = 0.0001;
  const TURN_PER_PIXEL = 0.006;
  const MAX_TURN = 0.75;

  const { dom, canvas, camera } = useThrelte();
  const raycaster = new Raycaster();
  const lean = new Vector2();
  const turn = new Vector2();
  const grip = new Vector2();
  const prefersStill = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const cornersOf = ({ min, max }: Box3) =>
    [min, max].flatMap((a) => [min, max].flatMap((b) => [min, max].map((c) => new Vector3(a.x, b.y, c.z))));
  const pivot = $derived(body.getCenter(new Vector3()));
  const corners = $derived(parts.flatMap(cornersOf).map((corner) => corner.sub(pivot)));
  const lowest = $derived(Math.min(...corners.map((corner) => corner.z)));

  let holder = $state<Group>();
  let isTurning = false;

  const aim = () => {
    const leaning = isTurning ? new Vector2() : lean.clone().multiplyScalar(LEAN);
    return new Quaternion().setFromEuler(new Euler(turn.y - leaning.y, turn.x + leaning.x, 0));
  };

  const liftFor = (rotation: Quaternion) => {
    const dipped = Math.min(...corners.map((corner) => corner.clone().applyQuaternion(rotation).z));
    return Math.max(0, lowest - dipped);
  };

  const tilting = useTask(
    (delta) => {
      if (!holder) return;
      const goal = aim();
      holder.quaternion.slerp(goal, 1 - Math.exp(-EASE * delta));
      holder.position.z = pivot.z + liftFor(holder.quaternion);
      if (holder.quaternion.angleTo(goal) < SETTLED) tilting.stop();
    },
    { autoStart: false },
  );

  const touchesIpod = (event: PointerEvent) => {
    if (!holder || event.target !== canvas) return false;
    aimRay(raycaster, event, canvas, camera.current);
    return raycaster.intersectObject(holder, true).length > 0;
  };

  const followPointer = (event: PointerEvent) => {
    if (event.buttons || event.pointerType !== "mouse") return;
    lean.set((event.clientX / innerWidth) * 2 - 1, -(event.clientY / innerHeight) * 2 + 1);
    tilting.start();
  };

  const startTurning = (event: PointerEvent) => {
    if (!touchesIpod(event)) return;
    event.preventDefault();
    isTurning = true;
    grip.set(event.clientX, event.clientY);
    dom.setPointerCapture(event.pointerId);
    dom.style.cursor = "grabbing";
  };

  const keepTurning = (event: PointerEvent) => {
    if (!isTurning) {
      dom.style.cursor = touchesIpod(event) ? "grab" : "";
      return;
    }
    const clamp = (angle: number) => MathUtils.clamp(angle, -MAX_TURN, MAX_TURN);
    turn.x = clamp(turn.x + (event.clientX - grip.x) * TURN_PER_PIXEL);
    turn.y = clamp(turn.y + (event.clientY - grip.y) * TURN_PER_PIXEL);
    grip.set(event.clientX, event.clientY);
    tilting.start();
  };

  const stopTurning = (event: PointerEvent) => {
    if (!isTurning) return;
    isTurning = false;
    dom.releasePointerCapture(event.pointerId);
    dom.style.cursor = "";
    turn.set(0, 0);
    tilting.start();
  };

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

<T.Group bind:ref={holder} position={[pivot.x, pivot.y, pivot.z]}>
  <T.Group position={[-pivot.x, -pivot.y, -pivot.z]}>
    {@render children()}
  </T.Group>
</T.Group>
