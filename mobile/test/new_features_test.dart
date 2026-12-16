import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lsd_travels/core/services/app_localizations.dart';
import 'package:lsd_travels/core/services/conductor_offline_service.dart';
import 'package:lsd_travels/core/widgets/live_bus_osm_map.dart';
import 'package:lsd_travels/features/booking_summary/services/fare_calculation_service.dart';
import 'package:lsd_travels/features/seat_selection/UI/widgets/seat_fare_breakdown_sheet.dart';
import 'package:lsd_travels/features/seat_selection/models/seat_model.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('Phase 14 Feature Unit & Widget Tests', () {
    test('AppStrings provides English, Telugu, and Hindi translations & speech locales', () {
      expect(const AppStrings('en').tr('search_buses'), 'Search Luxury Buses');
      expect(const AppStrings('te').tr('search_buses'), 'బస్సులు వెతకండి');
      expect(const AppStrings('hi').tr('search_buses'), 'लक्ज़री बसें खोजें');
      expect(AppStrings.speechLocaleFor('te'), 'te_IN');
      expect(AppStrings.speechLocaleFor('hi'), 'hi_IN');
      expect(AppStrings.speechLocaleFor('en'), 'en_IN');
    });

    test('FeeCalculationService adds ₹15 per seat when insuranceOpted is true', () {
      const service = FeeCalculationService();
      final withCover = service.compute(
        baseFare: 1000,
        seatCount: 2,
        insuranceOpted: true,
        discountAmount: 100,
      );
      expect(withCover.insuranceFee, 30.0);
      expect(withCover.totalAmount, 1030.0); // 1000 + 50 GST + 50 conv + 30 ins - 100 disc
    });

    test('ConductorOfflineService caches encrypted manifest, verifies QR offline & queues events', () async {
      final memoryStore = <String, String>{};
      const channel = MethodChannel('plugins.it_nomads.com/flutter_secure_storage');
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(channel, (call) async {
        final args = (call.arguments as Map?)?.cast<String, dynamic>() ?? const {};
        final key = args['key']?.toString();
        if (call.method == 'write' && key != null) {
          memoryStore[key] = args['value']?.toString() ?? '';
        } else if (call.method == 'read' && key != null) {
          return memoryStore[key];
        } else if (call.method == 'delete' && key != null) {
          memoryStore.remove(key);
        }
        return null;
      });

      final offline = ConductorOfflineService();
      await offline.cacheOverviewJson('sch-1', {
        'scheduleId': 'sch-1',
        'passengers': [
          {
            'bookingId': 'bk-1',
            'pnr': 'LSD9988',
            'seatNumber': 'L1',
            'passengerName': 'Ananya',
            'boardingStatus': 'PENDING',
            'contactPhone': '+919876543210',
            'boardingPointName': 'Miyapur',
            'droppingPointName': 'Benz Circle',
          }
        ],
      });

      final cached = await offline.loadCachedOverviewJson('sch-1');
      expect(cached, isNotNull);

      final verified = offline.verifyOfflineInManifest(
        cachedOverview: cached!,
        code: 'LSD9988',
      );
      expect(verified, isNotNull);
      expect(verified!.pnr, 'LSD9988');
      expect(verified.scanResult, 'VALID');

      final pendingCount = await offline.enqueueOfflineEvent(
        scheduleId: 'sch-1',
        type: 'VERIFY_QR',
        payload: {'code': 'LSD9988', 'markBoarded': true},
      );
      expect(pendingCount, 1);

      final pending = await offline.getPendingEvents(scheduleId: 'sch-1');
      expect(pending.length, 1);
      await offline.removeSyncedEvents([pending.first['eventId'].toString()]);
      expect(await offline.getPendingEvents(scheduleId: 'sch-1'), isEmpty);

      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(channel, null);
    });

    testWidgets('SeatFareBreakdownSheet displays itemized base tariff and dynamic adjustments',
        (tester) async {
      const seat = SeatModel(
        id: 's1',
        seatNumber: 'L1',
        deck: 'LOWER',
        seatType: 'SLEEPER',
        berthType: 'LOWER_SINGLE_SLEEPER',
        genderRestriction: 'NONE',
        isWindow: true,
        price: 1150,
        basePrice: 1000,
        dynamicDelta: 150,
        fareBreakdown: [
          {'label': 'Window Preference', 'delta': 50},
          {'label': 'Weekend Surge', 'delta': 100},
        ],
        availability: SeatAvailability.lockedByMe,
        layout2d: SeatLayout2D(row: 0, column: 0),
        layout3d: SeatLayout3D(
          x: 0,
          y: 0,
          z: 0,
          rotationY: 0,
          width: 0.6,
          height: 0.4,
          depth: 1.8,
        ),
      );

      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: SeatFareBreakdownSheet(selectedSeats: [seat]),
          ),
        ),
      );

      expect(find.text('Itemized Seat Fare Breakdown'), findsOneWidget);
      expect(find.text('Window Preference'), findsOneWidget);
      expect(find.text('Weekend Surge'), findsOneWidget);
    });

    testWidgets('LiveBusOsmMap renders status pill, telemetry, and route title', (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: LiveBusOsmMap(
              latitude: 17.4485,
              longitude: 78.3908,
              speedKmh: 68,
              nextStop: 'Suryapet',
              title: 'Hyderabad → Vijayawada',
            ),
          ),
        ),
      );

      expect(find.text('LIVE MAP'), findsOneWidget);
      expect(find.text('68 km/h'), findsOneWidget);
      expect(find.text('Next Stop: Suryapet'), findsOneWidget);
      expect(find.text('Hyderabad → Vijayawada'), findsOneWidget);
    });
  });
}
