<script lang="ts">
  import { T } from "@threlte/core";
  import { makeDenim } from "./denim";

  type Props = {
    z: number;
  };

  let { z }: Props = $props();

  const SIZE = 4;
  const DENIM_TILE = 0.062;
  const DENIM_GAIN = 2;

  const denim = makeDenim(SIZE / DENIM_TILE);
</script>

<T.Mesh position.z={z} receiveShadow>
  <T.PlaneGeometry args={[SIZE, SIZE]} />
  <T.MeshStandardMaterial {...denim} color={[DENIM_GAIN, DENIM_GAIN, DENIM_GAIN]} bumpScale={1} roughness={1} envMapIntensity={0} />
</T.Mesh>
