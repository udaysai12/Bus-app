import 'package:flutter/material.dart';
import '../../../../core/theme/app_colors.dart';
import '../../models/seat_model.dart';

abstract class SeatLayoutViewport extends StatelessWidget {
  const SeatLayoutViewport({
    super.key,
    required this.layout,
    required this.seats,
    required this.activeDeck,
    required this.selectedSeatIds,
    required this.onSeatTap,
  });

  final SeatLayoutSchemaModel layout;
  final List<SeatModel> seats;
  final String activeDeck;
  final Set<String> selectedSeatIds;
  final ValueChanged<SeatModel> onSeatTap;
}

class SeatMap2DRenderer extends SeatLayoutViewport {
  const SeatMap2DRenderer({
    super.key,
    required super.layout,
    required super.seats,
    required super.activeDeck,
    required super.selectedSeatIds,
    required super.onSeatTap,
  });

  @override
  Widget build(BuildContext context) {
    final deckSeats = seats.where((s) => s.deck == activeDeck).toList();
    final seatByCoord = <String, SeatModel>{
      for (final s in deckSeats) '${s.layout2d.row}_${s.layout2d.column}': s,
    };

    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Theme.of(context).colorScheme.surface,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: Theme.of(context).colorScheme.outline),
      ),
      child: Column(
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                activeDeck == 'UPPER' ? 'UPPER DECK' : 'LOWER DECK',
                style: const TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                  color: AppColors.secondaryText,
                  letterSpacing: 1.0,
                ),
              ),
              if (activeDeck == 'LOWER')
                const Row(
                  children: [
                    Text('Driver', style: TextStyle(fontSize: 11, color: AppColors.secondaryText)),
                    SizedBox(width: 6),
                    Icon(Icons.album_outlined, size: 22, color: AppColors.secondaryGraphite),
                  ],
                ),
            ],
          ),
          const Divider(height: 20),
          Column(
            children: List.generate(layout.rows, (row) {
              return Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: List.generate(layout.columns, (col) {
                    if (col == layout.aisleColumn) {
                      return const SizedBox(width: 24);
                    }
                    final seat = seatByCoord['${row}_$col'];
                    if (seat == null) {
                      return const SizedBox(width: 56, height: 64);
                    }
                    return _SeatTile(
                      key: ValueKey(seat.id),
                      seat: seat,
                      isSelected: selectedSeatIds.contains(seat.id),
                      onTap: () => onSeatTap(seat),
                    );
                  }),
                ),
              );
            }),
          ),
        ],
      ),
    );
  }
}

class _SeatTile extends StatelessWidget {
  const _SeatTile({
    super.key,
    required this.seat,
    required this.isSelected,
    required this.onTap,
  });

  final SeatModel seat;
  final bool isSelected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final isSleeper = seat.seatType == 'SLEEPER';
    final isNonSeat = seat.availability == SeatAvailability.nonSeat;
    final isBlocked = seat.availability == SeatAvailability.blocked;
    final isOccupied = seat.availability == SeatAvailability.occupied;
    final isLockedOther = seat.availability == SeatAvailability.lockedByOther;
    final isFemale = seat.genderRestriction == 'FEMALE_ONLY';

    if (isNonSeat) {
      return SizedBox(
        width: isSleeper ? 58 : 48,
        height: isSleeper ? 78 : 48,
        child: Center(
          child: Text(
            seat.objectType.replaceAll('_', ' '),
            textAlign: TextAlign.center,
            style: const TextStyle(fontSize: 9, color: AppColors.secondaryText),
          ),
        ),
      );
    }

    Color fill = Colors.white;
    Color border = isFemale ? const Color(0xFFD81B60) : AppColors.silverGrey;
    Color textColor = AppColors.primaryText;

    if (isOccupied || isBlocked) {
      fill = AppColors.lightSilver;
      border = AppColors.lightSilver;
      textColor = AppColors.secondaryText;
    } else if (isLockedOther) {
      fill = AppColors.warning.withValues(alpha: 0.25);
      border = AppColors.warning;
      textColor = const Color(0xFF7A4E00);
    } else if (isSelected) {
      fill = AppColors.accentRed;
      border = AppColors.accentRed;
      textColor = Colors.white;
    }

    return InkWell(
      onTap: seat.isSelectable ? onTap : null,
      borderRadius: BorderRadius.circular(10),
      child: AnimatedScale(
        scale: isSelected ? 1.05 : 1.0,
        duration: const Duration(milliseconds: 80),
        curve: Curves.easeOutCubic,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 80),
          curve: Curves.easeOutCubic,
          width: isSleeper ? 58 : 48,
          height: isSleeper ? 78 : 48,
          padding: const EdgeInsets.all(4),
          decoration: BoxDecoration(
            color: fill,
            borderRadius: BorderRadius.circular(10),
            border: Border.all(color: border, width: isSelected ? 2 : 1.4),
          ),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                seat.seatNumber,
                style: TextStyle(
                  fontSize: 11.5,
                  fontWeight: FontWeight.w700,
                  color: textColor,
                ),
              ),
              if (isSleeper)
                Container(
                  width: 28,
                  height: 8,
                  decoration: BoxDecoration(
                    color: textColor.withValues(alpha: 0.22),
                    borderRadius: BorderRadius.circular(4),
                  ),
                ),
              Text(
                isBlocked
                    ? 'Hold'
                    : isOccupied
                        ? 'Sold'
                        : isLockedOther
                            ? 'Held'
                            : '₹${seat.price.round()}',
                style: TextStyle(
                  fontSize: 10,
                  fontWeight: FontWeight.w600,
                  color: textColor,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class SeatLegendBar extends StatelessWidget {
  const SeatLegendBar({super.key});

  @override
  Widget build(BuildContext context) {
    return Wrap(
      spacing: 12,
      runSpacing: 6,
      alignment: WrapAlignment.center,
      children: const [
        _LegendItem(color: Colors.white, border: AppColors.silverGrey, label: 'Available'),
        _LegendItem(color: AppColors.accentRed, border: AppColors.accentRed, label: 'Selected'),
        _LegendItem(color: AppColors.lightSilver, border: AppColors.lightSilver, label: 'Booked'),
        _LegendItem(color: Color(0x40E5A12B), border: AppColors.warning, label: 'Temp Lock'),
        _LegendItem(color: Colors.white, border: Color(0xFFD81B60), label: 'Ladies'),
      ],
    );
  }
}

class _LegendItem extends StatelessWidget {
  const _LegendItem({required this.color, required this.border, required this.label});

  final Color color;
  final Color border;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 14,
          height: 14,
          decoration: BoxDecoration(
            color: color,
            borderRadius: BorderRadius.circular(4),
            border: Border.all(color: border, width: 1.4),
          ),
        ),
        const SizedBox(width: 5),
        Text(label, style: const TextStyle(fontSize: 11.5)),
      ],
    );
  }
}
