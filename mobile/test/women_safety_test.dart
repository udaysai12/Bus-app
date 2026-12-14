import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lsd_travels/features/seat_selection/UI/widgets/seat_map_2d_renderer.dart';
import 'package:lsd_travels/features/seat_selection/UI/widgets/women_safety_bar.dart';
import 'package:lsd_travels/features/seat_selection/models/seat_model.dart';
import 'package:lsd_travels/features/seat_selection/providers/seat_selection_provider.dart';

void main() {
  testWidgets('SeatLegendBar shows female safety status indicators', (tester) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: ThemeData.light(),
        home: const Scaffold(body: Center(child: SeatLegendBar())),
      ),
    );

    expect(find.text('Female Booked'), findsOneWidget);
    expect(find.text('Male Booked'), findsOneWidget);
    expect(find.text('Women Reserved'), findsOneWidget);
    expect(find.text('Available'), findsOneWidget);
    expect(find.text('Safe Match'), findsOneWidget);
    expect(find.text('Selected'), findsOneWidget);
  });

  testWidgets('SeatMap2DRenderer renders female/male/reserved/recommended/restricted seats',
      (tester) async {
    const layout = SeatLayoutSchemaModel(
      id: 'l-1',
      name: '2+2 Seater',
      version: 1,
      totalDecks: 1,
      rows: 2,
      columns: 3,
      aisleColumn: 2,
    );
    final seats = [
      const SeatModel(
        id: '1a',
        seatNumber: '1A',
        deck: 'LOWER',
        seatType: 'SEATER',
        berthType: 'SEATER',
        genderRestriction: 'NONE',
        isWindow: true,
        price: 800,
        availability: SeatAvailability.occupied,
        bookedByGender: 'FEMALE',
        layout2d: SeatLayout2D(row: 0, column: 0),
        layout3d: SeatLayout3D(x: 0, y: 0, z: 0, rotationY: 0, width: 1, height: 1, depth: 1),
      ),
      const SeatModel(
        id: '1b',
        seatNumber: '1B',
        deck: 'LOWER',
        seatType: 'SEATER',
        berthType: 'SEATER',
        genderRestriction: 'NONE',
        isWindow: false,
        price: 800,
        availability: SeatAvailability.available,
        safetyRecommended: true,
        layout2d: SeatLayout2D(row: 0, column: 1),
        layout3d: SeatLayout3D(x: 0, y: 0, z: 0, rotationY: 0, width: 1, height: 1, depth: 1),
      ),
      const SeatModel(
        id: '2a',
        seatNumber: '2A',
        deck: 'LOWER',
        seatType: 'SEATER',
        berthType: 'SEATER',
        genderRestriction: 'NONE',
        isWindow: true,
        price: 800,
        availability: SeatAvailability.occupied,
        bookedByGender: 'MALE',
        layout2d: SeatLayout2D(row: 1, column: 0),
        layout3d: SeatLayout3D(x: 0, y: 0, z: 0, rotationY: 0, width: 1, height: 1, depth: 1),
      ),
      const SeatModel(
        id: '2b',
        seatNumber: '2B',
        deck: 'LOWER',
        seatType: 'SEATER',
        berthType: 'SEATER',
        genderRestriction: 'FEMALE_ONLY',
        isWindow: false,
        price: 800,
        availability: SeatAvailability.available,
        isWomenReserved: true,
        safetyEligible: false,
        safetyReason: 'Women reserved',
        layout2d: SeatLayout2D(row: 1, column: 1),
        layout3d: SeatLayout3D(x: 0, y: 0, z: 0, rotationY: 0, width: 1, height: 1, depth: 1),
      ),
    ];

    SeatModel? tapped;
    await tester.pumpWidget(
      MaterialApp(
        theme: ThemeData.light(),
        home: Scaffold(
          body: SingleChildScrollView(
            child: SeatMap2DRenderer(
              layout: layout,
              seats: seats,
              activeDeck: 'LOWER',
              selectedSeatIds: const {},
              onSeatTap: (s) => tapped = s,
            ),
          ),
        ),
      ),
    );

    expect(find.text('Female'), findsOneWidget);
    expect(find.text('Male'), findsOneWidget);
    expect(find.text('Safe'), findsOneWidget);

    await tester.tap(find.text('1B'));
    expect(tapped?.id, '1b');
  });

  testWidgets('WomenSafetyBar displays preferences for Female and suggested alternatives on warning',
      (tester) async {
    String? pickedGender;
    String? pickedPref;
    bool? companionToggled;
    String? suggestedTapped;

    const state = SeatSelectionState(
      passengerGender: 'FEMALE',
      safetyPreference: 'PREFER_NEAR_FEMALE',
      activeSafetyWarning: 'Seat 2B is beside a male passenger.',
      suggestedSeatIds: ['1b'],
      seats: [
        SeatModel(
          id: '1b',
          seatNumber: '1B',
          deck: 'LOWER',
          seatType: 'SEATER',
          berthType: 'SEATER',
          genderRestriction: 'NONE',
          isWindow: false,
          price: 800,
          availability: SeatAvailability.available,
          safetyRecommended: true,
          layout2d: SeatLayout2D(row: 0, column: 1),
          layout3d: SeatLayout3D(x: 0, y: 0, z: 0, rotationY: 0, width: 1, height: 1, depth: 1),
        ),
      ],
    );

    await tester.pumpWidget(
      MaterialApp(
        theme: ThemeData.light(),
        home: Scaffold(
          body: WomenSafetyBar(
            state: state,
            onSelectGender: (v) => pickedGender = v,
            onSelectPreference: (v) => pickedPref = v,
            onToggleCompanion: (v) => companionToggled = v,
            onSelectSuggestedSeat: (id) => suggestedTapped = id,
            onDismissWarning: () {},
          ),
        ),
      ),
    );

    expect(find.text('Near female'), findsOneWidget);
    expect(find.text('Women reserved'), findsOneWidget);
    expect(find.text('No preference'), findsOneWidget);
    expect(find.text('Seat 2B is beside a male passenger.'), findsOneWidget);
    expect(find.text('1B'), findsOneWidget);

    await tester.tap(find.text('Male'));
    expect(pickedGender, 'MALE');

    await tester.tap(find.text('Women reserved'));
    expect(pickedPref, 'PREFER_WOMEN_RESERVED');

    await tester.tap(find.byType(Checkbox));
    expect(companionToggled, true);

    await tester.tap(find.text('1B'));
    expect(suggestedTapped, '1b');
  });
}
