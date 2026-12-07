import fs from 'node:fs';
import {
  getProfileForVehicle,
  type DetectionProfile,
  type Sample,
  type VehicleType,
} from '../mobile/src/detection';

export interface CsvRow {
  sample: Sample;
  csvMagnitude: number;
  vehicleType: VehicleType;
  note: string;
}

export function parsePhase1Csv(filePath: string): CsvRow[] {
  const raw = fs.readFileSync(filePath, 'utf8');
  const lines = raw.split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (lines.length <= 1) return [];

  const rows: CsvRow[] = [];
  for (let i = 1; i < lines.length; i += 1) {
    const cols = lines[i].split(',');
    if (cols.length < 13) continue;

    const t = Number(cols[0]);
    const ax = Number(cols[1]);
    const ay = Number(cols[2]);
    const az = Number(cols[3]);
    const gx = Number(cols[4]);
    const gy = Number(cols[5]);
    const gz = Number(cols[6]);
    const csvMagnitude = Number(cols[7]);
    const lat = Number(cols[8]) || 0;
    const lon = Number(cols[9]) || 0;
    const accuracyM = cols[10] ? Number(cols[10]) : 999;
    const speedKmh = Number(cols[11]) || 0;
    const vehicleType: VehicleType =
      cols[12]?.trim() === 'two_wheeler' ? 'two_wheeler' : 'car';
    const note = (cols[13] ?? '').trim();

    if (Number.isNaN(t) || Number.isNaN(ax) || Number.isNaN(ay) || Number.isNaN(az)) {
      continue;
    }

    rows.push({
      sample: { t, ax, ay, az, gx, gy, gz, lat, lon, accuracyM, speedKmh },
      csvMagnitude,
      vehicleType,
      note,
    });
  }

  return rows;
}

export interface CliArgs {
  filePath: string;
  vehicle: VehicleType;
  baseOverride?: number;
  kOverride?: number;
}

export function parseDetectorCliArgs(argv: string[]): CliArgs {
  let filePath = '';
  let vehicle: VehicleType = 'car';
  let baseOverride: number | undefined;
  let kOverride: number | undefined;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--vehicle' && argv[i + 1]) {
      vehicle = argv[i + 1] === 'two_wheeler' ? 'two_wheeler' : 'car';
      i += 1;
    } else if (arg === '--base' && argv[i + 1]) {
      baseOverride = Number(argv[i + 1]);
      i += 1;
    } else if (arg === '--k' && argv[i + 1]) {
      kOverride = Number(argv[i + 1]);
      i += 1;
    } else if (!arg.startsWith('--') && !filePath) {
      filePath = arg;
    }
  }

  if (!filePath) {
    throw new Error(
      'Usage: tsx <script>.ts <path-to-phase1.csv> [--vehicle car|two_wheeler] [--base N] [--k N]'
    );
  }

  return { filePath, vehicle, baseOverride, kOverride };
}

export function buildProfileFromArgs(args: CliArgs): DetectionProfile {
  const baseProfile = getProfileForVehicle(args.vehicle);
  return {
    ...baseProfile,
    baseThreshold:
      args.baseOverride !== undefined && !Number.isNaN(args.baseOverride)
        ? args.baseOverride
        : baseProfile.baseThreshold,
    speedFactorK:
      args.kOverride !== undefined && !Number.isNaN(args.kOverride)
        ? args.kOverride
        : baseProfile.speedFactorK,
  };
}
