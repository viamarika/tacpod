<script lang="ts">
  import type { Snippet } from "svelte";
  import { Canvas } from "@threlte/core";
  import { NeutralToneMapping, PCFShadowMap } from "three";
  import Stage from "./stage.svelte";

  type Props = {
    screen: Snippet;
    playButton: Snippet;
  };

  let { screen, playButton }: Props = $props();

  let isReady = $state(false);
</script>

<div
  role="presentation"
  class="fixed inset-0 touch-none select-none transition-opacity duration-500 motion-reduce:transition-none"
  style:opacity={isReady ? 1 : 0}
  ondragstart={(event) => event.preventDefault()}
>
  <Canvas shadows={PCFShadowMap} toneMapping={NeutralToneMapping}>
    <Stage {screen} {playButton} onready={() => (isReady = true)} />
  </Canvas>
</div>
