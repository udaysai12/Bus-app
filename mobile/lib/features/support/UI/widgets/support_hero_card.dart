import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../../../../core/config/app_constants.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/utils/screen_adapter.dart';
import '../../../../core/widgets/motion_widgets.dart';
import '../../../../core/widgets/show_snack_bar.dart';

class SupportHeroCard extends StatelessWidget {
  const SupportHeroCard({
    super.key,
    required this.onCallTap,
    required this.onEmailTap,
  });

  final VoidCallback onCallTap;
  final VoidCallback onEmailTap;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: EdgeInsets.all(context.rw(18)),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [AppColors.primaryCharcoal, Color(0xFF191C20)],
        ),
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: Colors.white.withValues(alpha: 0.08)),
        boxShadow: const [
          BoxShadow(
            color: Color(0x22000000),
            blurRadius: 18,
            offset: Offset(0, 8),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                decoration: BoxDecoration(
                  color: AppColors.accentRed,
                  borderRadius: BorderRadius.circular(20),
                ),
                child: const Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(Icons.circle, size: 7, color: Color(0xFF8CFFBA)),
                    SizedBox(width: 6),
                    Text(
                      '24x7 CONCIERGE',
                      style: TextStyle(
                        color: Colors.white,
                        fontSize: 10.5,
                        fontWeight: FontWeight.w800,
                        letterSpacing: 0.9,
                      ),
                    ),
                  ],
                ),
              ),
              const Spacer(),
              Container(
                width: 36,
                height: 36,
                decoration: BoxDecoration(
                  color: Colors.white.withValues(alpha: 0.1),
                  shape: BoxShape.circle,
                ),
                child: const Icon(
                  Icons.support_agent_rounded,
                  color: Colors.white,
                  size: 20,
                ),
              ),
            ],
          ),
          SizedBox(height: context.rh(14)),
          Text(
            'How can we help you today?',
            style: TextStyle(
              color: Colors.white,
              fontSize: context.rsp(20),
              fontWeight: FontWeight.w800,
              letterSpacing: -0.3,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            'Get instant answers on bookings, seat holds, cancellations, or connect with our live travel desk.',
            style: TextStyle(
              color: Colors.white.withValues(alpha: 0.76),
              fontSize: context.rsp(12.5),
              height: 1.4,
            ),
          ),
          SizedBox(height: context.rh(16)),
          Row(
            children: [
              Expanded(
                child: _ContactQuickTile(
                  icon: Icons.call_rounded,
                  iconColor: const Color(0xFF39D98A),
                  title: 'Call 24x7 Desk',
                  subtitle: AppConstants.supportPhone,
                  onTap: onCallTap,
                  onLongPress: () {
                    Clipboard.setData(const ClipboardData(text: AppConstants.supportPhone));
                    ShowSnackBar.info('Support number copied');
                  },
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: _ContactQuickTile(
                  icon: Icons.mail_outline_rounded,
                  iconColor: const Color(0xFFFF7A85),
                  title: 'Email Support',
                  subtitle: AppConstants.supportEmail,
                  onTap: onEmailTap,
                  onLongPress: () {
                    Clipboard.setData(const ClipboardData(text: AppConstants.supportEmail));
                    ShowSnackBar.info('Support email copied');
                  },
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _ContactQuickTile extends StatelessWidget {
  const _ContactQuickTile({
    required this.icon,
    required this.iconColor,
    required this.title,
    required this.subtitle,
    required this.onTap,
    required this.onLongPress,
  });

  final IconData icon;
  final Color iconColor;
  final String title;
  final String subtitle;
  final VoidCallback onTap;
  final VoidCallback onLongPress;

  @override
  Widget build(BuildContext context) {
    return TactileTapScale(
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: onTap,
          onLongPress: onLongPress,
          borderRadius: BorderRadius.circular(16),
          child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
          decoration: BoxDecoration(
            color: Colors.white.withValues(alpha: 0.08),
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: Colors.white.withValues(alpha: 0.12)),
          ),
          child: Row(
            children: [
              Container(
                width: 34,
                height: 34,
                decoration: BoxDecoration(
                  color: iconColor.withValues(alpha: 0.16),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Icon(icon, color: iconColor, size: 18),
              ),
              const SizedBox(width: 9),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        color: Colors.white,
                        fontWeight: FontWeight.w700,
                        fontSize: 12.5,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      subtitle,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        color: Colors.white.withValues(alpha: 0.68),
                        fontSize: 10.5,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
      ),
    );
  }
}
