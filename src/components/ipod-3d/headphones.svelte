<script lang="ts">
  import { useTask, useThrelte } from "@threlte/core";
  import {
    Box3,
    Line3,
    MathUtils,
    type Object3D,
    type PerspectiveCamera,
    Plane,
    Quaternion,
    Raycaster,
    Vector2,
    Vector3,
  } from "three";
  import Cord from "./cord.svelte";
  import {
    bendCord,
    easePull,
    FIRST_LOOSE_LINK,
    landingOf,
    layCord,
    liftOf,
    restingOffsets,
    shapeCord,
  } from "./cord-path";
  import { INTRO, intro } from "./intro.svelte";

  type Props = {
    nodes: Record<string, Object3D>;
    holder: Object3D;
  };

  type Pose = {
    position: Vector3;
    rotation: Quaternion;
  };

  let { nodes, holder }: Props = $props();

  const GRAB_RADIUS = 0.012;
  const CORD_REACH = 0.008;
  const SNAP_DISTANCE = 0.025;
  const SNAP_SECONDS = 0.18;
  const FOLLOW_RATE = 14;
  const TRAIL_LINK = 14;
  const EDGE_MARGIN = 0.015;
  const HOVER_GAP = 0.005;
  const INTRO_HOP = 0.012;
  const ENTRY_GAP = 0.016;
  const HOP_SHARE = 0.7;
  const UP = new Vector3(0, 0, 1);

  const { camera, canvas, invalidate } = useThrelte();
  const raycaster = new Raycaster();

  const poseOf = (object: Object3D): Pose => {
    object.updateWorldMatrix(true, false);
    return {
      position: object.getWorldPosition(new Vector3()),
      rotation: object.getWorldQuaternion(new Quaternion()),
    };
  };

  const rigPlug = () => {
    const plug = nodes.Plug;
    holder.attach(plug);
    return {
      plug,
      anchor: nodes.Plug_CableAnchor,
      resting: nodes.Headphones,
      seat: { position: plug.position.clone(), rotation: plug.quaternion.clone() },
      rest: poseOf(nodes.PlugRest),
      body: new Box3().setFromObject(nodes.Body),
    };
  };

  const { plug, anchor, resting, seat, rest, body } = rigPlug();
  const tail = anchor.position.clone().normalize();
  const table = new Plane(UP, -rest.position.z);

  const readCord = () => {
    const start = poseOf(anchor).position;
    const heading = start.clone().sub(poseOf(plug).position).normalize();
    return { start, heading };
  };

  const firstCord = readCord();
  let cordStart = $state.raw(firstCord);
  const base = layCord(landingOf(firstCord.start, firstCord.heading), { heading: firstCord.heading, body });
  let offsets = $state.raw(restingOffsets());
  const links = $derived(
    shapeCord(base, offsets, landingOf(cordStart.start, cordStart.heading), cordStart.heading),
  );
  const points = $derived([cordStart.start, liftOf(cordStart.start, cordStart.heading), ...links]);
  let holding: "nothing" | "plug" | "cord" = "nothing";
  let grabbedLink = 0;
  let grabbedSpot = new Vector3();
  let offsetsBefore = restingOffsets();
  let wantedPull = new Vector3();
  let shownPull = new Vector3();
  let isSeated = true;
  let lastPoint = new Vector3();
  let snapFrom: Pose;
  let snapProgress = 0;
  let snapSeconds = SNAP_SECONDS;
  let snapHop = 0;
  const isPlugTime = $derived(intro.elapsed >= INTRO.plug.start);

  const seatPose = (): Pose => {
    holder.updateWorldMatrix(true, false);
    return {
      position: seat.position.clone().applyMatrix4(holder.matrixWorld),
      rotation: holder.getWorldQuaternion(new Quaternion()).multiply(seat.rotation),
    };
  };

  const placePlug = ({ position, rotation }: Pose) => {
    const parent = plug.parent!;
    parent.updateWorldMatrix(true, false);
    plug.position.copy(parent.worldToLocal(position.clone()));
    plug.quaternion.copy(parent.getWorldQuaternion(new Quaternion()).invert().multiply(rotation));
    plug.updateWorldMatrix(false, true);
    cordStart = readCord();
    invalidate();
  };

  const aimRay = (event: PointerEvent) => {
    const bounds = canvas.getBoundingClientRect();
    const pointer = new Vector2(
      ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
      -((event.clientY - bounds.top) / bounds.height) * 2 + 1,
    );
    raycaster.setFromCamera(pointer, camera.current);
  };

  const pointerOnTable = (event: PointerEvent) => {
    aimRay(event);
    return raycaster.ray.intersectPlane(table, new Vector3());
  };

  const touchesPlug = (event: PointerEvent) => {
    const point = pointerOnTable(event);
    const middle = poseOf(plug).position.lerp(poseOf(anchor).position, 0.5);
    const isClose = !!point && point.distanceTo(middle.setZ(point.z)) < GRAB_RADIUS;
    return isClose || raycaster.intersectObject(plug, true).length > 0;
  };

  const findLink = (event: PointerEvent) => {
    const point = pointerOnTable(event);
    if (!point) return -1;
    point.setZ(links[0].z);
    const distances = links.map((link, index) => {
      if (index < FIRST_LOOSE_LINK) return Infinity;
      const next = links[index + 1] ?? link;
      return new Line3(link, next).closestPointToPoint(point, true, new Vector3()).distanceTo(point);
    });
    const nearest = distances.indexOf(Math.min(...distances));
    if (distances[nearest] > CORD_REACH) return -1;
    const next = links[nearest + 1] ?? links[nearest];
    return point.distanceTo(links[nearest]) <= point.distanceTo(next) ? nearest : nearest + 1;
  };

  const lyingToward = (target: Vector3, from: Vector3) => {
    const wanted = target.clone().sub(from);
    const current = tail.clone().applyQuaternion(rest.rotation);
    const turn = Math.atan2(wanted.y, wanted.x) - Math.atan2(current.y, current.x);
    return new Quaternion().setFromAxisAngle(UP, turn).multiply(rest.rotation);
  };

  const keepInView = (point: Vector3) => {
    const lens = camera.current as PerspectiveCamera;
    const halfHeight = (lens.position.z - point.z) * Math.tan(MathUtils.degToRad(lens.fov / 2));
    const halfWidth = halfHeight * lens.aspect;
    point.x = MathUtils.clamp(point.x, -halfWidth + EDGE_MARGIN, halfWidth - EDGE_MARGIN);
    point.y = MathUtils.clamp(point.y, -halfHeight + EDGE_MARGIN, halfHeight - EDGE_MARGIN);
    return point;
  };

  const escapeFromBody = () => {
    const box = new Box3().setFromObject(plug);
    if (!box.intersectsBox(body)) return new Vector3();
    const ways = [
      new Vector3(body.min.x - box.max.x, 0, 0),
      new Vector3(body.max.x - box.min.x, 0, 0),
      new Vector3(0, body.min.y - box.max.y, 0),
      new Vector3(0, body.max.y - box.min.y, 0),
    ];
    return ways.reduce((shortest, way) => (way.length() < shortest.length() ? way : shortest));
  };

  const isNearJack = (point: Vector3) =>
    point.clone().setZ(0).distanceTo(seatPose().position.setZ(0)) < SNAP_DISTANCE;

  const poseAboveJack = (gap: number): Pose => {
    const { position, rotation } = seatPose();
    const outward = tail.clone().applyQuaternion(rotation);
    return { position: position.addScaledVector(outward, gap), rotation };
  };

  const hoverAboveJack = () => placePlug(poseAboveJack(HOVER_GAP));

  const glide = (from: Pose, to: Pose, progress: number, hop = 0): Pose => {
    const eased = 1 - (1 - progress) ** 3;
    return {
      position: from.position.clone().lerp(to.position, eased).addScaledVector(UP, Math.sin(Math.PI * progress) * hop),
      rotation: from.rotation.clone().slerp(to.rotation, eased),
    };
  };

  const hopIn = (progress: number) => {
    const entry = poseAboveJack(ENTRY_GAP);
    if (progress < HOP_SHARE) return glide(snapFrom, entry, progress / HOP_SHARE, snapHop);
    return glide(entry, seatPose(), (progress - HOP_SHARE) / (1 - HOP_SHARE));
  };

  const snapping = useTask(
    (delta) => {
      snapProgress = Math.min(1, snapProgress + delta / snapSeconds);
      placePlug(snapHop ? hopIn(snapProgress) : glide(snapFrom, seatPose(), snapProgress));
      if (snapProgress === 1) seatPlug();
    },
    { autoStart: false },
  );

  const seatPlug = () => {
    snapping.stop();
    holder.attach(plug);
    isSeated = true;
  };

  const unseatPlug = () => {
    snapping.stop();
    resting.attach(plug);
    isSeated = false;
  };

  const followSeat = () => {
    if (!isSeated) return;
    const moved = poseOf(anchor).position.distanceTo(cordStart.start) > 0.000001;
    if (moved) cordStart = readCord();
  };

  useTask(followSeat);

  const snapIn = (seconds = SNAP_SECONDS, hop = 0) => {
    snapFrom = poseOf(plug);
    snapProgress = 0;
    snapSeconds = seconds;
    snapHop = hop;
    snapping.start();
  };

  const layPlugDown = () => {
    unseatPlug();
    placePlug(rest);
  };

  if (intro.elapsed < INTRO.plug.start) layPlugDown();

  $effect(() => {
    if (isPlugTime && !isSeated && holding === "nothing") snapIn(INTRO.plug.seconds, INTRO_HOP);
  });

  const movePlugTo = (point: Vector3) => {
    const rotation = lyingToward(links[TRAIL_LINK], point);
    placePlug({ position: point, rotation });
    placePlug({ position: point.add(escapeFromBody()), rotation });
  };

  const following = useTask(
    (delta) => {
      shownPull.lerp(wantedPull, 1 - Math.exp(-FOLLOW_RATE * delta));
      const isSettled = shownPull.distanceTo(wantedPull) < 0.0001;
      if (isSettled) shownPull.copy(wantedPull);
      offsets = bendCord(base, offsetsBefore, grabbedLink, shownPull);
      invalidate();
      if (isSettled && holding !== "cord") following.stop();
    },
    { autoStart: false },
  );

  const holdCord = (link: number) => {
    grabbedLink = link;
    grabbedSpot = links[link].clone();
    offsetsBefore = offsets;
    wantedPull = new Vector3();
    shownPull = new Vector3();
    following.start();
  };

  const pullCordTo = (point: Vector3) => {
    wantedPull = easePull(grabbedSpot, keepInView(point));
  };

  const dragPlugTo = (point: Vector3) => {
    lastPoint = point.clone();
    if (isNearJack(point)) hoverAboveJack();
    else movePlugTo(keepInView(point));
  };

  const pickUp = (event: PointerEvent) => {
    if (touchesPlug(event)) {
      unseatPlug();
      holding = "plug";
    } else {
      const link = findLink(event);
      if (link < 0) return;
      holdCord(link);
      holding = "cord";
    }
    event.preventDefault();
    event.stopPropagation();
    canvas.setPointerCapture(event.pointerId);
    canvas.style.cursor = "grabbing";
    drag(event);
  };

  const drag = (event: PointerEvent) => {
    if (holding === "nothing") {
      const isGrabbable = touchesPlug(event) || findLink(event) >= 0;
      canvas.style.cursor = !event.buttons && isGrabbable ? "grab" : "";
      return;
    }
    event.stopPropagation();
    const point = pointerOnTable(event);
    if (!point) return;
    if (holding === "plug") dragPlugTo(point);
    else pullCordTo(point);
  };

  const drop = (event: PointerEvent) => {
    if (holding === "nothing") return;
    event.stopPropagation();
    if (holding === "plug" && isNearJack(lastPoint)) snapIn();
    holding = "nothing";
    canvas.releasePointerCapture(event.pointerId);
    canvas.style.cursor = "grab";
  };

  $effect(() => {
    canvas.addEventListener("pointerdown", pickUp);
    canvas.addEventListener("pointermove", drag);
    canvas.addEventListener("pointerup", drop);
    canvas.addEventListener("pointercancel", drop);
    return () => {
      canvas.removeEventListener("pointerdown", pickUp);
      canvas.removeEventListener("pointermove", drag);
      canvas.removeEventListener("pointerup", drop);
      canvas.removeEventListener("pointercancel", drop);
    };
  });
</script>

<Cord {points} />
