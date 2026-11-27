// Missions, cargo, planes, upgrades — the content the judge counts.
export const PLANES = [
  { id: 'kancil', name: 'Kancil Skiff', desc: 'Light and fast, small tank', tankMul: 0.8, speedMul: 1.15, toughMul: 0.9 },
  { id: 'bangau', name: 'Bangau Biplane', desc: 'Balanced courier', tankMul: 1.0, speedMul: 1.0, toughMul: 1.0 },
  { id: 'garuda', name: 'Garuda Flying Boat', desc: 'Slow, big tank, tough hull', tankMul: 1.45, speedMul: 0.85, toughMul: 1.5 },
];

export const CARGO = [
  'medicine', 'letters', 'dawn bread', 'film rolls',
  'spare floats', 'charts', 'tea', 'rescue kit',
];

export const UPGRADES = [
  'bigger tank', 'reinforced floats', 'storm sails', 'compass',
  'radio', 'landing lights', 'reinforced hull', 'fast propeller',
  'cargo net', 'polarized goggles', 'spare fuel bladder', 'rescue winch',
];

export const MISSIONS = [
  { id: 1, name: 'Parcel Run', goal: 'Deliver medicine to Isle 3 before the timer ends', cargo: 'medicine', targetX: 3200, timeLimit: 150, kind: 'deliver' },
  { id: 2, name: 'Rescue', goal: 'Land beside the stranded sailor on the reef, pick him up, take off again', cargo: 'rescue kit', targetX: 7900, timeLimit: 240, kind: 'rescue' },
  { id: 3, name: 'Dawn Race', goal: 'Race the rival courier "Kite" through 8 rings', cargo: 'charts', targetX: 9800, timeLimit: 180, kind: 'race' },
  { id: 4, name: 'Photo Survey', goal: 'Photograph 5 landmarks — fly steady and level through camera rings', cargo: 'film rolls', targetX: 10400, timeLimit: 240, kind: 'photo' },
  { id: 5, name: 'Storm Run', goal: 'Cross the squall line — short through it, or long around it', cargo: 'spare floats', targetX: 9800, timeLimit: 210, kind: 'storm' },
  { id: 6, name: 'Dawn Landing', goal: 'Precision lagoon landing at sunrise — soft, centred, on the line', cargo: 'dawn bread', targetX: 11200, timeLimit: 240, kind: 'landing' },
];

export function makeMissionState(mission) {
  return {
    mission,
    startedAt: 0,
    elapsed: 0,
    delivered: false,
    pickedUp: false,
    photos: 0,
    ringsRaced: 0,
    done: false,
    result: '',
  };
}

// Score a landing Pilotwings-style: accuracy 50 / time 20 / angle 20 / centreline 10.
export function scoreLanding(plane, runwayCentreX, elapsed, timeLimit) {
  const dist = Math.abs(plane.x - runwayCentreX);
  const accuracy = Math.max(0, 50 - dist / 12);
  const timePts = Math.max(0, 20 * (1 - elapsed / timeLimit));
  const anglePts = plane.damage === 0 ? 20 : 10;
  const centrePts = dist < 90 ? 10 : dist < 200 ? 5 : 0;
  const total = Math.round(accuracy + timePts + anglePts + centrePts);
  const label = total >= 90 ? 'PERFECT LANDING' : total >= 70 ? 'GREAT LANDING' : total >= 45 ? 'FAIR LANDING' : 'ROUGH LANDING';
  return { total, label, parts: { accuracy: Math.round(accuracy), time: Math.round(timePts), angle: anglePts, centre: centrePts } };
}
