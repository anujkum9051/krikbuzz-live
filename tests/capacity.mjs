// Read-only estimator. Supply fresh Atlas byte counts as arguments. Decimal GB.
const defaults = [
  34152741, 831488, 34117259, 10368, 352256, 192.334, 37, 25000000,
];
const [data, indexes, ballBytes, count, ballIndexes, mean, days, reserve] =
  defaults.map((v, i) => Number(process.argv[i + 2] ?? v));
if (
  ![data, indexes, ballBytes, count, ballIndexes, mean, days, reserve].every(
    (n) => Number.isFinite(n) && n >= 0,
  ) ||
  !count ||
  !mean
)
  throw Error("Expected nonnegative inputs and positive ball count and mean");
const rows = Math.ceil((days * 86400000) / 2750);
const projected = Math.ceil(
  data + indexes + rows * (mean + ballIndexes / count) + reserve,
);
const limit = 500000000;
console.log({
  days,
  rows,
  baselineBytes: data + indexes,
  legacyMean: ballBytes / count,
  estimatedIndexBytesPerBall: ballIndexes / count,
  reserve,
  projected,
  estimatedFreePercent: 100 * (1 - projected / limit),
  meetsPlanningTarget: projected <= limit * 0.7,
});
if (projected > limit * 0.7) process.exitCode = 1;
