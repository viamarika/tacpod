<script lang="ts">
  import { T } from "@threlte/core";
  import { easeOut, easeOutBack, INTRO, LETTER_STAGGER, progressOf } from "./intro.svelte";
  import { makePatch, PATCH_CAP, PATCH_PAD } from "./patch";

  type Size = { width: number; height: number };

  type Props = {
    view: Size;
    ipod: Size;
    pixels: number;
    tableZ: number;
  };

  let { view, ipod, pixels, tableZ }: Props = $props();

  const WORD = "tacpod";
  const GAP = -16;
  const SLANT = -0.17;
  const WIDTH_SHARE = 0.26;
  const HEIGHT_SHARE = 0.11;
  const MARGIN_SHARE = 0.06;
  const MIN_INK_PX = 210;
  const MIN_CORNER_INK_PX = 476;
  const MAX_INK_PX = 410;
  const UNDER_WIDTH_SHARE = 0.56;
  const UNDER_HEIGHT_SHARE = 0.22;
  const THICKNESS = 0.0012;
  const BRIGHTNESS = 1.7;
  const TURNS = [0.05, -0.04, 0.03, -0.06, 0.04, -0.03];
  const NUDGES = [0, 3, -2, 2, -3, 1];
  const PRESS_HEIGHT = 0.03;
  const PRESS_GROWTH = 0.35;
  const PRESS_TWIST = 0.4;
  const FADE_SHARE = 0.3;

  const patches = [...WORD].map(makePatch);
  const starts = patches.map((_, index) =>
    patches.slice(0, index).reduce((sum, patch) => sum + patch.width + GAP, 0),
  );
  const wordWidth = starts.at(-1)! + patches.at(-1)!.width;
  const inkWidth = wordWidth - PATCH_PAD * 2;

  const smallest = $derived(MIN_INK_PX / pixels / inkWidth);
  const largest = $derived(MAX_INK_PX / pixels / inkWidth);
  const cornerSmallest = $derived(MIN_CORNER_INK_PX / pixels / inkWidth);
  const cornerScale = $derived(
    Math.max(
      cornerSmallest,
      Math.min((view.width * WIDTH_SHARE) / wordWidth, (view.height * HEIGHT_SHARE) / PATCH_CAP),
    ),
  );
  const underScale = $derived(
    Math.max(
      smallest,
      Math.min(
        largest,
        (view.width * UNDER_WIDTH_SHARE) / inkWidth,
        ((view.height - ipod.height) * UNDER_HEIGHT_SHARE) / PATCH_CAP,
      ),
    ),
  );
  const margin = $derived(Math.min(view.width, view.height) * MARGIN_SHARE);
  const span = $derived({
    x: ((wordWidth * Math.cos(SLANT) + PATCH_CAP * Math.sin(-SLANT)) * cornerScale) / 2,
    y: ((wordWidth * Math.sin(-SLANT) + PATCH_CAP * Math.cos(SLANT)) * cornerScale) / 2,
  });
  const inCorner = $derived({
    x: -view.width / 2 + margin + span.x,
    y: -view.height / 2 + margin + span.y,
    slant: SLANT,
    scale: cornerScale,
  });
  const underIpod = $derived({
    x: 0,
    y: -(ipod.height + view.height) / 4,
    slant: 0,
    scale: underScale,
  });
  const fitsCorner = $derived(inCorner.x + span.x < -ipod.width / 2 - margin);
  const spot = $derived(fitsCorner ? inCorner : underIpod);

  const pressOf = (index: number) => {
    const progress = progressOf(INTRO.letters, index * LETTER_STAGGER);
    const lift = 1 - easeOut(progress);
    return {
      height: lift * PRESS_HEIGHT,
      size: 1 + (1 - easeOutBack(progress)) * PRESS_GROWTH,
      twist: lift * PRESS_TWIST * Math.sign(TURNS[index]),
      opacity: Math.min(1, progress / FADE_SHARE),
    };
  };

  const presses = $derived(patches.map((_, index) => pressOf(index)));
</script>

<T.Group position={[spot.x, spot.y, tableZ + THICKNESS]} rotation.z={spot.slant} scale={[spot.scale, spot.scale, 1]}>
  {#each patches as { width, map, bumpMap }, index}
    {@const { height, size, twist, opacity } = presses[index]}
    <T.Mesh
      position={[starts[index] + (width - wordWidth) / 2, NUDGES[index], height]}
      rotation.z={TURNS[index] + twist}
      scale={[size, size, 1]}
      visible={opacity > 0}
      receiveShadow
    >
      <T.PlaneGeometry args={[width, PATCH_CAP]} />
      <T.MeshStandardMaterial {map} {bumpMap} {opacity} bumpScale={3} transparent color={[BRIGHTNESS, BRIGHTNESS, BRIGHTNESS]} roughness={0.85} />
    </T.Mesh>
  {/each}
</T.Group>
