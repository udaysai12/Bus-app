import 'package:flutter/material.dart';
import 'package:lottie/lottie.dart';
import '../theme/app_colors.dart';
import 'app_button.dart';
import 'coach_illustration.dart';

class BusLoadingView extends StatelessWidget {
  const BusLoadingView({
    super.key,
    this.message = 'Loading luxury coaches...',
    this.compact = false,
  });

  final String message;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: EdgeInsets.symmetric(vertical: compact ? 12 : 24, horizontal: 24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            SizedBox(
              width: compact ? 190 : 250,
              height: compact ? 135 : 185,
              child: Lottie.asset(
                'assets/animations/bus_motion.json',
                fit: BoxFit.contain,
                repeat: true,
                errorBuilder: (_, __, ___) => const CoachIllustration(height: 130),
              ),
            ),
            const SizedBox(height: 12),
            Text(
              message,
              textAlign: TextAlign.center,
              style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                    fontWeight: FontWeight.w600,
                  ),
            ),
          ],
        ),
      ),
    );
  }
}

class LoadingSkeletonList extends StatelessWidget {
  const LoadingSkeletonList({
    super.key,
    this.itemCount = 3,
    this.loadingText = 'Loading luxury coaches...',
  });

  final int itemCount;
  final String loadingText;

  @override
  Widget build(BuildContext context) {
    return BusLoadingView(message: loadingText);
  }
}

class EmptyStateView extends StatelessWidget {
  const EmptyStateView({
    super.key,
    required this.icon,
    required this.title,
    required this.subtitle,
    this.lottieAsset,
    this.actionLabel,
    this.onAction,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final String? lottieAsset;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    final fallbackIcon = Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: AppColors.primaryCharcoal.withValues(alpha: 0.08),
        shape: BoxShape.circle,
      ),
      child: Icon(icon, size: 42, color: AppColors.secondaryGraphite),
    );

    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(28),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (lottieAsset != null)
              SizedBox(
                width: 220,
                height: 180,
                child: Lottie.asset(
                  lottieAsset!,
                  fit: BoxFit.contain,
                  repeat: true,
                  errorBuilder: (_, __, ___) => fallbackIcon,
                ),
              )
            else
              fallbackIcon,
            const SizedBox(height: 14),
            Text(
              title,
              textAlign: TextAlign.center,
              style: Theme.of(context).textTheme.titleLarge,
            ),
            const SizedBox(height: 8),
            Text(
              subtitle,
              textAlign: TextAlign.center,
              style: Theme.of(context).textTheme.bodyMedium,
            ),
            if (actionLabel != null && onAction != null) ...[
              const SizedBox(height: 20),
              SizedBox(
                width: 220,
                child: AppButton(label: actionLabel!, onPressed: onAction),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class ErrorStateView extends StatelessWidget {
  const ErrorStateView({
    super.key,
    required this.message,
    required this.onRetry,
  });

  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final lower = message.toLowerCase();
    final isRateLimit = lower.contains('too many requests') || lower.contains('rate limit');
    final isNetwork = lower.contains('connection') ||
        lower.contains('timed out') ||
        lower.contains('internet');
    final isUnavailable =
        lower.contains('temporarily unavailable') || lower.contains('server error');

    final icon = isRateLimit
        ? Icons.hourglass_top_rounded
        : isNetwork
            ? Icons.wifi_off_rounded
            : isUnavailable
                ? Icons.dns_outlined
                : Icons.cloud_off_rounded;

    final title = isRateLimit
        ? 'Rate limit reached'
        : isNetwork
            ? 'Connection issue'
            : isUnavailable
                ? 'Service temporarily busy'
                : 'Something went wrong';

    return EmptyStateView(
      icon: icon,
      title: title,
      subtitle: message,
      actionLabel: isRateLimit ? 'Try Again' : 'Retry',
      onAction: onRetry,
    );
  }
}
