# Power Cut: prototype spec

## 1. The question this prototype answers
Do people replay without being asked, come back the next day, and send it to someone? Anything that doesn't help answer that is out of scope.

## 2. Core loop
| State | What happens | Leaves when |
|---|---|---|
| `ready` | A night-time bedroom, the same picture for every room. A pop-up over it holds the "Lights on" button and any help | Player taps |
| `viewing` | Room is lit. A bar shows time left. Touches are ignored | `viewMs` runs out |
| `dark` | Lights fade out over 150 ms. Only the bed edge and candle flame glow | Player touches the bed |
| `walking` | Player drags. A faint glow follows the finger. No trail and no bump feedback | Reaches candle, runs out of time, or lifts for too long |
| `reveal` | Lights return and the path replays, with each bump marked | Replay ends or player taps |
| `result` | A pop-up over the room: one funny line, the outcome, buttons | Player chooses |

**No feedback while walking.** The reveal is the joke, so don't spoil it with a sound, buzz or flash.

Details:
- A walk must start inside the bed. Any other touch in `dark` makes the bed edge pulse.
- The clock (`walkMs`) starts with the first touch on the bed, not when the lights go out.
- Lifting the finger allows 700 ms to touch again within 10 units of the last point; otherwise the walk ends with "You sat down in the dark".
- Clamp points to `ITEM_INSET` inside the room's edges, so a finger sliding along the screen edge can't slip past furniture. Ignore every pointer except the first.
- If the app goes to the background in `viewing`, `dark` or `walking`, cancel the attempt. In endless, replace the room and take no lives. In daily, resume at `ready` with the same room, once only; a second time counts as a failed attempt. Reloading or closing the page counts the same way, so the attempt is saved as soon as the lights go on.

## 3. World and collision
- The world is 100 x 150 units, scaled to fit with letterboxing. It must never stretch.
- `src/core/room.ts` provides `generateRoom`, `bumps`, `reachedCandle` and `difficulty`. Use them; don't rewrite them.
- Collision checks the segment between two pointer events, so a fast flick can't jump over furniture. Use `getCoalescedEvents()` where it exists.
- The path is a point with no radius. Each item counts once per walk.
- Stop recording at the first point within `CANDLE_RADIUS` of the candle.

Every generated room already guarantees:
- a clear route at least one grid cell wide;
- the straight line from bed to candle hits something;
- hugging either side wall hits something.

Known-good check (generator version 2) for `generateRoom('daily-1', 5)`, listed as kind, column, row, width, height:
`bucket 0 10 1 1`, `fan 8 7 2 2`, `table 0 5 2 3`, `plant 4 5 2 2`, `dog 6 1 1 2`, `fan 6 4 2 2`, `chair 1 11 1 1`, `plant 2 9 2 2`, `chair 8 12 1 1`

## 4. Modes
**Daily room**
- Seed `daily-N` at `DAILY_LEVEL`. N counts days from `LAUNCH_DATE` in `config.ts`, which is day 1 (1 January 2027). Before that day there is no daily room.
- N comes from the player's local calendar date. Compute it from local year, month and day through `Date.UTC`, so daylight saving can't shift it.
- One attempt a day. After that, show the result and a countdown to local midnight. Endless then has no Daily button until midnight, but a share icon in the corner of its `ready` screen still shares the result.
- Streak: consecutive days on which the candle was reached, with any number of bumps.

**Endless**
- Start at level 1 with 3 lives. Each bump costs one life; not reaching the candle also costs one.
- Lives never go below 0. The run ends at 0 lives.
- Otherwise, reaching the candle goes to the next level. Not reaching it stays on the same level with a new room.
- Seed `run-<random>`, with the random part made in `src/platform/`.
- Score is the number of rooms finished: the candle was reached, even if the bumps took the last life. Keep the best score.

The first launch opens endless at level 1 with one line of help: "Remember the room. Then drag from the bed to the candle." No other tutorial.

## 5. Reveal
This is the moment people will share. Give it the most polish.
- Lights fade up over 200 ms. A small figure walks the recorded path in 1.5 to 2.5 seconds, whatever the original speed.
- At each bump: a short pause, the item wobbles, a thud, a small shake and a mark. Bump numbers count up.
- Then show one line chosen by outcome, such as "The dog did not appreciate that." Write at least 8 for each item kind, 8 for a clean walk and 8 for each way of failing (3 for leaving the daily room). The line fits the walk: quick, ordinary or slow for a clean one; the item, the hurry or the mess for a bumpy one; and nearly there, barely left the bed or neither for a failed one. The limits are in `config.ts`. In endless, lines take turns: none comes back until all of its kind have been shown.
- The result is a pop-up over the dimmed room, holding the text and every button. It ignores taps for its first 400 ms, so a double tap that skips the reveal can't also press a button. The `ready` pop-up sits in the same place and does the same, so a double tap on "Next room" can't also turn the lights on.
- A clean walk shows a short title such as "Success!", which fits the speed and takes turns the same way, and the funny line. In endless, any other walk shows how it failed, if it did, and "You have only 2 bumps left."; when the run ends it shows a title such as "Game over!" instead, with the rooms finished and the best score on their own lines. If the run beat the old best, "Best" becomes "New best!"; an equal score doesn't count. The daily room has no lives, so it shows the number of bumps. The time is only in the share text.
- A run that ends with a new best score also gets confetti and a short fanfare.

## 6. Sharing
Text, without revealing the layout:
```
Power Cut #12
🛏️ 💥🐕 💥🪑 🕯️
2 bumps in 4.1s
<url>
```
- A clean walk is `🛏️ ✨ 🕯️`. A failed walk ends in `🌑` instead of the candle.
- Emoji: 🐕 dog, 🪑 chair, 🛋️ sofa, 🍽️ table, 🚪 cupboard, 🚲 bicycle, 🪴 plant, 🌀 fan, 🪣 bucket.
- Also make a 1080 x 1350 PNG: dark background, a glowing path and numbered bump marks, but no furniture. The path is the same winding line for everyone and the marks are evenly spaced, because the real path would show others a safe route.
- Try Web Share with the image, then Web Share with text only, then copy to clipboard with a visible "Copied".
- Cancelling the share sheet is not an error.

## 7. Look and sound
- "Warm Oat": an old cartoon in quiet colours. Pale washed floorboards, faded furniture seen from above, cream cards and a deep violet night. Strong colour is only for things that matter, such as the candle and the bump stars. Furniture must be recognisable at arm's length on a 360 px wide phone.
- Every shape has a thin outline (0.42 units) in a darker shade of its own colour, a slightly darker lower right, and a shadow to the lower right. Light comes from the top left.
- The furniture is asleep. An item that gets bumped opens its eyes and is cross. Table, sofa and cupboard have faces, the chair and the dog only eyes, and the rest nothing.
- The walked path is a dotted dark line.
- Items differ by shape as well as colour. The dog should look asleep.
- The `ready` picture is seen from the side and never uses the real room, not even blurred: players could study it for as long as they like.
- Every colour, line weight and corner size is in `src/render/theme.ts`.
- Sounds, all from WebAudio: switch click, fan winding down, thud, candle chime, new best fanfare. Mute button, remembered.
- `prefers-reduced-motion`: no shake, no confetti, and a simple fade instead of the wobble.
- Controls are at least 48 px. Everything outside the walk works by keyboard and screen reader.

## 8. Saved data
One versioned object in local storage: settings, best score, streak, last daily result and test counters. Validate it on load; if it is broken, start fresh. The game must still work when storage is blocked.

## 9. Measuring the test
No server. Count on the device: sessions, distinct days played, endless runs, rooms played, share taps, and level reached per run. `/?stats=1` shows them on one screen that a tester can screenshot.

## 10. Quality bar
- Works on Android Chrome and iPhone Safari. Scrolling, pinch, pull-to-refresh and long-press menus never interrupt a walk.
- 60 fps on a cheap Android phone while walking and revealing.
- Under 100 KB of JavaScript, gzipped. Plays offline after the first load.

## 11. Not in the prototype
Ads, purchases, accounts, leaderboards, multiplayer, a level editor, themes, notifications, app store builds.
