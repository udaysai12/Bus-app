import 'dart:typed_data';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../app/routes/app_navigator.dart';
import '../../../../app/routes/route_names.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/network/api_endpoints.dart';
import '../../../../core/network/dio_client.dart';
import '../../../../core/services/app_localizations.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/app_button.dart';
import '../../../../core/widgets/common_app_bar.dart';
import '../../../../core/widgets/common_scaffold.dart';
import '../../../../core/widgets/motion_widgets.dart';
import '../../../../core/widgets/show_snack_bar.dart';
import '../../../authentication/authentication.dart';
import '../../providers/theme_provider.dart';
import '../widgets/edit_profile_sheet.dart';
import '../widgets/profile_photo_picker.dart';
import '../widgets/profile_widgets.dart';

class ProfileScreen extends ConsumerStatefulWidget {
  const ProfileScreen({super.key});

  @override
  ConsumerState<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends ConsumerState<ProfileScreen> {
  bool _uploadingPhoto = false;

  Future<bool> _uploadPhotoBytes(Uint8List bytes, String mimeType) async {
    if (mounted) setState(() => _uploadingPhoto = true);
    final ok = await ref.read(authProvider.notifier).uploadAvatar(bytes, mimeType: mimeType);
    if (mounted) setState(() => _uploadingPhoto = false);
    if (!ok) {
      final err = ref.read(authProvider).errorMessage;
      ShowSnackBar.error((err != null && err.isNotEmpty) ? err : 'Failed to upload photo');
    }
    return ok;
  }

  Future<bool> _removePhotoBytes() async {
    if (mounted) setState(() => _uploadingPhoto = true);
    final ok = await ref.read(authProvider.notifier).removeAvatar();
    if (mounted) setState(() => _uploadingPhoto = false);
    if (!ok) {
      final err = ref.read(authProvider).errorMessage;
      ShowSnackBar.error((err != null && err.isNotEmpty) ? err : 'Failed to remove photo');
    }
    return ok;
  }

  Future<void> _changePhotoDirectly(UserModel? user) async {
    if (_uploadingPhoto) return;
    final hasPhoto = (user?.avatarUrl?.isNotEmpty ?? false);
    final picked = await pickProfilePhotoWithSheet(
      context,
      hasExistingPhoto: hasPhoto,
    );
    if (picked == null || !mounted) return;
    if (picked.removed) {
      final ok = await _removePhotoBytes();
      if (ok) ShowSnackBar.info('Profile photo removed');
      return;
    }
    final bytes = picked.bytes;
    final mimeType = picked.mimeType;
    if (bytes == null || mimeType == null) return;
    final ok = await _uploadPhotoBytes(bytes, mimeType);
    if (ok) ShowSnackBar.success('Profile photo updated');
  }

  Future<void> _editProfile(UserModel? user) async {
    if (user == null) return;
    final payload = await showEditProfileSheet(
      context,
      user: user,
      onUploadPhoto: _uploadPhotoBytes,
      onRemovePhoto: _removePhotoBytes,
    );
    if (payload == null || payload.isEmpty) return;

    final ok = await ref.read(authProvider.notifier).updateProfile(payload);
    if (ok) {
      ShowSnackBar.success('Profile updated');
    } else {
      final err = ref.read(authProvider).errorMessage;
      ShowSnackBar.error((err != null && err.isNotEmpty) ? err : 'Failed to update profile');
    }
  }

  Future<void> _openLoyaltyDialog() async {
    try {
      final res = await sl<DioClient>().get(ApiEndpoints.userLoyalty);
      final data = res['data'] as Map<String, dynamic>? ?? const {};
      final points = (data['loyaltyPoints'] as num?)?.toInt() ?? 0;
      final code = data['referralCode']?.toString() ?? '';
      final canApply = data['canApplyReferral'] == true;
      final refCtrl = TextEditingController();
      if (!mounted) return;
      await showDialog<void>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: const Text('LSD Loyalty & Referrals'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                '$points Loyalty Points',
                style: const TextStyle(
                  fontSize: 20,
                  fontWeight: FontWeight.w800,
                  color: AppColors.accentRed,
                ),
              ),
              const SizedBox(height: 8),
              if (code.isNotEmpty)
                Row(
                  children: [
                    Expanded(child: Text('Your Referral Code: $code')),
                    IconButton(
                      onPressed: () {
                        Clipboard.setData(ClipboardData(text: code));
                        ShowSnackBar.success('Copied $code');
                      },
                      icon: const Icon(Icons.copy_rounded, size: 18),
                    ),
                  ],
                ),
              if (canApply) ...[
                const SizedBox(height: 8),
                TextField(
                  controller: refCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Have a friend\'s referral code?',
                  ),
                ),
              ],
            ],
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Close')),
            if (canApply)
              FilledButton(
                onPressed: () async {
                  if (refCtrl.text.trim().isEmpty) return;
                  Navigator.pop(ctx);
                  try {
                    await sl<DioClient>().post(
                      ApiEndpoints.applyReferral,
                      data: {'referralCode': refCtrl.text.trim()},
                    );
                    ShowSnackBar.success('Referral bonus points credited!');
                  } catch (e) {
                    ShowSnackBar.error(e.toString());
                  }
                },
                child: const Text('Apply Code'),
              ),
          ],
        ),
      );
    } catch (e) {
      ShowSnackBar.error(e.toString());
    }
  }

  Future<void> _selectLanguage(BuildContext context, UserModel? user) async {
    final current = ref.read(languageProvider);
    final chosen = await showDialog<String>(
      context: context,
      builder: (ctx) => SimpleDialog(
        title: Text(ref.read(stringsProvider).tr('language')),
        children: AppStrings.supportedLanguages.map((lang) {
          final code = lang['code']!;
          final selected = code == current;
          return SimpleDialogOption(
            onPressed: () => Navigator.pop(ctx, code),
            child: Row(
              children: [
                Icon(
                  selected ? Icons.radio_button_checked : Icons.radio_button_off,
                  color: selected ? AppColors.accentRed : AppColors.secondaryText,
                  size: 20,
                ),
                const SizedBox(width: 12),
                Text(
                  '${lang['native']} (${lang['name']})',
                  style: TextStyle(
                    fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                  ),
                ),
              ],
            ),
          );
        }).toList(),
      ),
    );
    if (chosen == null || chosen == current) return;
    await ref.read(languageProvider.notifier).setLanguage(chosen);
    if (user != null) {
      await ref.read(authProvider.notifier).updateProfile({'preferredLanguage': chosen});
    }
    if (mounted) {
      ShowSnackBar.success('Language updated');
    }
  }

  Future<void> _confirmDeleteAccount(BuildContext context, WidgetRef ref) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Delete Account?'),
        content: const Text(
          'Your saved travelers and profile preferences will be removed. This action cannot be undone.',
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.error,
              foregroundColor: Colors.white,
            ),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Delete'),
          ),
        ],
      ),
    );
    if (confirmed == true) {
      final ok = await ref.read(authProvider.notifier).deleteAccount();
      if (ok && context.mounted) {
        ShowSnackBar.info('Account deleted');
        AppNavigator.resetRoot(context, AppRoutes.login);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = ref.watch(authProvider);
    final themeMode = ref.watch(themeModeProvider);
    final user = auth.user;
    final neutralTint = Theme.of(context).colorScheme.onSurface;

    final shortcuts = <ProfileQuickShortcutItem>[
      if (user != null)
        ProfileQuickShortcutItem(
          icon: Icons.people_outline_rounded,
          label: 'Travelers',
          accent: AppColors.accentRed,
          onTap: () => AppNavigator.push(context, AppRoutes.savedPassengers),
        ),
      ProfileQuickShortcutItem(
        icon: Icons.notifications_none_rounded,
        label: 'Alerts',
        accent: neutralTint,
        onTap: () => AppNavigator.push(context, AppRoutes.notifications),
      ),
      ProfileQuickShortcutItem(
        icon: Icons.support_agent_rounded,
        label: 'Support',
        accent: AppColors.success,
        onTap: () => AppNavigator.push(context, AppRoutes.support),
      ),
    ];

    return CommonScaffold(
      enableGlobalPopScope: false,
      appBar: const CommonAppBar(title: 'Account & Profile', automaticallyImplyLeading: false),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 28),
        children: [
          AnimatedStaggerItem(
            index: 0,
            child: ProfileHeaderCard(
              user: user,
              onEditName: () => _editProfile(user),
              onChangePhoto: () => _changePhotoDirectly(user),
              isUploadingPhoto: _uploadingPhoto,
              onSignIn: () => AppNavigator.push(context, AppRoutes.login),
            ),
          ),
          const SizedBox(height: 16),
          AnimatedStaggerItem(
            index: 1,
            child: ProfileQuickShortcuts(items: shortcuts),
          ),
          const SizedBox(height: 22),
          AnimatedStaggerItem(
            index: 2,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const ProfileSectionLabel('Preferences'),
                ProfileMenuGroup(
                  children: [
                    ProfileMenuTile(
                      icon: Icons.dark_mode_outlined,
                      title: 'Dark Theme',
                      subtitle: 'Switch between light and dark surfaces',
                      iconTint: neutralTint,
                      trailing: Switch.adaptive(
                        value: themeMode == ThemeMode.dark,
                        onChanged: (v) => ref.read(themeModeProvider.notifier).toggle(v),
                      ),
                      onTap: () =>
                          ref.read(themeModeProvider.notifier).toggle(themeMode != ThemeMode.dark),
                    ),
                    ProfileMenuTile(
                      icon: Icons.translate_rounded,
                      title: ref.watch(stringsProvider).tr('language'),
                      subtitle: ref.watch(stringsProvider).tr('language_sub'),
                      iconTint: neutralTint,
                      onTap: () => _selectLanguage(context, user),
                    ),
                    ProfileMenuTile(
                      icon: Icons.notifications_none_rounded,
                      title: 'Notifications',
                      subtitle: 'Seat holds, boarding updates & promos',
                      iconTint: AppColors.accentRed,
                      onTap: () => AppNavigator.push(context, AppRoutes.notifications),
                    ),
                  ],
                ),
              ],
            ),
          ),
          if (user != null) ...[
            const SizedBox(height: 18),
            AnimatedStaggerItem(
              index: 3,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const ProfileSectionLabel('Travel & Account'),
                  ProfileMenuGroup(
                    children: [
                      ProfileMenuTile(
                        icon: Icons.manage_accounts_outlined,
                        title: 'Edit Profile',
                        subtitle: 'Name, gender, DOB & profile photo',
                        iconTint: neutralTint,
                        onTap: () => _editProfile(user),
                      ),
                      ProfileMenuTile(
                        icon: Icons.people_outline_rounded,
                        title: 'Saved Travelers',
                        subtitle: 'Manage frequent co-traveler profiles',
                        iconTint: AppColors.accentRed,
                        onTap: () => AppNavigator.push(context, AppRoutes.savedPassengers),
                      ),
                      ProfileMenuTile(
                        icon: Icons.stars_rounded,
                        title: 'Loyalty & Referrals',
                        subtitle: 'Earn points & invite friends for bonus credits',
                        iconTint: AppColors.warning,
                        onTap: _openLoyaltyDialog,
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ],
          const SizedBox(height: 18),
          AnimatedStaggerItem(
            index: 4,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const ProfileSectionLabel('Support & Legal'),
                ProfileMenuGroup(
                  children: [
                    ProfileMenuTile(
                      icon: Icons.support_agent_rounded,
                      title: 'Help, FAQs & Support',
                      subtitle: '24x7 assistance & ticket help',
                      iconTint: AppColors.success,
                      onTap: () => AppNavigator.push(context, AppRoutes.support),
                    ),
                    ProfileMenuTile(
                      icon: Icons.policy_outlined,
                      title: 'Terms & Privacy Policy',
                      subtitle: 'Service policies & passenger guidelines',
                      onTap: () => AppNavigator.push(context, AppRoutes.legal),
                    ),
                  ],
                ),
              ],
            ),
          ),
          if (user != null) ...[
            const SizedBox(height: 22),
            AnimatedStaggerItem(
              index: 5,
              child: Column(
                children: [
                  AppButton(
                    label: 'Log Out',
                    isPrimary: false,
                    icon: Icons.logout_rounded,
                    onPressed: () async {
                      await ref.read(authProvider.notifier).logout();
                      if (context.mounted) AppNavigator.resetRoot(context, AppRoutes.login);
                    },
                  ),
                  const SizedBox(height: 8),
                  TextButton.icon(
                    onPressed: () => _confirmDeleteAccount(context, ref),
                    icon: const Icon(Icons.delete_outline_rounded, size: 18, color: AppColors.error),
                    label: const Text(
                      'Delete Account',
                      style: TextStyle(color: AppColors.error, fontWeight: FontWeight.w600),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}
