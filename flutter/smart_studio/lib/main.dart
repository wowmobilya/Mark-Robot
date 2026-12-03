import 'dart:async';

import 'package:animations/animations.dart';
import 'package:material_ui/material_ui.dart';
import 'package:responsive_framework/responsive_framework.dart';

import 'screens/ar_viewer_screen.dart';
import 'screens/furniture_scanner_screen.dart';
import 'screens/home_screen.dart';
import 'services/host_session.dart';
import 'services/smart_server_service.dart';
import 'services/studio_auth.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const MarkSmartStudio());
}

class MarkSmartStudio extends StatefulWidget {
  const MarkSmartStudio({super.key});

  @override
  State<MarkSmartStudio> createState() => _MarkSmartStudioState();
}

class _MarkSmartStudioState extends State<MarkSmartStudio>
    with WidgetsBindingObserver {
  final _mode = ValueNotifier(ThemeMode.system);
  final _reduced = ValueNotifier(false);
  final _auth = StudioAuth(studioKey);
  final _navigatorKey = GlobalKey<NavigatorState>();
  StudioAccess? _session;
  SmartServerService? _service;
  bool _busy = false;
  String? _message;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      warmFurniturePreview();
      if (isHostedStudio) unawaited(_connect());
    });
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) unawaited(_service?.refresh());
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    unawaited(_service?.dispose());
    _auth.dispose();
    _mode.dispose();
    _reduced.dispose();
    super.dispose();
  }

  Future<void> _connect({
    String? user,
    String? password,
    String? company,
  }) async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _message = null;
    });
    try {
      final session = isHostedStudio
          ? await requestHostedAccess()
          : await _auth.signIn(
              username: user!,
              password: password!,
              workspaceId: company,
            );
      if (session == null) throw const StudioAuthException(403);
      if (!mounted) return;
      final previous = _service;
      setState(() {
        _session = session;
        _service = SmartServerService(
          session: session,
          accessToken: () async {
            try {
              if (!isHostedStudio) return await _auth.token();
              final next = await requestHostedAccess();
              if (next?.scope != session.scope) {
                if (mounted && identical(_session, session)) _clearSession();
                return null;
              }
              return next?.token;
            } on StudioAuthException catch (error) {
              if (error.isUnauthorized &&
                  mounted &&
                  identical(_session, session)) {
                _clearSession();
              }
              rethrow;
            }
          },
        );
      });
      unawaited(previous?.dispose());
    } catch (_) {
      if (mounted) {
        setState(
          () => _message = isHostedStudio
              ? 'افتح الاستوديو من حساب مارك لديه صلاحية التصميم.'
              : 'تعذّر تسجيل الدخول. تحقق من بيانات حساب مارك والاتصال.',
        );
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  void _clearSession() {
    final previous = _service;
    setState(() {
      _service = null;
      _session = null;
    });
    unawaited(previous?.dispose());
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted && _session == null) {
        _navigatorKey.currentState?.popUntil((route) => route.isFirst);
      }
    });
  }

  Future<void> _signOut() async {
    _clearSession();
    try {
      await _auth.signOut();
    } catch (_) {
      if (mounted) {
        setState(
          () =>
              _message = 'أُغلقت الجلسة هنا. تعذّر تأكيد الإغلاق على السيرفر.',
        );
      }
    }
  }

  ThemeData _theme(Brightness brightness) {
    final dark = brightness == Brightness.dark;
    final base = ColorScheme.fromSeed(
      seedColor: const Color(0xff3f7c94),
      brightness: brightness,
    );
    final colors = base.copyWith(
      primary: dark ? const Color(0xffa5cddd) : const Color(0xff3f7c94),
      onPrimary: dark ? const Color(0xff111923) : Colors.white,
      surface: dark ? const Color(0xff1a2533) : Colors.white,
      surfaceContainerLow: dark
          ? const Color(0xff202e3e)
          : const Color(0xfff5f6f8),
      onSurface: dark ? const Color(0xffe7edf5) : const Color(0xff243247),
      outlineVariant: dark ? const Color(0xff324255) : const Color(0xffdfe5ed),
    );
    return ThemeData(
      colorScheme: colors,
      scaffoldBackgroundColor: colors.surfaceContainerLow,
    );
  }

  Future<void> _pushStudioPage(BuildContext context, Widget child) async {
    final reduced = _reduced.value || MediaQuery.disableAnimationsOf(context);
    await Navigator.of(context).push<void>(
      PageRouteBuilder<void>(
        pageBuilder: (_, _, _) => child,
        transitionDuration: reduced
            ? Duration.zero
            : const Duration(milliseconds: 220),
        reverseTransitionDuration: reduced
            ? Duration.zero
            : const Duration(milliseconds: 220),
        transitionsBuilder: (_, animation, secondary, child) {
          if (reduced) return child;
          return FadeThroughTransition(
            animation: animation.drive(CurveTween(curve: Curves.easeOutQuart)),
            secondaryAnimation: secondary,
            child: child,
          );
        },
      ),
    );
  }

  Future<void> _viewer(BuildContext context, [Uri? model]) =>
      _pushStudioPage(context, ArViewerScreen(modelUri: model));

  void _openScanner(BuildContext context, SmartServerService service) {
    unawaited(
      _pushStudioPage(
        context,
        FurnitureScannerScreen(
          scanner: service.furnitureScanner,
          onPreview: _viewer,
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder(
      valueListenable: _mode,
      builder: (context, mode, _) => MaterialApp(
        title: 'استوديو مارك',
        navigatorKey: _navigatorKey,
        debugShowCheckedModeBanner: false,
        themeMode: mode,
        theme: _theme(Brightness.light),
        darkTheme: _theme(Brightness.dark),
        builder: (context, child) => ResponsiveBreakpoints.builder(
          breakpoints: const [
            Breakpoint(start: 0, end: 599, name: MOBILE),
            Breakpoint(start: 600, end: 1023, name: TABLET),
            Breakpoint(start: 1024, end: double.infinity, name: DESKTOP),
          ],
          child: Directionality(
            textDirection: TextDirection.rtl,
            child: child!,
          ),
        ),
        home: Builder(
          builder: (context) => _service != null
              ? SmartStudioScreen(
                  key: ValueKey(_session!.scope),
                  service: _service!,
                  reducedMotion: _reduced,
                  themeMode: _mode,
                  onOpenViewer: () => _viewer(context),
                  onOpenScanner: () => _openScanner(context, _service!),
                  onSignOut: isHostedStudio ? null : _signOut,
                )
              : _SignIn(
                  available: studioKey.isNotEmpty,
                  embedded: isHostedStudio,
                  busy: _busy,
                  message: _message,
                  onPreview: () => _viewer(context),
                  onConnect: _connect,
                ),
        ),
      ),
    );
  }
}

class _SignIn extends StatefulWidget {
  const _SignIn({
    required this.available,
    required this.embedded,
    required this.busy,
    required this.message,
    required this.onPreview,
    required this.onConnect,
  });
  final bool available, embedded, busy;
  final String? message;
  final VoidCallback onPreview;
  final Future<void> Function({String? user, String? password, String? company})
  onConnect;

  @override
  State<_SignIn> createState() => _SignInState();
}

class _SignInState extends State<_SignIn> {
  final _form = GlobalKey<FormState>();
  final _user = TextEditingController();
  final _pass = TextEditingController();
  final _company = TextEditingController();

  @override
  void dispose() {
    _user.dispose();
    _pass.dispose();
    _company.dispose();
    super.dispose();
  }

  Future<void> _connect() async {
    if (widget.embedded) {
      await widget.onConnect();
      return;
    }
    if (!_form.currentState!.validate()) return;
    final password = _pass.text;
    _pass.clear();
    await widget.onConnect(
      user: _user.text.trim(),
      password: password,
      company: _company.text.trim(),
    );
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    body: SafeArea(
      child: Center(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(20),
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 480),
            child: Form(
              key: _form,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(
                    'استوديو مارك',
                    style: Theme.of(context).textTheme.headlineLarge,
                  ),
                  const SizedBox(height: 8),
                  const Text(
                    'عاين نموذج الأثاث، أو افتح المهام الذكية بحساب مارك.',
                  ),
                  const SizedBox(height: 16),
                  if (!widget.embedded && widget.available) ...[
                    TextFormField(
                      controller: _user,
                      decoration: const InputDecoration(
                        labelText: 'اسم المستخدم',
                      ),
                      validator: (value) =>
                          value == null || value.trim().isEmpty
                          ? 'أدخل اسم المستخدم'
                          : null,
                    ),
                    TextFormField(
                      controller: _pass,
                      obscureText: true,
                      decoration: const InputDecoration(
                        labelText: 'كلمة المرور',
                      ),
                      validator: (value) => value == null || value.isEmpty
                          ? 'أدخل كلمة المرور'
                          : null,
                    ),
                    TextFormField(
                      controller: _company,
                      decoration: const InputDecoration(
                        labelText: 'معرّف الشركة (إن لزم)',
                      ),
                    ),
                    const SizedBox(height: 14),
                  ],
                  if (widget.message case final message?) Text(message),
                  if (!widget.embedded && !widget.available)
                    const Text(
                      'المعاينة متاحة. ربط المهام يحتاج إعداد مفتاح Supabase العام.',
                    ),
                  if (widget.embedded || widget.available)
                    FilledButton(
                      onPressed: widget.busy ? null : _connect,
                      child: Text(
                        widget.busy
                            ? 'جارٍ الاتصال…'
                            : widget.embedded
                            ? 'اتصل بحساب مارك'
                            : 'تسجيل الدخول',
                      ),
                    ),
                  OutlinedButton.icon(
                    onPressed: widget.onPreview,
                    icon: const Icon(Icons.view_in_ar_rounded),
                    label: const Text('معاينة الدرسوار'),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    ),
  );
}
