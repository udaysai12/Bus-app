class DriverAssignedTrip {
  const DriverAssignedTrip({
    required this.scheduleId,
    required this.status,
    required this.departureTime,
    required this.arrivalTime,
    required this.busName,
    required this.busNumber,
    required this.operatorName,
    required this.originCity,
    required this.destinationCity,
    required this.openIncidentsCount,
    this.latestInspectionPassed,
    this.latestStopName,
    this.lastGpsAt,
    this.latestLatitude,
    this.latestLongitude,
    this.latestSpeedKmh,
  });

  final String scheduleId;
  final String status;
  final DateTime departureTime;
  final DateTime arrivalTime;
  final String busName;
  final String busNumber;
  final String operatorName;
  final String originCity;
  final String destinationCity;
  final int openIncidentsCount;
  final bool? latestInspectionPassed;
  final String? latestStopName;
  final DateTime? lastGpsAt;
  final double? latestLatitude;
  final double? latestLongitude;
  final double? latestSpeedKmh;

  factory DriverAssignedTrip.fromJson(Map<String, dynamic> json) {
    final bus = json['bus'] as Map<String, dynamic>? ?? const {};
    final route = json['route'] as Map<String, dynamic>? ?? const {};
    final inspection = json['latestInspection'] as Map<String, dynamic>?;
    final gps = json['latestGps'] as Map<String, dynamic>?;
    return DriverAssignedTrip(
      scheduleId: json['scheduleId']?.toString() ?? '',
      status: json['status']?.toString() ?? 'SCHEDULED',
      departureTime:
          DateTime.tryParse(json['departureTime']?.toString() ?? '')?.toLocal() ??
              DateTime.now(),
      arrivalTime:
          DateTime.tryParse(json['arrivalTime']?.toString() ?? '')?.toLocal() ??
              DateTime.now(),
      busName: bus['name']?.toString() ?? '',
      busNumber: bus['busNumber']?.toString() ?? '',
      operatorName: bus['operatorName']?.toString() ?? 'LSD Travels',
      originCity: route['originCity']?.toString() ?? '',
      destinationCity: route['destinationCity']?.toString() ?? '',
      openIncidentsCount: (json['openIncidentsCount'] as num?)?.toInt() ?? 0,
      latestInspectionPassed: inspection?['passed'] as bool?,
      latestStopName: gps?['stopName']?.toString(),
      lastGpsAt: gps?['recordedAt'] != null
          ? DateTime.tryParse(gps!['recordedAt'].toString())?.toLocal()
          : null,
      latestLatitude: (gps?['latitude'] as num?)?.toDouble(),
      latestLongitude: (gps?['longitude'] as num?)?.toDouble(),
      latestSpeedKmh: (gps?['speedKmh'] as num?)?.toDouble(),
    );
  }
}
