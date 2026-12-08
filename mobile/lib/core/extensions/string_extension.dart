extension StringExtension on String {
  String get capitalize => isEmpty ? this : replaceFirst(this[0], this[0].toUpperCase());

  String get capitalizeWords => split(' ')
      .map((w) => w.isEmpty ? w : '${w[0].toUpperCase()}${w.substring(1).toLowerCase()}')
      .join(' ');
}

extension NullableStringExtension on String? {
  String ifEmptyOrNull(String fallback) => (this == null || this!.isEmpty) ? fallback : this!;
}
