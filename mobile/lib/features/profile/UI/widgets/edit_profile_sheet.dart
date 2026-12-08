import 'dart:typed_data';
import 'package:flutter/material.dart';
import '../../../../core/extensions/datetime_extension.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/utils/screen_adapter.dart';
import '../../../../core/widgets/app_button.dart';
import '../../../../core/widgets/motion_widgets.dart';
import '../../../../core/widgets/show_snack_bar.dart';
import '../../../authentication/models/user_model.dart';
import 'profile_photo_picker.dart';

Future<Map<String, dynamic>?> showEditProfileSheet(
  BuildContext context, {
  required UserModel user,
  Future<bool> Function(Uint8List bytes, String mimeType)? onUploadPhoto,
  Future<bool> Function()? onRemovePhoto,
}) {
  return showModalBottomSheet<Map<String, dynamic>>(
    context: context,
    useRootNavigator: true,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Theme.of(context).colorScheme.surface,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(26)),
    ),
    builder: (_) => _EditProfileSheet(
      user: user,
      onUploadPhoto: onUploadPhoto,
      onRemovePhoto: onRemovePhoto,
    ),
  );
}

class _EditProfileSheet extends StatefulWidget {
  const _EditProfileSheet({
    required this.user,
    this.onUploadPhoto,
    this.onRemovePhoto,
  });

  final UserModel user;
  final Future<bool> Function(Uint8List bytes, String mimeType)? onUploadPhoto;
  final Future<bool> Function()? onRemovePhoto;

  @override
  State<_EditProfileSheet> createState() => _EditProfileSheetState();
}

class _EditProfileSheetState extends State<_EditProfileSheet> {
  static const List<({String value, String label, IconData icon})> _genders = [
    (value: 'MALE', label: 'Male', icon: Icons.male_rounded),
    (value: 'FEMALE', label: 'Female', icon: Icons.female_rounded),
    (value: 'OTHER', label: 'Other', icon: Icons.transgender_rounded),
  ];

  late final TextEditingController _nameCtrl;
  late final TextEditingController _emailCtrl;
  late final TextEditingController _phoneCtrl;
  String? _gender;
  DateTime? _dob;
  Uint8List? _previewBytes;
  bool _photoRemoved = false;
  bool _uploadingPhoto = false;

  bool get _hasActivePhoto =>
      _previewBytes != null || (!_photoRemoved && (widget.user.avatarUrl?.isNotEmpty ?? false));

  @override
  void initState() {
    super.initState();
    _nameCtrl = TextEditingController(text: widget.user.fullName);
    _emailCtrl = TextEditingController(
      text: (widget.user.email?.isNotEmpty ?? false) ? widget.user.email! : 'Not linked',
    );
    _phoneCtrl = TextEditingController(
      text: (widget.user.phone?.isNotEmpty ?? false) ? widget.user.phone! : 'Not linked',
    );
    _gender = widget.user.gender;
    _dob = widget.user.dateOfBirth;
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _emailCtrl.dispose();
    _phoneCtrl.dispose();
    super.dispose();
  }

  String _initials(String name) {
    final parts = name.trim().split(RegExp(r'\s+')).where((p) => p.isNotEmpty).toList();
    if (parts.isEmpty) return 'L';
    if (parts.length == 1) return parts.first[0].toUpperCase();
    return '${parts.first[0]}${parts.last[0]}'.toUpperCase();
  }

  Future<void> _removePhoto() async {
    if (_uploadingPhoto || !_hasActivePhoto) return;
    setState(() => _uploadingPhoto = true);
    var ok = true;
    if (widget.onRemovePhoto != null) {
      ok = await widget.onRemovePhoto!();
    }
    if (!mounted) return;
    setState(() {
      _uploadingPhoto = false;
      if (ok) {
        _previewBytes = null;
        _photoRemoved = true;
      }
    });
    if (ok) {
      ShowSnackBar.info('Profile photo removed');
    }
  }

  Future<void> _pickPhoto() async {
    if (_uploadingPhoto) return;
    final picked = await pickProfilePhotoWithSheet(
      context,
      hasExistingPhoto: _hasActivePhoto,
    );
    if (picked == null || !mounted) return;
    if (picked.removed) {
      await _removePhoto();
      return;
    }

    final bytes = picked.bytes;
    final mimeType = picked.mimeType;
    if (bytes == null || mimeType == null) return;

    setState(() {
      _previewBytes = bytes;
      _photoRemoved = false;
      _uploadingPhoto = true;
    });

    if (widget.onUploadPhoto != null) {
      final ok = await widget.onUploadPhoto!(bytes, mimeType);
      if (mounted) {
        setState(() => _uploadingPhoto = false);
        if (ok) {
          ShowSnackBar.success('Profile photo updated');
        } else {
          setState(() => _previewBytes = null);
        }
      }
    } else if (mounted) {
      setState(() => _uploadingPhoto = false);
    }
  }

  Future<void> _pickDob() async {
    final now = DateTime.now();
    final initial = _dob ?? DateTime(now.year - 24, now.month, now.day);
    final picked = await showDatePicker(
      context: context,
      useRootNavigator: true,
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
    if (name.length < 2) {
      ShowSnackBar.error('Full name must be at least 2 characters');
      return;
    }

    final payload = <String, dynamic>{
      'fullName': name,
      if (_gender != null && _gender!.isNotEmpty) 'gender': _gender,
      if (_dob != null)
        'dateOfBirth': DateTime.utc(_dob!.year, _dob!.month, _dob!.day).toIso8601String(),
    };

    Navigator.pop(context, payload);
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final avatarUrl = widget.user.avatarUrl ?? '';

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
                      'Update your traveler profile photo, name, gender & birth date.',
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
                GestureDetector(
                  onTap: _uploadingPhoto ? null : _pickPhoto,
                  child: Stack(
                    clipBehavior: Clip.none,
                    children: [
                      Container(
                        width: 56,
                        height: 56,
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
                            child: _uploadingPhoto
                                ? const SizedBox(
                                    width: 20,
                                    height: 20,
                                    child: CircularProgressIndicator(
                                      strokeWidth: 2,
                                      color: Colors.white,
                                    ),
                                  )
                                : _previewBytes != null
                                    ? Image.memory(
                                        _previewBytes!,
                                        fit: BoxFit.cover,
                                        width: 52,
                                        height: 52,
                                      )
                                    : (!_photoRemoved && avatarUrl.isNotEmpty)
                                        ? Image.network(
                                            avatarUrl,
                                            fit: BoxFit.cover,
                                            width: 52,
                                            height: 52,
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
                      Positioned(
                        right: -2,
                        bottom: -2,
                        child: Container(
                          width: 22,
                          height: 22,
                          decoration: BoxDecoration(
                            color: AppColors.accentRed,
                            shape: BoxShape.circle,
                            border: Border.all(color: scheme.surface, width: 2),
                          ),
                          child: const Icon(
                            Icons.camera_alt_rounded,
                            size: 11.5,
                            color: Colors.white,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Profile Photo',
                        style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                              fontWeight: FontWeight.w700,
                              fontSize: 13.5,
                            ),
                      ),
                      Text(
                        _uploadingPhoto
                            ? 'Uploading photo...'
                            : 'Tap camera or button to change photo',
                        style: Theme.of(context).textTheme.bodySmall?.copyWith(
                              color: scheme.onSurfaceVariant,
                              fontSize: 11.5,
                            ),
                      ),
                    ],
                  ),
                ),
                TextButton.icon(
                  onPressed: _uploadingPhoto ? null : _pickPhoto,
                  icon: const Icon(Icons.camera_alt_outlined, size: 17),
                  label: const Text('Change'),
                ),
                if (_hasActivePhoto)
                  IconButton(
                    tooltip: 'Remove photo',
                    onPressed: _uploadingPhoto ? null : _removePhoto,
                    icon: const Icon(
                      Icons.delete_outline_rounded,
                      size: 20,
                      color: AppColors.error,
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(height: 14),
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
            readOnly: true,
            enabled: false,
            decoration: InputDecoration(
              labelText: 'Email Address (Locked)',
              prefixIcon: const Icon(Icons.mail_outline_rounded, size: 20),
              suffixIcon: Icon(
                Icons.lock_outline_rounded,
                size: 18,
                color: scheme.onSurfaceVariant,
              ),
              helperText: 'Registered email cannot be modified',
            ),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _phoneCtrl,
            readOnly: true,
            enabled: false,
            decoration: InputDecoration(
              labelText: 'Mobile Number (Locked)',
              prefixIcon: const Icon(Icons.phone_outlined, size: 20),
              suffixIcon: Icon(
                Icons.lock_outline_rounded,
                size: 18,
                color: scheme.onSurfaceVariant,
              ),
              helperText: 'Registered mobile number cannot be modified',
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
            isLoading: _uploadingPhoto,
            onPressed: _save,
          ),
          const KeyboardInsetSpacer(closedHeight: 8, openExtra: 12),
        ],
      ),
    );
  }
}
