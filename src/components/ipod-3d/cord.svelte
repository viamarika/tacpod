<script lang="ts">
  import { T } from "@threlte/core";
  import { CatmullRomCurve3, TubeGeometry, type Vector3 } from "three";
  import { THICKNESS } from "./cord-path";

  type Props = {
    points: Vector3[];
  };

  let { points }: Props = $props();

  const geometry = $derived(
    new TubeGeometry(new CatmullRomCurve3(points, false, "centripetal"), points.length * 6, THICKNESS, 12),
  );

  $effect(() => {
    const current = geometry;
    return () => current.dispose();
  });
</script>

<T.Mesh {geometry} castShadow receiveShadow>
  <T.MeshStandardMaterial color="#f2f2f2" roughness={0.62} />
</T.Mesh>
