class BusStationModel {
  const BusStationModel({
    required this.id,
    required this.name,
    required this.address,
    this.landmark,
  });

  final String id;
  final String name;
  final String address;
  final String? landmark;

  factory BusStationModel.fromJson(Map<String, dynamic> json) {
    return BusStationModel(
      id: json['id']?.toString() ?? '',
      name: json['name']?.toString() ?? '',
      address: json['address']?.toString() ?? '',
      landmark: json['landmark']?.toString(),
    );
  }
}

class CityModel {
  const CityModel({
    required this.id,
    required this.name,
    required this.state,
    required this.code,
    this.isPopular = false,
    this.stations = const [],
  });

  final String id;
  final String name;
  final String state;
  final String code;
  final bool isPopular;
  final List<BusStationModel> stations;

  factory CityModel.fromJson(Map<String, dynamic> json) {
    final rawStations = json['stations'] as List<dynamic>? ?? const [];
    return CityModel(
      id: json['id']?.toString() ?? '',
      name: json['name']?.toString() ?? '',
      state: json['state']?.toString() ?? '',
      code: json['code']?.toString() ?? '',
      isPopular: json['isPopular'] == true,
      stations: rawStations
          .map((e) => BusStationModel.fromJson(e as Map<String, dynamic>))
          .toList(),
    );
  }
}

class PopularRouteModel {
  const PopularRouteModel({
    required this.id,
    required this.originCity,
    required this.destinationCity,
    required this.distanceKm,
    required this.durationMinutes,
  });

  final String id;
  final CityModel originCity;
  final CityModel destinationCity;
  final int distanceKm;
  final int durationMinutes;

  factory PopularRouteModel.fromJson(Map<String, dynamic> json) {
    return PopularRouteModel(
      id: json['id']?.toString() ?? '',
      originCity: CityModel.fromJson(json['originCity'] as Map<String, dynamic>),
      destinationCity: CityModel.fromJson(json['destinationCity'] as Map<String, dynamic>),
      distanceKm: (json['distanceKm'] as num?)?.toInt() ?? 0,
      durationMinutes: (json['durationMinutes'] as num?)?.toInt() ?? 0,
    );
  }
}
