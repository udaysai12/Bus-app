class BusScheduleModel {
  const BusScheduleModel({
    required this.id,
    required this.busId,
    required this.busName,
    required this.busNumber,
    required this.operatorName,
    required this.operatorRating,
    required this.category,
    required this.isAc,
    required this.hasSleeper,
    required this.hasSeater,
    required this.axleType,
    required this.womenFriendly,
    required this.departureTime,
    required this.arrivalTime,
    required this.durationMinutes,
    required this.startingFare,
    required this.baseFare,
    required this.availableSeats,
    required this.totalSeats,
    required this.rating,
    required this.totalReviews,
    required this.originCityName,
    required this.destinationCityName,
    this.amenities = const [],
    this.boardingPoints = const [],
    this.droppingPoints = const [],
    this.routeStops = const [],
    this.photoManifest = const [],
    this.cancellationPolicy,
    this.passengerPolicy,
    this.luggagePolicy,
    this.serviceNumber,
    this.busModel,
    this.description,
    this.seatLayoutName,
    this.operatorId,
    this.routeId,
  });

  final String id;
  final String busId;
  final String busName;
  final String busNumber;
  final String operatorName;
  final double operatorRating;
  final String category;
  final bool isAc;
  final bool hasSleeper;
  final bool hasSeater;
  final String axleType;
  final bool womenFriendly;
  final DateTime departureTime;
  final DateTime arrivalTime;
  final int durationMinutes;
  final double startingFare;
  final double baseFare;
  final int availableSeats;
  final int totalSeats;
  final double rating;
  final int totalReviews;
  final String originCityName;
  final String destinationCityName;
  final List<String> amenities;
  final List<Map<String, dynamic>> boardingPoints;
  final List<Map<String, dynamic>> droppingPoints;
  final List<Map<String, dynamic>> routeStops;
  final List<Map<String, dynamic>> photoManifest;
  final String? cancellationPolicy;
  final String? passengerPolicy;
  final String? luggagePolicy;
  final String? serviceNumber;
  final String? busModel;
  final String? description;
  final String? seatLayoutName;
  final String? operatorId;
  final String? routeId;

  factory BusScheduleModel.fromJson(Map<String, dynamic> json) {
    final bus = json['bus'] as Map<String, dynamic>? ?? const {};
    final op = bus['operator'] as Map<String, dynamic>? ?? const {};
    final route = json['route'] as Map<String, dynamic>? ?? const {};
    final origin = route['originCity'] as Map<String, dynamic>? ?? const {};
    final dest = route['destinationCity'] as Map<String, dynamic>? ?? const {};
    final amenitiesRaw = bus['amenities'] as List<dynamic>? ?? const [];

    return BusScheduleModel(
      id: json['id']?.toString() ?? '',
      busId: bus['id']?.toString() ?? '',
      busName: bus['name']?.toString() ?? 'LSD Luxury Coach',
      busNumber: bus['busNumber']?.toString() ?? '',
      operatorName: op['name']?.toString() ?? 'LSD Travels',
      operatorRating: (op['rating'] as num?)?.toDouble() ?? 4.5,
      category: bus['category']?.toString() ?? 'AC_SLEEPER',
      isAc: bus['isAc'] != false,
      hasSleeper: bus['hasSleeper'] == true,
      hasSeater: bus['hasSeater'] == true,
      axleType: bus['axleType']?.toString() ?? 'SINGLE_AXLE',
      womenFriendly: bus['womenFriendly'] == true,
      departureTime:
          DateTime.tryParse(json['departureTime']?.toString() ?? '')?.toLocal() ?? DateTime.now(),
      arrivalTime:
          DateTime.tryParse(json['arrivalTime']?.toString() ?? '')?.toLocal() ?? DateTime.now(),
      durationMinutes: (json['durationMinutes'] as num?)?.toInt() ?? 480,
      startingFare: (json['startingFare'] as num?)?.toDouble() ??
          (json['baseFare'] as num?)?.toDouble() ??
          0,
      baseFare: (json['baseFare'] as num?)?.toDouble() ?? 0,
      availableSeats: (json['availableSeats'] as num?)?.toInt() ?? 0,
      totalSeats: (bus['totalSeats'] as num?)?.toInt() ?? 30,
      rating: (bus['rating'] as num?)?.toDouble() ?? 4.5,
      totalReviews: (bus['totalReviews'] as num?)?.toInt() ?? 0,
      originCityName: origin['name']?.toString() ?? '',
      destinationCityName: dest['name']?.toString() ?? '',
      amenities: amenitiesRaw
          .map((a) => (a as Map<String, dynamic>)['label']?.toString() ?? '')
          .where((s) => s.isNotEmpty)
          .toList(),
      boardingPoints:
          (route['boardingPoints'] as List<dynamic>? ?? const []).whereType<Map<String, dynamic>>().toList(),
      droppingPoints:
          (route['droppingPoints'] as List<dynamic>? ?? const []).whereType<Map<String, dynamic>>().toList(),
      routeStops:
          (route['stops'] as List<dynamic>? ?? const []).whereType<Map<String, dynamic>>().toList(),
      photoManifest: () {
        final rawManifest = (bus['photoManifest'] as List<dynamic>? ?? const [])
            .whereType<Map<String, dynamic>>()
            .toList();
        if (rawManifest.isNotEmpty) return rawManifest;
        final rawImages = (bus['images'] as List<dynamic>? ?? const [])
            .map((e) => e.toString())
            .where((u) => u.isNotEmpty)
            .toList();
        return rawImages
            .map((url) => <String, dynamic>{'url': url, 'category': 'COACH', 'isActual': true})
            .toList();
      }(),
      cancellationPolicy: bus['cancellationPolicy']?.toString(),
      passengerPolicy: bus['passengerPolicy']?.toString(),
      luggagePolicy: bus['luggagePolicy']?.toString(),
      serviceNumber: bus['serviceNumber']?.toString(),
      busModel: bus['busModel']?.toString(),
      description: bus['description']?.toString(),
      seatLayoutName: bus['seatLayoutName']?.toString(),
      operatorId: op['id']?.toString(),
      routeId: route['id']?.toString(),
    );
  }
}
