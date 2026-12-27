import type { Walk } from "./core/game";

/** Every word the player sees. */
export const strings = {
  title: "Power Cut",
  level: (n: number) => `Level ${n}`,
  lives: (n: number) => `Lives ${n}`,
  score: (n: number) => `Score ${n}`,
  timeLeft: "Time left to look",
  room: "The room, seen from above",
  help: "Remember the room. Then drag from the bed to the candle.",
  lightsOn: "Lights on",
  nextRoom: "Next room",
  tryAgain: "Try another room",
  newRun: "Play again",
  end: {
    candle: "You reached the candle.",
    timeout: "You ran out of time.",
    satDown: "You sat down in the dark.",
  } satisfies Record<Walk["end"], string>,
  bumps: (n: number, ms: number) =>
    `${n === 0 ? "No bumps" : n === 1 ? "1 bump" : `${n} bumps`} in ${(ms / 1000).toFixed(1)}s`,
  runOver: (score: number) =>
    `No lives left. You finished ${score === 1 ? "1 room" : `${score} rooms`}.`,
};
