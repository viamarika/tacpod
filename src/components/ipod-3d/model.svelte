<script lang="ts">
  import type { Snippet } from "svelte";
  import { T, useTask, useThrelte } from "@threlte/core";
  import { useGltf } from "@threlte/extras";
  import { Box3, Color, Group, type Mesh, type MeshStandardMaterial, type Object3D } from "three";
  import Headphones from "./headphones.svelte";
  import PinnedHtml from "./pinned-html.svelte";
  import Tilt from "./tilt.svelte";
  import { refineFinishes } from "./finish";
  import { advanceIntro, easeOut, INTRO, isIntroOver, progressOf } from "./intro.svelte";

  type Props = {
    screen: Snippet;
    playButton: Snippet;
    onready: () => void;
  };

  let { screen, playButton, onready }: Props = $props();

  const PRESSED_INK = new Color(0.19, 0.19, 0.2);
  const HOVER_SHADE = 0.4;
  const DROP_HEIGHT = 0.08;
  const DROP_TILT = 0.3;

  const { invalidate } = useThrelte();
  const gltf = useGltf("/models/ipod.glb");

  let isPressed = $state(false);
  let isHovered = $state(false);
  let isMeasured = $state(false);

  const castShadows = (scene: Object3D) => {
    scene.traverse((part) => {
      part.castShadow = true;
      part.receiveShadow = true;
    });
  };

  const ownMaterial = (part: Mesh) => {
    part.material = (part.material as MeshStandardMaterial).clone();
    return part.material as MeshStandardMaterial;
  };

  const prepare = (nodes: Record<string, Object3D>, scene: Object3D) => {
    castShadows(scene);
    refineFinishes(scene);
    const ink = ownMaterial(nodes.Label_PlayPause as Mesh);
    const inkColor = ink.color.clone();
    const table = new Group();
    scene.updateMatrixWorld(true);
    table.attach(nodes.Headphones);
    return {
      nodes,
      scene,
      table,
      body: new Box3().setFromObject(nodes.Body),
      plug: new Box3().setFromObject(nodes.Plug),
      ink,
      inkColor,
      hoverColor: inkColor.clone().lerp(PRESSED_INK, HOVER_SHADE),
    };
  };

  const model = $derived($gltf && prepare($gltf.nodes, $gltf.scene));

  const shadePlayPause = (pressed: boolean, hovered: boolean) => {
    if (!model) return;
    const shade = pressed ? PRESSED_INK : hovered ? model.hoverColor : model.inkColor;
    model.ink.color.copy(shade);
    invalidate();
  };

  const hoverPlayPause = (event: PointerEvent) => {
    const key = event.currentTarget as HTMLElement;
    isHovered = !!key.querySelector("button");
  };

  const leavePlayPause = () => {
    isHovered = false;
    isPressed = false;
  };

  const landing = $derived(isMeasured ? 1 - easeOut(progressOf(INTRO.ipod)) : 0);
  const glow = $derived(progressOf(INTRO.screen));

  const playing = useTask(
    (delta) => {
      advanceIntro(delta);
      if (isIntroOver()) playing.stop();
    },
    { autoStart: false },
  );

  $effect(() => shadePlayPause(isPressed, isHovered));

  $effect(() => {
    if (!model) return;
    isMeasured = true;
    onready();
    if (!isIntroOver()) playing.start();
  });
</script>

{#if model}
  <T.Group position.z={landing * DROP_HEIGHT} rotation.x={landing * DROP_TILT}>
    <Tilt body={model.body} parts={[model.body, model.plug]}>
      <T is={model.scene} />

      <PinnedHtml surface={model.nodes.Screen} widthPx={210}>
        <div class="lcd size-full relative overflow-hidden text-sm" style:--glow="{glow * 100}%">
          <div class="size-full" style:opacity={glow}>
            {@render screen()}
          </div>
          <div class="glass" aria-hidden="true"></div>
        </div>
      </PinnedHtml>

      <PinnedHtml surface={model.nodes.Label_PlayPause} widthPx={56} margin={0.003}>
        <div
          role="presentation"
          class="wheel-key size-full rounded-full"
          onpointerenter={hoverPlayPause}
          onpointermove={hoverPlayPause}
          onpointerdown={() => (isPressed = true)}
          onpointerup={() => (isPressed = false)}
          onpointerleave={leavePlayPause}
        >
          {@render playButton()}
        </div>
      </PinnedHtml>
    </Tilt>
  </T.Group>

  <T is={model.table} />
  <Headphones nodes={model.nodes} holder={model.scene} />
{/if}

<style>
  .lcd {
    background: color-mix(in srgb, #eef2f5 var(--glow), #2a2d30);
    box-shadow:
      inset 0 3px 6px rgba(0, 0, 0, 0.35),
      inset 0 0 1px rgba(0, 0, 0, 0.5);
  }

  .glass {
    position: absolute;
    inset: 0;
    pointer-events: none;
    background:
      linear-gradient(165deg, rgba(255, 255, 255, 0.18), transparent 45%),
      repeating-linear-gradient(0deg, rgba(0, 0, 0, 0.04) 0 1px, transparent 1px 2px),
      repeating-linear-gradient(90deg, rgba(0, 0, 0, 0.03) 0 1px, transparent 1px 2px);
    box-shadow: inset 0 3px 6px rgba(0, 0, 0, 0.18);
  }

  .wheel-key:has(:global(:focus-visible)) {
    --uno: "outline-2 outline-solid outline-brand-hover";
  }

  .wheel-key :global(button) {
    cursor: pointer;
    opacity: 0;
    width: 100%;
    height: 100%;
  }
</style>
