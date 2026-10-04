<script lang="ts">
  import { basslet, instructions } from "./instructions";
  import Ipod3d from "./ipod-3d/ipod-3d.svelte";

  type GameState = {
    state:
      | "instructions"
      | "main_menu"
      | "setup_check"
      | "basslet"
      | "in_game"
      | "guess_result"
      | "post_game_menu";
    round: number;
    score: number;
  };

  type Songs = {
    id: string;
    title: string;
    path: string;
  };

  const shuffle = (songs: Songs[]) => {
    let len = songs.length;

    let t: Songs;
    let i: number = Infinity;

    while (len) {
      i = Math.floor(Math.random() * len--);
      t = songs[len];
      songs[len] = songs[i];
      songs[i] = t;
    }

    return songs;
  };

  const songsData: Songs[] = shuffle([
    {
      id: crypto.randomUUID(),
      title: "Seven Nation Army",
      path: "/seven-nation-army-melody.wav",
    },
    {
      id: crypto.randomUUID(),
      title: "We Will Rock You",
      path: "/we-will-rock-you-beats.wav",
    },

    {
      id: crypto.randomUUID(),
      title: "Somebody That I Used to Know",
      path: "/somebody-that-i-used-to-know-melody.wav",
    },

    {
      id: crypto.randomUUID(),
      title: "Eye of the Tiger",
      path: "/eye-of-the-tiger-drums.wav",
    },
    {
      id: crypto.randomUUID(),
      title: "We Wish You a Merry Christmas",
      path: "/we-wish-you-a-merry-christmas-melody.wav",
    },
  ]);

  const dummySongs: Songs[] = [
    { id: crypto.randomUUID(), title: "Jingle Bells", path: "" },
    { id: crypto.randomUUID(), title: "Smooth Criminal", path: "" },
    { id: crypto.randomUUID(), title: "Shape of You", path: "" },
    { id: crypto.randomUUID(), title: "Back to Black", path: "" },
    { id: crypto.randomUUID(), title: "Bohemian Rhapsody", path: "" },
  ];

  let gameState = $state<GameState>({
    state: "main_menu",
    round: 0,
    score: 0,
  });

  const canRender3d = !!document.createElement("canvas").getContext("webgl2");

  const PLAYED_KEY = "tactus-played";

  const readPlayed = () => {
    try {
      return localStorage.getItem(PLAYED_KEY) === "yes";
    } catch {
      return false;
    }
  };

  let hasPlayed = $state(readPlayed());
  let page = $state(0);
  let tester = $state() as HTMLAudioElement;

  let screenArea = $state() as HTMLElement;
  let correct = $state(false);
  let isPlaying = $state(false);
  let player = $state() as HTMLAudioElement;

  const songs = [...songsData, songsData[0]];
  let currentSong = $derived(songs[gameState.round] || null);

  const selectedSongs = $derived.by(() => {
    if (!currentSong) return [];

    const allOptions = [...songsData, ...dummySongs];
    const incorrectOptions = allOptions.filter((s) => s.id !== currentSong.id);

    const distractors = shuffle(incorrectOptions).slice(0, 2);

    return shuffle([currentSong, ...distractors]);
  });

  const currentPage = $derived(instructions[page]);
  const isLastPage = $derived(page === instructions.length - 1);

  const rememberPlayed = () => {
    hasPlayed = true;
    try {
      localStorage.setItem(PLAYED_KEY, "yes");
    } catch {}
  };

  const startGame = () => {
    rememberPlayed();
    isPlaying = false;
    gameState = { state: "in_game", round: 0, score: 0 };
  };

  const startNewGame = () => {
    if (hasPlayed) startGame();
    else gameState.state = "setup_check";
  };

  const turnTo = (next: number) => {
    isPlaying = false;
    page = next;
  };

  const openInstructions = () => {
    turnTo(0);
    gameState.state = "instructions";
  };

  const turnBack = () => {
    if (page === 0) gameState.state = "main_menu";
    else turnTo(page - 1);
  };

  const turnForward = () => {
    if (isLastPage) startGame();
    else turnTo(page + 1);
  };

  const toggleAudio = (audio: HTMLAudioElement) => {
    if (isPlaying) audio.pause();
    else audio.play();
    audio.currentTime = 0;
    isPlaying = !isPlaying;
  };

  const findAudio = () => {
    if (gameState.state === "in_game") return player;
    if (gameState.state === "instructions" && currentPage.isTest) return tester;
    return null;
  };

  const STEPS: Record<string, number> = { ArrowUp: -1, ArrowDown: 1 };
  const SIDES: Record<string, number> = { ArrowLeft: 0, ArrowRight: -1 };

  const screenButtons = () => [...screenArea.querySelectorAll("button")];

  const focusSide = (side: number) => screenButtons().at(side)?.focus();

  const moveFocus = (step: number) => {
    const buttons = screenButtons();
    if (!buttons.length) return;
    const focused = buttons.indexOf(
      document.activeElement as HTMLButtonElement,
    );
    const current =
      focused >= 0
        ? focused
        : buttons.findIndex((button) => button.classList.contains("chosen"));
    const next = Math.min(Math.max(current + step, 0), buttons.length - 1);
    buttons[next].focus();
  };

  const sideMove = (key: string) =>
    key in SIDES && (() => focusSide(SIDES[key]));

  const stepMove = (key: string) =>
    key in STEPS && (() => moveFocus(STEPS[key]));

  const pressKey = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const audio = event.key === " " && findAudio();
    if (audio) {
      event.preventDefault();
      if (!event.repeat) toggleAudio(audio);
      return;
    }
    const move =
      gameState.state === "instructions"
        ? sideMove(event.key)
        : stepMove(event.key);
    if (!move) return;
    event.preventDefault();
    move();
  };

  const holdSpace = (event: KeyboardEvent) => {
    if (event.key === " " && findAudio()) event.preventDefault();
  };

  const handleGuess = (id: Songs["id"]) => {
    if (id === currentSong.id) {
      gameState.score += 1;
      correct = true;
    } else {
      correct = false;
    }

    if (gameState.round === songs.length - 1) {
      gameState.state = "post_game_menu";
    } else {
      gameState.state = "guess_result";
    }
  };
</script>

<svelte:window onkeydown={pressKey} onkeyup={holdSpace} />

{#snippet screen()}
  <div class="screen contents" bind:this={screenArea}>
    {#if gameState.state === "instructions"}
      <section class="size-full flex flex-col">
        <header class="p-1 flex justify-between text-xs">
          <h2>{currentPage.title}</h2>
          {#if currentPage.isTest}
            <p
              class={`size-3 self-center ${isPlaying ? "i-mdi:play" : "i-mdi:pause"}`}
              aria-label={isPlaying ? "Playing" : "Paused"}
            ></p>
          {/if}
          <p>{page + 1}/{instructions.length}</p>
        </header>
        <ul class="grow flex flex-col justify-center gap-1">
          {#each currentPage.lines as line}
            <li>{line}</li>
          {/each}
        </ul>
        <nav class="flex">
          <button
            type="button"
            onclick={turnBack}
            class="button-style rounded-bl-md">‹ Back</button
          >
          <button
            type="button"
            onclick={turnForward}
            class="button-style rounded-br-md to-right"
          >
            {isLastPage ? "Start Game" : "Next ›"}
          </button>
        </nav>
      </section>
    {:else}
      {#if gameState.state === "in_game" || gameState.state === "guess_result"}
        <section class="p-1 absolute w-full flex justify-between text-xs">
          <p>round {gameState.round + 1}</p>
          {#if gameState.state === "in_game"}
            <p
              class={`size-3 self-center ${isPlaying ? "i-mdi:play" : "i-mdi:pause"}`}
              aria-label={isPlaying ? "Playing" : "Paused"}
            ></p>
          {/if}
          <p>{gameState.score} points</p>
        </section>
      {/if}

      <section class="absolute w-full">
        {#if gameState.state === "setup_check" || gameState.state === "basslet"}
          <button
            type="button"
            onclick={() => (gameState.state = "main_menu")}
            class="button-style rounded-t-md">Back</button
          >
        {/if}
      </section>

      <ul
        class={[
          "size-full flex flex-col justify-center",
          gameState.state === "basslet" && "pt-5",
        ]}
      >
        {#if gameState.state === "main_menu"}
          <li>
            <button
              type="button"
              class="button-style"
              class:chosen={hasPlayed}
              onclick={startNewGame}>New Game</button
            >
          </li>
          <li>
            <button
              type="button"
              class="button-style"
              class:chosen={!hasPlayed}
              onclick={openInstructions}>How To</button
            >
          </li>
        {:else if gameState.state === "setup_check"}
          <li>Basslet connected?</li>
          <li>Volume at max?</li>
          <li>
            <button
              type="button"
              class="button-style chosen"
              onclick={startGame}>Start</button
            >
          </li>
        {:else if gameState.state === "basslet"}
          {#each basslet as line}
            <li class="leading-tight first:mb-3">{line}</li>
          {/each}
        {:else if gameState.state === "post_game_menu"}
          <li>Game Over</li>

          {#if gameState.score === songs.length}
            <li>Congrats!</li>
          {/if}
          {#if gameState.score === 0}
            <li>You got nothing.</li>
          {:else}
            <li>
              You got {gameState.score}
              {gameState.score > 1 ? "points" : "point"}
            </li>
          {/if}
        {:else if gameState.state === "in_game"}
          {#each selectedSongs as song}
            <li>
              <button
                type="button"
                onclick={() => handleGuess(song.id)}
                class="button-style">{song.title}</button
              >
            </li>
          {/each}
        {:else if correct}
          <li><b>Correct.</b></li>

          <li>You earned 1 point.</li>
        {:else}
          <li><b>Incorrect.</b></li>
          <li>You earned nothing.</li>
        {/if}
      </ul>

      <section class="absolute inset-x-0 bottom-0">
        {#if gameState.state === "guess_result"}
          <button
            type="button"
            onclick={() => {
              gameState.round += 1;
              isPlaying = false;
              gameState.state = "in_game";
            }}
            class="button-style rounded-b-md"
          >
            Next Level
          </button>
        {:else if gameState.state === "post_game_menu"}
          <button
            type="button"
            onclick={() => {
              gameState.state = "main_menu";
            }}
            class="button-style rounded-b-md">Back to Main Menu</button
          >
        {:else if gameState.state === "main_menu"}
          <p class="px-1 pb-1 flex items-center gap-1.5 text-xs">
            Best with a Basslet
            <button
              type="button"
              class="info i-mdi:information-outline size-4.5"
              aria-label="What is a Basslet?"
              onclick={() => (gameState.state = "basslet")}
            ></button>
          </p>
        {/if}
      </section>
    {/if}
  </div>
{/snippet}

{#snippet playButton()}
  {#if gameState.state === "in_game"}
    <audio id="audio-source" src={currentSong.path} bind:this={player} loop
    ></audio>

    <!-- svelte-ignore element_invalid_self_closing_tag -->
    <button
      type="button"
      class={`size-14 ${isPlaying ? "i-mdi:pause" : "i-mdi:play"} bg-white`}
      aria-label="Play"
      onclick={() => toggleAudio(player)}
    />
  {:else if gameState.state === "instructions" && currentPage.isTest}
    <audio
      src="/test-file.wav"
      bind:this={tester}
      onended={() => (isPlaying = false)}
    ></audio>

    <!-- svelte-ignore element_invalid_self_closing_tag -->
    <button
      type="button"
      class={`size-14 ${isPlaying ? "i-mdi:pause" : "i-mdi:play"} bg-white`}
      aria-label={isPlaying ? "Stop test" : "Play test"}
      onclick={() => toggleAudio(tester)}
    />
  {/if}
{/snippet}

{#if canRender3d}
  <Ipod3d {screen} {playButton} />
{:else}
  <section
    class="h-104mm w-62mm flex flex-col rounded-2xl b p-sm bg-brand-ipod"
  >
    <section
      class="aspect-5/4 rounded-md relative text-sm bg-white shadow-[0_0_4px_0_rgba(0,0,0,0.25)_inset]"
    >
      {@render screen()}
    </section>

    <section class="grow grid place-content-center">
      <section class="size-36 rounded-full b p-4xl bg-white">
        <section
          class="size-full rounded-full grid place-content-center b bg-brand-ipod"
        >
          {@render playButton()}
        </section>
      </section>
    </section>
  </section>
{/if}

<style>
  .button-style {
    --uno: "hover:(bg-brand-hover text-white) focus-visible:(bg-brand-hover text-white outline-0) w-full text-align-left px-1";
  }

  .info {
    --uno: "hover:text-brand-hover focus-visible:(text-brand-hover outline-0)";
  }

  .to-right {
    --uno: "text-right";
  }

  .screen:not(:has(button:hover, button:focus-visible)) .chosen {
    --uno: "bg-brand-hover text-white";
  }

  li:not(:has(button)) {
    --uno: "px-1";
  }
</style>
