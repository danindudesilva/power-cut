// The locked look: "Warm Oat". Every colour, line weight and corner size in the game comes from here.
// Animation timings are in core/config.ts. The page's own styles get UI through vite.config.ts.
import { POPUP_FADE_MS } from "../core/config";

export const COLORS = {
  ink: "#241a2b",
  night: "#17132a",
  floor: "#cfc2ad",
  floorAlt: "#c5b7a0",
  floorLine: "#a99a82",
  cream: "#f1e7d3",
  wood: "#94654b",
  woodLight: "#ab7b5c",
  woodTop: "#b98c69",
  cloth: "#c9553f",
  food: "#d9a552",
  tea: "#6b4230",
  sofa: "#3f7f7b",
  sofaLight: "#63a09a",
  case: "#62799f",
  vase: "#c9553f",
  brass: "#d9a552",
  bike: "#c9553f",
  tyre: "#3b3044",
  fur: "#b87840",
  furDark: "#7d5039",
  cushion: "#d9a552",
  leaf: "#55845a",
  leafLight: "#7ba472",
  pot: "#b56d53",
  soil: "#5f3b2e",
  cage: "#ddd6cf",
  blade: "#62799f",
  bucket: "#62799f",
  water: "#a8cbd4",
  blanket: "#62799f",
  pyjama: "#a8cbd4",
  skin: "#e0b08c",
  cap: "#c9553f",
  flame: "#ffb02e",
  flameCore: "#fff4d9",
  glow: "#ffd873",
  bedEdge: "#6f69a6",
  eyeWhite: "#ffffff",
  mouth: "#7d1f2a",
  /** Bump stars. The brightest thing in the lit room after the flame. */
  mark: "#ffc93f",
  /** The spot where a bump happened. */
  bad: "#c9553f",
} as const;
export type ColorName = keyof typeof COLORS;

/** Half-dark versions of these two look like dirt, so their outlines are chosen by hand. */
const CHOSEN_LINES: Partial<Record<ColorName, string>> = { cream: "#7a5238", cage: "#574d78" };

/** The outline of a shape: a darker shade of its own colour. */
export function lineColor(name: ColorName): string {
  const chosen = CHOSEN_LINES[name];
  if (chosen) return chosen;
  const mix = (at: number) => {
    const own = parseInt(COLORS[name].slice(at, at + 2), 16);
    const ink = parseInt(COLORS.ink.slice(at, at + 2), 16);
    return Math.round(own * 0.5 + ink * 0.18)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${mix(1)}${mix(3)}${mix(5)}`;
}

/** In world units, like everything drawn in the room. */
export const LINE = {
  outline: 0.42,
  plank: 0.45,
  trail: 1.5,
  trailGap: 4,
  mark: 0.5,
  spot: 0.8,
  spotEdge: 1.6,
  bedEdge: 1,
  bedHalo: 3.2,
};
/** The numbered star, and the ring where the bump happened. */
export const MARK = {
  size: 6.2,
  inner: 0.6,
  text: 5.2,
  spot: 1.3,
  /** How far a star sits from its bump: the usual distance, then two for crowded places. */
  offsets: [10.5, 14, 17],
};
/** The lower right of every shape is a little darker, because the light comes from the top left. */
export const SHADE = { alpha: 0.16, x: -0.75, y: -0.95 };
/** Thin details inside a shape, such as the spines of books. */
export const DETAIL_ALPHA = 0.6;
/** The dots on the blanket and the tablecloth. */
export const DOTS_ALPHA = 0.55;
export const SHADOW = { alpha: 0.24, x: 0.7, y: 1.3 };
export const GLOW = {
  radius: 19,
  alpha: 0.75,
  arriveRadius: 27,
  arriveAlpha: 0.9,
  fingerRadius: 9,
  fingerAlpha: 0.35,
  bedAlpha: 0.12,
};
/** The bedroom behind "Lights on". */
export const SCENE = { dark: 0.6, curtainDark: 0.5, glowRadius: 30, glowAlpha: 0.5 };
/** Sizes in screen pixels, speeds in pixels a second. */
export const CONFETTI = {
  colors: ["mark", "cloth", "sofaLight", "blade", "leafLight", "cream"],
  size: 11,
  drag: 2.2,
  fall: 190,
  throwUp: 620,
} as const satisfies { colors: readonly ColorName[]; [speed: string]: unknown };
export const FONT = "system-ui, sans-serif";

/** The page around the room. The names become CSS variables, such as --card. */
export const UI = {
  page: COLORS.night,
  "page-text": COLORS.cream,
  "page-accent": COLORS.flame,
  card: COLORS.cream,
  text: COLORS.ink,
  dim: "#66574f",
  edge: COLORS.floorLine,
  inset: "#e2d5bd",
  button: "#a94f40",
  "button-text": COLORS.flameCore,
  second: "#2c5f5b",
  good: "#2f6b3a",
  bad: "#8f3c2f",
  timer: COLORS.flame,
  /** What the pop-up dims the room with. */
  shade: "rgba(23, 19, 42, 0.55)",
  "card-shadow": "rgba(36, 26, 43, 0.5)",
  radius: "18px",
  "radius-small": "12px",
  "radius-button": "24px",
  font: FONT,
  "popup-fade": `${POPUP_FADE_MS}ms`,
} as const;
