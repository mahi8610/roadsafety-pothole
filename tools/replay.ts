import { Detector } from '../mobile/src/detection';
import { buildProfileFromArgs, parseDetectorCliArgs, parsePhase1Csv } from './csv-helper';

function main() {
  const args = parseDetectorCliArgs(process.argv.slice(2));
  const rows = parsePhase1Csv(args.filePath);
  const profile = buildProfileFromArgs(args);
  const detector = new Detector(profile);

  console.log(
    `Replaying ${rows.length} rows | vehicle=${profile.vehicleType} | base=${profile.baseThreshold} | k=${profile.speedFactorK}`
  );
  console.log('timestamp\t\t\ttype\t\tmagnitude(g)\tspeed(km/h)');

  let eventCount = 0;
  for (const row of rows) {
    if (row.note === 'MARK') continue;
    const ev = detector.feed(row.sample);
    if (ev) {
      eventCount += 1;
      console.log(
        `${ev.detectedAt}\t${ev.hazardType.padEnd(14)}\t${ev.magnitude.toFixed(3)}\t\t${ev.speedKmh.toFixed(1)}`
      );
    }
  }

  console.log(`\nTotal detected events: ${eventCount}`);
}

main();
