import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../app/routes/app_navigator.dart';
import '../../../../app/routes/route_names.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/widgets/app_button.dart';
import '../../../../core/widgets/common_app_bar.dart';
import '../../../../core/widgets/common_scaffold.dart';
import '../../../../core/widgets/motion_widgets.dart';
import '../../../../core/widgets/show_snack_bar.dart';
import '../../../../core/widgets/state_views.dart';
import '../../../booking_summary/booking_summary.dart';
import '../../../search/search.dart';
import '../../models/route_point_model.dart';
import '../widgets/boarding_point_widgets.dart';

class BoardingPointsScreen extends ConsumerStatefulWidget {
  const BoardingPointsScreen({super.key, required this.schedule});

  final BusScheduleModel schedule;

  @override
  ConsumerState<BoardingPointsScreen> createState() => _BoardingPointsScreenState();
}

class _BoardingPointsScreenState extends ConsumerState<BoardingPointsScreen> {
  final _searchCtrl = TextEditingController();
  final _searchFocus = FocusNode();
  int _activeTab = 0;
  List<RoutePointModel> _boarding = [];
  List<RoutePointModel> _dropping = [];
  RoutePointModel? _selectedBoarding;
  RoutePointModel? _selectedDropping;
  String _search = '';
  bool _isSearchFocused = false;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _searchFocus.addListener(_handleFocusChange);
    _load();
  }

  void _handleFocusChange() {
    if (!mounted) return;
    if (_isSearchFocused != _searchFocus.hasFocus) {
      setState(() => _isSearchFocused = _searchFocus.hasFocus);
    }
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final repo = sl<BookingRepository>();
      final results = await Future.wait([
        repo.getBoardingPoints(widget.schedule.id),
        repo.getDroppingPoints(widget.schedule.id),
      ]);
      if (!mounted) return;
      setState(() {
        _boarding = results[0];
        _dropping = results[1];
        _selectedBoarding = _boarding.isNotEmpty ? _boarding.first : null;
        _selectedDropping = _dropping.isNotEmpty ? _dropping.first : null;
        _loading = false;
      });
    } catch (e) {
      if (mounted) {
        setState(() {
          _error = e.toString();
          _loading = false;
        });
      }
    }
  }

  @override
  void dispose() {
    _searchFocus.removeListener(_handleFocusChange);
    _searchFocus.dispose();
    _searchCtrl.dispose();
    super.dispose();
  }

  List<RoutePointModel> _filter(List<RoutePointModel> points) {
    if (_search.isEmpty) return points;
    return points
        .where((p) =>
            p.name.toLowerCase().contains(_search) ||
            p.address.toLowerCase().contains(_search) ||
            (p.landmark?.toLowerCase().contains(_search) ?? false))
        .toList();
  }

  void _proceed() {
    if (_selectedBoarding == null || _selectedDropping == null) {
      ShowSnackBar.error('Select both boarding and dropping points');
      return;
    }
    final notifier = ref.read(checkoutProvider.notifier);
    notifier.setSchedule(widget.schedule);
    notifier.setPoints(_selectedBoarding!, _selectedDropping!);
    AppNavigator.push(context, AppRoutes.passengerDetails);
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final filteredBoarding = _filter(_boarding);
    final filteredDropping = _filter(_dropping);
    final isBoardingTab = _activeTab == 0;
    final activeList = isBoardingTab ? filteredBoarding : filteredDropping;

    return CommonScaffold(
      resizeToAvoidBottomInset: false,
      appBar: CommonAppBar(
        title: 'Boarding & Dropping',
        subtitle: '${widget.schedule.originCityName} → ${widget.schedule.destinationCityName}',
      ),
      body: GestureDetector(
        behavior: HitTestBehavior.translucent,
        onTap: () => FocusScope.of(context).unfocus(),
        child: SmoothStateSwitcher(
          child: _loading
              ? const LoadingSkeletonList(
                  key: ValueKey('points_loading'),
                  loadingText: 'Loading boarding & dropping points...',
                )
              : _error != null
                  ? ErrorStateView(
                      key: const ValueKey('points_error'),
                      message: _error!,
                      onRetry: _load,
                    )
                  : Stack(
                      key: const ValueKey('points_content'),
                      children: [
                        Column(
                          children: [
                            SelectedPointsBanner(
                              boarding: _selectedBoarding,
                              dropping: _selectedDropping,
                              activeTab: _activeTab,
                              onTapTab: (idx) {
                                FocusScope.of(context).unfocus();
                                setState(() => _activeTab = idx);
                              },
                            ),
                            BoardingSegmentedTabs(
                              activeIndex: _activeTab,
                              hasBoarding: _selectedBoarding != null,
                              hasDropping: _selectedDropping != null,
                              onSelect: (idx) {
                                FocusScope.of(context).unfocus();
                                setState(() => _activeTab = idx);
                              },
                            ),
                            Padding(
                              padding: const EdgeInsets.fromLTRB(16, 12, 16, 6),
                              child: TextField(
                                controller: _searchCtrl,
                                focusNode: _searchFocus,
                                textInputAction: TextInputAction.search,
                                onSubmitted: (_) => FocusScope.of(context).unfocus(),
                                onChanged: (v) =>
                                    setState(() => _search = v.trim().toLowerCase()),
                                decoration: InputDecoration(
                                  hintText: isBoardingTab
                                      ? 'Search boarding point or landmark...'
                                      : 'Search dropping point or landmark...',
                                  prefixIcon: const Icon(Icons.search_rounded),
                                  suffixIcon: _search.isNotEmpty || _isSearchFocused
                                      ? IconButton(
                                          onPressed: () {
                                            if (_search.isNotEmpty) {
                                              _searchCtrl.clear();
                                              setState(() => _search = '');
                                            } else {
                                              FocusScope.of(context).unfocus();
                                            }
                                          },
                                          icon: const Icon(Icons.close_rounded, size: 18),
                                        )
                                      : null,
                                ),
                              ),
                            ),
                            Expanded(
                              child: SmoothStateSwitcher(
                                child: activeList.isEmpty
                                    ? EmptyStateView(
                                        key: ValueKey('points_empty_$_activeTab'),
                                        icon: Icons.location_off_outlined,
                                        title: 'No matching points found',
                                        subtitle:
                                            'Try another area name or clear your search filter.',
                                        actionLabel: _search.isNotEmpty ? 'Clear Search' : null,
                                        onAction: _search.isNotEmpty
                                            ? () {
                                                _searchCtrl.clear();
                                                setState(() => _search = '');
                                              }
                                            : null,
                                      )
                                    : ListView.separated(
                                        key: ValueKey('points_list_$_activeTab'),
                                        keyboardDismissBehavior:
                                            ScrollViewKeyboardDismissBehavior.onDrag,
                                        padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
                                        itemCount: activeList.length + 1,
                                        separatorBuilder: (_, idx) => SizedBox(
                                          height: idx < activeList.length - 1 ? 10 : 0,
                                        ),
                                        itemBuilder: (context, idx) {
                                          if (idx == activeList.length) {
                                            return const KeyboardInsetSpacer(
                                              closedHeight: 104,
                                              openExtra: 20,
                                            );
                                          }
                                          final p = activeList[idx];
                                          final selected = isBoardingTab
                                              ? p.id == _selectedBoarding?.id
                                              : p.id == _selectedDropping?.id;
                                          return AnimatedStaggerItem(
                                            index: idx,
                                            child: RoutePointCard(
                                              point: p,
                                              selected: selected,
                                              isBoarding: isBoardingTab,
                                              onTap: () {
                                                FocusScope.of(context).unfocus();
                                                setState(() {
                                                  if (isBoardingTab) {
                                                    _selectedBoarding = p;
                                                    _activeTab = 1;
                                                  } else {
                                                    _selectedDropping = p;
                                                  }
                                                });
                                              },
                                            ),
                                          );
                                        },
                                      ),
                              ),
                            ),
                          ],
                        ),
                        Align(
                          alignment: Alignment.bottomCenter,
                          child: KeyboardVisibilityBuilder(
                            builder: (context, keyboardOpen) => AnimatedKeyboardBottomBar(
                              visible: !_isSearchFocused && !keyboardOpen,
                              child: Container(
                                padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
                                decoration: BoxDecoration(
                                  color: scheme.surface,
                                  border: Border(top: BorderSide(color: scheme.outline)),
                                ),
                                child: SafeArea(
                                  top: false,
                                  child: AppButton(
                                    label: 'Proceed to Passenger Details',
                                    icon: Icons.arrow_forward_rounded,
                                    onPressed: _proceed,
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
        ),
      ),
    );
  }
}
