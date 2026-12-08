class RoutePointModel {
  const RoutePointModel({
    required this.id,
    required this.name,
    required this.address,
    this.landmark,
    required this.time,
    this.reportingTime,
  });

  final String id;
  final String name;
  final String address;
  final String? landmark;
  final DateTime time;
  final DateTime? reportingTime;

  factory RoutePointModel.fromJson(Map<String, dynamic> json, {bool isBoarding = true}) {
    final timeStr = isBoarding ? json['departureTime'] : json['arrivalTime'];
    return RoutePointModel(
      id: json['id']?.toString() ?? '',
      name: json['name']?.toString() ?? '',
      address: json['address']?.toString() ?? '',
      landmark: json['landmark']?.toString(),
      time: DateTime.tryParse(timeStr?.toString() ?? '')?.toLocal() ?? DateTime.now(),
      reportingTime: json['reportingTime'] != null
          ? DateTime.tryParse(json['reportingTime'].toString())?.toLocal()
          : null,
    );
  }
}
