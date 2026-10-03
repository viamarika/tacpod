<script lang="ts">
  import type { Snippet } from "svelte";
  import { T, useThrelte } from "@threlte/core";
  import { EquirectangularReflectionMapping, MathUtils, type PerspectiveCamera } from "three";
  import { EXRLoader } from "three/examples/jsm/loaders/EXRLoader.js";
  import { makeDenim } from "./denim";
  import Model from "./model.svelte";
  import Title from "./title.svelte";

  type Props = {
    screen: Snippet;
    playButton: Snippet;
  };

  let { screen, playButton }: Props = $props();

  const FOV = 30;
  const DESK_DISTANCE = 0.58;
  const IPOD_WIDTH = 0.062;
  const IPOD_HEIGHT = 0.104;
  const MIN_IPOD_PX = 250;
  const MAX_WIDTH_SHARE = 0.8;
  const TABLE_SIZE = 4;
  const DENIM_TILE = 0.062;
  const DENIM_GAIN = 2;
  const TABLE_Z = -0.0106;

  const { scene, size, invalidate } = useThrelte();
  const denim = makeDenim(TABLE_SIZE / DENIM_TILE);

  let camera = $state<PerspectiveCamera>();
  let view = $state({ width: 1, height: 1 });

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

  const placeCamera = (distance: number) => {
    camera?.position.set(0, 0, distance);
    const height = 2 * (distance - TABLE_Z) * Math.tan(MathUtils.degToRad(FOV / 2));
    view = { width: (height * $size.width) / $size.height, height };
    invalidate();
  };

  reflectStudio();

  $effect(() => placeCamera(fitDistance($size.width, $size.height)));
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
  angle={0.9}
  penumbra={0.4}
  decay={2}
  intensity={0.35}
  castShadow
  shadow.mapSize={[2048, 2048]}
  shadow.bias={-0.0002}
  shadow.normalBias={0.0004}
  shadow.radius={6}
  shadow.camera.near={0.1}
  shadow.camera.far={1}
/>

<T.DirectionalLight position={[0.3, 1, 0.15]} intensity={0.25} />

<T.Mesh position.z={TABLE_Z} receiveShadow>
  <T.PlaneGeometry args={[TABLE_SIZE, TABLE_SIZE]} />
  <T.MeshStandardMaterial {...denim} color={[DENIM_GAIN, DENIM_GAIN, DENIM_GAIN]} bumpScale={1} roughness={1} envMapIntensity={0} />
</T.Mesh>

<Title
  {view}
  ipod={{ width: IPOD_WIDTH, height: IPOD_HEIGHT }}
  pixels={$size.height / view.height}
  tableZ={TABLE_Z}
/>

<Model {screen} {playButton} />
