import 'package:flutter/material.dart';
import '../../../../core/widgets/app_button.dart';
import '../../providers/search_provider.dart';

class FilterSheetWidget extends StatefulWidget {
  const FilterSheetWidget({super.key, required this.initial});

  final BusFilterState initial;

  @override
  State<FilterSheetWidget> createState() => _FilterSheetWidgetState();
}

class _FilterSheetWidgetState extends State<FilterSheetWidget> {
  late BusFilterState _draft;

  @override
  void initState() {
    super.initState();
    _draft = widget.initial;
  }

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: SingleChildScrollView(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text('Filter Coaches', style: Theme.of(context).textTheme.titleLarge),
                  TextButton(
                    onPressed: () => Navigator.pop(context, const BusFilterState()),
                    child: const Text('Reset All'),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Text('Bus Comfort', style: Theme.of(context).textTheme.labelLarge),
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                children: [
                  FilterChip(
                    label: const Text('AC'),
                    selected: _draft.isAc == true,
                    onSelected: (v) => setState(
                      () => _draft = v ? _draft.copyWith(isAc: true) : _draft.copyWith(clearAc: true),
                    ),
                  ),
                  FilterChip(
                    label: const Text('Non-AC'),
                    selected: _draft.isAc == false,
                    onSelected: (v) => setState(
                      () => _draft = v ? _draft.copyWith(isAc: false) : _draft.copyWith(clearAc: true),
                    ),
                  ),
                  FilterChip(
                    label: const Text('Sleeper'),
                    selected: _draft.sleeper,
                    onSelected: (v) => setState(() => _draft = _draft.copyWith(sleeper: v)),
                  ),
                  FilterChip(
                    label: const Text('Seater'),
                    selected: _draft.seater,
                    onSelected: (v) => setState(() => _draft = _draft.copyWith(seater: v)),
                  ),
                  FilterChip(
                    label: const Text('Women Friendly'),
                    selected: _draft.womenFriendly,
                    onSelected: (v) => setState(() => _draft = _draft.copyWith(womenFriendly: v)),
                  ),
                ],
              ),
              const SizedBox(height: 16),
              Text('Departure Time', style: Theme.of(context).textTheme.labelLarge),
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                children: ['MORNING', 'AFTERNOON', 'EVENING', 'NIGHT'].map((slot) {
                  final selected = _draft.departureSlot == slot;
                  return ChoiceChip(
                    label: Text(slot),
                    selected: selected,
                    onSelected: (v) => setState(
                      () => _draft = v
                          ? _draft.copyWith(departureSlot: slot)
                          : _draft.copyWith(clearSlot: true),
                    ),
                  );
                }).toList(),
              ),
              const SizedBox(height: 16),
              Text(
                'Max Fare: ₹${(_draft.maxFare ?? 3000).round()}',
                style: Theme.of(context).textTheme.labelLarge,
              ),
              Slider(
                min: 400,
                max: 3000,
                divisions: 26,
                value: (_draft.maxFare ?? 3000).clamp(400, 3000),
                onChanged: (val) => setState(() => _draft = _draft.copyWith(maxFare: val)),
              ),
              const SizedBox(height: 16),
              AppButton(
                label: 'Apply Filters',
                onPressed: () => Navigator.pop(context, _draft),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
