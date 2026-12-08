import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/common_app_bar.dart';
import '../../../../core/widgets/common_scaffold.dart';
import '../../../../core/widgets/motion_widgets.dart';
import '../../../../core/widgets/state_views.dart';
import '../../models/city_model.dart';
import '../../providers/locations_provider.dart';
import '../../repository/locations_repository.dart';

class LocationPickerScreen extends ConsumerStatefulWidget {
  const LocationPickerScreen({super.key, required this.isOrigin});

  final bool isOrigin;

  @override
  ConsumerState<LocationPickerScreen> createState() => _LocationPickerScreenState();
}

class _LocationPickerScreenState extends ConsumerState<LocationPickerScreen> {
  final _searchCtrl = TextEditingController();
  Timer? _debounce;
  List<CityModel> _results = [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _fetch('');
  }

  Future<void> _fetch(String q) async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final list = await sl<LocationsRepository>().searchCities(q);
      if (mounted) {
        setState(() {
          _results = list;
          _loading = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _error = e.toString();
          _loading = false;
        });
      }
    }
  }

  void _onSearchChanged(String value) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 280), () => _fetch(value));
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _searchCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final popular = ref.watch(tripQueryProvider).popularCities;
    final items = _results.isNotEmpty || _searchCtrl.text.isNotEmpty ? _results : popular;

    return CommonScaffold(
      resizeToAvoidBottomInset: false,
      appBar: CommonAppBar(
        title: widget.isOrigin ? 'Select Departure City' : 'Select Destination City',
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.all(16),
            child: TextField(
              controller: _searchCtrl,
              autofocus: true,
              textInputAction: TextInputAction.search,
              onSubmitted: (_) => FocusScope.of(context).unfocus(),
              onChanged: _onSearchChanged,
              decoration: InputDecoration(
                hintText: 'Search city, state, or bus station...',
                prefixIcon: const Icon(Icons.search),
                suffixIcon: _searchCtrl.text.isNotEmpty
                    ? IconButton(
                        icon: const Icon(Icons.clear),
                        onPressed: () {
                          _searchCtrl.clear();
                          _fetch('');
                        },
                      )
                    : null,
              ),
            ),
          ),
          Expanded(
            child: _loading
                ? const LoadingSkeletonList(itemCount: 5)
                : _error != null
                    ? ErrorStateView(message: _error!, onRetry: () => _fetch(_searchCtrl.text))
                    : items.isEmpty
                        ? const EmptyStateView(
                            icon: Icons.location_off_outlined,
                            title: 'No matching cities',
                            subtitle: 'Try searching Hyderabad, Bengaluru, Mumbai, or Pune.',
                          )
                        : ListView.separated(
                            keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
                            padding: EdgeInsets.zero,
                            itemCount: items.length + 1,
                            separatorBuilder: (_, idx) =>
                                idx < items.length - 1 ? const Divider(height: 1) : const SizedBox.shrink(),
                            itemBuilder: (context, index) {
                              if (index == items.length) {
                                return const KeyboardInsetSpacer(closedHeight: 16, openExtra: 16);
                              }
                              final city = items[index];
                              return ListTile(
                                leading: CircleAvatar(
                                  backgroundColor:
                                      AppColors.primaryCharcoal.withValues(alpha: 0.08),
                                  child: Text(
                                    city.code,
                                    style: const TextStyle(
                                      fontSize: 11,
                                      fontWeight: FontWeight.w700,
                                      color: AppColors.primaryCharcoal,
                                    ),
                                  ),
                                ),
                                title: Text(
                                  city.name,
                                  style: const TextStyle(fontWeight: FontWeight.w600),
                                ),
                                subtitle: Text(
                                  city.stations.isNotEmpty
                                      ? '${city.state} • ${city.stations.first.name}'
                                      : city.state,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                ),
                                trailing: city.isPopular
                                    ? const Chip(
                                        label: Text('Popular', style: TextStyle(fontSize: 11)),
                                        visualDensity: VisualDensity.compact,
                                      )
                                    : null,
                                onTap: () => context.pop(city),
                              );
                            },
                          ),
          ),
        ],
      ),
    );
  }
}
