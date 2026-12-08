import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/edge_blob_badge.dart';

class AnimatedAuthLogo extends StatefulWidget {
  const AnimatedAuthLogo({super.key});

  @override
  State<AnimatedAuthLogo> createState() => _AnimatedAuthLogoState();
}

class _AnimatedAuthLogoState extends State<AnimatedAuthLogo>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1200),
  )..forward();

  late final Animation<double> _opacity = CurvedAnimation(
    parent: _controller,
    curve: const Interval(0.0, 0.85, curve: Curves.easeOut),
  );

  late final Animation<Offset> _slide = Tween<Offset>(
    begin: const Offset(-0.35, 0),
    end: Offset.zero,
  ).animate(CurvedAnimation(
    parent: _controller,
    curve: Curves.easeOutQuart,
  ));

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return FadeTransition(
      opacity: _opacity,
      child: SlideTransition(
        position: _slide,
        child: const EdgeBlobBadge(
          label: 'LSD TRAVELS',
          side: EdgeBlobSide.left,
          color: AppColors.primaryCharcoal,
          textColor: Colors.white,
          letterSpacing: 1.4,
        ),
      ),
    );
  }
}

class AuthBackButton extends StatelessWidget {
  const AuthBackButton({super.key, this.onPressed});

  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final bg = isDark ? AppColors.darkCard : AppColors.background;
    final fg = isDark ? Colors.white : AppColors.primaryCharcoal;
    final border = isDark ? AppColors.darkBorder : AppColors.border;

    return Container(
      width: 42,
      height: 42,
      decoration: BoxDecoration(
        color: bg,
        shape: BoxShape.circle,
        border: Border.all(color: border),
      ),
      child: IconButton(
        tooltip: 'Back',
        padding: EdgeInsets.zero,
        onPressed: onPressed ?? () => Navigator.maybeOf(context)?.maybePop(),
        icon: Icon(Icons.arrow_back_rounded, color: fg, size: 20),
      ),
    );
  }
}

class CountryCodePrefix extends StatelessWidget {
  const CountryCodePrefix({super.key, this.onTap});

  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return Center(
      widthFactor: 1,
      child: Padding(
        padding: const EdgeInsets.only(left: 14, right: 8),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(14),
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
            decoration: BoxDecoration(
              color: AppColors.primaryCharcoal,
              borderRadius: BorderRadius.circular(14),
            ),
            child: const Text(
              '+91',
              style: TextStyle(
                color: Colors.white,
                fontWeight: FontWeight.w700,
                fontSize: 12.5,
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class AuthPillField extends StatelessWidget {
  const AuthPillField({
    super.key,
    required this.label,
    required this.controller,
    required this.hintText,
    this.helperText,
    this.obscureText = false,
    this.keyboardType,
    this.prefixWidget,
    this.suffixIcon,
    this.onChanged,
    this.validator,
  });

  final String label;
  final TextEditingController controller;
  final String hintText;
  final String? helperText;
  final bool obscureText;
  final TextInputType? keyboardType;
  final Widget? prefixWidget;
  final Widget? suffixIcon;
  final ValueChanged<String>? onChanged;
  final String? Function(String?)? validator;

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final fillColor = isDark ? AppColors.darkCard : AppColors.background;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: Theme.of(context).textTheme.labelLarge?.copyWith(
                fontSize: 13.5,
                fontWeight: FontWeight.w600,
              ),
        ),
        const SizedBox(height: 8),
        TextFormField(
          controller: controller,
          obscureText: obscureText,
          keyboardType: keyboardType,
          onChanged: onChanged,
          validator: validator,
          decoration: InputDecoration(
            hintText: hintText,
            helperText: helperText,
            helperMaxLines: 2,
            helperStyle: const TextStyle(color: AppColors.secondaryText, fontSize: 12),
            hintStyle: const TextStyle(color: AppColors.secondaryText, fontSize: 14),
            filled: true,
            fillColor: fillColor,
            prefixIcon: prefixWidget,
            prefixIconConstraints: const BoxConstraints(minWidth: 0, minHeight: 0),
            suffixIcon: suffixIcon,
            contentPadding: const EdgeInsets.symmetric(horizontal: 20, vertical: 17),
            border: OutlineInputBorder(
              borderRadius: BorderRadius.circular(28),
              borderSide: BorderSide.none,
            ),
            enabledBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(28),
              borderSide: BorderSide.none,
            ),
            focusedBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(28),
              borderSide: BorderSide(
                color: Theme.of(context).colorScheme.primary,
                width: 1.4,
              ),
            ),
            errorBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(28),
              borderSide: const BorderSide(color: AppColors.error),
            ),
            focusedErrorBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(28),
              borderSide: const BorderSide(color: AppColors.error, width: 1.4),
            ),
          ),
        ),
      ],
    );
  }
}

class AuthModeToggle extends StatelessWidget {
  const AuthModeToggle({
    super.key,
    required this.useOtp,
    required this.onChanged,
  });

  final bool useOtp;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final trackColor = isDark ? AppColors.darkCard : AppColors.background;

    return Container(
      width: 220,
      height: 40,
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(
        color: trackColor,
        borderRadius: BorderRadius.circular(24),
      ),
      child: Stack(
        children: [
          AnimatedAlign(
            alignment: useOtp ? Alignment.centerRight : Alignment.centerLeft,
            duration: const Duration(milliseconds: 240),
            curve: Curves.easeOutCubic,
            child: FractionallySizedBox(
              widthFactor: 0.5,
              child: Container(
                decoration: BoxDecoration(
                  color: AppColors.primaryCharcoal,
                  borderRadius: BorderRadius.circular(20),
                ),
              ),
            ),
          ),
          Row(
            children: [
              Expanded(
                child: InkWell(
                  onTap: () => onChanged(false),
                  borderRadius: BorderRadius.circular(20),
                  child: Center(
                    child: Text(
                      'Password',
                      style: TextStyle(
                        fontWeight: FontWeight.w600,
                        fontSize: 12.5,
                        color: !useOtp ? Colors.white : AppColors.secondaryText,
                      ),
                    ),
                  ),
                ),
              ),
              Expanded(
                child: InkWell(
                  onTap: () => onChanged(true),
                  borderRadius: BorderRadius.circular(20),
                  child: Center(
                    child: Text(
                      'OTP',
                      style: TextStyle(
                        fontWeight: FontWeight.w600,
                        fontSize: 12.5,
                        color: useOtp ? Colors.white : AppColors.secondaryText,
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class AuthPillButton extends StatelessWidget {
  const AuthPillButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.isLoading = false,
  });

  final String label;
  final VoidCallback? onPressed;
  final bool isLoading;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: double.infinity,
      height: 54,
      child: ElevatedButton(
        onPressed: isLoading ? null : onPressed,
        style: ElevatedButton.styleFrom(
          backgroundColor: AppColors.accentRed,
          foregroundColor: Colors.white,
          elevation: 0,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(28)),
        ),
        child: isLoading
            ? const SizedBox(
                width: 20,
                height: 20,
                child: CircularProgressIndicator(strokeWidth: 2.2, color: Colors.white),
              )
            : Text(
                label,
                style: const TextStyle(fontSize: 15.5, fontWeight: FontWeight.w600),
              ),
      ),
    );
  }
}

class OtpDigitRow extends StatefulWidget {
  const OtpDigitRow({
    super.key,
    required this.controller,
  });

  final TextEditingController controller;

  @override
  State<OtpDigitRow> createState() => _OtpDigitRowState();
}

class _OtpDigitRowState extends State<OtpDigitRow> {
  final _ctrls = List.generate(6, (_) => TextEditingController());
  final _nodes = List.generate(6, (_) => FocusNode());

  @override
  void initState() {
    super.initState();
    _syncFromParent();
    widget.controller.addListener(_syncFromParent);
  }

  void _syncFromParent() {
    final text = widget.controller.text;
    for (int i = 0; i < 6; i++) {
      final ch = i < text.length ? text[i] : '';
      if (_ctrls[i].text != ch) {
        _ctrls[i].text = ch;
      }
    }
  }

  void _updateParent() {
    final combined = _ctrls.map((c) => c.text).join();
    if (widget.controller.text != combined) {
      widget.controller.text = combined;
    }
  }

  @override
  void dispose() {
    widget.controller.removeListener(_syncFromParent);
    for (final c in _ctrls) {
      c.dispose();
    }
    for (final n in _nodes) {
      n.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final fill = isDark ? AppColors.darkCard : AppColors.background;

    return Row(
      mainAxisAlignment: MainAxisAlignment.center,
      children: List.generate(6, (i) {
        return Expanded(
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 46),
              child: Container(
                height: 48,
                margin: const EdgeInsets.symmetric(horizontal: 3),
                child: TextField(
            controller: _ctrls[i],
            focusNode: _nodes[i],
            textAlign: TextAlign.center,
            keyboardType: TextInputType.number,
            maxLength: 1,
            inputFormatters: [FilteringTextInputFormatter.digitsOnly],
            style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
            decoration: InputDecoration(
              counterText: '',
              filled: true,
              fillColor: fill,
              contentPadding: EdgeInsets.zero,
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(24),
                borderSide: BorderSide.none,
              ),
              focusedBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(24),
                borderSide: const BorderSide(color: AppColors.accentRed, width: 1.5),
              ),
            ),
            onChanged: (val) {
              _updateParent();
              if (val.isNotEmpty && i < 5) {
                _nodes[i + 1].requestFocus();
              } else if (val.isEmpty && i > 0) {
                _nodes[i - 1].requestFocus();
              }
            },
          ),
              ),
            ),
          ),
        );
      }),
    );
  }
}
