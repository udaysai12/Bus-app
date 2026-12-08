import 'package:flutter/material.dart';
import '../../../../app/routes/app_navigator.dart';
import '../../../../app/routes/route_names.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/storage/local_storage.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/adaptive_mobile_layout.dart';
import '../../../../core/widgets/edge_blob_badge.dart';
import '../../../../core/widgets/global_pop_scope.dart';
import '../widgets/onboarding_artwork.dart';

class OnboardingScreen extends StatefulWidget {
  const OnboardingScreen({super.key});

  @override
  State<OnboardingScreen> createState() => _OnboardingScreenState();
}

class _OnboardingScreenState extends State<OnboardingScreen> {
  final PageController _pageController = PageController();
  int _pageIndex = 0;

  static const _slides = [
    (
      title: 'Select Date & Time',
      subtitle:
          'Choose your travel date, compare departure timings, and pick your ideal overnight or express luxury coach.',
      type: OnboardingSlideType.dateAndTime,
    ),
    (
      title: 'Choose Destination',
      subtitle:
          'Discover popular Indian intercity corridors with verified boarding lounges and real-time route stops.',
      type: OnboardingSlideType.destination,
    ),
    (
      title: 'Book Your Bus Ticket',
      subtitle:
          'Reserve your preferred lower or upper berth in real time and download your instant PNR e-ticket.',
      type: OnboardingSlideType.bookBus,
    ),
  ];

  Future<void> _finishToLogin() async {
    await sl<LocalStorageService>().setOnboardingDone();
    if (!mounted) return;
    AppNavigator.resetRoot(context, AppRoutes.login);
  }

  Future<void> _openRegister() async {
    await sl<LocalStorageService>().setOnboardingDone();
    if (!mounted) return;
    AppNavigator.push(context, AppRoutes.register);
  }

  void _nextSlide() {
    _pageController.nextPage(
      duration: const Duration(milliseconds: 280),
      curve: Curves.easeOutCubic,
    );
  }

  @override
  void dispose() {
    _pageController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isLast = _pageIndex == _slides.length - 1;

    return GlobalPopScope(
      child: Scaffold(
        backgroundColor: Colors.white,
        body: AdaptiveMobileLayout(
          child: OnboardingWaveBackground(
            child: SafeArea(
              child: Column(
                children: [
                  Expanded(
                    child: PageView.builder(
                      controller: _pageController,
                      itemCount: _slides.length,
                      onPageChanged: (idx) => setState(() => _pageIndex = idx),
                      itemBuilder: (context, index) {
                        final slide = _slides[index];
                        return Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 28),
                          child: Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              const Spacer(flex: 2),
                              OnboardingArtwork(type: slide.type),
                              const SizedBox(height: 18),
                              _PillIndicators(
                                count: _slides.length,
                                activeIndex: _pageIndex,
                              ),
                              const SizedBox(height: 22),
                              Text(
                                slide.title,
                                textAlign: TextAlign.center,
                                style: Theme.of(context).textTheme.titleLarge?.copyWith(
                                      fontSize: 21,
                                      fontWeight: FontWeight.w700,
                                      color: AppColors.primaryCharcoal,
                                    ),
                              ),
                              const SizedBox(height: 12),
                              Text(
                                slide.subtitle,
                                textAlign: TextAlign.center,
                                style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                                      fontSize: 13.5,
                                      height: 1.5,
                                      color: AppColors.secondaryText,
                                    ),
                              ),
                              const Spacer(flex: 2),
                            ],
                          ),
                        );
                      },
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsets.only(left: 24, bottom: 26),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        TextButton(
                          onPressed: isLast ? _openRegister : _nextSlide,
                          child: Text(
                            isLast ? 'Create Account' : 'Next',
                            style: const TextStyle(
                              color: AppColors.secondaryGraphite,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ),
                        EdgeBlobBadge(
                          label: isLast ? 'Get Started' : 'Skip',
                          side: EdgeBlobSide.right,
                          color: AppColors.accentRed,
                          textColor: Colors.white,
                          fontSize: 15,
                          letterSpacing: 0.4,
                          onTap: _finishToLogin,
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _PillIndicators extends StatelessWidget {
  const _PillIndicators({required this.count, required this.activeIndex});

  final int count;
  final int activeIndex;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.center,
      children: List.generate(count, (idx) {
        final active = idx == activeIndex;
        return AnimatedContainer(
          duration: const Duration(milliseconds: 220),
          margin: const EdgeInsets.symmetric(horizontal: 4),
          width: active ? 22 : 16,
          height: 5,
          decoration: BoxDecoration(
            color: active ? AppColors.accentRed : AppColors.lightSilver,
            borderRadius: BorderRadius.circular(4),
          ),
        );
      }),
    );
  }
}
