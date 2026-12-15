class ConductorTripCounts {
  const ConductorTripCounts({
    required this.totalSeats,
    required this.bookedCount,
    required this.boardedCount,
    required this.remainingCount,
    required this.noShowCount,
    required this.heldCount,
    required this.availableCount,
  });

  final int totalSeats;
  final int bookedCount;
  final int boardedCount;
  final int remainingCount;
  final int noShowCount;
  final int heldCount;
  final int availableCount;

  factory ConductorTripCounts.fromJson(Map<String, dynamic> json) {
    return ConductorTripCounts(
      totalSeats: (json['totalSeats'] as num?)?.toInt() ?? 0,
      bookedCount: (json['bookedCount'] as num?)?.toInt() ?? 0,
      boardedCount: (json['boardedCount'] as num?)?.toInt() ?? 0,
      remainingCount: (json['remainingCount'] as num?)?.toInt() ?? 0,
      noShowCount: (json['noShowCount'] as num?)?.toInt() ?? 0,
      heldCount: (json['heldCount'] as num?)?.toInt() ?? 0,
      availableCount: (json['availableCount'] as num?)?.toInt() ?? 0,
    );
  }
}

class ConductorAssignedTrip {
  const ConductorAssignedTrip({
    required this.scheduleId,
    required this.departureTime,
    required this.arrivalTime,
    required this.status,
    required this.busName,
    required this.busNumber,
    required this.operatorName,
    required this.originCity,
    required this.destinationCity,
    required this.counts,
  });

  final String scheduleId;
  final DateTime departureTime;
  final DateTime arrivalTime;
  final String status;
  final String busName;
  final String busNumber;
  final String operatorName;
  final String originCity;
  final String destinationCity;
  final ConductorTripCounts counts;

  factory ConductorAssignedTrip.fromJson(Map<String, dynamic> json) {
    final bus = json['bus'] as Map<String, dynamic>? ?? const {};
    final route = json['route'] as Map<String, dynamic>? ?? const {};
    final counts = json['counts'] as Map<String, dynamic>? ?? const {};
    return ConductorAssignedTrip(
      scheduleId: json['scheduleId']?.toString() ?? '',
      departureTime:
          DateTime.tryParse(json['departureTime']?.toString() ?? '')?.toLocal() ??
              DateTime.now(),
      arrivalTime:
          DateTime.tryParse(json['arrivalTime']?.toString() ?? '')?.toLocal() ??
              DateTime.now(),
      status: json['status']?.toString() ?? 'SCHEDULED',
      busName: bus['name']?.toString() ?? '',
      busNumber: bus['busNumber']?.toString() ?? '',
      operatorName: bus['operatorName']?.toString() ?? 'LSD Travels',
      originCity: route['originCity']?.toString() ?? '',
      destinationCity: route['destinationCity']?.toString() ?? '',
      counts: ConductorTripCounts.fromJson(counts),
    );
  }
}

class ConductorSeatItem {
  const ConductorSeatItem({
    required this.id,
    required this.seatNumber,
    required this.deck,
    required this.seatType,
    required this.row,
    required this.column,
    required this.price,
    required this.conductorStatus,
    this.boardingStatus,
    this.bookingId,
    this.bookingSeatId,
    this.pnr,
    this.passengerName,
    this.passengerAge,
    this.passengerGender,
    this.contactPhone,
    this.contactEmail,
    this.boardingPointName,
    this.boardingTime,
  });

  final String id;
  final String seatNumber;
  final String deck;
  final String seatType;
  final int row;
  final int column;
  final double price;
  final String conductorStatus; // AVAILABLE | BOARDED | REMAINING | NO_SHOW | LOCKED
  final String? boardingStatus;
  final String? bookingId;
  final String? bookingSeatId;
  final String? pnr;
  final String? passengerName;
  final int? passengerAge;
  final String? passengerGender;
  final String? contactPhone;
  final String? contactEmail;
  final String? boardingPointName;
  final DateTime? boardingTime;

  factory ConductorSeatItem.fromJson(Map<String, dynamic> json) {
    final l2d = json['layout2d'] as Map<String, dynamic>? ?? const {};
    return ConductorSeatItem(
      id: json['id']?.toString() ?? '',
      seatNumber: json['seatNumber']?.toString() ?? '',
      deck: json['deck']?.toString() ?? 'LOWER',
      seatType: json['seatType']?.toString() ?? 'SLEEPER',
      row: (l2d['row'] as num?)?.toInt() ?? 0,
      column: (l2d['column'] as num?)?.toInt() ?? 0,
      price: (json['price'] as num?)?.toDouble() ?? 0,
      conductorStatus: json['conductorStatus']?.toString() ?? 'AVAILABLE',
      boardingStatus: json['boardingStatus']?.toString(),
      bookingId: json['bookingId']?.toString(),
      bookingSeatId: json['bookingSeatId']?.toString(),
      pnr: json['pnr']?.toString(),
      passengerName: json['passengerName']?.toString(),
      passengerAge: (json['passengerAge'] as num?)?.toInt(),
      passengerGender: json['passengerGender']?.toString(),
      contactPhone: json['contactPhone']?.toString(),
      contactEmail: json['contactEmail']?.toString(),
      boardingPointName: json['boardingPointName']?.toString(),
      boardingTime: json['boardingTime'] != null
          ? DateTime.tryParse(json['boardingTime'].toString())?.toLocal()
          : null,
    );
  }
}

class ConductorPassengerItem {
  const ConductorPassengerItem({
    required this.bookingId,
    required this.bookingSeatId,
    required this.seatId,
    required this.seatNumber,
    required this.deck,
    required this.pnr,
    required this.bookingStatus,
    required this.boardingStatus,
    this.boardedAt,
    required this.passengerUserId,
    required this.passengerName,
    required this.age,
    required this.gender,
    required this.contactPhone,
    required this.contactEmail,
    required this.boardingPointName,
    required this.boardingPointAddress,
    required this.droppingPointName,
    this.boardingTime,
  });

  final String bookingId;
  final String bookingSeatId;
  final String seatId;
  final String seatNumber;
  final String deck;
  final String pnr;
  final String bookingStatus;
  final String boardingStatus;
  final DateTime? boardedAt;
  final String passengerUserId;
  final String passengerName;
  final int age;
  final String gender;
  final String contactPhone;
  final String contactEmail;
  final String boardingPointName;
  final String boardingPointAddress;
  final String droppingPointName;
  final DateTime? boardingTime;

  factory ConductorPassengerItem.fromJson(Map<String, dynamic> json) {
    return ConductorPassengerItem(
      bookingId: json['bookingId']?.toString() ?? '',
      bookingSeatId: json['bookingSeatId']?.toString() ?? '',
      seatId: json['seatId']?.toString() ?? '',
      seatNumber: json['seatNumber']?.toString() ?? '',
      deck: json['deck']?.toString() ?? 'LOWER',
      pnr: json['pnr']?.toString() ?? '',
      bookingStatus: json['bookingStatus']?.toString() ?? '',
      boardingStatus: json['boardingStatus']?.toString() ?? 'PENDING',
      boardedAt: json['boardedAt'] != null
          ? DateTime.tryParse(json['boardedAt'].toString())?.toLocal()
          : null,
      passengerUserId: json['passengerUserId']?.toString() ?? '',
      passengerName: json['passengerName']?.toString() ?? 'Traveler',
      age: (json['age'] as num?)?.toInt() ?? 0,
      gender: json['gender']?.toString() ?? '',
      contactPhone: json['contactPhone']?.toString() ?? '',
      contactEmail: json['contactEmail']?.toString() ?? '',
      boardingPointName: json['boardingPointName']?.toString() ?? '',
      boardingPointAddress: json['boardingPointAddress']?.toString() ?? '',
      droppingPointName: json['droppingPointName']?.toString() ?? '',
      boardingTime: json['boardingTime'] != null
          ? DateTime.tryParse(json['boardingTime'].toString())?.toLocal()
          : null,
    );
  }
}

class ConductorTripOverview {
  const ConductorTripOverview({
    required this.scheduleId,
    required this.busName,
    required this.busNumber,
    required this.operatorName,
    required this.originCity,
    required this.destinationCity,
    required this.departureTime,
    required this.arrivalTime,
    required this.totalDecks,
    required this.rows,
    required this.columns,
    required this.counts,
    required this.seats,
    required this.passengers,
    required this.remainingPassengers,
    this.luggageTags = const [],
  });

  final String scheduleId;
  final String busName;
  final String busNumber;
  final String operatorName;
  final String originCity;
  final String destinationCity;
  final DateTime departureTime;
  final DateTime arrivalTime;
  final int totalDecks;
  final int rows;
  final int columns;
  final ConductorTripCounts counts;
  final List<ConductorSeatItem> seats;
  final List<ConductorPassengerItem> passengers;
  final List<ConductorPassengerItem> remainingPassengers;
  final List<ConductorLuggageTagItem> luggageTags;

  factory ConductorTripOverview.fromJson(Map<String, dynamic> json) {
    final sch = json['schedule'] as Map<String, dynamic>? ?? const {};
    final layout = json['layout'] as Map<String, dynamic>? ?? const {};
    final counts = json['counts'] as Map<String, dynamic>? ?? const {};
    final seats = (json['seats'] as List<dynamic>? ?? const [])
        .whereType<Map<String, dynamic>>()
        .map(ConductorSeatItem.fromJson)
        .toList();
    final passengers = (json['passengers'] as List<dynamic>? ?? const [])
        .whereType<Map<String, dynamic>>()
        .map(ConductorPassengerItem.fromJson)
        .toList();
    final remaining = (json['remainingPassengers'] as List<dynamic>? ?? const [])
        .whereType<Map<String, dynamic>>()
        .map(ConductorPassengerItem.fromJson)
        .toList();
    final luggageTags = (json['luggageTags'] as List<dynamic>? ?? const [])
        .whereType<Map<String, dynamic>>()
        .map(ConductorLuggageTagItem.fromJson)
        .toList();

    return ConductorTripOverview(
      scheduleId: sch['id']?.toString() ?? '',
      busName: sch['busName']?.toString() ?? '',
      busNumber: sch['busNumber']?.toString() ?? '',
      operatorName: sch['operatorName']?.toString() ?? '',
      originCity: sch['originCity']?.toString() ?? '',
      destinationCity: sch['destinationCity']?.toString() ?? '',
      departureTime:
          DateTime.tryParse(sch['departureTime']?.toString() ?? '')?.toLocal() ??
              DateTime.now(),
      arrivalTime:
          DateTime.tryParse(sch['arrivalTime']?.toString() ?? '')?.toLocal() ??
              DateTime.now(),
      totalDecks: (layout['totalDecks'] as num?)?.toInt() ?? 1,
      rows: (layout['rows'] as num?)?.toInt() ?? 6,
      columns: (layout['columns'] as num?)?.toInt() ?? 4,
      counts: ConductorTripCounts.fromJson(counts),
      seats: seats,
      passengers: passengers,
      remainingPassengers: remaining,
      luggageTags: luggageTags,
    );
  }
}

class ConductorLuggageTagItem {
  const ConductorLuggageTagItem({
    required this.id,
    required this.bookingId,
    required this.scheduleId,
    required this.tagCode,
    required this.description,
    required this.status,
    required this.pnr,
    required this.passengerName,
    required this.contactPhone,
    required this.seatNumbers,
    required this.boardingPointName,
    required this.droppingPointName,
    this.notes,
    this.recommendedAction,
    this.loadedAt,
    this.claimedAt,
  });

  final String id;
  final String bookingId;
  final String scheduleId;
  final String tagCode;
  final String description;
  final String status;
  final String pnr;
  final String passengerName;
  final String contactPhone;
  final List<String> seatNumbers;
  final String boardingPointName;
  final String droppingPointName;
  final String? notes;
  final String? recommendedAction;
  final DateTime? loadedAt;
  final DateTime? claimedAt;

  factory ConductorLuggageTagItem.fromJson(Map<String, dynamic> json) {
    return ConductorLuggageTagItem(
      id: json['id']?.toString() ?? '',
      bookingId: json['bookingId']?.toString() ?? '',
      scheduleId: json['scheduleId']?.toString() ?? '',
      tagCode: json['tagCode']?.toString() ?? '',
      description: json['description']?.toString() ?? 'Checked Baggage',
      status: json['status']?.toString() ?? 'CHECKED_IN',
      pnr: json['pnr']?.toString() ?? '',
      passengerName: json['passengerName']?.toString() ?? 'Traveler',
      contactPhone: json['contactPhone']?.toString() ?? '',
      seatNumbers: (json['seatNumbers'] as List<dynamic>? ?? const [])
          .map((e) => e.toString())
          .toList(),
      boardingPointName: json['boardingPointName']?.toString() ?? '',
      droppingPointName: json['droppingPointName']?.toString() ?? '',
      notes: json['notes']?.toString(),
      recommendedAction: json['recommendedAction']?.toString(),
      loadedAt: json['loadedAt'] != null
          ? DateTime.tryParse(json['loadedAt'].toString())?.toLocal()
          : null,
      claimedAt: json['claimedAt'] != null
          ? DateTime.tryParse(json['claimedAt'].toString())?.toLocal()
          : null,
    );
  }
}

class QrVerifyResult {
  const QrVerifyResult({
    required this.scanResult,
    required this.alreadyBoarded,
    required this.markedBoarded,
    required this.bookingId,
    required this.pnr,
    required this.contactPhone,
    required this.boardingPoint,
    required this.droppingPoint,
    required this.seats,
  });

  final String scanResult;
  final bool alreadyBoarded;
  final bool markedBoarded;
  final String bookingId;
  final String pnr;
  final String contactPhone;
  final String boardingPoint;
  final String droppingPoint;
  final List<Map<String, dynamic>> seats;

  factory QrVerifyResult.fromJson(Map<String, dynamic> json) {
    final booking = json['booking'] as Map<String, dynamic>? ?? const {};
    return QrVerifyResult(
      scanResult: json['scanResult']?.toString() ?? 'VALID',
      alreadyBoarded: json['alreadyBoarded'] == true,
      markedBoarded: json['markedBoarded'] == true,
      bookingId: booking['id']?.toString() ?? '',
      pnr: booking['pnr']?.toString() ?? '',
      contactPhone: booking['contactPhone']?.toString() ?? '',
      boardingPoint: booking['boardingPoint']?.toString() ?? '',
      droppingPoint: booking['droppingPoint']?.toString() ?? '',
      seats: (booking['seats'] as List<dynamic>? ?? const [])
          .whereType<Map<String, dynamic>>()
          .toList(),
    );
  }
}

class TripChatMessageItem {
  const TripChatMessageItem({
    required this.id,
    required this.bookingId,
    required this.scheduleId,
    required this.senderUserId,
    required this.senderRole,
    required this.senderName,
    required this.message,
    required this.createdAt,
  });

  final String id;
  final String bookingId;
  final String scheduleId;
  final String senderUserId;
  final String senderRole;
  final String senderName;
  final String message;
  final DateTime createdAt;

  factory TripChatMessageItem.fromJson(Map<String, dynamic> json) {
    return TripChatMessageItem(
      id: json['id']?.toString() ?? '',
      bookingId: json['bookingId']?.toString() ?? '',
      scheduleId: json['scheduleId']?.toString() ?? '',
      senderUserId: json['senderUserId']?.toString() ?? '',
      senderRole: json['senderRole']?.toString() ?? 'CUSTOMER',
      senderName: json['senderName']?.toString() ?? '',
      message: json['message']?.toString() ?? '',
      createdAt:
          DateTime.tryParse(json['createdAt']?.toString() ?? '')?.toLocal() ??
              DateTime.now(),
    );
  }
}
