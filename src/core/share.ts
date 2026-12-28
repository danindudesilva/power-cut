import { strings } from "../strings";
import type { Walk } from "./game";
import type { Kind } from "./room";

/**
 * Everything the share text and image are made from. It has no positions, no path and no room, so
 * neither can give the layout away.
 */
export type ShareCard = { day: number; end: Walk["end"]; ms: number; hits: Kind[] };

export const shareCard = (walk: Walk, day: number): ShareCard => ({
  day,
  end: walk.end,
  ms: walk.ms,
  hits: walk.bumps.map((b) => b.item.kind),
});

const EMOJI: Record<Kind, string> = {
  dog: "🐕",
  chair: "🪑",
  sofa: "🛋️",
  table: "🍽️",
  cupboard: "🚪",
  bicycle: "🚲",
  plant: "🪴",
  fan: "🌀",
  bucket: "🪣",
};

export function shareText(card: ShareCard, url: string): string {
  const reached = card.end === "candle";
  const story = ["🛏️", ...card.hits.map((kind) => `💥${EMOJI[kind]}`)];
  if (reached && card.hits.length === 0) story.push("✨");
  story.push(reached ? "🕯️" : "🌑");
  return [strings.shareTitle(card.day), story.join(" "), shareFacts(card), url].join("\n");
}

export const shareFacts = ({ end, hits, ms }: ShareCard) =>
  end === "left" ? strings.neverLeft : strings.bumps(hits.length, ms);
