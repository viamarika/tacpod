# Tacpod

Web-based music recognition game where users identify songs through vibrotactile feedback alone — no sound, only touch. Tacpod explores whether musical information can be conveyed through haptic sensations. Connect a Basslet wrist actuator and identify popular songs by feeling their distinctive rhythmic or melodic patterns translated into vibrations against your fingertip.


![Astro](https://img.shields.io/badge/Astro-black?logo=astro)
![Svelte](https://img.shields.io/badge/Svelte-black?logo=svelte)
![Typescript](https://img.shields.io/badge/Typescript-black?logo=typescript)
![Three.js](https://img.shields.io/badge/Three.js-black?logo=threedotjs)
![Threlte](https://img.shields.io/badge/Threlte-black?logo=svelte)

![Unocss](https://img.shields.io/badge/UnoCSS-black?logo=unocss)

![Tacpod gameplay](./images/in-game.jpeg)

## The Concept
Popular songs are recognizable by their memorable motifs — short, distinctive patterns like the stomp-stomp-clap of "We Will Rock You" or the bass line from "Seven Nation Army".  For this project, I sourced audio versions containing only these key motifs and processed them in Audacity to optimize the vibration patterns for haptic feedback. Users feel these patterns through a Basslet actuator pressed against their fingertip, one of the body's most sensitive areas for vibrotactile detection.

## Setup & Installation
### Prerequisites

- Modern web browser
- Basslet wrist actuator
- Audio output capability

### Installation

1. Clone this repository
2. Install dependencies:
```
bun install
```
3. Run dev server:
```
bun dev
```
4. Hardware setup
   - Connect Basslet actuator to your device's audio output
   - Place actuator against fingertip for optimal vibration detection
   - Ensure audio is enabled and volume is at maximum level

## Usage

1. Connect your Basslet actuator and set the volume to max.
2. Choose "How To" to learn the rules and test the vibration, or "New Game" to start right away.
3. Press ▶︎❙❙ on the wheel to feel the pattern. It loops until you pause it.
4. Pick the song you think it is.
5. Press "Next Level" to continue. After 6 rounds, you'll see your score.

### Controls

Use the mouse, or the keyboard:

| Key | Action |
| --- | --- |
| `↑` `↓` | Move between options |
| `←` `→` | Turn pages in How To |
| `Enter` | Choose |
| `Space` | Play or pause the pattern |
