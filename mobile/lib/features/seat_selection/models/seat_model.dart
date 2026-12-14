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
    this.dynamicDelta = 0,
    this.blockReason,
    this.lockedUntil,
    this.reservationGroupId,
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
  final int dynamicDelta;
  final String? blockReason;
  final DateTime? lockedUntil;
  final String? reservationGroupId;

  bool get isSelectable =>
      objectType == 'SEAT' &&
      (availability == SeatAvailability.available || availability == SeatAvailability.lockedByMe);

  SeatModel copyWith({
    SeatAvailability? availability,
    DateTime? lockedUntil,
    bool clearLockedUntil = false,
    String? reservationGroupId,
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
      dynamicDelta: dynamicDelta,
      blockReason: blockReason,
      lockedUntil: clearLockedUntil ? null : (lockedUntil ?? this.lockedUntil),
      reservationGroupId: clearLockedUntil
          ? null
          : (reservationGroupId ?? this.reservationGroupId),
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

    return SeatModel(
      id: json['id']?.toString() ?? '',
      seatNumber: json['seatNumber']?.toString() ?? '',
      deck: json['deck']?.toString() ?? 'LOWER',
      seatType: json['seatType']?.toString() ?? 'SLEEPER',
      berthType: json['berthType']?.toString() ?? 'LOWER_SINGLE_SLEEPER',
      genderRestriction: json['genderRestriction']?.toString() ?? 'NONE',
      isWindow: json['isWindow'] == true,
      price: (json['price'] as num?)?.toDouble() ?? 0,
      availability: availability,
      objectType: objectType,
      dynamicDelta: (json['dynamicDelta'] as num?)?.toInt() ?? 0,
      blockReason: json['blockReason']?.toString(),
      lockedUntil: json['lockedUntil'] != null
          ? DateTime.tryParse(json['lockedUntil'].toString())?.toLocal()
          : null,
      reservationGroupId: json['reservationGroupId']?.toString(),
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
