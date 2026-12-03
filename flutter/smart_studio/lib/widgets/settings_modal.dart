import 'dart:ui';

import 'package:material_ui/material_ui.dart';

Future<void> showStudioSettings(
  BuildContext context, {
  required ValueNotifier<bool> reducedMotion,
  required ValueNotifier<ThemeMode> themeMode,
}) {
  final reduce = reducedMotion.value || MediaQuery.disableAnimationsOf(context);
  final duration = reduce ? Duration.zero : const Duration(milliseconds: 220);
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    constraints: const BoxConstraints(maxWidth: 520),
    sheetAnimationStyle: AnimationStyle(
      duration: duration,
      reverseDuration: duration,
    ),
    builder: (context) => TweenAnimationBuilder<double>(
      tween: Tween<double>(begin: reduce ? 1 : .94, end: 1),
      duration: duration,
      curve: Curves.easeOutQuart,
      builder: (context, scale, child) => Transform.scale(
        scale: scale,
        alignment: Alignment.bottomCenter,
        child: child,
      ),
      child: _SettingsContent(
        reducedMotion: reducedMotion,
        themeMode: themeMode,
      ),
    ),
  );
}

class _SettingsContent extends StatelessWidget {
  const _SettingsContent({
    required this.reducedMotion,
    required this.themeMode,
  });

  final ValueNotifier<bool> reducedMotion;
  final ValueNotifier<ThemeMode> themeMode;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colors = theme.colorScheme;
    return ClipRRect(
      borderRadius: BorderRadius.circular(24),
      child: BackdropFilter(
        filter: ImageFilter.blur(sigmaX: 16, sigmaY: 16),
        child: Material(
          color: colors.surface.withValues(alpha: .94),
          child: SafeArea(
            top: false,
            child: SingleChildScrollView(
              padding: const EdgeInsets.fromLTRB(16, 10, 16, 16),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Center(
                    child: Container(
                      height: 4,
                      width: 32,
                      decoration: BoxDecoration(
                        color: colors.outline,
                        borderRadius: BorderRadius.circular(8),
                      ),
                    ),
                  ),
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          'الإعدادات',
                          style: theme.textTheme.titleLarge,
                        ),
                      ),
                      IconButton(
                        tooltip: 'إغلاق الإعدادات',
                        onPressed: () => Navigator.pop(context),
                        icon: const Icon(Icons.close_rounded),
                      ),
                    ],
                  ),
                  ValueListenableBuilder<ThemeMode>(
                    valueListenable: themeMode,
                    builder: (context, mode, _) => Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 8),
                      child: DropdownButtonFormField<ThemeMode>(
                        initialValue: mode,
                        isExpanded: true,
                        decoration: const InputDecoration(labelText: 'المظهر'),
                        items: const [
                          DropdownMenuItem(
                            value: ThemeMode.system,
                            child: Text('حسب النظام'),
                          ),
                          DropdownMenuItem(
                            value: ThemeMode.light,
                            child: Text('نهاري'),
                          ),
                          DropdownMenuItem(
                            value: ThemeMode.dark,
                            child: Text('ليلي'),
                          ),
                        ],
                        onChanged: (next) {
                          if (next != null) themeMode.value = next;
                        },
                      ),
                    ),
                  ),
                  ValueListenableBuilder<bool>(
                    valueListenable: reducedMotion,
                    builder: (context, value, _) => SwitchListTile(
                      title: const Text('تقليل الحركة'),
                      value: value,
                      onChanged: (next) => reducedMotion.value = next,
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
