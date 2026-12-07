import { Detector } from '../mobile/src/detection';
import { buildProfileFromArgs, parseDetectorCliArgs, parsePhase1Csv } from './csv-helper';

const MATCH_TOLERANCE_MS = 2000;

function main() {
  const args = parseDetectorCliArgs(process.argv.slice(2));
  const rows = parsePhase1Csv(args.filePath);
  const profile = buildProfileFromArgs(args);
  const detector = new Detector(profile);

  const markTimestamps: number[] = [];
  const detectedTimestamps: number[] = [];

  for (const row of rows) {
    if (row.note === 'MARK') {
      markTimestamps.push(row.sample.t);
      continue;
    }
    const ev = detector.feed(row.sample);
    if (ev) {
      detectedTimestamps.push(Date.parse(ev.detectedAt));
    }
  }

  // Greedy 1-to-1 matching within +/- 2 seconds.
  const matchedMarks = new Set<number>();
  let tp = 0;

  for (const detT of detectedTimestamps) {
    let bestMarkIdx = -1;
    let bestDiff = Infinity;
    for (let i = 0; i < markTimestamps.length; i += 1) {
      if (matchedMarks.has(i)) continue;
      const diff = Math.abs(detT - markTimestamps[i]);
      if (diff <= MATCH_TOLERANCE_MS && diff < bestDiff) {
        bestDiff = diff;
        bestMarkIdx = i;
      }
    }
    if (bestMarkIdx >= 0) {
      matchedMarks.add(bestMarkIdx);
      tp += 1;
    }
  }

  const fp = detectedTimestamps.length - tp;
  const fn = markTimestamps.length - tp;
  const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;

  console.log(`Vehicle: ${profile.vehicleType} (base=${profile.baseThreshold}, k=${profile.speedFactorK})`);
  console.log(`MARKed events: ${markTimestamps.length} | Detected events: ${detectedTimestamps.length}`);
  console.log(`TP: ${tp} | FP: ${fp} | FN: ${fn}`);
  console.log(`Precision: ${(precision * 100).toFixed(1)}%`);
  console.log(`Recall:    ${(recall * 100).toFixed(1)}%`);
}

main();
