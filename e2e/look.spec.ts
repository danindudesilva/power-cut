import { expect, test } from "@playwright/test";

test("the dark looks exactly the same with and without furniture", async ({ page }) => {
  await page.goto("/?seed=look");
  const results = await page.evaluate(async () => {
    // By variable, because these paths only exist in the page.
    const from = (path: string) => import(/* @vite-ignore */ path);
    const { draw } = await from("/src/render/canvas.ts");
    const { generateRoom } = await from("/src/core/room.ts");
    const { newRun } = await from("/src/core/game.ts");
    const picture = (state: unknown, now: number) => {
      const canvas = Object.assign(document.createElement("canvas"), { width: 300, height: 450 });
      const ctx = canvas.getContext("2d")!;
      ctx.scale(3, 3);
      draw(ctx, state, now, false);
      return canvas.toDataURL();
    };
    return ["a", "b", "c", "d", "e"].map((seed) => {
      const room = generateRoom(seed, 20);
      const empty = { ...room, items: [] };
      const run = { ...newRun(seed), phase: undefined };
      const dark = { ...run, phase: "dark", since: 0, pulseAt: null };
      const pulse = { ...dark, pulseAt: 1000 };
      const walking = { ...run, phase: "walking", darkSince: 0, startedAt: 0, path: [room.start], pointer: 1, liftedAt: null };
      const same = [dark, pulse, walking].map(
        (s) => picture({ ...s, room }, 1200) === picture({ ...s, room: empty }, 1200),
      );
      // Proves that the pictures would differ if the furniture showed.
      const lit = { ...run, phase: "viewing", since: 0 };
      return { same, lit: picture({ ...lit, room }, 1200) !== picture({ ...lit, room: empty }, 1200) };
    });
  });
  for (const r of results) expect(r).toEqual({ same: [true, true, true], lit: true });
});
