class UserModel {
  const UserModel({
    required this.id,
    this.email,
    this.phone,
    required this.fullName,
    this.avatarUrl,
    this.gender,
    this.dateOfBirth,
    this.role = 'CUSTOMER',
    this.isVerified = false,
    this.preferredLanguage = 'en',
  });

  final String id;
  final String? email;
  final String? phone;
  final String fullName;
  final String? avatarUrl;
  final String? gender;
  final DateTime? dateOfBirth;
  final String role;
  final bool isVerified;
  final String preferredLanguage;

  String get genderLabel {
    switch ((gender ?? '').toUpperCase()) {
      case 'MALE':
        return 'Male';
      case 'FEMALE':
        return 'Female';
      case 'OTHER':
        return 'Other';
      default:
        return '';
    }
  }

  factory UserModel.fromJson(Map<String, dynamic> json) {
    final profile = json['profile'] as Map<String, dynamic>?;
    final rawDob = profile?['dateOfBirth']?.toString();
    return UserModel(
      id: json['id']?.toString() ?? '',
      email: json['email']?.toString(),
      phone: json['phone']?.toString(),
      fullName: profile?['fullName']?.toString() ?? 'Traveler',
      avatarUrl: profile?['avatarUrl']?.toString(),
      gender: profile?['gender']?.toString(),
      dateOfBirth: rawDob != null && rawDob.isNotEmpty
          ? DateTime.tryParse(rawDob)?.toLocal()
          : null,
      role: json['role']?.toString() ?? 'CUSTOMER',
      isVerified: json['isVerified'] == true,
      preferredLanguage: profile?['preferredLanguage']?.toString() ?? 'en',
    );
  }
}
