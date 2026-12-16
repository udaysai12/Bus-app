import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:speech_to_text/speech_to_text.dart';
import '../../../../app/routes/app_navigator.dart';
import '../../../../app/routes/route_names.dart';
import '../../../../core/extensions/datetime_extension.dart';
import '../../../../core/services/app_localizations.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/app_button.dart';
import '../../../../core/widgets/show_snack_bar.dart';
import '../../../locations/locations.dart';
import '../../../search/providers/search_provider.dart';

class SearchCardWidget extends ConsumerStatefulWidget {
  const SearchCardWidget({super.key});

  @override
  ConsumerState<SearchCardWidget> createState() => _SearchCardWidgetState();
}

class _SearchCardWidgetState extends ConsumerState<SearchCardWidget> {
  double _swapTurns = 0.0;
  final SpeechToText _speech = SpeechToText();
  bool _isListening = false;

  @override
  void dispose() {
    _speech.stop();
    super.dispose();
  }

  Future<void> _toggleVoiceSearch() async {
    final s = ref.read(stringsProvider);
    if (_isListening) {
      await _speech.stop();
      if (mounted) setState(() => _isListening = false);
      return;
    }
    try {
      final available = await _speech.initialize(
        onStatus: (st) {
          if (st == 'done' || st == 'notListening') {
            if (mounted) setState(() => _isListening = false);
          }
        },
        onError: (_) {
          if (mounted) setState(() => _isListening = false);
        },
      );
      if (!available) {
        ShowSnackBar.warning('Voice recognition unavailable on this device');
        return;
      }
      setState(() => _isListening = true);
      ShowSnackBar.info(s.tr('listening_speak'));
      final locale = AppStrings.speechLocaleFor(ref.read(languageProvider));
      await _speech.listen(
        localeId: locale,
        listenFor: const Duration(seconds: 7),
        onResult: (res) {
          if (!res.finalResult) return;
          _applySpokenQuery(res.recognizedWords);
          if (mounted) setState(() => _isListening = false);
        },
      );
    } catch (e) {
      if (mounted) setState(() => _isListening = false);
      ShowSnackBar.error('Could not start voice search: $e');
    }
  }

  void _applySpokenQuery(String spoken) {
    final lower = spoken.toLowerCase();
    final cities = ref.read(tripQueryProvider).popularCities;
    final matched = <CityModel>[];
    for (final c in cities) {
      if (lower.contains(c.name.toLowerCase())) {
        matched.add(c);
      }
    }
    if (matched.length >= 2) {
      ref.read(tripQueryProvider.notifier).setOrigin(matched.first);
      ref.read(tripQueryProvider.notifier).setDestination(matched[1]);
      ShowSnackBar.success('Voice matched: ${matched.first.name} → ${matched[1].name}');
    } else if (matched.length == 1) {
      ref.read(tripQueryProvider.notifier).setDestination(matched.first);
      ShowSnackBar.success('Destination set to ${matched.first.name}');
    } else {
      ShowSnackBar.info('Heard "$spoken" — please tap From/To to pick city');
    }
  }

  Future<void> _pickReturnDate(BuildContext context, DateTime outbound, DateTime? current) async {
    final minDate = outbound;
    final picked = await showDatePicker(
      context: context,
      initialDate: current != null && !current.isBefore(minDate) ? current : minDate.add(const Duration(days: 1)),
      firstDate: minDate,
      lastDate: minDate.add(const Duration(days: 90)),
    );
    if (picked != null) {
      ref.read(tripQueryProvider.notifier).setReturnDate(picked);
    }
  }

  Future<void> _pickCity(BuildContext context, bool isOrigin) async {
    final picked =
        await AppNavigator.push<CityModel>(context, AppRoutes.locationPicker, extra: isOrigin);
    if (picked == null) return;
    if (isOrigin) {
      ref.read(tripQueryProvider.notifier).setOrigin(picked);
    } else {
      ref.read(tripQueryProvider.notifier).setDestination(picked);
    }
  }

  Future<void> _pickDate(BuildContext context, DateTime current) async {
    final now = DateTime.now().normalize;
    final picked = await showDatePicker(
      context: context,
      initialDate: current.isBefore(now) ? now : current,
      firstDate: now,
      lastDate: now.add(const Duration(days: 90)),
    );
    if (picked != null) {
      ref.read(tripQueryProvider.notifier).setJourneyDate(picked);
    }
  }

  void _searchBuses(BuildContext context) {
    final trip = ref.read(tripQueryProvider);
    if (trip.origin == null || trip.destination == null) {
      ShowSnackBar.error('Please select departure and destination cities');
      return;
    }
    if (trip.origin!.id == trip.destination!.id) {
      ShowSnackBar.error('Departure and destination cities cannot be identical');
      return;
    }
    ref.read(tripQueryProvider.notifier).recordSearch();
    ref.read(searchResultsProvider.notifier).resetFiltersState();
    AppNavigator.push(context, AppRoutes.searchResults);
  }

  @override
  Widget build(BuildContext context) {
    final trip = ref.watch(tripQueryProvider);
    final today = DateTime.now().normalize;
    final tomorrow = today.add(const Duration(days: 1));
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final fieldBg = isDark ? AppColors.darkBackground : AppColors.background;
    final s = ref.watch(stringsProvider);
    final isRoundTrip = trip.returnDate != null;

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: isDark ? AppColors.darkCard : Colors.white,
        borderRadius: BorderRadius.circular(22),
        border: Border.all(color: isDark ? AppColors.darkBorder : AppColors.border),
        boxShadow: isDark
            ? null
            : const [
                BoxShadow(
                  color: Color(0x14000000),
                  blurRadius: 20,
                  offset: Offset(0, 8),
                ),
              ],
      ),
      child: Column(
        children: [
          Row(
            children: [
              Expanded(
                child: SegmentedButton<bool>(
                  style: const ButtonStyle(
                    visualDensity: VisualDensity.compact,
                    tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                  ),
                  segments: [
                    ButtonSegment(value: false, label: Text(s.tr('one_way'))),
                    ButtonSegment(value: true, label: Text(s.tr('round_trip'))),
                  ],
                  selected: {isRoundTrip},
                  onSelectionChanged: (sel) {
                    final wantRound = sel.first;
                    if (wantRound) {
                      ref
                          .read(tripQueryProvider.notifier)
                          .setReturnDate(trip.journeyDate.add(const Duration(days: 1)));
                    } else {
                      ref.read(tripQueryProvider.notifier).setReturnDate(null);
                    }
                  },
                ),
              ),
              const SizedBox(width: 8),
              IconButton.filledTonal(
                tooltip: s.tr('voice_search'),
                visualDensity: VisualDensity.compact,
                onPressed: _toggleVoiceSearch,
                style: IconButton.styleFrom(
                  backgroundColor: _isListening
                      ? AppColors.accentRed
                      : AppColors.accentRed.withValues(alpha: 0.1),
                  foregroundColor: _isListening ? Colors.white : AppColors.accentRed,
                ),
                icon: Icon(_isListening ? Icons.graphic_eq_rounded : Icons.mic_none_rounded, size: 19),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Stack(
            alignment: Alignment.centerRight,
            children: [
              Column(
                children: [
                  _CityTile(
                    label: 'FROM',
                    city: trip.origin?.name ?? 'Select Departure City',
                    subtext: trip.origin?.state ?? 'Choose boarding hub',
                    icon: Icons.trip_origin,
                    fillColor: fieldBg,
                    onTap: () => _pickCity(context, true),
                  ),
                  const SizedBox(height: 10),
                  _CityTile(
                    label: 'TO',
                    city: trip.destination?.name ?? 'Select Destination City',
                    subtext: trip.destination?.state ?? 'Choose arrival city',
                    icon: Icons.location_on_outlined,
                    fillColor: fieldBg,
                    onTap: () => _pickCity(context, false),
                  ),
                ],
              ),
              Positioned(
                right: 10,
                child: Material(
                  color: AppColors.accentRed,
                  elevation: 3,
                  shape: const CircleBorder(),
                  child: IconButton(
                    tooltip: 'Swap cities',
                    onPressed: () {
                      setState(() => _swapTurns += 0.5);
                      ref.read(tripQueryProvider.notifier).swapCities();
                    },
                    icon: AnimatedRotation(
                      turns: _swapTurns,
                      duration: const Duration(milliseconds: 260),
                      curve: Curves.easeOutCubic,
                      child: const Icon(Icons.swap_vert, color: Colors.white, size: 20),
                    ),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          _JourneyDateBar(
            journeyDate: trip.journeyDate,
            today: today,
            tomorrow: tomorrow,
            fieldBg: fieldBg,
            onPickDate: () => _pickDate(context, trip.journeyDate),
            onSelectToday: () => ref.read(tripQueryProvider.notifier).setJourneyDate(today),
            onSelectTomorrow: () => ref.read(tripQueryProvider.notifier).setJourneyDate(tomorrow),
          ),
          if (trip.returnDate != null) ...[
            const SizedBox(height: 10),
            InkWell(
              onTap: () => _pickReturnDate(context, trip.journeyDate, trip.returnDate),
              borderRadius: BorderRadius.circular(14),
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                decoration: BoxDecoration(
                  color: fieldBg,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: AppColors.accentRed.withValues(alpha: 0.35)),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.assignment_return_outlined, size: 18, color: AppColors.accentRed),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        '${s.tr('return_date')}: ${trip.returnDate!.formattedDayDate}',
                        style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5),
                      ),
                    ),
                    const Icon(Icons.edit_calendar_outlined, size: 17, color: AppColors.accentRed),
                  ],
                ),
              ),
            ),
          ],
          const SizedBox(height: 16),
          AppButton(
            label: s.tr('search_buses'),
            icon: Icons.search_rounded,
            onPressed: () => _searchBuses(context),
          ),
        ],
      ),
    );
  }
}

class _JourneyDateBar extends StatelessWidget {
  const _JourneyDateBar({
    required this.journeyDate,
    required this.today,
    required this.tomorrow,
    required this.fieldBg,
    required this.onPickDate,
    required this.onSelectToday,
    required this.onSelectTomorrow,
  });

  final DateTime journeyDate;
  final DateTime today;
  final DateTime tomorrow;
  final Color fieldBg;
  final VoidCallback onPickDate;
  final VoidCallback onSelectToday;
  final VoidCallback onSelectTomorrow;

  @override
  Widget build(BuildContext context) {
    final textScale = MediaQuery.textScalerOf(context).scale(14) / 14;

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: fieldBg,
        borderRadius: BorderRadius.circular(16),
      ),
      child: LayoutBuilder(
        builder: (context, constraints) {
          final isCompact = constraints.maxWidth < 305 || textScale > 1.15;

          final datePickerTile = InkWell(
            onTap: onPickDate,
            borderRadius: BorderRadius.circular(10),
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 2),
              child: Row(
                children: [
                  const Icon(
                    Icons.calendar_today_outlined,
                    size: 18,
                    color: AppColors.accentRed,
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          'JOURNEY DATE',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: Theme.of(context)
                              .textTheme
                              .bodyMedium
                              ?.copyWith(fontSize: 10.5, fontWeight: FontWeight.w600),
                        ),
                        Text(
                          journeyDate.formattedDayDate,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14.5),
                        ),
                      ],
                    ),
                  ),
                  if (isCompact)
                    const Icon(
                      Icons.expand_more_rounded,
                      size: 18,
                      color: AppColors.secondaryText,
                    ),
                ],
              ),
            ),
          );

          final todayChip = _DateQuickChip(
            label: 'Today',
            selected: journeyDate == today,
            onTap: onSelectToday,
          );
          final tomorrowChip = _DateQuickChip(
            label: 'Tomorrow',
            selected: journeyDate == tomorrow,
            onTap: onSelectTomorrow,
          );

          if (isCompact) {
            return Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              mainAxisSize: MainAxisSize.min,
              children: [
                datePickerTile,
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(child: todayChip),
                    const SizedBox(width: 8),
                    Expanded(child: tomorrowChip),
                  ],
                ),
              ],
            );
          }

          return Row(
            children: [
              Expanded(child: datePickerTile),
              const SizedBox(width: 10),
              todayChip,
              const SizedBox(width: 6),
              tomorrowChip,
            ],
          );
        },
      ),
    );
  }
}

class _DateQuickChip extends StatelessWidget {
  const _DateQuickChip({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final bgColor = selected
        ? AppColors.accentRed.withValues(alpha: isDark ? 0.24 : 0.12)
        : (isDark ? AppColors.darkCard : Colors.white);
    final borderColor = selected
        ? AppColors.accentRed
        : (isDark ? AppColors.darkBorder : AppColors.border);
    final textColor = selected
        ? AppColors.accentRed
        : (isDark ? Colors.white : AppColors.primaryCharcoal);

    return Material(
      color: bgColor,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(20),
        side: BorderSide(color: borderColor),
      ),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(20),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
          child: Center(
            child: FittedBox(
              fit: BoxFit.scaleDown,
              child: Text(
                label,
                maxLines: 1,
                style: TextStyle(
                  fontSize: 12.5,
                  fontWeight: selected ? FontWeight.w700 : FontWeight.w600,
                  color: textColor,
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _CityTile extends StatelessWidget {
  const _CityTile({
    required this.label,
    required this.city,
    required this.subtext,
    required this.icon,
    required this.fillColor,
    required this.onTap,
  });

  final String label;
  final String city;
  final String subtext;
  final IconData icon;
  final Color fillColor;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(16),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        decoration: BoxDecoration(
          color: fillColor,
          borderRadius: BorderRadius.circular(16),
        ),
        child: Row(
          children: [
            Icon(icon, size: 20, color: AppColors.accentRed),
            const SizedBox(width: 12),
            Expanded(
              child: Padding(
                padding: const EdgeInsets.only(right: 44),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      label,
                      style: Theme.of(context)
                          .textTheme
                          .bodyMedium
                          ?.copyWith(fontSize: 10.5, fontWeight: FontWeight.w600),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      city,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontSize: 15.5, fontWeight: FontWeight.w700),
                    ),
                    Text(
                      subtext,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.bodyMedium?.copyWith(fontSize: 11.5),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
