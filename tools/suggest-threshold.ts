import { GravityEstimator, MovingAverageFilter } from '../mobile/src/detection';
import { parseDetectorCliArgs, parsePhase1Csv } from './csv-helper';

interface BandStats {
  label: string;
  count: number;
  mean: number;
  std: number;
  p95: number;
  p99: number;
  midSpeed: number;
}

function computeStats(label: string, midSpeed: number, values: number[]): BandStats {
  if (values.length === 0) {
    return { label, count: 0, mean: 0, std: 0, p95: 0, p99: 0, midSpeed };
  }
  const sorted = [...values].sort((a, b) => a - b);
  const mean = sorted.reduce((acc, v) => acc + v, 0) / sorted.length;
  const variance =
    sorted.reduce((acc, v) => acc + (v - mean) * (v - mean), 0) / sorted.length;
  const std = Math.sqrt(variance);
  const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
  const p99 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.99))];

  return { label, count: sorted.length, mean, std, p95, p99, midSpeed };
}

function main() {
  const args = parseDetectorCliArgs(process.argv.slice(2));
  const rows = parsePhase1Csv(args.filePath);

  const gravity = new GravityEstimator(0.9);
  const filter = new MovingAverageFilter(5);

  const bands: Record<'15-30' | '30-50' | '50+', number[]> = {
    '15-30': [],
    '30-50': [],
    '50+': [],
  };

  for (const row of rows) {
    if (row.note === 'MARK') continue;
    const lin = gravity.update(row.sample.ax, row.sample.ay, row.sample.az);
    const smoothed = filter.push(lin.magnitude);
    const spd = row.sample.speedKmh;
    if (spd >= 15 && spd < 30) bands['15-30'].push(smoothed);
    else if (spd >= 30 && spd < 50) bands['30-50'].push(smoothed);
    else if (spd >= 50) bands['50+'].push(smoothed);
  }

  const stats: BandStats[] = [
    computeStats('15-30 km/h', 22.5, bands['15-30']),
    computeStats('30-50 km/h', 40.0, bands['30-50']),
    computeStats('50+ km/h', 60.0, bands['50+']),
  ];

  console.log('Smooth-road magnitude stats (filtered linear acceleration in g):');
  console.log('Band\t\tCount\tMean\tStd\tp95\tp99');
  for (const s of stats) {
    console.log(
      `${s.label}\t${s.count}\t${s.mean.toFixed(3)}\t${s.std.toFixed(3)}\t${s.p95.toFixed(3)}\t${s.p99.toFixed(3)}`
    );
  }

  // Suggest baseThreshold and speedFactorK with a 25% safety margin above smooth-road p99.
  const populated = stats.filter((s) => s.count >= 20);
  if (populated.length >= 2) {
    const first = populated[0];
    const last = populated[populated.length - 1];
    const y1 = first.p99 * 1.25;
    const y2 = last.p99 * 1.25;
    const k = Math.max(0.002, (y2 - y1) / (last.midSpeed - first.midSpeed));
    const base = Math.max(0.2, y1 - k * first.midSpeed);
    console.log(`\nSuggested baseThreshold = ${base.toFixed(3)}, speedFactorK = ${k.toFixed(4)}`);
  } else if (populated.length === 1) {
    const base = Math.max(0.25, populated[0].p99 * 1.25);
    console.log(`\nSuggested baseThreshold = ${base.toFixed(3)}, speedFactorK = 0.0050 (only 1 band populated)`);
  } else {
    console.log('\nNot enough moving samples (>= 15 km/h) to suggest thresholds.');
  }
}

main();
