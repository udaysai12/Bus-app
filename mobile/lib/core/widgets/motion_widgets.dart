import 'package:flutter/material.dart';

class TactileTapScale extends StatefulWidget {
  const TactileTapScale({
    super.key,
    required this.child,
    this.enabled = true,
    this.pressedScale = 0.97,
  });

  final Widget child;
  final bool enabled;
  final double pressedScale;

  @override
  State<TactileTapScale> createState() => _TactileTapScaleState();
}

class _TactileTapScaleState extends State<TactileTapScale> {
  bool _pressed = false;

  void _setPressed(bool value) {
    if (!widget.enabled || _pressed == value) return;
    setState(() => _pressed = value);
  }

  @override
  Widget build(BuildContext context) {
    return Listener(
      onPointerDown: (_) => _setPressed(true),
      onPointerUp: (_) => _setPressed(false),
      onPointerCancel: (_) => _setPressed(false),
      child: AnimatedScale(
        scale: _pressed ? widget.pressedScale : 1.0,
        duration: const Duration(milliseconds: 110),
        curve: Curves.easeOutCubic,
        child: widget.child,
      ),
    );
  }
}

class AnimatedStaggerItem extends StatelessWidget {
  const AnimatedStaggerItem({
    super.key,
    required this.index,
    required this.child,
  });

  final int index;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final capped = index.clamp(0, 6);
    final duration = Duration(milliseconds: 240 + capped * 40);

    return TweenAnimationBuilder<double>(
      tween: Tween(begin: 0.0, end: 1.0),
      duration: duration,
      curve: Curves.easeOutCubic,
      builder: (context, value, child) {
        return Opacity(
          opacity: value,
          child: Transform.translate(
            offset: Offset(0, 14 * (1 - value)),
            child: child,
          ),
        );
      },
      child: child,
    );
  }
}

class SmoothStateSwitcher extends StatelessWidget {
  const SmoothStateSwitcher({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    return AnimatedSwitcher(
      duration: const Duration(milliseconds: 260),
      switchInCurve: Curves.easeOutCubic,
      switchOutCurve: Curves.easeInCubic,
      transitionBuilder: (child, animation) {
        return FadeTransition(opacity: animation, child: child);
      },
      child: child,
    );
  }
}

class SlideFadeEntrance extends StatelessWidget {
  const SlideFadeEntrance({
    super.key,
    required this.child,
    this.offsetX = -0.14,
    this.offsetY = 0.0,
    this.duration = const Duration(milliseconds: 420),
  });

  final Widget child;
  final double offsetX;
  final double offsetY;
  final Duration duration;

  @override
  Widget build(BuildContext context) {
    return TweenAnimationBuilder<double>(
      tween: Tween(begin: 0.0, end: 1.0),
      duration: duration,
      curve: Curves.easeOutCubic,
      builder: (context, value, child) {
        return Opacity(
          opacity: value,
          child: FractionalTranslation(
            translation: Offset(offsetX * (1 - value), offsetY * (1 - value)),
            child: child,
          ),
        );
      },
      child: child,
    );
  }
}

class AnimatedKeyboardBottomBar extends StatelessWidget {
  const AnimatedKeyboardBottomBar({
    super.key,
    required this.visible,
    required this.child,
    this.duration = const Duration(milliseconds: 240),
  });

  final bool visible;
  final Widget child;
  final Duration duration;

  @override
  Widget build(BuildContext context) {
    return IgnorePointer(
      ignoring: !visible,
      child: AnimatedSlide(
        offset: visible ? Offset.zero : const Offset(0, 1.0),
        duration: duration,
        curve: Curves.easeOutCubic,
        child: AnimatedOpacity(
          opacity: visible ? 1.0 : 0.0,
          duration: Duration(milliseconds: (duration.inMilliseconds * 0.85).round()),
          curve: Curves.easeOutCubic,
          child: child,
        ),
      ),
    );
  }
}

class KeyboardInsetSpacer extends StatelessWidget {
  const KeyboardInsetSpacer({
    super.key,
    this.closedHeight = 24,
    this.openExtra = 20,
  });

  final double closedHeight;
  final double openExtra;

  @override
  Widget build(BuildContext context) {
    final inset = MediaQuery.viewInsetsOf(context).bottom;
    return SizedBox(height: inset > 0 ? inset + openExtra : closedHeight);
  }
}

class KeyboardVisibilityBuilder extends StatelessWidget {
  const KeyboardVisibilityBuilder({
    super.key,
    required this.builder,
  });

  final Widget Function(BuildContext context, bool isKeyboardOpen) builder;

  @override
  Widget build(BuildContext context) {
    final open = MediaQuery.viewInsetsOf(context).bottom > 0;
    return builder(context, open);
  }
}
