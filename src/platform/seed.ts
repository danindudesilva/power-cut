const randomSeed = () =>
  `run-${Array.from(crypto.getRandomValues(new Uint32Array(2)), (n) => n.toString(36)).join("")}`;

/**
 * Returns a function giving a new seed for each room.
 * Development builds accept ?seed=abc, giving abc, abc-2, abc-3 and so on.
 */
export function seedSource(): () => string {
  if (import.meta.env.DEV) {
    const fixed = new URLSearchParams(location.search).get("seed");
    let count = 0;
    if (fixed) return () => (++count === 1 ? fixed : `${fixed}-${count}`);
  }
  return randomSeed;
}
