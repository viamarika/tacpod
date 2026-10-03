<script lang="ts">
  import type { Snippet } from "svelte";
  import { HTML } from "@threlte/extras";
  import { Box3, type Object3D, Vector3 } from "three";

  type Props = {
    surface: Object3D;
    widthPx: number;
    margin?: number;
    children: Snippet;
  };

  let { surface, widthPx, margin = 0, children }: Props = $props();

  const LIFT = 0.0002;
  const PIXELS_PER_DISTANCE_FACTOR = 400;

  const measure = (object: Object3D, extra: number) => {
    object.updateWorldMatrix(true, false);
    return new Box3()
      .setFromObject(object)
      .expandByVector(new Vector3(extra, extra, 0));
  };

  const bounds = $derived(measure(surface, margin));
  const size = $derived(bounds.getSize(new Vector3()));
  const center = $derived(bounds.getCenter(new Vector3()));
  const metresPerPixel = $derived(size.x / widthPx);
</script>

<HTML
  transform
  position={[center.x, center.y, bounds.max.z + LIFT]}
  distanceFactor={metresPerPixel * PIXELS_PER_DISTANCE_FACTOR}
>
  <div style:width="{widthPx}px" style:height="{size.y / metresPerPixel}px">
    {@render children()}
  </div>
</HTML>
