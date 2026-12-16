import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';
import '../theme/app_colors.dart';

class LiveBusOsmMap extends StatelessWidget {
  const LiveBusOsmMap({
    super.key,
    this.latitude,
    this.longitude,
    required this.title,
    this.subtitle,
    this.speedKmh,
    this.isStale = false,
    this.nextStop,
    this.routePoints = const [],
    this.height = 220,
  });

  final double? latitude;
  final double? longitude;
  final String title;
  final String? subtitle;
  final double? speedKmh;
  final bool isStale;
  final String? nextStop;
  final List<LatLng> routePoints;
  final double height;

  @override
  Widget build(BuildContext context) {
    final hasFix = latitude != null &&
        longitude != null &&
        latitude!.abs() > 0.001 &&
        longitude!.abs() > 0.001;
    final busPoint = hasFix
        ? LatLng(latitude!, longitude!)
        : const LatLng(17.3850, 78.4867);
    final polyline = routePoints.length >= 2
        ? routePoints
        : [
            busPoint,
            LatLng(busPoint.latitude + 0.045, busPoint.longitude + 0.06),
          ];
    final scheme = Theme.of(context).colorScheme;

    return Container(
      decoration: BoxDecoration(
        color: scheme.surface,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: scheme.outline),
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            height: height,
            child: Stack(
              children: [
                FlutterMap(
                  options: MapOptions(
                    initialCenter: busPoint,
                    initialZoom: 12.2,
                  ),
                  children: [
                    TileLayer(
                      urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                      userAgentPackageName: 'com.lsdtravels.lsd_travels',
                    ),
                    PolylineLayer(
                      polylines: [
                        Polyline(
                          points: polyline,
                          color: AppColors.accentRed,
                          strokeWidth: 4,
                        ),
                      ],
                    ),
                    MarkerLayer(
                      markers: [
                        Marker(
                          point: busPoint,
                          width: 46,
                          height: 46,
                          child: Container(
                            decoration: BoxDecoration(
                              color: AppColors.accentRed,
                              shape: BoxShape.circle,
                              border: Border.all(color: Colors.white, width: 2.5),
                              boxShadow: const [
                                BoxShadow(
                                  color: Colors.black26,
                                  blurRadius: 8,
                                  offset: Offset(0, 3),
                                ),
                              ],
                            ),
                            child: const Icon(
                              Icons.directions_bus_rounded,
                              color: Colors.white,
                              size: 22,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
                Positioned(
                  top: 10,
                  left: 10,
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                    decoration: BoxDecoration(
                      color: isStale
                          ? AppColors.warning
                          : hasFix
                              ? AppColors.success
                              : AppColors.primaryCharcoal,
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(
                          isStale ? Icons.gps_off_rounded : Icons.gps_fixed,
                          color: Colors.white,
                          size: 13,
                        ),
                        const SizedBox(width: 5),
                        Text(
                          isStale
                              ? 'STALE GPS'
                              : hasFix
                                  ? 'LIVE MAP'
                                  : 'AWAITING GPS',
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 10.5,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                if (speedKmh != null)
                  Positioned(
                    top: 10,
                    right: 10,
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                      decoration: BoxDecoration(
                        color: Colors.black87,
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Text(
                        '${speedKmh!.toStringAsFixed(0)} km/h',
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.all(12),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        title,
                        style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        nextStop != null && nextStop!.isNotEmpty
                            ? 'Next Stop: $nextStop'
                            : (subtitle ?? 'OpenStreetMap live coach telemetry'),
                        style: TextStyle(fontSize: 12, color: scheme.onSurfaceVariant),
                      ),
                    ],
                  ),
                ),
                Text(
                  hasFix
                      ? '${busPoint.latitude.toStringAsFixed(3)}, ${busPoint.longitude.toStringAsFixed(3)}'
                      : 'Default view',
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w600,
                    color: scheme.onSurfaceVariant,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
