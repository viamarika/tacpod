<script lang="ts">
  import type { Snippet } from "svelte";
  import { T, useTask, useThrelte } from "@threlte/core";
  import { Box3, Group, Matrix4, type Object3D, Vector3 } from "three";

  type Props = {
    surface: Object3D;
    widthPx: number;
    margin?: number;
    children: Snippet;
  };

  let { surface, widthPx, margin = 0, children }: Props = $props();

  const LIFT = 0.0002;
  const NEGLIGIBLE = 1e-10;
  const FLIP_Y = new Matrix4().makeScale(1, -1, 1);

  const { camera, size, dom, renderStage } = useThrelte();
  const anchor = new Group();

  let stage = $state<HTMLDivElement>();
  let lens = $state<HTMLDivElement>();
  let face = $state<HTMLDivElement>();

  const measure = (object: Object3D, extra: number) => {
    object.updateWorldMatrix(true, false);
    return new Box3()
      .setFromObject(object)
      .expandByVector(new Vector3(extra, extra, 0));
  };

  const bounds = $derived(measure(surface, margin));
  const extent = $derived(bounds.getSize(new Vector3()));
  const center = $derived(bounds.getCenter(new Vector3()));
  const pixelsPerMetre = $derived(widthPx / extent.x);

  const inPixels = (matrix: Matrix4) => {
    const scaled = matrix.clone();
    for (const index of [12, 13, 14]) scaled.elements[index] *= pixelsPerMetre;
    return scaled;
  };

  const toCss = (matrix: Matrix4) =>
    `matrix3d(${matrix.elements.map((value) => (Math.abs(value) < NEGLIGIBLE ? 0 : value)).join(",")})`;

  const project = () => {
    if (!stage || !lens || !face) return;
    const eye = camera.current;
    eye.updateMatrixWorld();
    anchor.updateWorldMatrix(true, false);
    const focal = eye.projectionMatrix.elements[5] * ($size.height / 2);
    const view = FLIP_Y.clone().multiply(inPixels(eye.matrixWorldInverse));
    const pose = inPixels(anchor.matrixWorld).multiply(FLIP_Y);
    stage.style.perspective = `${focal}px`;
    lens.style.transform = `translateZ(${focal}px)${toCss(view)}translate(${$size.width / 2}px,${$size.height / 2}px)`;
    face.style.transform = `translate(-50%,-50%)${toCss(pose)}`;
  };

  const portal = (node: HTMLElement) => {
    dom.append(node);
    return { destroy: () => node.remove() };
  };

  useTask(project, { autoInvalidate: false, stage: renderStage });

  $effect(() => {
    void $size;
    void pixelsPerMetre;
    project();
  });
</script>

<T is={anchor} position={[center.x, center.y, bounds.max.z + LIFT]} />

<div
  use:portal
  bind:this={stage}
  class="absolute top-0 left-0 overflow-hidden pointer-events-none"
  style:width="{$size.width}px"
  style:height="{$size.height}px"
>
  <div
    bind:this={lens}
    class="absolute top-0 left-0"
    style:transform-style="preserve-3d"
    style:width="{$size.width}px"
    style:height="{$size.height}px"
  >
    <div bind:this={face} class="absolute pointer-events-auto">
      <div style:width="{widthPx}px" style:height="{extent.y * pixelsPerMetre}px">
        {@render children()}
      </div>
    </div>
  </div>
</div>
