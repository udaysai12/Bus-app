import bcrypt from 'bcryptjs';
import {
  BerthType,
  BusCategory,
  DeckType,
  DiscountType,
  GenderRestriction,
  PrismaClient,
  SeatType,
  UserRole,
} from '@prisma/client';

const prisma = new PrismaClient();

function buildSleeperLayoutSeats() {
  const seats: Array<{
    seatNumber: string;
    deck: DeckType;
    row: number;
    column: number;
    seatType: SeatType;
    berthType: BerthType;
    genderRestriction: GenderRestriction;
    priceMultiplier: number;
    isWindow: boolean;
    posX: number;
    posY: number;
    posZ: number;
    rotationY: number;
    width: number;
    height: number;
    depth: number;
  }> = [];

  for (const deck of [DeckType.LOWER, DeckType.UPPER]) {
    const prefix = deck === DeckType.LOWER ? 'L' : 'U';
    const posY = deck === DeckType.LOWER ? 0.45 : 1.55;
    let num = 1;
    for (let row = 0; row < 5; row++) {
      const z = row * 2.0 - 4.0;
      // Left single berth (col 0)
      seats.push({
        seatNumber: `${prefix}${num++}`,
        deck,
        row,
        column: 0,
        seatType: SeatType.SLEEPER,
        berthType:
          deck === DeckType.LOWER ? BerthType.LOWER_SINGLE_SLEEPER : BerthType.UPPER_SINGLE_SLEEPER,
        genderRestriction: row === 0 && deck === DeckType.LOWER ? GenderRestriction.FEMALE_ONLY : GenderRestriction.NONE,
        priceMultiplier: deck === DeckType.LOWER ? 1.15 : 1.05,
        isWindow: true,
        posX: -0.95,
        posY,
        posZ: z,
        rotationY: 0,
        width: 0.65,
        height: 0.35,
        depth: 1.85,
      });
      // Right double berth (cols 2 & 3, leaving col 1 as aisle)
      for (const col of [2, 3]) {
        seats.push({
          seatNumber: `${prefix}${num++}`,
          deck,
          row,
          column: col,
          seatType: SeatType.SLEEPER,
          berthType:
            deck === DeckType.LOWER ? BerthType.LOWER_DOUBLE_SLEEPER : BerthType.UPPER_DOUBLE_SLEEPER,
          genderRestriction: GenderRestriction.NONE,
          priceMultiplier: deck === DeckType.LOWER ? 1.0 : 0.95,
          isWindow: col === 3,
          posX: col === 2 ? 0.35 : 1.0,
          posY,
          posZ: z,
          rotationY: 0,
          width: 0.6,
          height: 0.35,
          depth: 1.85,
        });
      }
    }
  }
  return seats;
}

function buildSeaterLayoutSeats() {
  const seats = [];
  let num = 1;
  for (let row = 0; row < 10; row++) {
    const z = row * 0.9 - 4.0;
    for (const col of [0, 1, 3, 4]) {
      seats.push({
        seatNumber: `S${num++}`,
        deck: DeckType.LOWER,
        row,
        column: col,
        seatType: SeatType.SEATER,
        berthType: BerthType.LOWER_SEATER,
        genderRestriction: row === 0 ? GenderRestriction.FEMALE_ONLY : GenderRestriction.NONE,
        priceMultiplier: col === 0 || col === 4 ? 1.05 : 1.0,
        isWindow: col === 0 || col === 4,
        posX: col < 2 ? -0.95 + col * 0.52 : 0.35 + (col - 3) * 0.52,
        posY: 0.45,
        posZ: z,
        rotationY: 0,
        width: 0.48,
        height: 0.95,
        depth: 0.55,
      });
    }
  }
  return seats;
}

async function main() {
  console.log('Seeding LSD Travels database...');

  const adminEmail = process.env.ADMIN_SEED_EMAIL || 'admin@lsdtravels.com';
  const adminPassword = process.env.ADMIN_SEED_PASSWORD || 'Admin@12345';
  const adminHash = await bcrypt.hash(adminPassword, 10);

  const adminUser = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      phone: '+919900000001',
      passwordHash: adminHash,
      role: UserRole.SUPER_ADMIN,
      isVerified: true,
      profile: { create: { fullName: 'LSD Fleet Administrator' } },
      notificationPref: { create: {} },
    },
  });

  await prisma.adminUser.upsert({
    where: { userId: adminUser.id },
    update: {},
    create: { userId: adminUser.id, department: 'Fleet Operations' },
  });

  const customerHash = await bcrypt.hash('Travel@123', 10);
  const demoCustomer = await prisma.user.upsert({
    where: { email: 'traveler@lsdtravels.com' },
    update: {},
    create: {
      email: 'traveler@lsdtravels.com',
      phone: '+919876543210',
      passwordHash: customerHash,
      role: UserRole.CUSTOMER,
      isVerified: true,
      profile: { create: { fullName: 'Aarav Sharma' } },
      notificationPref: { create: {} },
    },
  });

  const udayHash = await bcrypt.hash('Uday@1234', 10);
  await prisma.user.deleteMany({
    where: { email: 'udaysaisetti@gmmail.com' },
  });

  await prisma.user.upsert({
    where: { email: 'udaysaisetti@gmail.com' },
    update: { passwordHash: udayHash, phone: '+919876543211', isVerified: true, isActive: true },
    create: {
      email: 'udaysaisetti@gmail.com',
      phone: '+919876543211',
      passwordHash: udayHash,
      role: UserRole.CUSTOMER,
      isVerified: true,
      profile: { create: { fullName: 'Uday Sai Setti' } },
      notificationPref: { create: {} },
    },
  });

  await prisma.passenger.createMany({
    data: [
      { userId: demoCustomer.id, fullName: 'Aarav Sharma', age: 28, gender: 'MALE', isDefault: true },
      { userId: demoCustomer.id, fullName: 'Ananya Sharma', age: 26, gender: 'FEMALE', isDefault: false },
    ],
    skipDuplicates: true,
  });

  // Cities & Stations
  const cityInputs = [
    { name: 'Hyderabad', state: 'Telangana', code: 'HYD', isPopular: true, latitude: 17.385, longitude: 78.4867 },
    { name: 'Bengaluru', state: 'Karnataka', code: 'BLR', isPopular: true, latitude: 12.9716, longitude: 77.5946 },
    { name: 'Chennai', state: 'Tamil Nadu', code: 'MAA', isPopular: true, latitude: 13.0827, longitude: 80.2707 },
    { name: 'Mumbai', state: 'Maharashtra', code: 'BOM', isPopular: true, latitude: 19.076, longitude: 72.8777 },
    { name: 'Pune', state: 'Maharashtra', code: 'PNQ', isPopular: true, latitude: 18.5204, longitude: 73.8567 },
    { name: 'Vijayawada', state: 'Andhra Pradesh', code: 'VGA', isPopular: true, latitude: 16.5062, longitude: 80.648 },
    { name: 'Visakhapatnam', state: 'Andhra Pradesh', code: 'VTZ', isPopular: true, latitude: 17.6868, longitude: 83.2185 },
    { name: 'Goa', state: 'Goa', code: 'GOI', isPopular: true, latitude: 15.2993, longitude: 74.124 },
  ];

  const cities: Record<string, { id: string; name: string }> = {};
  for (const c of cityInputs) {
    const city = await prisma.city.upsert({
      where: { code: c.code },
      update: c,
      create: c,
    });
    cities[c.code] = city;

    await prisma.busStation.upsert({
      where: { id: `${c.code}-MAIN-STATION`.slice(0, 36) },
      update: {},
      create: {
        id: `${c.code}-MAIN-STATION`.slice(0, 36),
        cityId: city.id,
        name: `${c.name} Central Bus Terminal`,
        address: `Main Transit Hub, ${c.name}`,
        landmark: `Near ${c.name} Metro / Railway Junction`,
        latitude: c.latitude,
        longitude: c.longitude,
      },
    });
  }

  // Seat Layouts (3D-Ready)
  const sleeperLayout = await prisma.seatLayout.upsert({
    where: { name: 'LSD Luxury 2+1 Sleeper (30 Berths)' },
    update: {},
    create: {
      name: 'LSD Luxury 2+1 Sleeper (30 Berths)',
      version: 1,
      totalDecks: 2,
      rows: 5,
      columns: 4,
      schemaMetadata: {
        busLengthMeters: 13.5,
        busWidthMeters: 2.55,
        aisleColumn: 1,
        driverPosition: 'FRONT_RIGHT',
      },
      seats: { create: buildSleeperLayoutSeats() },
    },
  });

  const seaterLayout = await prisma.seatLayout.upsert({
    where: { name: 'LSD Executive 2+2 Volvo Seater (40 Seats)' },
    update: {},
    create: {
      name: 'LSD Executive 2+2 Volvo Seater (40 Seats)',
      version: 1,
      totalDecks: 1,
      rows: 10,
      columns: 5,
      schemaMetadata: {
        busLengthMeters: 12.0,
        busWidthMeters: 2.55,
        aisleColumn: 2,
        driverPosition: 'FRONT_RIGHT',
      },
      seats: { create: buildSeaterLayoutSeats() },
    },
  });

  // Operators & Buses
  const op1 = await prisma.busOperator.upsert({
    where: { id: '11111111-1111-1111-1111-111111111101' },
    update: {},
    create: {
      id: '11111111-1111-1111-1111-111111111101',
      name: 'LSD Signature Coaches',
      description: 'Flagship luxury intercity fleet with executive lounge berths.',
      rating: 4.8,
      contactPhone: '+918001002001',
    },
  });

  const op2 = await prisma.busOperator.upsert({
    where: { id: '11111111-1111-1111-1111-111111111102' },
    update: {},
    create: {
      id: '11111111-1111-1111-1111-111111111102',
      name: 'LSD Royal Express',
      description: 'High-speed Volvo 9600 Multi-Axle and Scania intercity express.',
      rating: 4.6,
      contactPhone: '+918001002002',
    },
  });

  const bus1 = await prisma.bus.upsert({
    where: { busNumber: 'TS09LSD9001' },
    update: {},
    create: {
      operatorId: op1.id,
      seatLayoutId: sleeperLayout.id,
      name: 'LSD Imperial Sleeper Coach',
      busNumber: 'TS09LSD9001',
      category: BusCategory.AC_SLEEPER,
      isAc: true,
      hasSleeper: true,
      hasSeater: false,
      axleType: 'MULTI_AXLE',
      totalSeats: 30,
      womenFriendly: true,
      rating: 4.9,
      totalReviews: 142,
      cancellationPolicy: '90% refund >24h, 75% 12-24h, 50% 4-12h before departure.',
      amenities: {
        create: [
          { code: 'WIFI', label: '5G Onboard Wi-Fi' },
          { code: 'CHARGING', label: 'USB-C & AC Power' },
          { code: 'READING_LIGHT', label: 'Personal Reading Lamp' },
          { code: 'BLANKETS', label: 'Sanitized Plush Blanket' },
          { code: 'WATER_BOTTLE', label: 'Complimentary Water' },
          { code: 'LIVE_TRACKING', label: 'Live GPS Tracking' },
          { code: 'CCTV', label: '24x7 Cabin CCTV' },
        ],
      },
    },
  });

  const bus2 = await prisma.bus.upsert({
    where: { busNumber: 'KA01LSD7702' },
    update: {},
    create: {
      operatorId: op2.id,
      seatLayoutId: seaterLayout.id,
      name: 'Volvo 9600 Multi-Axle Semi-Sleeper',
      busNumber: 'KA01LSD7702',
      category: BusCategory.VOLVO_MULTI_AXLE,
      isAc: true,
      hasSleeper: false,
      hasSeater: true,
      axleType: 'MULTI_AXLE',
      totalSeats: 40,
      womenFriendly: true,
      rating: 4.7,
      totalReviews: 98,
      cancellationPolicy: '90% refund >24h, 75% 12-24h, 50% 4-12h before departure.',
      amenities: {
        create: [
          { code: 'WIFI', label: 'High-Speed Wi-Fi' },
          { code: 'CHARGING', label: 'Charging Port' },
          { code: 'WATER_BOTTLE', label: 'Mineral Water' },
          { code: 'LIVE_TRACKING', label: 'Live GPS Tracking' },
        ],
      },
    },
  });

  // Routes + Boarding/Dropping Points + Multi-day Schedules
  const routePairs = [
    { origin: 'HYD', dest: 'BLR', distanceKm: 575, durationMinutes: 540, fare: 1399, bus: bus1 },
    { origin: 'HYD', dest: 'BLR', distanceKm: 575, durationMinutes: 495, fare: 1099, bus: bus2 },
    { origin: 'BLR', dest: 'HYD', distanceKm: 575, durationMinutes: 540, fare: 1399, bus: bus1 },
    { origin: 'BLR', dest: 'MAA', distanceKm: 345, durationMinutes: 360, fare: 899, bus: bus2 },
    { origin: 'BOM', dest: 'PNQ', distanceKm: 150, durationMinutes: 210, fare: 599, bus: bus2 },
    { origin: 'BOM', dest: 'GOI', distanceKm: 590, durationMinutes: 600, fare: 1499, bus: bus1 },
    { origin: 'HYD', dest: 'VGA', distanceKm: 275, durationMinutes: 300, fare: 799, bus: bus1 },
  ];

  const existingSchedules = await prisma.busSchedule.count();
  if (existingSchedules === 0) {
    for (const pair of routePairs) {
      const route = await prisma.busRoute.create({
        data: {
          originCityId: cities[pair.origin].id,
          destinationCityId: cities[pair.dest].id,
          distanceKm: pair.distanceKm,
          durationMinutes: pair.durationMinutes,
          isPopular: true,
          boardingPoints: {
            create: [
              {
                name: `${cities[pair.origin].name} Central Lounge`,
                address: `Platform 4, ${cities[pair.origin].name} Main Terminal`,
                landmark: 'Opposite Metro Gate A',
                offsetMinutes: 0,
                reportingMinutes: 15,
              },
              {
                name: `${cities[pair.origin].name} Outer Ring Pickup`,
                address: `Highway Toll Plaza Junction, ${cities[pair.origin].name}`,
                landmark: 'Beside IndianOil Fuel Station',
                offsetMinutes: 35,
                reportingMinutes: 15,
              },
            ],
          },
          droppingPoints: {
            create: [
              {
                name: `${cities[pair.dest].name} Bypass Drop`,
                address: `Ring Road Flyover, ${cities[pair.dest].name}`,
                landmark: 'Near City Mall',
                offsetMinutes: -25,
              },
              {
                name: `${cities[pair.dest].name} Central Bus Terminal`,
                address: `Bay 2, ${cities[pair.dest].name} Main Terminal`,
                landmark: 'Main Exit Concourse',
                offsetMinutes: 0,
              },
            ],
          },
        },
      });

      // Seed schedules for today and next 6 days
      for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
        const dep = new Date();
        dep.setDate(dep.getDate() + dayOffset);
        dep.setHours(pair.bus.id === bus1.id ? 21 : 19, 30, 0, 0);
        const arr = new Date(dep.getTime() + pair.durationMinutes * 60000);

        await prisma.busSchedule.create({
          data: {
            busId: pair.bus.id,
            routeId: route.id,
            departureTime: dep,
            arrivalTime: arr,
            baseFare: pair.fare,
          },
        });
      }
    }
  }

  // Coupons
  const now = new Date();
  const nextYear = new Date(now.getTime() + 365 * 86400000);
  await prisma.coupon.upsert({
    where: { code: 'LSDWELCOME' },
    update: {
      title: 'Your First Luxury Mile, On Us — Flat ₹200 Off',
      description: 'Step aboard our flagship AC sleepers with an instant ₹200 welcome privilege on fares ₹799+.',
    },
    create: {
      code: 'LSDWELCOME',
      title: 'Your First Luxury Mile, On Us — Flat ₹200 Off',
      description: 'Step aboard our flagship AC sleepers with an instant ₹200 welcome privilege on fares ₹799+.',
      discountType: DiscountType.FLAT,
      discountValue: 200,
      minBookingAmount: 799,
      maxDiscount: 200,
      validFrom: now,
      validUntil: nextYear,
      usageLimit: 5000,
      firstBookingOnly: true,
    },
  });

  await prisma.coupon.upsert({
    where: { code: 'LUXURY15' },
    update: {
      title: 'Glide in Comfort — 15% Off Signature Coaches',
      description: 'Enjoy 15% savings (up to ₹350) across AC Sleeper & Multi-Axle Volvo coaches on fares ₹900+.',
    },
    create: {
      code: 'LUXURY15',
      title: 'Glide in Comfort — 15% Off Signature Coaches',
      description: 'Enjoy 15% savings (up to ₹350) across AC Sleeper & Multi-Axle Volvo coaches on fares ₹900+.',
      discountType: DiscountType.PERCENTAGE,
      discountValue: 15,
      minBookingAmount: 900,
      maxDiscount: 350,
      validFrom: now,
      validUntil: nextYear,
      usageLimit: 10000,
      firstBookingOnly: false,
    },
  });

  console.log('Seed complete.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
