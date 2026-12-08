import 'package:flutter/material.dart';
import '../../../../core/extensions/datetime_extension.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/utils/screen_adapter.dart';
import '../../../../core/widgets/app_button.dart';
import '../../../../core/widgets/motion_widgets.dart';
import '../../../../core/widgets/show_snack_bar.dart';
import '../../../authentication/models/user_model.dart';

Future<Map<String, dynamic>?> showEditProfileSheet(
  BuildContext context, {
  required UserModel user,
}) {
  return showModalBottomSheet<Map<String, dynamic>>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Theme.of(context).colorScheme.surface,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(26)),
    ),
    builder: (_) => _EditProfileSheet(user: user),
  );
}

class _EditProfileSheet extends StatefulWidget {
  const _EditProfileSheet({required this.user});

  final UserModel user;

  @override
  State<_EditProfileSheet> createState() => _EditProfileSheetState();
}

class _EditProfileSheetState extends State<_EditProfileSheet> {
  static const List<({String value, String label, IconData icon})> _genders = [
    (value: 'MALE', label: 'Male', icon: Icons.male_rounded),
    (value: 'FEMALE', label: 'Female', icon: Icons.female_rounded),
    (value: 'OTHER', label: 'Other', icon: Icons.transgender_rounded),
  ];

  static final RegExp _phoneRegex = RegExp(r'^\+?[1-9]\d{9,14}$');
  static final RegExp _emailRegex = RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$');

  late final TextEditingController _nameCtrl;
  late final TextEditingController _emailCtrl;
  late final TextEditingController _phoneCtrl;
  late final TextEditingController _avatarCtrl;
  String? _gender;
  DateTime? _dob;
  bool _showAvatarField = false;

  @override
  void initState() {
    super.initState();
    _nameCtrl = TextEditingController(text: widget.user.fullName);
    _emailCtrl = TextEditingController(text: widget.user.email ?? '');
    _phoneCtrl = TextEditingController(text: widget.user.phone ?? '');
    _avatarCtrl = TextEditingController(text: widget.user.avatarUrl ?? '');
    _gender = widget.user.gender;
    _dob = widget.user.dateOfBirth;
    _showAvatarField = (widget.user.avatarUrl?.isNotEmpty ?? false);
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _emailCtrl.dispose();
    _phoneCtrl.dispose();
    _avatarCtrl.dispose();
    super.dispose();
  }

  String _initials(String name) {
    final parts = name.trim().split(RegExp(r'\s+')).where((p) => p.isNotEmpty).toList();
    if (parts.isEmpty) return 'L';
    if (parts.length == 1) return parts.first[0].toUpperCase();
    return '${parts.first[0]}${parts.last[0]}'.toUpperCase();
  }

  Future<void> _pickDob() async {
    final now = DateTime.now();
    final initial = _dob ?? DateTime(now.year - 24, now.month, now.day);
    final picked = await showDatePicker(
      context: context,
      initialDate: initial.isAfter(now) ? now : initial,
      firstDate: DateTime(1930),
      lastDate: DateTime(now.year - 5, now.month, now.day),
    );
    if (picked != null && mounted) {
      setState(() => _dob = picked);
    }
  }

  void _save() {
    final name = _nameCtrl.text.trim();
    final email = _emailCtrl.text.trim();
    final phone = _phoneCtrl.text.trim().replaceAll(' ', '');
    final avatar = _avatarCtrl.text.trim();

    if (name.length < 2) {
      ShowSnackBar.error('Full name must be at least 2 characters');
      return;
    }
    if (email.isNotEmpty && !_emailRegex.hasMatch(email)) {
      ShowSnackBar.error('Enter a valid email address');
      return;
    }
    if (phone.isNotEmpty && !_phoneRegex.hasMatch(phone)) {
      ShowSnackBar.error('Enter a valid phone number (e.g. +919876543210)');
      return;
    }
    if (avatar.isNotEmpty) {
      final parsed = Uri.tryParse(avatar);
      if (parsed == null || !parsed.hasScheme || !parsed.hasAuthority) {
        ShowSnackBar.error('Avatar URL must be a valid http/https link');
        return;
      }
    }

    final payload = <String, dynamic>{
      'fullName': name,
      if (email.isNotEmpty && email.toLowerCase() != (widget.user.email ?? '').toLowerCase())
        'email': email.toLowerCase(),
      if (phone.isNotEmpty && phone != (widget.user.phone ?? '')) 'phone': phone,
      if (avatar.isNotEmpty && avatar != (widget.user.avatarUrl ?? '')) 'avatarUrl': avatar,
      if (_gender != null && _gender!.isNotEmpty) 'gender': _gender,
      if (_dob != null) 'dateOfBirth': DateTime.utc(_dob!.year, _dob!.month, _dob!.day).toIso8601String(),
    };

    Navigator.pop(context, payload);
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final avatarUrl = _avatarCtrl.text.trim();

    return SingleChildScrollView(
      keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
      padding: EdgeInsets.fromLTRB(context.rw(18), 10, context.rw(18), 18),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Center(
            child: Container(
              width: 40,
              height: 4,
              decoration: BoxDecoration(
                color: scheme.outline,
                borderRadius: BorderRadius.circular(2),
              ),
            ),
          ),
          const SizedBox(height: 14),
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Edit Profile',
                      style: Theme.of(context).textTheme.titleLarge?.copyWith(
                            fontSize: context.rsp(18.5),
                            fontWeight: FontWeight.w800,
                          ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      'Keep your traveler details up to date for quick bookings.',
                      style: Theme.of(context).textTheme.bodySmall?.copyWith(
                            color: scheme.onSurfaceVariant,
                          ),
                    ),
                  ],
                ),
              ),
              IconButton(
                onPressed: () => Navigator.pop(context),
                icon: const Icon(Icons.close_rounded),
              ),
            ],
          ),
          const SizedBox(height: 14),
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: scheme.onSurface.withValues(alpha: 0.04),
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: scheme.outline.withValues(alpha: 0.65)),
            ),
            child: Row(
              children: [
                Container(
                  width: 52,
                  height: 52,
                  padding: const EdgeInsets.all(2),
                  decoration: const BoxDecoration(
                    shape: BoxShape.circle,
                    gradient: LinearGradient(
                      colors: [AppColors.accentRed, Color(0xFFE55D69)],
                    ),
                  ),
                  child: ClipOval(
                    child: Container(
                      color: AppColors.primaryCharcoal,
                      alignment: Alignment.center,
                      child: avatarUrl.isNotEmpty
                          ? Image.network(
                              avatarUrl,
                              fit: BoxFit.cover,
                              width: 48,
                              height: 48,
                              errorBuilder: (_, __, ___) => Text(
                                _initials(_nameCtrl.text),
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontWeight: FontWeight.w800,
                                  fontSize: 16,
                                ),
                              ),
                            )
                          : Text(
                              _initials(_nameCtrl.text),
                              style: const TextStyle(
                                color: Colors.white,
                                fontWeight: FontWeight.w800,
                                fontSize: 16,
                              ),
                            ),
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Profile Photo URL',
                        style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                              fontWeight: FontWeight.w700,
                              fontSize: 13.5,
                            ),
                      ),
                      Text(
                        avatarUrl.isNotEmpty ? 'Custom photo linked' : 'Using initials avatar',
                        style: Theme.of(context).textTheme.bodySmall?.copyWith(
                              color: scheme.onSurfaceVariant,
                              fontSize: 11.5,
                            ),
                      ),
                    ],
                  ),
                ),
                TextButton.icon(
                  onPressed: () => setState(() => _showAvatarField = !_showAvatarField),
                  icon: Icon(_showAvatarField ? Icons.expand_less_rounded : Icons.link_rounded, size: 17),
                  label: Text(_showAvatarField ? 'Hide' : 'Set Photo'),
                ),
              ],
            ),
          ),
          if (_showAvatarField) ...[
            const SizedBox(height: 10),
            TextField(
              controller: _avatarCtrl,
              keyboardType: TextInputType.url,
              onChanged: (_) => setState(() {}),
              decoration: const InputDecoration(
                labelText: 'Avatar Image URL (HTTPS)',
                hintText: 'https://...',
                prefixIcon: Icon(Icons.image_outlined, size: 20),
              ),
            ),
          ],
          const SizedBox(height: 12),
          TextField(
            controller: _nameCtrl,
            textCapitalization: TextCapitalization.words,
            onChanged: (_) => setState(() {}),
            decoration: const InputDecoration(
              labelText: 'Full Name *',
              prefixIcon: Icon(Icons.person_outline_rounded, size: 20),
            ),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _emailCtrl,
            keyboardType: TextInputType.emailAddress,
            decoration: const InputDecoration(
              labelText: 'Email Address',
              hintText: 'you@example.com',
              prefixIcon: Icon(Icons.mail_outline_rounded, size: 20),
            ),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _phoneCtrl,
            keyboardType: TextInputType.phone,
            decoration: const InputDecoration(
              labelText: 'Mobile Number',
              hintText: '+919876543210',
              prefixIcon: Icon(Icons.phone_outlined, size: 20),
            ),
          ),
          const SizedBox(height: 14),
          Text(
            'Gender',
            style: Theme.of(context).textTheme.bodySmall?.copyWith(
                  fontWeight: FontWeight.w700,
                  color: scheme.onSurfaceVariant,
                ),
          ),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: _genders.map((item) {
              final selected = (_gender ?? '').toUpperCase() == item.value;
              return ChoiceChip(
                avatar: Icon(
                  item.icon,
                  size: 16,
                  color: selected ? Colors.white : scheme.onSurfaceVariant,
                ),
                label: Text(item.label),
                selected: selected,
                showCheckmark: false,
                selectedColor: AppColors.primaryCharcoal,
                labelStyle: TextStyle(
                  fontWeight: FontWeight.w700,
                  fontSize: 12.5,
                  color: selected ? Colors.white : scheme.onSurface,
                ),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(12),
                  side: BorderSide(
                    color: selected
                        ? AppColors.primaryCharcoal
                        : scheme.outline.withValues(alpha: 0.7),
                  ),
                ),
                onSelected: (_) => setState(() => _gender = item.value),
              );
            }).toList(),
          ),
          const SizedBox(height: 14),
          InkWell(
            onTap: _pickDob,
            borderRadius: BorderRadius.circular(14),
            child: InputDecorator(
              decoration: const InputDecoration(
                labelText: 'Date of Birth',
                prefixIcon: Icon(Icons.cake_outlined, size: 20),
                suffixIcon: Icon(Icons.calendar_today_outlined, size: 18),
              ),
              child: Text(
                _dob != null ? _dob!.formattedDate : 'Select birth date',
                style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                      color: _dob != null ? scheme.onSurface : scheme.onSurfaceVariant,
                      fontWeight: _dob != null ? FontWeight.w600 : FontWeight.w400,
                    ),
              ),
            ),
          ),
          const SizedBox(height: 18),
          AppButton(
            label: 'Save Profile',
            icon: Icons.check_circle_outline_rounded,
            onPressed: _save,
          ),
          const KeyboardInsetSpacer(closedHeight: 8, openExtra: 12),
        ],
      ),
    );
  }
}
