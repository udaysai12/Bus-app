export type FleetTab = 'coaches' | 'schedules' | 'routes' | 'crew' | 'women-safety';

export interface CoachFormValues {
  name: string;
  busNumber: string;
  serviceNumber: string;
  busModel: string;
  description: string;
  operatorId: string;
  seatLayoutId: string;
  category: string;
  axleType: string;
  totalSeats: string;
  rating: string;
  gpsDeviceId: string;
  isAc: boolean;
  hasSleeper: boolean;
  hasSeater: boolean;
  womenFriendly: boolean;
  womenAdjacencyRestricted: boolean;
  womenAllowCompanionBooking: boolean;
  womenPreferenceRequired: boolean;
  isActive: boolean;
  selectedAmenities: string[];
  cancellationPolicy: string;
  passengerPolicy: string;
  luggagePolicy: string;
}

export interface ScheduleFormValues {
  busId: string;
  routeId: string;
  departureTime: string;
  arrivalTime: string;
  baseFare: string;
}

export const BUS_CATEGORIES = [
  { value: 'AC_SLEEPER', label: 'AC Sleeper', hint: 'Luxury Berth' },
  { value: 'AC_SEATER', label: 'AC Seater', hint: 'Pushback' },
  { value: 'AC_SEATER_SLEEPER', label: 'AC Seater + Sleeper', hint: 'Hybrid' },
  { value: 'VOLVO_MULTI_AXLE', label: 'Volvo Multi-Axle', hint: 'Express' },
  { value: 'NON_AC_SLEEPER', label: 'Non-AC Sleeper', hint: 'Standard' },
  { value: 'NON_AC_SEATER', label: 'Non-AC Seater', hint: 'Economy' },
];

export const AXLE_TYPES = [
  { value: 'SINGLE_AXLE', label: 'Single Axle' },
  { value: 'MULTI_AXLE', label: 'Multi-Axle' },
];

export const AMENITY_PRESETS = [
  { code: 'WIFI', label: 'Onboard Wi-Fi' },
  { code: 'CHARGING', label: 'USB-C & AC Power' },
  { code: 'READING_LIGHT', label: 'Reading Lamp' },
  { code: 'BLANKETS', label: 'Plush Blanket' },
  { code: 'WATER_BOTTLE', label: 'Water Bottle' },
  { code: 'LIVE_TRACKING', label: 'Live GPS Tracking' },
  { code: 'CCTV', label: '24x7 CCTV' },
];

export const DEFAULT_CANCELLATION_POLICY =
  '90% refund >24h, 75% 12-24h, 50% 4-12h before departure.';

export const FLEET_FIELD_CLS =
  'w-full rounded-2xl border-[1.5px] border-transparent bg-[#F3F4F5] px-4 py-3 text-sm text-[#24272B] outline-none transition focus:border-[#24272B] focus:bg-white';

export function toLocalInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
