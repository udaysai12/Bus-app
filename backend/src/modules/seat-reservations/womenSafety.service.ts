import { Gender, GenderRestriction } from '@prisma/client';

export type SafetyPassengerGender = 'FEMALE' | 'MALE' | 'OTHER' | 'PREFER_NOT_TO_SAY';

export type WomenSafetyPreference =
  | 'PREFER_NEAR_FEMALE'
  | 'PREFER_WOMEN_RESERVED'
  | 'NO_PREFERENCE';

export interface WomenSafetyPolicy {
  womenFriendlyEnabled: boolean;
  adjacencyRestricted: boolean;
  allowCompanionBooking: boolean;
  preferenceRequired: boolean;
}

export interface PolicySourceBus {
  womenFriendly?: boolean | null;
  womenAdjacencyRestricted?: boolean | null;
  womenAllowCompanionBooking?: boolean | null;
  womenPreferenceRequired?: boolean | null;
}

export interface PolicySourceSchedule {
  womenSafetyEnabled?: boolean | null;
  womenAdjacencyRestricted?: boolean | null;
  womenAllowCompanionBooking?: boolean | null;
  womenPreferenceRequired?: boolean | null;
}

export interface LayoutSeatNode {
  id: string;
  seatNumber: string;
  deck: string | number;
  row: number;
  column: number;
  objectType: string;
  genderRestriction: GenderRestriction | string;
}

export interface SeatSafetyEvaluation {
  bookedByGender: Gender | SafetyPassengerGender | null;
  isWomenReserved: boolean;
  safetyEligible: boolean;
  safetyRecommended: boolean;
  matchesPreference: boolean;
  safetyReason: string | null;
  safetyWarning: string | null;
}

export interface SafetyValidationInputSeat {
  seatId: string;
  passengerGender: SafetyPassengerGender;
}

export interface SafetyValidationResult {
  allowed: boolean;
  code: string | null;
  message: string | null;
  conflictingSeatIds: string[];
  suggestedSeatIds: string[];
  companionApplied: boolean;
  warnings: string[];
}

export function resolveWomenSafetyPolicy(
  bus: PolicySourceBus,
  schedule?: PolicySourceSchedule | null
): WomenSafetyPolicy {
  const womenFriendlyEnabled =
    schedule?.womenSafetyEnabled ?? bus.womenFriendly ?? true;
  const adjacencyRestricted = womenFriendlyEnabled
    ? (schedule?.womenAdjacencyRestricted ?? bus.womenAdjacencyRestricted ?? true)
    : false;
  const allowCompanionBooking =
    schedule?.womenAllowCompanionBooking ?? bus.womenAllowCompanionBooking ?? true;
  const preferenceRequired = womenFriendlyEnabled
    ? (schedule?.womenPreferenceRequired ?? bus.womenPreferenceRequired ?? false)
    : false;

  return {
    womenFriendlyEnabled,
    adjacencyRestricted,
    allowCompanionBooking,
    preferenceRequired,
  };
}

/**
 * Extracts aisle column boundaries from layout schemaMetadata when explicitly defined.
 */
function extractAisleColumns(schemaMetadata: unknown): Set<number> {
  const cols = new Set<number>();
  if (!schemaMetadata || typeof schemaMetadata !== 'object') return cols;
  const meta = schemaMetadata as Record<string, unknown>;
  if (typeof meta.aisleColumn === 'number') {
    cols.add(meta.aisleColumn);
  }
  if (Array.isArray(meta.aisleColumns)) {
    for (const c of meta.aisleColumns) {
      if (typeof c === 'number') cols.add(c);
    }
  }
  return cols;
}

/**
 * Finds directly adjacent bookable seats on the same deck and row.
 * Never pairs across an aisle column gap or aisle marker.
 */
export function findAdjacentSeats<T extends LayoutSeatNode>(
  targetSeat: T,
  allSeats: T[],
  schemaMetadata?: unknown
): T[] {
  if (targetSeat.objectType !== 'SEAT') return [];
  const aisleCols = extractAisleColumns(schemaMetadata);
  const meta =
    schemaMetadata && typeof schemaMetadata === 'object'
      ? (schemaMetadata as Record<string, unknown>)
      : null;
  const aisleAfterColumn =
    meta && typeof meta.aisleAfterColumn === 'number' ? meta.aisleAfterColumn : null;

  return allSeats.filter((other) => {
    if (other.id === targetSeat.id || other.objectType !== 'SEAT') return false;
    if (other.deck !== targetSeat.deck || other.row !== targetSeat.row) return false;
    if (Math.abs(other.column - targetSeat.column) !== 1) return false;
    if (aisleCols.has(other.column) || aisleCols.has(targetSeat.column)) return false;

    const minCol = Math.min(other.column, targetSeat.column);
    if (aisleAfterColumn !== null && minCol === aisleAfterColumn) return false;

    // Also ensure no NON_SEAT aisle tile sits at an adjacent intermediate column (already guarded by abs === 1)
    return true;
  });
}

function isFemaleGender(gender?: string | null): boolean {
  return gender === 'FEMALE';
}

function isAvailableForSuggestion(availability: string): boolean {
  return availability === 'AVAILABLE' || availability === 'LOCKED_BY_ME';
}

/**
 * Evaluates every seat on a schedule for the active viewer's gender, safety preference, and companion toggle.
 */
export function evaluateScheduleSafety<T extends LayoutSeatNode>(params: {
  allSeats: T[];
  schemaMetadata?: unknown;
  policy: WomenSafetyPolicy;
  availabilityBySeatId: Map<string, string>;
  occupantGenderBySeatId: Map<string, Gender | SafetyPassengerGender | null>;
  viewerGender?: SafetyPassengerGender | null;
  safetyPreference?: WomenSafetyPreference | null;
  isCompanionBooking?: boolean;
}): {
  evaluations: Map<string, SeatSafetyEvaluation>;
  suggestedSeatIds: string[];
} {
  const {
    allSeats,
    schemaMetadata,
    policy,
    availabilityBySeatId,
    occupantGenderBySeatId,
    viewerGender,
    safetyPreference,
    isCompanionBooking = false,
  } = params;

  const evaluations = new Map<string, SeatSafetyEvaluation>();
  const suggestedSeatIds: string[] = [];
  const effectivePref: WomenSafetyPreference = safetyPreference ?? 'NO_PREFERENCE';
  const companionAllowed = policy.allowCompanionBooking && isCompanionBooking;

  for (const seat of allSeats) {
    const isWomenReserved =
      policy.womenFriendlyEnabled && seat.genderRestriction === GenderRestriction.FEMALE_ONLY;
    const availability = availabilityBySeatId.get(seat.id) ?? 'AVAILABLE';
    const bookedByGender =
      availability === 'OCCUPIED' || availability === 'LOCKED_BY_OTHER'
        ? (occupantGenderBySeatId.get(seat.id) ?? null)
        : null;

    if (seat.objectType !== 'SEAT') {
      evaluations.set(seat.id, {
        bookedByGender: null,
        isWomenReserved: false,
        safetyEligible: false,
        safetyRecommended: false,
        matchesPreference: false,
        safetyReason: null,
        safetyWarning: null,
      });
      continue;
    }

    if (!policy.womenFriendlyEnabled) {
      const hardWomenOnly = seat.genderRestriction === GenderRestriction.FEMALE_ONLY;
      const nonFemaleOnReserved =
        hardWomenOnly && Boolean(viewerGender) && !isFemaleGender(viewerGender);
      evaluations.set(seat.id, {
        bookedByGender,
        isWomenReserved: hardWomenOnly,
        safetyEligible: !nonFemaleOnReserved,
        safetyRecommended: false,
        matchesPreference: !nonFemaleOnReserved,
        safetyReason: nonFemaleOnReserved
          ? 'This seat is reserved for female passengers.'
          : null,
        safetyWarning: null,
      });
      if (!nonFemaleOnReserved && isAvailableForSuggestion(availability)) {
        suggestedSeatIds.push(seat.id);
      }
      continue;
    }

    const adjacent = findAdjacentSeats(seat, allSeats, schemaMetadata);
    const adjacentFemale = adjacent.some((adj) =>
      isFemaleGender(occupantGenderBySeatId.get(adj.id))
    );
    const adjacentMale = adjacent.some(
      (adj) => occupantGenderBySeatId.get(adj.id) === 'MALE'
    );

    let safetyEligible = true;
    let safetyRecommended = false;
    let matchesPreference = true;
    let safetyReason: string | null = null;
    let safetyWarning: string | null = null;

    if (!viewerGender) {
      if (isWomenReserved) {
        safetyReason = 'Women-reserved seat';
      } else if (adjacentFemale && policy.adjacencyRestricted) {
        safetyReason = 'Adjacent to a female passenger';
      }
    } else if (isFemaleGender(viewerGender)) {
      if (isWomenReserved) {
        safetyReason = 'Women-reserved seat';
      }

      if (effectivePref === 'PREFER_NEAR_FEMALE') {
        if (adjacentFemale) {
          safetyRecommended = true;
          matchesPreference = true;
          safetyReason = 'Adjacent to a female passenger';
        } else if (adjacentMale) {
          matchesPreference = false;
          safetyWarning =
            'Adjacent to a male passenger; does not match your "near female" preference.';
          safetyReason = safetyWarning;
        } else if (isWomenReserved) {
          matchesPreference = true;
          safetyRecommended = true;
          safetyReason = 'Women-reserved seat (female-safe option)';
        } else {
          matchesPreference = false;
          safetyWarning = 'No adjacent female passenger seated here yet.';
        }
      } else if (effectivePref === 'PREFER_WOMEN_RESERVED') {
        if (isWomenReserved) {
          safetyRecommended = true;
          matchesPreference = true;
          safetyReason = 'Women-reserved seat matching your safety preference';
        } else if (adjacentFemale && !adjacentMale) {
          matchesPreference = false;
          safetyWarning = 'Not a women-reserved seat, though adjacent to a female passenger.';
        } else {
          matchesPreference = false;
          safetyWarning = 'Standard seat (not women-reserved).';
        }
      } else {
        // Female with NO_PREFERENCE: do not assume she wants female-only, follow normal inventory rules
        if (isWomenReserved) {
          safetyReason = 'Women-reserved seat (available to you)';
        } else if (adjacentFemale) {
          safetyReason = 'Adjacent to a female passenger';
        }
      }
    } else {
      // MALE, OTHER, or PREFER_NOT_TO_SAY
      if (isWomenReserved) {
        safetyEligible = false;
        matchesPreference = false;
        safetyReason = 'Women-reserved seat: only female passengers can book this seat.';
      } else if (adjacentFemale && policy.adjacencyRestricted && !companionAllowed) {
        safetyEligible = false;
        matchesPreference = false;
        safetyReason =
          'Restricted under Women Safety policy: adjacent to a female passenger. Choose another seat or enable Family/Companion booking if travelling together.';
      } else if (adjacentFemale && policy.adjacencyRestricted && companionAllowed) {
        safetyReason =
          'Companion policy applied: permitted beside female passenger as a linked companion.';
      }
    }

    evaluations.set(seat.id, {
      bookedByGender,
      isWomenReserved,
      safetyEligible,
      safetyRecommended,
      matchesPreference,
      safetyReason,
      safetyWarning,
    });

    if (
      safetyEligible &&
      isAvailableForSuggestion(availability) &&
      (!isFemaleGender(viewerGender) ||
        effectivePref === 'NO_PREFERENCE' ||
        safetyRecommended ||
        matchesPreference)
    ) {
      suggestedSeatIds.push(seat.id);
    }
  }

  // Fallback suggestions for females if no seat matched their exact preference (e.g. near female when none booked yet)
  if (isFemaleGender(viewerGender) && suggestedSeatIds.length === 0) {
    for (const seat of allSeats) {
      if (seat.objectType !== 'SEAT') continue;
      const avail = availabilityBySeatId.get(seat.id) ?? 'AVAILABLE';
      const evalRow = evaluations.get(seat.id);
      if (isAvailableForSuggestion(avail) && evalRow?.safetyEligible) {
        const adjMale = findAdjacentSeats(seat, allSeats, schemaMetadata).some(
          (a) => occupantGenderBySeatId.get(a.id) === 'MALE'
        );
        if (!adjMale) suggestedSeatIds.push(seat.id);
      }
    }
  }

  return { evaluations, suggestedSeatIds };
}

/**
 * Validates reservation or pre-payment booking seat selection against Women Safety policies.
 */
export function validateSafetyForBooking(params: {
  allSeats: LayoutSeatNode[];
  schemaMetadata?: unknown;
  policy: WomenSafetyPolicy;
  occupantGenderBySeatId: Map<string, Gender | SafetyPassengerGender | null>;
  availabilityBySeatId: Map<string, string>;
  requestedSeats: SafetyValidationInputSeat[];
  safetyPreference?: WomenSafetyPreference | null;
  isCompanionBooking?: boolean;
  safetyOverrideReason?: string | null;
}): SafetyValidationResult {
  const {
    allSeats,
    schemaMetadata,
    policy,
    occupantGenderBySeatId,
    availabilityBySeatId,
    requestedSeats,
    safetyPreference,
    isCompanionBooking = false,
    safetyOverrideReason,
  } = params;

  const warnings: string[] = [];
  if (safetyOverrideReason && safetyOverrideReason.trim().length >= 5) {
    return {
      allowed: true,
      code: null,
      message: null,
      conflictingSeatIds: [],
      suggestedSeatIds: [],
      companionApplied: false,
      warnings: [`Safety override applied: ${safetyOverrideReason.trim()}`],
    };
  }

  const seatMap = new Map(allSeats.map((s) => [s.id, s]));
  const hasFemaleInGroup = requestedSeats.some((r) => isFemaleGender(r.passengerGender));
  const hasNonFemaleInGroup = requestedSeats.some((r) => !isFemaleGender(r.passengerGender));
  const companionGroup = isCompanionBooking || (hasFemaleInGroup && hasNonFemaleInGroup);

  if (
    policy.womenFriendlyEnabled &&
    policy.preferenceRequired &&
    hasFemaleInGroup &&
    !safetyPreference
  ) {
    return {
      allowed: false,
      code: 'WOMEN_SAFETY_PREFERENCE_REQUIRED',
      message: 'Please choose a Women Safety preference before continuing.',
      conflictingSeatIds: [],
      suggestedSeatIds: [],
      companionApplied: false,
      warnings: [],
    };
  }

  const requestedBySeatId = new Map(
    requestedSeats.map((r) => [r.seatId, r.passengerGender])
  );

  // Determine fallback suggestions per role
  const buildSuggestionsFor = (gender: SafetyPassengerGender, pref?: WomenSafetyPreference | null) =>
    evaluateScheduleSafety({
      allSeats,
      schemaMetadata,
      policy,
      availabilityBySeatId,
      occupantGenderBySeatId,
      viewerGender: gender,
      safetyPreference: pref,
      isCompanionBooking,
    }).suggestedSeatIds.filter((id) => !requestedBySeatId.has(id));

  for (const reqSeat of requestedSeats) {
    const seat = seatMap.get(reqSeat.seatId);
    if (!seat) continue;

    // 1. Women-reserved seat check (applies even if womenFriendlyEnabled is false when seat explicitly restricted)
    if (
      seat.genderRestriction === GenderRestriction.FEMALE_ONLY &&
      !isFemaleGender(reqSeat.passengerGender)
    ) {
      return {
        allowed: false,
        code: 'WOMEN_RESERVED_SEAT',
        message: `Seat ${seat.seatNumber} is reserved exclusively for female passengers.`,
        conflictingSeatIds: [seat.id],
        suggestedSeatIds: buildSuggestionsFor(reqSeat.passengerGender, 'NO_PREFERENCE'),
        companionApplied: false,
        warnings: [],
      };
    }

    if (!policy.womenFriendlyEnabled) {
      continue;
    }

    const adjacent = findAdjacentSeats(seat, allSeats, schemaMetadata);

    // 2. Non-female passenger adjacency check against existing occupants & co-passengers
    if (!isFemaleGender(reqSeat.passengerGender) && policy.adjacencyRestricted) {
      const adjacentExistingFemale = adjacent.find((adj) =>
        isFemaleGender(occupantGenderBySeatId.get(adj.id))
      );
      const adjacentCoFemale = adjacent.find((adj) =>
        isFemaleGender(requestedBySeatId.get(adj.id))
      );

      if (adjacentExistingFemale) {
        const companionExceptionValid = policy.allowCompanionBooking && isCompanionBooking;
        if (!companionExceptionValid) {
          return {
            allowed: false,
            code: 'WOMEN_SAFETY_ADJACENCY_RESTRICTED',
            message: policy.allowCompanionBooking
              ? `Seat ${seat.seatNumber} is adjacent to a seat occupied by a female passenger. Select an alternative seat or enable Family/Companion booking if you are travelling together.`
              : `Seat ${seat.seatNumber} is adjacent to a female passenger and cannot be booked under this coach's Women Safety policy.`,
            conflictingSeatIds: [seat.id],
            suggestedSeatIds: buildSuggestionsFor(reqSeat.passengerGender, 'NO_PREFERENCE'),
            companionApplied: false,
            warnings: [],
          };
        }
        warnings.push(
          `Companion exception applied for Seat ${seat.seatNumber} beside Seat ${adjacentExistingFemale.seatNumber}.`
        );
      }

      if (adjacentCoFemale) {
        const companionExceptionValid = policy.allowCompanionBooking && companionGroup;
        if (!companionExceptionValid) {
          return {
            allowed: false,
            code: 'WOMEN_SAFETY_ADJACENCY_RESTRICTED',
            message: `Seat ${seat.seatNumber} (${reqSeat.passengerGender}) cannot be placed beside female passenger on Seat ${adjacentCoFemale.seatNumber} when companion bookings are disabled on this trip.`,
            conflictingSeatIds: [seat.id],
            suggestedSeatIds: buildSuggestionsFor(reqSeat.passengerGender, 'NO_PREFERENCE'),
            companionApplied: false,
            warnings: [],
          };
        }
        warnings.push(
          `Family/companion policy applied for Seats ${seat.seatNumber} & ${adjacentCoFemale.seatNumber}.`
        );
      }
    }

    // 3. Female preference evaluation (warn if optional, enforce if preferenceRequired && matching seats exist)
    if (
      isFemaleGender(reqSeat.passengerGender) &&
      safetyPreference &&
      safetyPreference !== 'NO_PREFERENCE'
    ) {
      const evalResult = evaluateScheduleSafety({
        allSeats,
        schemaMetadata,
        policy,
        availabilityBySeatId,
        occupantGenderBySeatId,
        viewerGender: 'FEMALE',
        safetyPreference,
        isCompanionBooking,
      });
      const seatEval = evalResult.evaluations.get(seat.id);
      if (seatEval && !seatEval.matchesPreference) {
        const availableAlternatives = evalResult.suggestedSeatIds.filter(
          (id) => !requestedBySeatId.has(id)
        );
        if (policy.preferenceRequired && availableAlternatives.length > 0) {
          return {
            allowed: false,
            code: 'WOMEN_SAFETY_PREFERENCE_MISMATCH',
            message:
              seatEval.safetyWarning ??
              `Seat ${seat.seatNumber} does not satisfy your selected Women Safety preference.`,
            conflictingSeatIds: [seat.id],
            suggestedSeatIds: availableAlternatives,
            companionApplied: false,
            warnings: [],
          };
        }
        if (seatEval.safetyWarning) {
          warnings.push(`Seat ${seat.seatNumber}: ${seatEval.safetyWarning}`);
        }
      }
    }
  }

  return {
    allowed: true,
    code: null,
    message: null,
    conflictingSeatIds: [],
    suggestedSeatIds: [],
    companionApplied: policy.allowCompanionBooking && companionGroup && hasFemaleInGroup && hasNonFemaleInGroup,
    warnings,
  };
}
