import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../app/routes/app_navigator.dart';
import '../../../../app/routes/route_names.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/widgets/app_button.dart';
import '../../../../core/widgets/common_app_bar.dart';
import '../../../../core/widgets/common_scaffold.dart';
import '../../../../core/widgets/motion_widgets.dart';
import '../../../../core/widgets/show_snack_bar.dart';
import '../../../authentication/authentication.dart';
import '../../../booking_summary/booking_summary.dart';
import '../../../seat_selection/seat_selection.dart';
import '../widgets/passenger_details_widgets.dart';

class PassengerDetailsScreen extends ConsumerStatefulWidget {
  const PassengerDetailsScreen({super.key});

  @override
  ConsumerState<PassengerDetailsScreen> createState() => _PassengerDetailsScreenState();
}

class _PassengerDetailsScreenState extends ConsumerState<PassengerDetailsScreen> {
  final _formKey = GlobalKey<FormState>();
  final _phoneCtrl = TextEditingController();
  final _emailCtrl = TextEditingController();
  final _phoneFocus = FocusNode();
  final _emailFocus = FocusNode();
  final _phoneKey = GlobalKey();
  final _emailKey = GlobalKey();
  late final List<TextEditingController> _nameCtrls;
  late final List<TextEditingController> _ageCtrls;
  late final List<FocusNode> _nameFocusNodes;
  late final List<FocusNode> _ageFocusNodes;
  late final List<GlobalKey> _nameKeys;
  late final List<GlobalKey> _ageKeys;
  late final List<String> _genders;
  final List<Timer> _scrollTimers = [];
  List<Map<String, dynamic>> _savedPassengers = [];

  @override
  void initState() {
    super.initState();
    final user = ref.read(authProvider).user;
    _phoneCtrl.text = user?.phone ?? '+919876543210';
    _emailCtrl.text = user?.email ?? '';

    final seats = ref.read(seatSelectionProvider.notifier).selectedSeats;
    _nameCtrls = List.generate(
      seats.length,
      (i) => TextEditingController(text: i == 0 ? (user?.fullName ?? '') : ''),
    );
    _ageCtrls = List.generate(seats.length, (_) => TextEditingController());
    _nameFocusNodes = List.generate(seats.length, (_) => FocusNode());
    _ageFocusNodes = List.generate(seats.length, (_) => FocusNode());
    _nameKeys = List.generate(seats.length, (_) => GlobalKey());
    _ageKeys = List.generate(seats.length, (_) => GlobalKey());
    _genders = List.generate(
      seats.length,
      (i) => seats[i].genderRestriction == 'FEMALE_ONLY' ? 'FEMALE' : 'MALE',
    );
    _bindFocusScroll(_phoneFocus, _phoneKey);
    _bindFocusScroll(_emailFocus, _emailKey);
    for (var i = 0; i < seats.length; i++) {
      _bindFocusScroll(_nameFocusNodes[i], _nameKeys[i]);
      _bindFocusScroll(_ageFocusNodes[i], _ageKeys[i]);
    }
    _loadSaved();
  }

  void _bindFocusScroll(FocusNode node, GlobalKey key) {
    node.addListener(() {
      if (!node.hasFocus) return;
      for (final t in _scrollTimers) {
        t.cancel();
      }
      _scrollTimers.clear();
      for (final delayMs in const [80, 260, 420]) {
        _scrollTimers.add(
          Timer(Duration(milliseconds: delayMs), () {
            final ctx = key.currentContext;
            if (!mounted || !node.hasFocus || ctx == null || !ctx.mounted) return;
            Scrollable.ensureVisible(
              ctx,
              alignment: 0.22,
              duration: const Duration(milliseconds: 220),
              curve: Curves.easeOutCubic,
            );
          }),
        );
      }
    });
  }

  Future<void> _loadSaved() async {
    try {
      final list = await sl<BookingRepository>().getSavedPassengers();
      if (mounted) setState(() => _savedPassengers = list);
    } catch (_) {}
  }

  void _applySaved(int index, Map<String, dynamic> saved) {
    _nameCtrls[index].text = saved['fullName']?.toString() ?? '';
    _ageCtrls[index].text = saved['age']?.toString() ?? '';
    setState(() => _genders[index] = saved['gender']?.toString() ?? 'MALE');
  }

  @override
  void dispose() {
    for (final t in _scrollTimers) {
      t.cancel();
    }
    _phoneFocus.dispose();
    _emailFocus.dispose();
    _phoneCtrl.dispose();
    _emailCtrl.dispose();
    for (final c in _nameCtrls) {
      c.dispose();
    }
    for (final c in _ageCtrls) {
      c.dispose();
    }
    for (final n in _nameFocusNodes) {
      n.dispose();
    }
    for (final n in _ageFocusNodes) {
      n.dispose();
    }
    super.dispose();
  }

  void _continue() {
    FocusScope.of(context).unfocus();
    if (!(_formKey.currentState?.validate() ?? false)) {
      ShowSnackBar.error('Please fill all passenger and contact details');
      return;
    }
    final seats = ref.read(seatSelectionProvider.notifier).selectedSeats;
    final drafts = List.generate(seats.length, (i) {
      return PassengerDraft(
        seatId: seats[i].id,
        seatNumber: seats[i].seatNumber,
        fullName: _nameCtrls[i].text.trim(),
        age: int.parse(_ageCtrls[i].text.trim()),
        gender: _genders[i],
      );
    });

    ref.read(checkoutProvider.notifier).setPassengers(
          passengers: drafts,
          contactPhone: _phoneCtrl.text.trim(),
          contactEmail: _emailCtrl.text.trim(),
        );
    AppNavigator.push(context, AppRoutes.bookingSummary);
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final seats = ref.watch(seatSelectionProvider.notifier).selectedSeats;
    final checkout = ref.watch(checkoutProvider);

    return CommonScaffold(
      resizeToAvoidBottomInset: false,
      appBar: CommonAppBar(
        title: 'Passenger Details',
        subtitle: '${seats.length} ${seats.length == 1 ? 'Traveler' : 'Travelers'}',
      ),
      body: GestureDetector(
        behavior: HitTestBehavior.translucent,
        onTap: () => FocusScope.of(context).unfocus(),
        child: Stack(
          children: [
            Form(
              key: _formKey,
              child: ListView(
                keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
                padding: const EdgeInsets.fromLTRB(16, 14, 16, 0),
                children: [
                  AnimatedStaggerItem(
                    index: 0,
                    child: PassengerJourneySummaryBanner(
                      schedule: checkout.schedule,
                      boarding: checkout.boardingPoint,
                      dropping: checkout.droppingPoint,
                      seats: seats,
                    ),
                  ),
                  const SizedBox(height: 14),
                  AnimatedStaggerItem(
                    index: 1,
                    child: PassengerContactCard(
                      phoneController: _phoneCtrl,
                      emailController: _emailCtrl,
                      phoneFocusNode: _phoneFocus,
                      phoneFieldKey: _phoneKey,
                      emailFocusNode: _emailFocus,
                      emailFieldKey: _emailKey,
                    ),
                  ),
                  const SizedBox(height: 18),
                  Padding(
                    padding: const EdgeInsets.only(left: 4, bottom: 10),
                    child: Text(
                      'TRAVELER INFORMATION',
                      style: TextStyle(
                        color: scheme.onSurfaceVariant,
                        fontSize: 11.5,
                        fontWeight: FontWeight.w700,
                        letterSpacing: 1.2,
                      ),
                    ),
                  ),
                  ...List.generate(seats.length, (index) {
                    return AnimatedStaggerItem(
                      index: index + 2,
                      child: PassengerTravelerCard(
                        index: index,
                        seat: seats[index],
                        nameController: _nameCtrls[index],
                        ageController: _ageCtrls[index],
                        nameFocusNode: _nameFocusNodes[index],
                        nameFieldKey: _nameKeys[index],
                        ageFocusNode: _ageFocusNodes[index],
                        ageFieldKey: _ageKeys[index],
                        selectedGender: _genders[index],
                        onGenderChanged: (g) => setState(() => _genders[index] = g),
                        savedPassengers: _savedPassengers,
                        onApplySaved: (p) => _applySaved(index, p),
                      ),
                    );
                  }),
                  const KeyboardInsetSpacer(closedHeight: 108, openExtra: 32),
                ],
              ),
            ),
            Align(
              alignment: Alignment.bottomCenter,
              child: KeyboardVisibilityBuilder(
                builder: (context, keyboardOpen) => AnimatedKeyboardBottomBar(
                  visible: !keyboardOpen,
                  child: Container(
                    padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
                    decoration: BoxDecoration(
                      color: scheme.surface,
                      border: Border(top: BorderSide(color: scheme.outline)),
                    ),
                    child: SafeArea(
                      top: false,
                      child: AppButton(
                        label: 'Review Booking Summary',
                        icon: Icons.arrow_forward_rounded,
                        onPressed: _continue,
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
