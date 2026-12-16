enum SeatAvailability { available, occupied, lockedByOther, lockedByMe, blocked, nonSeat }

class SeatLayout2D {
  const SeatLayout2D({required this.row, required this.column});

  final int row;
  final int column;

  factory SeatLayout2D.fromJson(Map<String, dynamic> json) {
    return SeatLayout2D(
      row: (json['row'] as num?)?.toInt() ?? 0,
      column: (json['column'] as num?)?.toInt() ?? 0,
    );
  }
}

class SeatLayout3D {
  const SeatLayout3D({
    required this.x,
    required this.y,
    required this.z,
    required this.rotationY,
    required this.width,
    required this.height,
    required this.depth,
  });

  final double x;
  final double y;
  final double z;
  final double rotationY;
  final double width;
  final double height;
  final double depth;

  factory SeatLayout3D.fromJson(Map<String, dynamic> json) {
    return SeatLayout3D(
      x: (json['x'] as num?)?.toDouble() ?? 0,
      y: (json['y'] as num?)?.toDouble() ?? 0,
      z: (json['z'] as num?)?.toDouble() ?? 0,
      rotationY: (json['rotationY'] as num?)?.toDouble() ?? 0,
      width: (json['width'] as num?)?.toDouble() ?? 0.6,
      height: (json['height'] as num?)?.toDouble() ?? 0.4,
      depth: (json['depth'] as num?)?.toDouble() ?? 1.8,
    );
  }
}

class WomenSafetyPolicyModel {
  const WomenSafetyPolicyModel({
    this.womenFriendlyEnabled = true,
    this.adjacencyRestricted = true,
    this.allowCompanionBooking = true,
    this.preferenceRequired = false,
  });

  final bool womenFriendlyEnabled;
  final bool adjacencyRestricted;
  final bool allowCompanionBooking;
  final bool preferenceRequired;

  factory WomenSafetyPolicyModel.fromJson(Map<String, dynamic>? json) {
    if (json == null) return const WomenSafetyPolicyModel();
    return WomenSafetyPolicyModel(
      womenFriendlyEnabled: json['womenFriendlyEnabled'] != false,
      adjacencyRestricted: json['adjacencyRestricted'] != false,
      allowCompanionBooking: json['allowCompanionBooking'] != false,
      preferenceRequired: json['preferenceRequired'] == true,
    );
  }
}

class SeatModel {
  const SeatModel({
    required this.id,
    required this.seatNumber,
    required this.deck,
    required this.seatType,
    required this.berthType,
    required this.genderRestriction,
    required this.isWindow,
    required this.price,
    required this.availability,
    required this.layout2d,
    required this.layout3d,
    this.objectType = 'SEAT',
    this.basePrice,
    this.dynamicDelta = 0,
    this.fareBreakdown = const [],
    this.blockReason,
    this.lockedUntil,
    this.reservationGroupId,
    this.bookedByGender,
    this.isWomenReserved = false,
    this.safetyEligible = true,
    this.safetyRecommended = false,
    this.matchesPreference = true,
    this.safetyReason,
    this.safetyWarning,
  });

  final String id;
  final String seatNumber;
  final String deck;
  final String seatType;
  final String berthType;
  final String genderRestriction;
  final bool isWindow;
  final double price;
  final SeatAvailability availability;
  final SeatLayout2D layout2d;
  final SeatLayout3D layout3d;
  final String objectType;
  final double? basePrice;
  final int dynamicDelta;
  final List<Map<String, dynamic>> fareBreakdown;
  final String? blockReason;
  final DateTime? lockedUntil;
  final String? reservationGroupId;
  final String? bookedByGender;
  final bool isWomenReserved;
  final bool safetyEligible;
  final bool safetyRecommended;
  final bool matchesPreference;
  final String? safetyReason;
  final String? safetyWarning;

  bool get isSelectable =>
      objectType == 'SEAT' &&
      (availability == SeatAvailability.available || availability == SeatAvailability.lockedByMe);

  SeatModel copyWith({
    SeatAvailability? availability,
    DateTime? lockedUntil,
    bool clearLockedUntil = false,
    String? reservationGroupId,
    String? bookedByGender,
    bool? isWomenReserved,
    bool? safetyEligible,
    bool? safetyRecommended,
    bool? matchesPreference,
    String? safetyReason,
    String? safetyWarning,
  }) {
    return SeatModel(
      id: id,
      seatNumber: seatNumber,
      deck: deck,
      seatType: seatType,
      berthType: berthType,
      genderRestriction: genderRestriction,
      isWindow: isWindow,
      price: price,
      availability: availability ?? this.availability,
      layout2d: layout2d,
      layout3d: layout3d,
      objectType: objectType,
      basePrice: basePrice,
      dynamicDelta: dynamicDelta,
      fareBreakdown: fareBreakdown,
      blockReason: blockReason,
      lockedUntil: clearLockedUntil ? null : (lockedUntil ?? this.lockedUntil),
      reservationGroupId: clearLockedUntil
          ? null
          : (reservationGroupId ?? this.reservationGroupId),
      bookedByGender: bookedByGender ?? this.bookedByGender,
      isWomenReserved: isWomenReserved ?? this.isWomenReserved,
      safetyEligible: safetyEligible ?? this.safetyEligible,
      safetyRecommended: safetyRecommended ?? this.safetyRecommended,
      matchesPreference: matchesPreference ?? this.matchesPreference,
      safetyReason: safetyReason ?? this.safetyReason,
      safetyWarning: safetyWarning ?? this.safetyWarning,
    );
  }

  factory SeatModel.fromJson(Map<String, dynamic> json) {
    final objectType = json['objectType']?.toString() ?? 'SEAT';
    final availRaw = json['availability']?.toString() ?? 'AVAILABLE';
    final availability = objectType != 'SEAT' || availRaw == 'NON_SEAT'
        ? SeatAvailability.nonSeat
        : switch (availRaw) {
            'OCCUPIED' => SeatAvailability.occupied,
            'BLOCKED' => SeatAvailability.blocked,
            'LOCKED_BY_OTHER' => SeatAvailability.lockedByOther,
            'LOCKED_BY_ME' => SeatAvailability.lockedByMe,
            _ => SeatAvailability.available,
          };
    final genderRestriction = json['genderRestriction']?.toString() ?? 'NONE';

    return SeatModel(
      id: json['id']?.toString() ?? '',
      seatNumber: json['seatNumber']?.toString() ?? '',
      deck: json['deck']?.toString() ?? 'LOWER',
      seatType: json['seatType']?.toString() ?? 'SLEEPER',
      berthType: json['berthType']?.toString() ?? 'LOWER_SINGLE_SLEEPER',
      genderRestriction: genderRestriction,
      isWindow: json['isWindow'] == true,
      price: (json['price'] as num?)?.toDouble() ?? 0,
      availability: availability,
      objectType: objectType,
      basePrice: (json['basePrice'] as num?)?.toDouble(),
      dynamicDelta: (json['dynamicDelta'] as num?)?.toInt() ?? 0,
      fareBreakdown: (json['fareBreakdown'] as List<dynamic>? ?? const [])
          .whereType<Map<String, dynamic>>()
          .toList(),
      blockReason: json['blockReason']?.toString(),
      lockedUntil: json['lockedUntil'] != null
          ? DateTime.tryParse(json['lockedUntil'].toString())?.toLocal()
          : null,
      reservationGroupId: json['reservationGroupId']?.toString(),
      bookedByGender: json['bookedByGender']?.toString(),
      isWomenReserved:
          json['isWomenReserved'] == true || genderRestriction == 'FEMALE_ONLY',
      safetyEligible: json['safetyEligible'] != false,
      safetyRecommended: json['safetyRecommended'] == true,
      matchesPreference: json['matchesPreference'] != false,
      safetyReason: json['safetyReason']?.toString(),
      safetyWarning: json['safetyWarning']?.toString(),
      layout2d: SeatLayout2D.fromJson(json['layout2d'] as Map<String, dynamic>? ?? const {}),
      layout3d: SeatLayout3D.fromJson(json['layout3d'] as Map<String, dynamic>? ?? const {}),
    );
  }
}

class SeatLayoutSchemaModel {
  const SeatLayoutSchemaModel({
    required this.id,
    required this.name,
    required this.version,
    required this.totalDecks,
    required this.rows,
    required this.columns,
    required this.aisleColumn,
  });

  final String id;
  final String name;
  final int version;
  final int totalDecks;
  final int rows;
  final int columns;
  final int aisleColumn;

  factory SeatLayoutSchemaModel.fromJson(Map<String, dynamic> json) {
    final meta = json['schemaMetadata'] as Map<String, dynamic>? ?? const {};
    return SeatLayoutSchemaModel(
      id: json['id']?.toString() ?? '',
      name: json['name']?.toString() ?? '',
      version: (json['version'] as num?)?.toInt() ?? 1,
      totalDecks: (json['totalDecks'] as num?)?.toInt() ?? 1,
      rows: (json['rows'] as num?)?.toInt() ?? 5,
      columns: (json['columns'] as num?)?.toInt() ?? 4,
      aisleColumn: (meta['aisleColumn'] as num?)?.toInt() ?? 1,
    );
  }
}
