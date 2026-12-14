import {
  evaluateScheduleSafety,
  findAdjacentSeats,
  LayoutSeatNode,
  resolveWomenSafetyPolicy,
  validateSafetyForBooking,
  WomenSafetyPolicy,
} from '../src/modules/seat-reservations/womenSafety.service';

const basePolicy: WomenSafetyPolicy = {
  womenFriendlyEnabled: true,
  adjacencyRestricted: true,
  allowCompanionBooking: true,
  preferenceRequired: false,
};

const seats: LayoutSeatNode[] = [
  // Row 1: 1A & 1B (left pair), aisle at col 2, 1C & 1D (right pair)
  { id: 's-1a', seatNumber: '1A', deck: 1, row: 0, column: 0, objectType: 'SEAT', genderRestriction: 'FEMALE_ONLY' },
  { id: 's-1b', seatNumber: '1B', deck: 1, row: 0, column: 1, objectType: 'SEAT', genderRestriction: 'NONE' },
  { id: 's-aisle-1', seatNumber: 'AISLE', deck: 1, row: 0, column: 2, objectType: 'AISLE', genderRestriction: 'NONE' },
  { id: 's-1c', seatNumber: '1C', deck: 1, row: 0, column: 3, objectType: 'SEAT', genderRestriction: 'NONE' },
  { id: 's-1d', seatNumber: '1D', deck: 1, row: 0, column: 4, objectType: 'SEAT', genderRestriction: 'NONE' },
  // Row 2: 2A & 2B
  { id: 's-2a', seatNumber: '2A', deck: 1, row: 1, column: 0, objectType: 'SEAT', genderRestriction: 'NONE' },
  { id: 's-2b', seatNumber: '2B', deck: 1, row: 1, column: 1, objectType: 'SEAT', genderRestriction: 'NONE' },
];

function makeAvailabilityMap(overrides: Record<string, string> = {}) {
  const map = new Map<string, string>();
  for (const s of seats) {
    map.set(s.id, s.objectType === 'SEAT' ? 'AVAILABLE' : 'NON_SEAT');
  }
  for (const [k, v] of Object.entries(overrides)) {
    map.set(k, v);
  }
  return map;
}

describe('Women Safety Seat Selection Rules Engine', () => {
  it('resolves schedule overrides over bus defaults accurately', () => {
    const resolved = resolveWomenSafetyPolicy(
      {
        womenFriendly: true,
        womenAdjacencyRestricted: true,
        womenAllowCompanionBooking: true,
        womenPreferenceRequired: false,
      },
      {
        womenSafetyEnabled: true,
        womenAdjacencyRestricted: false,
        womenAllowCompanionBooking: null,
        womenPreferenceRequired: true,
      }
    );
    expect(resolved).toEqual({
      womenFriendlyEnabled: true,
      adjacencyRestricted: false,
      allowCompanionBooking: true,
      preferenceRequired: true,
    });

    const disabledTrip = resolveWomenSafetyPolicy(
      { womenFriendly: true, womenAdjacencyRestricted: true, womenPreferenceRequired: true },
      { womenSafetyEnabled: false }
    );
    expect(disabledTrip.womenFriendlyEnabled).toBe(false);
    expect(disabledTrip.adjacencyRestricted).toBe(false);
    expect(disabledTrip.preferenceRequired).toBe(false);
  });

  it('finds directly adjacent seats without crossing aisles or decks', () => {
    const adj1b = findAdjacentSeats(seats[1], seats); // 1B -> only 1A (col 2 is aisle)
    expect(adj1b.map((s) => s.seatNumber)).toEqual(['1A']);

    const adj1c = findAdjacentSeats(seats[3], seats); // 1C -> only 1D
    expect(adj1c.map((s) => s.seatNumber)).toEqual(['1D']);
  });

  it('allows female passenger with NO_PREFERENCE to book normally without forced near-female assumption', () => {
    const avail = makeAvailabilityMap({ 's-2a': 'OCCUPIED' });
    const genders = new Map<string, 'FEMALE' | 'MALE' | null>([['s-2a', 'MALE']]);

    const { evaluations } = evaluateScheduleSafety({
      allSeats: seats,
      policy: basePolicy,
      availabilityBySeatId: avail,
      occupantGenderBySeatId: genders,
      viewerGender: 'FEMALE',
      safetyPreference: 'NO_PREFERENCE',
    });

    expect(evaluations.get('s-2b')?.safetyEligible).toBe(true);
    expect(evaluations.get('s-2b')?.matchesPreference).toBe(true);
    expect(evaluations.get('s-2b')?.safetyWarning).toBeNull();
  });

  it('recommends seats beside female or women-reserved based on female preference', () => {
    const avail = makeAvailabilityMap({ 's-1c': 'OCCUPIED', 's-2a': 'OCCUPIED' });
    const genders = new Map<string, 'FEMALE' | 'MALE' | null>([
      ['s-1c', 'FEMALE'],
      ['s-2a', 'MALE'],
    ]);

    const nearFemale = evaluateScheduleSafety({
      allSeats: seats,
      policy: basePolicy,
      availabilityBySeatId: avail,
      occupantGenderBySeatId: genders,
      viewerGender: 'FEMALE',
      safetyPreference: 'PREFER_NEAR_FEMALE',
    });
    expect(nearFemale.evaluations.get('s-1d')?.safetyRecommended).toBe(true);
    expect(nearFemale.evaluations.get('s-1d')?.matchesPreference).toBe(true);
    expect(nearFemale.evaluations.get('s-2b')?.matchesPreference).toBe(false);
    expect(nearFemale.evaluations.get('s-2b')?.safetyWarning).toContain('male passenger');

    const womenReserved = evaluateScheduleSafety({
      allSeats: seats,
      policy: basePolicy,
      availabilityBySeatId: avail,
      occupantGenderBySeatId: genders,
      viewerGender: 'FEMALE',
      safetyPreference: 'PREFER_WOMEN_RESERVED',
    });
    expect(womenReserved.evaluations.get('s-1a')?.safetyRecommended).toBe(true);
    expect(womenReserved.evaluations.get('s-1d')?.matchesPreference).toBe(false);
  });

  it('blocks unrelated male from booking adjacent to female passenger and returns safe alternatives', () => {
    const avail = makeAvailabilityMap({ 's-1c': 'OCCUPIED' });
    const genders = new Map<string, 'FEMALE' | 'MALE' | null>([['s-1c', 'FEMALE']]);

    const result = validateSafetyForBooking({
      allSeats: seats,
      policy: basePolicy,
      availabilityBySeatId: avail,
      occupantGenderBySeatId: genders,
      requestedSeats: [{ seatId: 's-1d', passengerGender: 'MALE' }],
      isCompanionBooking: false,
    });

    expect(result.allowed).toBe(false);
    expect(result.code).toBe('WOMEN_SAFETY_ADJACENCY_RESTRICTED');
    expect(result.suggestedSeatIds).toContain('s-1b');
    expect(result.suggestedSeatIds).toContain('s-2a');
    expect(result.suggestedSeatIds).not.toContain('s-1a'); // FEMALE_ONLY
  });

  it('allows male+female companion booking on adjacent seats when allowCompanionBooking is true', () => {
    const avail = makeAvailabilityMap();
    const genders = new Map<string, 'FEMALE' | 'MALE' | null>();

    const allowedCompanion = validateSafetyForBooking({
      allSeats: seats,
      policy: basePolicy,
      availabilityBySeatId: avail,
      occupantGenderBySeatId: genders,
      requestedSeats: [
        { seatId: 's-1c', passengerGender: 'FEMALE' },
        { seatId: 's-1d', passengerGender: 'MALE' },
      ],
      safetyPreference: 'NO_PREFERENCE',
      isCompanionBooking: true,
    });
    expect(allowedCompanion.allowed).toBe(true);
    expect(allowedCompanion.companionApplied).toBe(true);

    const disallowedWhenPolicyOff = validateSafetyForBooking({
      allSeats: seats,
      policy: { ...basePolicy, allowCompanionBooking: false },
      availabilityBySeatId: avail,
      occupantGenderBySeatId: genders,
      requestedSeats: [
        { seatId: 's-1c', passengerGender: 'FEMALE' },
        { seatId: 's-1d', passengerGender: 'MALE' },
      ],
      isCompanionBooking: true,
    });
    expect(disallowedWhenPolicyOff.allowed).toBe(false);
    expect(disallowedWhenPolicyOff.code).toBe('WOMEN_SAFETY_ADJACENCY_RESTRICTED');
  });

  it('allows two female passengers on adjacent seats and blocks non-females on FEMALE_ONLY seats', () => {
    const avail = makeAvailabilityMap();
    const genders = new Map<string, 'FEMALE' | 'MALE' | null>();

    const twoFemales = validateSafetyForBooking({
      allSeats: seats,
      policy: basePolicy,
      availabilityBySeatId: avail,
      occupantGenderBySeatId: genders,
      requestedSeats: [
        { seatId: 's-1c', passengerGender: 'FEMALE' },
        { seatId: 's-1d', passengerGender: 'FEMALE' },
      ],
      safetyPreference: 'PREFER_NEAR_FEMALE',
    });
    expect(twoFemales.allowed).toBe(true);

    const maleOnReserved = validateSafetyForBooking({
      allSeats: seats,
      policy: basePolicy,
      availabilityBySeatId: avail,
      occupantGenderBySeatId: genders,
      requestedSeats: [{ seatId: 's-1a', passengerGender: 'MALE' }],
    });
    expect(maleOnReserved.allowed).toBe(false);
    expect(maleOnReserved.code).toBe('WOMEN_RESERVED_SEAT');
  });

  it('enforces preferenceRequired when enabled on bus/trip', () => {
    const avail = makeAvailabilityMap({ 's-1c': 'OCCUPIED', 's-2a': 'OCCUPIED' });
    const genders = new Map<string, 'FEMALE' | 'MALE' | null>([
      ['s-1c', 'FEMALE'],
      ['s-2a', 'MALE'],
    ]);

    const missingPref = validateSafetyForBooking({
      allSeats: seats,
      policy: { ...basePolicy, preferenceRequired: true },
      availabilityBySeatId: avail,
      occupantGenderBySeatId: genders,
      requestedSeats: [{ seatId: 's-1d', passengerGender: 'FEMALE' }],
      safetyPreference: undefined,
    });
    expect(missingPref.allowed).toBe(false);
    expect(missingPref.code).toBe('WOMEN_SAFETY_PREFERENCE_REQUIRED');

    const mismatchPref = validateSafetyForBooking({
      allSeats: seats,
      policy: { ...basePolicy, preferenceRequired: true },
      availabilityBySeatId: avail,
      occupantGenderBySeatId: genders,
      requestedSeats: [{ seatId: 's-2b', passengerGender: 'FEMALE' }],
      safetyPreference: 'PREFER_NEAR_FEMALE',
    });
    expect(mismatchPref.allowed).toBe(false);
    expect(mismatchPref.code).toBe('WOMEN_SAFETY_PREFERENCE_MISMATCH');
    expect(mismatchPref.suggestedSeatIds).toContain('s-1d');
  });

  it('permits admin override when authorized safetyOverrideReason is provided', () => {
    const avail = makeAvailabilityMap({ 's-1c': 'OCCUPIED' });
    const genders = new Map<string, 'FEMALE' | 'MALE' | null>([['s-1c', 'FEMALE']]);

    const overridden = validateSafetyForBooking({
      allSeats: seats,
      policy: basePolicy,
      availabilityBySeatId: avail,
      occupantGenderBySeatId: genders,
      requestedSeats: [{ seatId: 's-1d', passengerGender: 'MALE' }],
      safetyOverrideReason: 'Verified senior family caretaker approved by Ops Manager',
    });
    expect(overridden.allowed).toBe(true);
    expect(overridden.warnings[0]).toContain('Safety override applied');
  });
});
