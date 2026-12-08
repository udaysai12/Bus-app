import 'package:flutter/material.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/utils/validators.dart';
import '../../../../core/widgets/motion_widgets.dart';
import '../../../boarding_points/models/route_point_model.dart';
import '../../../search/models/bus_schedule_model.dart';
import '../../../seat_selection/models/seat_model.dart';

class PassengerJourneySummaryBanner extends StatelessWidget {
  const PassengerJourneySummaryBanner({
    super.key,
    required this.schedule,
    required this.boarding,
    required this.dropping,
    required this.seats,
  });

  final BusScheduleModel? schedule;
  final RoutePointModel? boarding;
  final RoutePointModel? dropping;
  final List<SeatModel> seats;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final seatNumbers = seats.map((s) => s.seatNumber).join(', ');

    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: scheme.surface,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: scheme.outline),
      ),
      child: Row(
        children: [
          Container(
            width: 40,
            height: 40,
            decoration: BoxDecoration(
              color: AppColors.accentRed.withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(12),
            ),
            child: const Icon(Icons.event_seat_rounded, size: 20, color: AppColors.accentRed),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  schedule != null
                      ? '${schedule!.originCityName} → ${schedule!.destinationCityName}'
                      : 'Selected Journey',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    color: scheme.onSurface,
                    fontSize: 14,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  [
                    if (boarding != null && dropping != null)
                      '${boarding!.name} → ${dropping!.name}',
                    if (seatNumbers.isNotEmpty) 'Seats: $seatNumbers',
                  ].join(' • '),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    color: scheme.onSurfaceVariant,
                    fontSize: 12,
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

class PassengerContactCard extends StatelessWidget {
  const PassengerContactCard({
    super.key,
    required this.phoneController,
    required this.emailController,
    this.phoneFocusNode,
    this.phoneFieldKey,
    this.emailFocusNode,
    this.emailFieldKey,
  });

  final TextEditingController phoneController;
  final TextEditingController emailController;
  final FocusNode? phoneFocusNode;
  final Key? phoneFieldKey;
  final FocusNode? emailFocusNode;
  final Key? emailFieldKey;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: scheme.surface,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: scheme.outline),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 36,
                height: 36,
                decoration: BoxDecoration(
                  color: AppColors.accentRed.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: const Icon(
                  Icons.contact_mail_outlined,
                  size: 18,
                  color: AppColors.accentRed,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Contact Information',
                      style: Theme.of(context).textTheme.titleMedium,
                    ),
                    Text(
                      'Your e-ticket & PNR alerts will be sent here',
                      style: TextStyle(color: scheme.onSurfaceVariant, fontSize: 12),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          TextFormField(
            key: phoneFieldKey,
            controller: phoneController,
            focusNode: phoneFocusNode,
            keyboardType: TextInputType.phone,
            textInputAction: TextInputAction.next,
            scrollPadding: const EdgeInsets.only(bottom: 340),
            onFieldSubmitted: (_) => emailFocusNode?.requestFocus(),
            decoration: const InputDecoration(
              labelText: 'Mobile Number',
              hintText: '+91 9876543210',
              prefixIcon: Icon(Icons.phone_outlined),
            ),
            validator: AppValidators.phone,
          ),
          const SizedBox(height: 12),
          TextFormField(
            key: emailFieldKey,
            controller: emailController,
            focusNode: emailFocusNode,
            keyboardType: TextInputType.emailAddress,
            textInputAction: TextInputAction.next,
            scrollPadding: const EdgeInsets.only(bottom: 340),
            decoration: const InputDecoration(
              labelText: 'Email Address',
              hintText: 'traveler@example.com',
              prefixIcon: Icon(Icons.email_outlined),
            ),
            validator: AppValidators.email,
          ),
        ],
      ),
    );
  }
}

class PassengerTravelerCard extends StatelessWidget {
  const PassengerTravelerCard({
    super.key,
    required this.index,
    required this.seat,
    required this.nameController,
    required this.ageController,
    required this.selectedGender,
    required this.onGenderChanged,
    required this.savedPassengers,
    required this.onApplySaved,
    this.nameFocusNode,
    this.nameFieldKey,
    this.ageFocusNode,
    this.ageFieldKey,
  });

  final int index;
  final SeatModel seat;
  final TextEditingController nameController;
  final TextEditingController ageController;
  final String selectedGender;
  final ValueChanged<String> onGenderChanged;
  final List<Map<String, dynamic>> savedPassengers;
  final ValueChanged<Map<String, dynamic>> onApplySaved;
  final FocusNode? nameFocusNode;
  final Key? nameFieldKey;
  final FocusNode? ageFocusNode;
  final Key? ageFieldKey;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final isFemaleOnly = seat.genderRestriction == 'FEMALE_ONLY';

    return Container(
      margin: const EdgeInsets.only(bottom: 14),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: scheme.surface,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: scheme.outline),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                decoration: BoxDecoration(
                  color: AppColors.accentRed.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Text(
                  'SEAT ${seat.seatNumber}',
                  style: const TextStyle(
                    color: AppColors.accentRed,
                    fontSize: 11.5,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 0.4,
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Passenger ${index + 1}',
                      style: Theme.of(context).textTheme.titleMedium,
                    ),
                    Text(
                      isFemaleOnly
                          ? 'Ladies reserved • ${seat.deck} Deck'
                          : '${seat.seatType} • ${seat.deck} Deck',
                      style: TextStyle(
                        color: isFemaleOnly ? AppColors.accentRed : scheme.onSurfaceVariant,
                        fontSize: 11.5,
                        fontWeight: isFemaleOnly ? FontWeight.w600 : FontWeight.w400,
                      ),
                    ),
                  ],
                ),
              ),
              if (savedPassengers.isNotEmpty)
                PopupMenuButton<Map<String, dynamic>>(
                  onSelected: onApplySaved,
                  itemBuilder: (_) => savedPassengers
                      .map(
                        (p) => PopupMenuItem(
                          value: p,
                          child: Text('${p['fullName']} (${p['age']}, ${p['gender']})'),
                        ),
                      )
                      .toList(),
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                    decoration: BoxDecoration(
                      color: scheme.onSurface.withValues(alpha: 0.06),
                      borderRadius: BorderRadius.circular(20),
                      border: Border.all(color: scheme.outline),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(Icons.bookmarks_outlined, size: 13, color: scheme.onSurface),
                        const SizedBox(width: 5),
                        Text(
                          'Saved',
                          style: TextStyle(
                            color: scheme.onSurface,
                            fontSize: 11.5,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(height: 14),
          TextFormField(
            key: nameFieldKey,
            controller: nameController,
            focusNode: nameFocusNode,
            textCapitalization: TextCapitalization.words,
            textInputAction: TextInputAction.next,
            scrollPadding: const EdgeInsets.only(bottom: 340),
            onFieldSubmitted: (_) => ageFocusNode?.requestFocus(),
            decoration: const InputDecoration(
              labelText: 'Full Name',
              hintText: 'As per government ID',
              prefixIcon: Icon(Icons.person_outline_rounded),
            ),
            validator: (v) => AppValidators.requiredField(v, 'Full name'),
          ),
          const SizedBox(height: 12),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              SizedBox(
                width: 108,
                child: TextFormField(
                  key: ageFieldKey,
                  controller: ageController,
                  focusNode: ageFocusNode,
                  keyboardType: TextInputType.number,
                  textInputAction: TextInputAction.done,
                  scrollPadding: const EdgeInsets.only(bottom: 340),
                  onFieldSubmitted: (_) => FocusScope.of(context).unfocus(),
                  decoration: const InputDecoration(
                    labelText: 'Age',
                    prefixIcon: Icon(Icons.cake_outlined, size: 18),
                  ),
                  validator: AppValidators.age,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: _GenderSelector(
                  selectedGender: selectedGender,
                  onSelect: (g) {
                    FocusScope.of(context).unfocus();
                    onGenderChanged(g);
                  },
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _GenderSelector extends StatelessWidget {
  const _GenderSelector({
    required this.selectedGender,
    required this.onSelect,
  });

  final String selectedGender;
  final ValueChanged<String> onSelect;

  static const _options = [
    ('MALE', 'Male'),
    ('FEMALE', 'Female'),
    ('OTHER', 'Other'),
  ];

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Gender',
          style: TextStyle(
            color: scheme.onSurfaceVariant,
            fontSize: 11.5,
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: 6),
        Row(
          children: List.generate(_options.length, (i) {
            final (value, label) = _options[i];
            final active = selectedGender == value;
            return Expanded(
              child: Padding(
                padding: EdgeInsets.only(left: i > 0 ? 6 : 0),
                child: TactileTapScale(
                  child: GestureDetector(
                    onTap: () => onSelect(value),
                    child: AnimatedContainer(
                      duration: const Duration(milliseconds: 180),
                      curve: Curves.easeOutCubic,
                      padding: const EdgeInsets.symmetric(vertical: 12),
                      decoration: BoxDecoration(
                        color: active ? AppColors.primaryCharcoal : scheme.surface,
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(
                          color: active ? AppColors.primaryCharcoal : scheme.outline,
                        ),
                      ),
                      child: Text(
                        label,
                        textAlign: TextAlign.center,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          color: active ? Colors.white : scheme.onSurfaceVariant,
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            );
          }),
        ),
      ],
    );
  }
}
