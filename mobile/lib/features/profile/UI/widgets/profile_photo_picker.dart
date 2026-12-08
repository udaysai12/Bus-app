import 'dart:typed_data';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/show_snack_bar.dart';

enum _PhotoSheetChoice { camera, gallery, remove }

class ProfilePhotoPickResult {
  const ProfilePhotoPickResult({
    this.bytes,
    this.mimeType,
    this.removed = false,
  });

  final Uint8List? bytes;
  final String? mimeType;
  final bool removed;
}

Future<ProfilePhotoPickResult?> pickProfilePhotoWithSheet(
  BuildContext context, {
  bool hasExistingPhoto = false,
}) async {
  final choice = await showModalBottomSheet<_PhotoSheetChoice>(
    context: context,
    useRootNavigator: true,
    useSafeArea: true,
    backgroundColor: Theme.of(context).colorScheme.surface,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
    ),
    builder: (ctx) {
      final scheme = Theme.of(ctx).colorScheme;
      return Padding(
        padding: const EdgeInsets.fromLTRB(20, 12, 20, 22),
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
            const SizedBox(height: 16),
            Text(
              'Profile Photo',
              style: Theme.of(ctx).textTheme.titleMedium?.copyWith(
                    fontWeight: FontWeight.w800,
                    fontSize: 17,
                  ),
            ),
            const SizedBox(height: 4),
            Text(
              'Choose camera or gallery to set your traveler avatar.',
              style: Theme.of(ctx).textTheme.bodySmall?.copyWith(
                    color: scheme.onSurfaceVariant,
                  ),
            ),
            const SizedBox(height: 16),
            _SourceTile(
              icon: Icons.camera_alt_rounded,
              accent: AppColors.accentRed,
              title: 'Take Photo',
              subtitle: 'Open device camera',
              onTap: () => Navigator.pop(ctx, _PhotoSheetChoice.camera),
            ),
            const SizedBox(height: 10),
            _SourceTile(
              icon: Icons.photo_library_outlined,
              accent: AppColors.primaryCharcoal,
              title: 'Choose from Gallery',
              subtitle: 'Select image from media library',
              onTap: () => Navigator.pop(ctx, _PhotoSheetChoice.gallery),
            ),
            if (hasExistingPhoto) ...[
              const SizedBox(height: 10),
              _SourceTile(
                icon: Icons.delete_outline_rounded,
                accent: AppColors.error,
                title: 'Remove Current Photo',
                subtitle: 'Switch back to initials avatar',
                onTap: () => Navigator.pop(ctx, _PhotoSheetChoice.remove),
              ),
            ],
          ],
        ),
      );
    },
  );

  if (choice == null) return null;
  if (choice == _PhotoSheetChoice.remove) {
    return const ProfilePhotoPickResult(removed: true);
  }

  final source =
      choice == _PhotoSheetChoice.camera ? ImageSource.camera : ImageSource.gallery;

  try {
    final picker = ImagePicker();
    final picked = await picker.pickImage(
      source: source,
      imageQuality: 80,
      maxWidth: 900,
      maxHeight: 900,
      preferredCameraDevice: CameraDevice.front,
    );
    if (picked == null) return null;

    final bytes = await picked.readAsBytes();
    if (bytes.isEmpty) {
      ShowSnackBar.error('Could not read the selected image');
      return null;
    }

    final lower = picked.name.toLowerCase();
    final mimeType = lower.endsWith('.png')
        ? 'image/png'
        : lower.endsWith('.webp')
            ? 'image/webp'
            : 'image/jpeg';
    return ProfilePhotoPickResult(bytes: bytes, mimeType: mimeType);
  } on PlatformException catch (e) {
    ShowSnackBar.error(
      e.message?.isNotEmpty == true
          ? e.message!
          : 'Camera or media library permission denied',
    );
    return null;
  } catch (_) {
    ShowSnackBar.error('Unable to access camera or gallery');
    return null;
  }
}

class _SourceTile extends StatelessWidget {
  const _SourceTile({
    required this.icon,
    required this.accent,
    required this.title,
    required this.subtitle,
    required this.onTap,
  });

  final IconData icon;
  final Color accent;
  final String title;
  final String subtitle;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Material(
      color: scheme.onSurface.withValues(alpha: 0.04),
      borderRadius: BorderRadius.circular(16),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
          child: Row(
            children: [
              Container(
                width: 42,
                height: 42,
                decoration: BoxDecoration(
                  color: accent.withValues(alpha: 0.14),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Icon(icon, color: accent, size: 21),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: TextStyle(
                        fontSize: 14.5,
                        fontWeight: FontWeight.w700,
                        color: scheme.onSurface,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      subtitle,
                      style: TextStyle(
                        fontSize: 12,
                        color: scheme.onSurfaceVariant,
                      ),
                    ),
                  ],
                ),
              ),
              Icon(Icons.chevron_right_rounded, color: scheme.onSurfaceVariant),
            ],
          ),
        ),
      ),
    );
  }
}
