import 'package:flutter/material.dart';
import 'adaptive_mobile_layout.dart';
import 'global_pop_scope.dart';

class CommonScaffold extends StatelessWidget {
  const CommonScaffold({
    super.key,
    this.appBar,
    required this.body,
    this.bottomNavigationBar,
    this.floatingActionButton,
    this.backgroundColor,
    this.enableGlobalPopScope = true,
    this.resizeToAvoidBottomInset = true,
  });

  final PreferredSizeWidget? appBar;
  final Widget body;
  final Widget? bottomNavigationBar;
  final Widget? floatingActionButton;
  final Color? backgroundColor;
  final bool enableGlobalPopScope;
  final bool resizeToAvoidBottomInset;

  @override
  Widget build(BuildContext context) {
    final scaffold = Scaffold(
      backgroundColor: backgroundColor,
      resizeToAvoidBottomInset: resizeToAvoidBottomInset,
      appBar: appBar,
      body: AdaptiveMobileLayout(child: body),
      bottomNavigationBar: bottomNavigationBar,
      floatingActionButton: floatingActionButton,
    );

    if (!enableGlobalPopScope) return scaffold;
    return GlobalPopScope(child: scaffold);
  }
}
