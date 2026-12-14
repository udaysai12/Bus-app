import 'package:flutter/material.dart';
import '../../../../core/theme/app_colors.dart';
import '../../models/seat_model.dart';
import '../../providers/seat_selection_provider.dart';

class WomenSafetyBar extends StatelessWidget {
  const WomenSafetyBar({
    super.key,
    required this.state,
    required this.onSelectGender,
    required this.onSelectPreference,
    required this.onToggleCompanion,
    required this.onSelectSuggestedSeat,
    required this.onDismissWarning,
  });

  final SeatSelectionState state;
  final ValueChanged<String> onSelectGender;
  final ValueChanged<String> onSelectPreference;
  final ValueChanged<bool> onToggleCompanion;
  final ValueChanged<String> onSelectSuggestedSeat;
  final VoidCallback onDismissWarning;

  static const _genderOptions = [
    ('FEMALE', 'Female'),
    ('MALE', 'Male'),
    ('OTHER', 'Other'),
    ('PREFER_NOT_TO_SAY', 'Prefer not to say'),
  ];

  static const _prefOptions = [
    ('PREFER_NEAR_FEMALE', 'Near female'),
    ('PREFER_WOMEN_RESERVED', 'Women reserved'),
    ('NO_PREFERENCE', 'No preference'),
  ];

  @override
  Widget build(BuildContext context) {
    final policy = state.safetyPolicy;
    final seatById = {for (final s in state.seats) s.id: s};
    final suggestedSeats = state.suggestedSeatIds
        .map((id) => seatById[id])
        .whereType<SeatModel>()
        .where((s) => s.isSelectable && !state.selectedSeatIds.contains(s.id))
        .take(4)
        .toList();

    return Container(
      margin: const EdgeInsets.fromLTRB(12, 8, 12, 4),
      padding: const EdgeInsets.fromLTRB(12, 10, 12, 10),
      decoration: BoxDecoration(
        color: Theme.of(context).colorScheme.surface,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(
          color: policy.womenFriendlyEnabled
              ? const Color(0xFFFBCFE8)
              : Theme.of(context).colorScheme.outline,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Row(
            children: [
              Icon(
                Icons.verified_user_outlined,
                size: 16,
                color: policy.womenFriendlyEnabled
                    ? const Color(0xFFBE185D)
                    : AppColors.primaryCharcoal,
              ),
              const SizedBox(width: 6),
              const Expanded(
                child: Text(
                  'Passenger Gender & Safety Preference',
                  style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700),
                  overflow: TextOverflow.ellipsis,
                ),
              ),
              if (policy.womenFriendlyEnabled)
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                  decoration: BoxDecoration(
                    color: const Color(0xFFFDF2F8),
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: const Text(
                    'Women Safety',
                    style: TextStyle(
                      fontSize: 10,
                      fontWeight: FontWeight.w700,
                      color: Color(0xFFBE185D),
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(height: 8),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: _genderOptions.map((opt) {
                final selected = state.passengerGender == opt.$1;
                return Padding(
                  padding: const EdgeInsets.only(right: 6),
                  child: ChoiceChip(
                    label: Text(
                      opt.$2,
                      style: TextStyle(
                        fontSize: 11.5,
                        fontWeight: FontWeight.w600,
                        color: selected ? Colors.white : AppColors.primaryText,
                      ),
                    ),
                    selected: selected,
                    selectedColor: opt.$1 == 'FEMALE'
                        ? const Color(0xFFBE185D)
                        : AppColors.primaryCharcoal,
                    backgroundColor: const Color(0xFFF3F4F6),
                    side: BorderSide.none,
                    visualDensity: const VisualDensity(horizontal: -2, vertical: -3),
                    materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
                    onSelected: (_) => onSelectGender(opt.$1),
                  ),
                );
              }).toList(),
            ),
          ),
          if (policy.womenFriendlyEnabled && state.passengerGender == 'FEMALE') ...[
            const SizedBox(height: 8),
            Row(
              children: [
                const Text(
                  'Safety preference:',
                  style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600),
                ),
                const SizedBox(width: 6),
                if (policy.preferenceRequired && state.safetyPreference == null)
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 1),
                    decoration: BoxDecoration(
                      color: const Color(0xFFFEE2E2),
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: const Text(
                      'Required',
                      style: TextStyle(
                        fontSize: 10,
                        fontWeight: FontWeight.w700,
                        color: Color(0xFFB91C1C),
                      ),
                    ),
                  ),
              ],
            ),
            const SizedBox(height: 6),
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: _prefOptions.map((opt) {
                  final selected = state.safetyPreference == opt.$1;
                  return Padding(
                    padding: const EdgeInsets.only(right: 6),
                    child: ChoiceChip(
                      label: Text(
                        opt.$2,
                        style: TextStyle(
                          fontSize: 11.5,
                          fontWeight: FontWeight.w600,
                          color: selected
                              ? const Color(0xFF9D174D)
                              : AppColors.primaryText,
                        ),
                      ),
                      selected: selected,
                      selectedColor: const Color(0xFFFCE7F3),
                      backgroundColor: const Color(0xFFF8F9FA),
                      side: BorderSide(
                        color: selected
                            ? const Color(0xFFDB2777)
                            : const Color(0xFFE5E7EB),
                      ),
                      visualDensity:
                          const VisualDensity(horizontal: -2, vertical: -3),
                      materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
                      onSelected: (_) => onSelectPreference(opt.$1),
                    ),
                  );
                }).toList(),
              ),
            ),
          ],
          if (policy.womenFriendlyEnabled && policy.allowCompanionBooking) ...[
            const SizedBox(height: 6),
            InkWell(
              onTap: () => onToggleCompanion(!state.isCompanionBooking),
              borderRadius: BorderRadius.circular(8),
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 2),
                child: Row(
                  children: [
                    SizedBox(
                      height: 22,
                      width: 22,
                      child: Checkbox(
                        value: state.isCompanionBooking,
                        activeColor: const Color(0xFF0284C7),
                        materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
                        onChanged: (v) => onToggleCompanion(v ?? false),
                      ),
                    ),
                    const SizedBox(width: 6),
                    const Expanded(
                      child: Text(
                        'Family / companion booking (permits adjacent male + female companions)',
                        style: TextStyle(
                          fontSize: 11,
                          color: AppColors.secondaryText,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
          if (state.activeSafetyWarning != null &&
              state.activeSafetyWarning!.isNotEmpty) ...[
            const SizedBox(height: 8),
            Container(
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: const Color(0xFFFFFBEB),
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: const Color(0xFFFDE68A)),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Icon(
                        Icons.info_outline_rounded,
                        size: 16,
                        color: Color(0xFFB45309),
                      ),
                      const SizedBox(width: 6),
                      Expanded(
                        child: Text(
                          state.activeSafetyWarning!,
                          style: const TextStyle(
                            fontSize: 11.5,
                            color: Color(0xFF92400E),
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                      InkWell(
                        onTap: onDismissWarning,
                        child: const Icon(
                          Icons.close,
                          size: 15,
                          color: Color(0xFF92400E),
                        ),
                      ),
                    ],
                  ),
                  if (suggestedSeats.isNotEmpty) ...[
                    const SizedBox(height: 6),
                    Wrap(
                      spacing: 6,
                      runSpacing: 4,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        const Text(
                          'Suggested seats:',
                          style: TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                            color: Color(0xFF78350F),
                          ),
                        ),
                        ...suggestedSeats.map(
                          (seat) => ActionChip(
                            label: Text(
                              seat.seatNumber,
                              style: const TextStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.w700,
                                color: Color(0xFF166534),
                              ),
                            ),
                            backgroundColor: const Color(0xFFECFDF5),
                            side: const BorderSide(color: Color(0xFF16A34A)),
                            visualDensity: const VisualDensity(
                              horizontal: -3,
                              vertical: -3,
                            ),
                            materialTapTargetSize:
                                MaterialTapTargetSize.shrinkWrap,
                            onPressed: () => onSelectSuggestedSeat(seat.id),
                          ),
                        ),
                      ],
                    ),
                  ],
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}
