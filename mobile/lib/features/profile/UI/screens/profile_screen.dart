import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../app/routes/app_navigator.dart';
import '../../../../app/routes/route_names.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/app_button.dart';
import '../../../../core/widgets/common_app_bar.dart';
import '../../../../core/widgets/common_scaffold.dart';
import '../../../../core/widgets/motion_widgets.dart';
import '../../../../core/widgets/show_snack_bar.dart';
import '../../../authentication/authentication.dart';
import '../../providers/theme_provider.dart';
import '../widgets/profile_widgets.dart';

class ProfileScreen extends ConsumerWidget {
  const ProfileScreen({super.key});

  Future<void> _editName(BuildContext context, WidgetRef ref, String currentName) async {
    final updatedName = await showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Theme.of(context).colorScheme.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (_) => _EditNameSheet(initialName: currentName),
    );

    if (updatedName != null && updatedName.trim().isNotEmpty) {
      final ok =
          await ref.read(authProvider.notifier).updateProfile({'fullName': updatedName.trim()});
      if (ok) ShowSnackBar.success('Profile updated');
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
  Widget build(BuildContext context, WidgetRef ref) {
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
              onEditName: () => _editName(context, ref, user?.fullName ?? ''),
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
                        icon: Icons.people_outline_rounded,
                        title: 'Saved Travelers',
                        subtitle: 'Manage frequent co-traveler profiles',
                        iconTint: AppColors.accentRed,
                        onTap: () => AppNavigator.push(context, AppRoutes.savedPassengers),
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

class _EditNameSheet extends StatefulWidget {
  const _EditNameSheet({required this.initialName});

  final String initialName;

  @override
  State<_EditNameSheet> createState() => _EditNameSheetState();
}

class _EditNameSheetState extends State<_EditNameSheet> {
  late final TextEditingController _ctrl;

  @override
  void initState() {
    super.initState();
    _ctrl = TextEditingController(text: widget.initialName);
  }

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Padding(
      padding: EdgeInsets.fromLTRB(20, 14, 20, MediaQuery.of(context).viewInsets.bottom + 24),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Center(
            child: Container(
              width: 40,
              height: 4,
              decoration: BoxDecoration(
                color: scheme.outlineVariant,
                borderRadius: BorderRadius.circular(2),
              ),
            ),
          ),
          const SizedBox(height: 16),
          Text('Edit Profile Name', style: Theme.of(context).textTheme.titleLarge),
          const SizedBox(height: 6),
          Text(
            'This name will be shown on your bus tickets and account.',
            style: Theme.of(context).textTheme.bodyMedium,
          ),
          const SizedBox(height: 16),
          TextField(
            controller: _ctrl,
            textCapitalization: TextCapitalization.words,
            decoration: const InputDecoration(
              labelText: 'Full Name',
              prefixIcon: Icon(Icons.person_outline_rounded),
            ),
          ),
          const SizedBox(height: 18),
          AppButton(
            label: 'Save Changes',
            onPressed: () => Navigator.pop(context, _ctrl.text),
          ),
        ],
      ),
    );
  }
}
