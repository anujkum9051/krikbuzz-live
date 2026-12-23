export const overs = (n) => Math.floor(n / 6) + "." + (n % 6);
export const current = (g) => (g.innings === 1 ? g.first : g.second);
export function next(g) {
  if ("predictionWindow" in g) return g.predictionWindow?.over ?? 0;
  const f = current(g);
  return f.done
    ? g.innings === 1
      ? 1
      : 0
    : Math.floor(f.legal / 6) +
        1 +
        Number(!!(f.legal % 6 || ["Nb", "Wd"].includes(f.over.at(-1))));
}
