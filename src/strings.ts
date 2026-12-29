import type { Walk } from "./core/game";
import type { LineAbout } from "./core/line";

const count = (n: number, one: string, many: string) => (n === 1 ? `1 ${one}` : `${n} ${many}`);

/** Every word the player sees. */
export const strings = {
  title: "Power Cut",
  tagline: "Remember the room. Then walk it in the dark.",
  level: (n: number) => `Level ${n}`,
  lives: (n: number) => `Lives ${n}`,
  score: (n: number) => `Score ${n}`,
  timeLeft: "Time left to look",
  room: "The room, seen from above",
  mute: "Mute",
  unmute: "Unmute",
  help: "Remember the room. Then drag from the bed to the candle.",
  lightsOn: "Lights on",
  nextRoom: "Next room",
  tryAgain: "Try another room",
  newRun: "Play again",
  daily: (day: number) => `Daily #${day}`,
  playEndless: "Endless",
  streak: (n: number) => `Streak ${n}`,
  dailyHelp: "One try a day, and the same room for everyone.",
  lastTry: "You left, so this is your last try today.",
  nextDaily: (time: string) => `Next room in ${time}`,
  dailyWaiting: "A new room is ready.",
  share: "Share",
  copied: "Copied",
  shareFailed: "Failed",
  shareTitle: (day: number) => `Power Cut #${day}`,
  neverLeft: "Never left the bed",
  showMe: "Show me",
  bumpCount: (n: number) => (n === 0 ? "" : `${count(n, "bump", "bumps")}!`),
  success: "Success!",
  bumpsLeft: (n: number) => `You have only ${count(n, "bump", "bumps")} left.`,
  bumpTotal: (n: number) => (n === 0 ? "" : count(n, "bump", "bumps")),
  end: {
    candle: "",
    timeout: "You ran out of time. ",
    satDown: "You sat down in the dark. ",
    left: "You left twice, so that was your try. ",
  } satisfies Record<Walk["end"], string>,
  /** Only for sharing. */
  bumps: (n: number, ms: number) =>
    `${n === 0 ? "No bumps" : count(n, "bump", "bumps")} in ${(ms / 1000).toFixed(1)}s`,
  runOver: (score: number, best: number) =>
    `No lives left. Rooms finished: ${score}. Best: ${best}.`,
  stats: {
    title: "Power Cut: my numbers",
    play: "Back to the game",
    labels: {
      sessions: "Sessions",
      days: "Days played",
      rooms: "Rooms played",
      firstSessionRooms: "Rooms in the first session",
      runs: "Endless runs",
      shares: "Share taps",
      best: "Best score",
      streak: "Daily streak",
      levels: "Level reached in each run",
    },
  },
  /** One of these is shown after every walk. At least 3 each. */
  lines: {
    clean: [
      "Not a sound. Are you a cat?",
      "Nobody woke up. Nobody will believe you.",
      "You have done this before, haven't you?",
      "Smooth. Now, where are the matches?",
    ],
    timeout: [
      "The candle gave up waiting.",
      "The power came back before you did.",
      "At this speed, it will soon be morning.",
    ],
    satDown: [
      "The floor is nice. You live here now.",
      "The candle is still over there, by the way.",
      "A very short walk, then a rest.",
    ],
    left: [
      "The candle waited. You didn't come.",
      "The bed won. It usually does.",
      "Somewhere, a dog slept very well.",
    ],
    table: [
      "The table has been there all evening.",
      "Your hip found the table first.",
      "You against the table. The table won.",
    ],
    sofa: [
      "The sofa hasn't moved in nine years. Surprise!",
      "The sofa offered you a seat. Firmly.",
      "You found the sofa. With your shin.",
    ],
    cupboard: [
      "Something inside the cupboard just fell over.",
      "You knocked on the cupboard. Nobody answered.",
      "The biggest thing in the room, and you missed it. Well, no.",
    ],
    bicycle: [
      "Who keeps a bicycle in here? You do.",
      "You were hit by a parked bicycle.",
      "The bicycle was locked. You were not ready.",
    ],
    dog: [
      "The dog did not appreciate that.",
      "The dog was asleep. Was.",
      "You owe the dog an apology and a biscuit.",
    ],
    chair: [
      "The chair is exactly where you left it.",
      "Your little toe found the chair.",
      "The chair would like you to sit down and think.",
    ],
    plant: [
      "The plant wanted water, not a kick.",
      "There is soil in your slipper now.",
      "That plant was doing so well this week.",
    ],
    fan: [
      "The fan isn't even on, and it still got you.",
      "You lost a fight with an unplugged fan.",
      "Down went the fan. Down went your dignity.",
    ],
    bucket: [
      "The whole street heard that bucket.",
      "The floor is wet now. Good luck.",
      "Who left a bucket there? Don't answer that.",
    ],
  } satisfies Record<LineAbout, string[]>,
};
