class UserModel {
  const UserModel({
    required this.id,
    this.email,
    this.phone,
    required this.fullName,
    this.avatarUrl,
    this.role = 'CUSTOMER',
    this.isVerified = false,
    this.preferredLanguage = 'en',
  });

  final String id;
  final String? email;
  final String? phone;
  final String fullName;
  final String? avatarUrl;
  final String role;
  final bool isVerified;
  final String preferredLanguage;

  factory UserModel.fromJson(Map<String, dynamic> json) {
    final profile = json['profile'] as Map<String, dynamic>?;
    return UserModel(
      id: json['id']?.toString() ?? '',
      email: json['email']?.toString(),
      phone: json['phone']?.toString(),
      fullName: profile?['fullName']?.toString() ?? 'Traveler',
      avatarUrl: profile?['avatarUrl']?.toString(),
      role: json['role']?.toString() ?? 'CUSTOMER',
      isVerified: json['isVerified'] == true,
      preferredLanguage: profile?['preferredLanguage']?.toString() ?? 'en',
    );
  }
}
