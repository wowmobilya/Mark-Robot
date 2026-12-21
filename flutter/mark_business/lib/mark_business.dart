import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:math' as math;

import 'package:file_picker/file_picker.dart';
import 'package:flutter/services.dart';
import 'package:flutter_inappwebview/flutter_inappwebview.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

part 'src/experience.dart';
part 'src/startup_pack.dart';
part 'src/workspace.dart';
part 'src/resume_guard.dart';
part 'src/alerts.dart';
part 'src/document_share.dart';
part 'src/history_sheet.dart';
part 'src/employee_camera.dart';

const site = 'markrobot.wowfurniture.com.tr';

// Android's WebView geolocation callback supplies only the origin. Bind it to
// a real click in the active tools dialog or on the visible city picker.
// No account details or coordinates cross the Flutter channel.
const _locationGuard = r'''(() => {
  if (window !== top || window.__wowLocationTap) return;
  const citySelector = 'button[data-wow-city-locate]';
  const toolSelector = 'button[data-device-action="location"]';
  let button, started, claimed, city, scope;
  const account = () => {
    const s = window.WFAccountAccess?.service?.getSnapshot?.();
    return JSON.stringify([s?.workspaceId, s?.userId, s?.authGeneration]);
  };
  const valid = (b, isCity) => {
    if (!b?.isConnected || document.hidden ||
        document.documentElement.dataset.wfAccountState !== 'ready' ||
        window.WFAccountAccess?.isRevalidating?.() || !b.getClientRects().length) return false;
    if (!isCity) return b.matches(toolSelector) && !!b.closest('dialog#mark-device-panel[open]');
    if (!b.matches(citySelector) || b.closest('[hidden],[inert]')) return false;
    const style = getComputedStyle(b);
    return style.visibility === 'visible' && style.opacity !== '0' &&
      b.checkVisibility?.({checkOpacity: true, checkVisibilityCSS: true}) !== false;
  };
  document.addEventListener('click', event => {
    if (!event.isTrusted) return;
    const b = event.target.closest?.(toolSelector + ',' + citySelector);
    const isCity = b?.matches(citySelector);
    if (!valid(b, isCity) || b.disabled) return;
    button = b;
    city = isCity;
    scope = city ? account() : null;
    started = performance.now();
    claimed = false;
  }, true);
  document.addEventListener('close', event => {
    if (event.target.id === 'mark-device-panel' || event.target.contains?.(button)) button = null;
  }, true);
  Object.defineProperty(window, '__wowLocationTap', {value: (app, finish) => {
    if (document.documentElement.dataset.markApp !== app || !valid(button, city) ||
        !button.disabled || claimed !== finish || (city &&
          (button.dataset.locationAction !== 'capture' || account() !== scope)) ||
        performance.now() - started > (finish ? 20000 : 3000)) {
      button = null;
      return false;
    }
    if (finish) button = null;
    else claimed = true;
    return true;
  }});
})();''';

enum MarkApp {
  showroom('واو للمبيعات'),
  accounting('واو للمحاسبة');

  final String title;
  const MarkApp(this.title);
  Uri get uri => Uri.https(site, '/$name/');
  bool contains(Uri url) =>
      trusted(url) &&
      (url.path == uri.path || url.path == '${uri.path}index.html');
}

bool trusted(Uri url) =>
    url.scheme == 'https' &&
    url.host == site &&
    url.port == 443 &&
    url.userInfo.isEmpty;

/// The Android bridge only takes a section name. Never accept HTML, file
/// names, print URLs or an arbitrary script from a JS handler argument.
String? financePrintRoute(
  MarkApp app, {
  required bool mainFrame,
  required Uri origin,
  required Uri request,
  required List<dynamic> args,
}) {
  if (app != MarkApp.accounting ||
      !mainFrame ||
      !trusted(origin) ||
      !app.contains(request) ||
      args.length != 1) {
    return null;
  }
  final route = args.single;
  if (route is! String ||
      !const {'finance', 'payroll', 'metals'}.contains(route)) {
    return null;
  }
  return route;
}

// Android's plugin forwards iframe.print() to window.top.print(). Read only
// the report frame instead, never the surrounding app, other tabs or settings.
const _reportSnapshot = r'''((route, capture) => {
  const html = document.documentElement;
  const frames = document.querySelectorAll('body > iframe.wf-fin-print-frame');
  if (window !== top || document.hidden || html.dataset.markApp !== 'accounting' ||
      html.dataset.wfAccountState !== 'ready' ||
      window.WFAccountAccess?.isRevalidating?.() !== false ||
      !document.getElementById('page-'+route)?.classList.contains('active') ||
      !window.WFModules?.can?.(route+'.view') || !window.WFModules.can(route+'.print') ||
      frames.length !== 1 || frames[0].dataset.financeRoute !== route) return false;
  const frame = frames[0], doc = frame.contentDocument;
  if (!doc?.body || doc.URL !== 'about:blank' || !doc.body.querySelector('header h1') ||
      doc.querySelector('script,iframe,object,embed,form,base,link,meta[http-equiv]')) return false;
  if (!capture) return true;
  const copy = doc.documentElement.cloneNode(true);
  const policy = doc.createElement('meta');
  policy.httpEquiv = 'Content-Security-Policy';
  policy.content = "default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'";
  copy.querySelector('head').prepend(policy);
  const images = copy.querySelectorAll('img');
  for (let i=0;i<images.length;i++) {
    const img = images[i], original = doc.images[i];
    img.removeAttribute('srcset');
    if (img.src.startsWith('data:image/') && original.naturalWidth) continue;
    if (!original.naturalWidth) {
      if (!img.closest('header')) return false;
      img.remove();
      continue;
    }
    // A local logo or barcode may use a blob URL tied to the source WebView.
    const size = Math.min(1,2048/Math.max(original.naturalWidth,original.naturalHeight));
    const canvas = doc.createElement('canvas');
    canvas.width = Math.max(1,Math.round(original.naturalWidth*size));
    canvas.height = Math.max(1,Math.round(original.naturalHeight*size));
    canvas.getContext('2d').drawImage(original,0,0,canvas.width,canvas.height);
    img.src = canvas.toDataURL();
  }
  const markup = '<!doctype html>'+copy.outerHTML;
  if (markup.length > 8*1024*1024) return false;
  return {markup, letter:frame.dataset.paper === 'Letter'};
})''';

void launchMark(MarkApp app) => runApp(
  MaterialApp(
    title: app.title,
    debugShowCheckedModeBanner: false,
    theme: ThemeData(
      colorSchemeSeed: app == MarkApp.accounting
          ? const Color(0xff445e77)
          : const Color(0xff3e7c95),
      useMaterial3: true,
    ),
    darkTheme: ThemeData(
      colorSchemeSeed: app == MarkApp.accounting
          ? const Color(0xffccdae9)
          : const Color(0xff8fcce5),
      brightness: Brightness.dark,
      useMaterial3: true,
    ),
    home: BusinessPage(app),
  ),
);

class BusinessPage extends StatefulWidget {
  final MarkApp app;
  const BusinessPage(this.app, {super.key});
  @override
  State<BusinessPage> createState() => _BusinessPageState();
}

class _BusinessPageState extends State<BusinessPage>
    with WidgetsBindingObserver {
  static const _native = MethodChannel('mark/business');
  late final _alerts = _BusinessAlerts(this);
  InAppWebViewController? web;
  late final _pack = BusinessStartupPack(widget.app);
  bool failed = false,
      loading = true,
      slow = false,
      crashed = false,
      deciding = false,
      background = false,
      updating = false;
  int attempt = 0, document = 0;
  final _resume = BusinessResumeGuard();
  final _updateInterval = Stopwatch();
  bool _recovering = false;
  bool _checking = false;
  bool _retiredLegacy = false;

  // The plugin can wrap the same platform controller again for each callback.
  bool _ownsView(InAppWebViewController c) =>
      web != null && identical(web!.platform, c.platform);

  Future<void> _retireLegacy(int page) async {
    if (_retiredLegacy || !await _pack.prepare()) return;
    if (!foreground || failed || page != document || _retiredLegacy) return;
    _retiredLegacy = true;
    await evaluate(_retireLegacyShell);
  }

  Future<void> _updateVisibility = Future<void>.value();
  Timer? _probe, _watch, _checks, _firstCheck;
  HeadlessInAppWebView? _report;
  bool _preparingReport = false;
  Timer? _reportTimeout;
  BusinessLook? prefs;
  bool get arabic => look.language == 'ar';
  static const _supportedLanguages = {'ar', 'en', 'tr', 'fr', 'ru'};
  BusinessLook get look =>
      prefs ??
      BusinessLook(
        widget.app,
        View.of(context).platformDispatcher.locales
            .map((locale) => locale.languageCode)
            .firstWhere(_supportedLanguages.contains, orElse: () => 'ar'),
        dark: MediaQuery.platformBrightnessOf(context) == Brightness.dark,
      );
  bool get foreground => mounted && !background;
  bool current(int run) => mounted && attempt == run && !failed;
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    if (Platform.isAndroid) {
      unawaited(_pack.prepare());
      _native.setMethodCallHandler(_fromAndroid);
      unawaited(restoreLook());
    }
    watch();
  }

  @override
  void dispose() {
    _alerts.stop();
    WidgetsBinding.instance.removeObserver(this);
    if (_report != null) unawaited(_releaseReport(_report!));
    if (Platform.isAndroid) _native.setMethodCallHandler(null);
    stopTimers();
    super.dispose();
  }

  Future<void> restoreLook() async {
    try {
      final data = await _native.invokeMapMethod<String, dynamic>(
        'readAppearance',
      );
      if (!mounted ||
          prefs != null ||
          data == null ||
          !_supportedLanguages.contains(data['language'])) {
        return;
      }
      setState(() => appearance({...data, 'lang': data['language']}));
    } on MissingPluginException {
      return;
    } on PlatformException {
      return;
    }
  }

  void stopTimers() {
    _resume.cancel();
    _probe?.cancel();
    _watch?.cancel();
    _checks?.cancel();
    _firstCheck?.cancel();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    final hidden = state != AppLifecycleState.resumed;
    if (!mounted || hidden == background) return;
    // Changing Android focus (keyboard, permissions, Home, screen lock) must
    // not rebuild an already interactive platform view.
    background = hidden;
    if (loading || failed || _recovering) setState(() {});
    if (hidden) {
      stopTimers();
      _alerts.stop();
      return;
    }
    _alerts.request();
    if (failed) return;
    if (loading) {
      watch();
      probe(document, immediate: true);
    } else {
      // Never reload a live form or serialize its contents on resume.
      WidgetsBinding.instance.scheduleFrame();
      final page = document;
      final controller = web;
      bool valid() =>
          foreground &&
          page == document &&
          controller == web &&
          !failed &&
          !loading;
      _resume.start(
        active: valid,
        probe: () async => await evaluate(_resumeSurface) == true,
        showRecovery: () {
          if (!_recovering &&
              !updating &&
              !deciding &&
              !_preparingReport &&
              _report == null) {
            setState(() => _recovering = true);
          }
        },
        restored: () {
          if (_recovering) setState(() => _recovering = false);
          // Account validation stays with the live page. Only delay
          // nonessential update checks during rapid foreground changes.
          if (!_updateInterval.isRunning ||
              _updateInterval.elapsed >= const Duration(minutes: 1)) {
            _updateInterval
              ..reset()
              ..start();
            if (!updating) {
              unawaited(evaluate('window.WFAppUpdates?.check?.();void 0'));
            }
          }
          scheduleChecks();
        },
      );
    }
  }

  Future<dynamic> evaluate(String source) async {
    final c = web;
    if (!mounted || failed || c == null) return null;
    try {
      final url = await c.getUrl().timeout(const Duration(seconds: 2));
      if (url == null || !widget.app.contains(url) || c != web || !mounted) {
        return null;
      }
      final answer = await c
          .evaluateJavascript(source: source)
          .timeout(const Duration(seconds: 2));
      return c == web && mounted ? answer : null;
    } catch (_) {
      return null;
    }
  }

  Future<dynamic> _fromAndroid(MethodCall call) async {
    if (call.method == 'safeToUpdate') {
      final page = document;
      bool active() =>
          foreground &&
          page == document &&
          !loading &&
          !failed &&
          !deciding &&
          !_preparingReport &&
          !_recovering &&
          _report == null;
      // A native dialog dismisses before its button can proceed. Ensure the
      // page has observed that dismissal before reading its login guard.
      await _updateVisibility;
      if (!active() || updating) return false;
      final safe = await evaluate(_safeWorkspace(call.arguments == true));
      return safe == true && active() && !updating;
    }
    if (call.method == 'updateVisible') {
      final shown = updating = call.arguments == true;
      _updateVisibility = _updateVisibility.then((_) async {
        if (!mounted || shown != updating) return;
        await evaluate(
          "document.documentElement.toggleAttribute('data-mark-native-update-open',$shown);window.dispatchEvent(new CustomEvent('wf-native-update-visibility',{detail:{open:$shown}}));",
        );
      });
      await _updateVisibility;
    }
  }

  Future<bool> check(bool manual) async {
    if (_checking || _recovering) return false;
    _checking = true;
    try {
      return await _checkUpdate(manual);
    } finally {
      _checking = false;
    }
  }

  Future<bool> _checkUpdate(bool manual) async {
    final page = document;
    final controller = web;
    bool valid() =>
        foreground &&
        page == document &&
        controller == web &&
        !loading &&
        !failed &&
        !_recovering &&
        !deciding &&
        !updating;
    if (!Platform.isAndroid || !valid()) {
      return false;
    }
    final state = await evaluate(_readWorkspace);
    if (!valid() || state is! Map || state['ready'] != true) return false;
    appearance(state);
    try {
      await _native.invokeMethod('appearance', {
        'lang': look.language,
        'dark': look.dark,
        'teal': look.teal,
        'reduced': look.reduced,
      });
      if (!valid()) return false;
      return await _native.invokeMethod<bool>('checkUpdate', manual) == true;
    } on PlatformException {
      return false;
    } on MissingPluginException {
      return false;
    }
  }

  void scheduleChecks() {
    if (!Platform.isAndroid || !foreground) return;
    _firstCheck?.cancel();
    _checks?.cancel();
    _firstCheck = Timer(const Duration(seconds: 4), () => check(false));
    _checks = Timer.periodic(const Duration(minutes: 5), (_) => check(false));
  }

  // WebMessageListener must be installed before the first document loads.
  Future<void> _startAndroid(InAppWebViewController c, int run) async {
    try {
      await _native
          .invokeMethod<bool>('bindOwnerLogin', c.getViewId())
          .timeout(const Duration(seconds: 1));
    } catch (_) {
      // Older WebViews and shells still support manual sign-in.
    }
    if (!current(run) || c != web) return;
    try {
      await c.loadUrl(urlRequest: URLRequest(url: WebUri.uri(widget.app.uri)));
    } catch (_) {
      if (c == web) fail(run);
    }
  }

  void attach(InAppWebViewController c) {
    web = c;
    if (!Platform.isAndroid) return;
    c.addJavaScriptHandler(
      handlerName: 'wowShareDocument',
      callback: (JavaScriptHandlerFunctionData data) => _shareDocument(c, data),
    );
    c.addJavaScriptHandler(
      handlerName: 'wowPrintDocument',
      callback: (JavaScriptHandlerFunctionData data) =>
          _shareDocument(c, data, printPdf: true),
    );
    c.addJavaScriptHandler(
      handlerName: 'businessWorkspaceChanged',
      callback: (JavaScriptHandlerFunctionData data) {
        if (c == web &&
            loading &&
            foreground &&
            data.isMainFrame &&
            data.args.isEmpty &&
            trusted(data.origin) &&
            widget.app.contains(data.requestUrl)) {
          probe(document, immediate: true);
        }
        return null;
      },
    );
    c.addJavaScriptHandler(
      handlerName: 'businessCheckNotices',
      callback: (JavaScriptHandlerFunctionData data) {
        if (c == web &&
            data.isMainFrame &&
            data.args.isEmpty &&
            trusted(data.origin) &&
            widget.app.contains(data.requestUrl)) {
          _alerts.request();
        }
        return null;
      },
    );
    if (widget.app == MarkApp.accounting) {
      c.addJavaScriptHandler(
        handlerName: 'businessEmployeeCamera',
        callback: (JavaScriptHandlerFunctionData data) =>
            _employeeCamera(c, data),
      );
      c.addJavaScriptHandler(
        handlerName: 'businessPrint',
        callback: (JavaScriptHandlerFunctionData data) async {
          final route = financePrintRoute(
            widget.app,
            mainFrame: data.isMainFrame,
            origin: data.origin,
            request: data.requestUrl,
            args: data.args,
          );
          if (route == null) return false;
          return _printReport(c, route);
        },
      );
    }
    c.addJavaScriptHandler(
      handlerName: 'businessUpdate',
      callback: (JavaScriptHandlerFunctionData data) async {
        if (!data.isMainFrame ||
            !trusted(data.origin) ||
            !widget.app.contains(data.requestUrl) ||
            c != web ||
            (data.args.isNotEmpty &&
                (data.args.length != 1 || data.args.first != 'ready'))) {
          return false;
        }
        if (data.args.isNotEmpty) {
          scheduleChecks();
          return true;
        }
        return check(true);
      },
    );
  }

  Future<void> _releaseReport(HeadlessInAppWebView report) async {
    if (report != _report) return;
    _reportTimeout?.cancel();
    _report = null;
    try {
      await report.dispose();
    } on PlatformException {
      // The WebView may already have been detached by the activity.
    } on MissingPluginException {
      return;
    }
  }

  Future<bool> _printReport(InAppWebViewController source, String route) async {
    final page = document;
    bool active() =>
        foreground &&
        source == web &&
        page == document &&
        !failed &&
        !loading &&
        !deciding &&
        !updating;
    if (!active() || _preparingReport || _report != null) return false;
    _preparingReport = true;
    HeadlessInAppWebView? report;
    bool submitted = false;
    try {
      final script = '$_reportSnapshot(${jsonEncode(route)},';
      final data = await evaluate('${script}true)');
      if (!active() || data is! Map || data['markup'] is! String) return false;
      final loaded = Completer<InAppWebViewController?>();
      final view = HeadlessInAppWebView(
        initialData: InAppWebViewInitialData(data: data['markup'] as String),
        initialSettings: InAppWebViewSettings(
          javaScriptEnabled: false,
          javaScriptBridgeEnabled: false,
          allowFileAccess: false,
          allowContentAccess: false,
          blockNetworkLoads: true,
          domStorageEnabled: false,
          geolocationEnabled: false,
        ),
        onLoadStop: (c, _) {
          if (!loaded.isCompleted) loaded.complete(c);
        },
        onReceivedError: (c, r, e) {
          if (!loaded.isCompleted) loaded.complete(null);
        },
      );
      _report = report = view;
      await view.run().timeout(const Duration(seconds: 8));
      final printer = await loaded.future.timeout(const Duration(seconds: 12));
      if (printer == null ||
          !active() ||
          view != _report ||
          await evaluate('${script}false)') != true ||
          !active()) {
        return false;
      }
      final job = await printer.printCurrentPage(
        settings: PrintJobSettings(
          handledByClient: true,
          jobName: 'WOW - $route',
          mediaSize: data['letter'] == true
              ? PrintJobMediaSize.NA_LETTER
              : PrintJobMediaSize.ISO_A4,
        ),
      );
      if (job == null) return false;
      submitted = true;
      // Keep the isolated page alive across the system's print preview. The
      // plugin cancels queued jobs on dispose, so only dispose terminal jobs.
      job.onComplete = (_, _) async {
        await _releaseReport(view);
        try {
          final state = (await job.getInfo())?.state;
          if (state == PrintJobState.COMPLETED ||
              state == PrintJobState.CANCELED ||
              state == PrintJobState.FAILED) {
            job.dispose();
          }
        } on PlatformException {
          return;
        } on MissingPluginException {
          return;
        }
      };
      _reportTimeout = Timer(
        const Duration(minutes: 10),
        () => unawaited(_releaseReport(view)),
      );
      return true;
    } catch (_) {
      return false;
    } finally {
      if (!submitted && report != null) await _releaseReport(report);
      _preparingReport = false;
    }
  }

  void watch() {
    _watch?.cancel();
    _watch = Timer(const Duration(seconds: 12), () {
      if (foreground && loading && !failed) setState(() => slow = true);
    });
  }

  void appearance(Map state) {
    final lang = state['lang'];
    if (lang is! String || !_supportedLanguages.contains(lang)) {
      return;
    }
    prefs = BusinessLook(
      widget.app,
      lang,
      dark: state['dark'] == true,
      reduced: state['reduced'] == true,
      teal: state['teal'] == true,
    );
  }

  void started(int run) {
    _alerts.stop();
    if (!current(run)) return;
    document++;
    _quickProbesLeft = 6;
    stopTimers();
    if (!loading) {
      setState(() {
        loading = true;
        _recovering = false;
        slow = false;
      });
    }
    if (!background) {
      watch();
      probe(document);
    }
  }

  // Briefly poll the signed local shell more often. Slow network and
  // activation flows return to the normal budget after six misses.
  int _quickProbesLeft = 6;
  int? _probingDocument, _recheckDocument;

  void probe(int id, {bool immediate = false}) {
    _probe?.cancel();
    if (!foreground || failed || !loading || id != document) return;
    _probe = Timer(
      Duration(
        milliseconds: immediate
            ? 0
            : slow
            ? 520
            : _quickProbesLeft > 0
            ? 56
            : 140,
      ),
      () async {
        // Commit, timer and load-stop can arrive in the same frame.
        // Only one visibility check may cross the bridge per document.
        if (_probingDocument == id) {
          if (immediate) _recheckDocument = id;
          return;
        }
        _probingDocument = id;
        final state = await evaluate(
          Platform.isAndroid ? _probeWorkspace : _readWorkspace,
        );
        if (_probingDocument == id) _probingDocument = null;
        if (!foreground || failed || id != document || !loading) return;
        if (state is Map && state['ready'] == true) {
          appearance(state);
          _watch?.cancel();
          setState(() {
            loading = false;
            slow = false;
          });
          scheduleChecks();
          if (Platform.isAndroid) {
            if (state['legacy'] == true) unawaited(_retireLegacy(id));
            unawaited(evaluate(_installNoticeSignal));
            _alerts.request();
          }
          // launch.js replaces the initial document; its listeners do not
          // survive document.open(). Bind only to the verified, ready shell.
          if (Platform.isAndroid) {
            unawaited(
              evaluate(
                _locationGuard +
                    _shareGuard +
                    (widget.app == MarkApp.accounting ? _employeeCameraGuard : ''),
              ),
            );
          }
        } else {
          if (_quickProbesLeft > 0) _quickProbesLeft--;
          final recheck = _recheckDocument == id;
          _recheckDocument = null;
          probe(id, immediate: recheck);
        }
      },
    );
  }

  Future<void> back() async {
    if (!foreground || deciding || updating) return;
    deciding = true;
    try {
      if (!failed && !loading) {
        if (await evaluate(_dismissSurface) == true) return;
        final state = await evaluate(_readWorkspace);
        if (state is Map) {
          appearance(state);
          if (Platform.isAndroid && mounted) {
            await _native.invokeMethod('appearance', {
              'lang': look.language,
              'dark': look.dark,
              'teal': look.teal,
              'reduced': look.reduced,
            });
          }
        }
      }
      if (!mounted || background) return;
      final l = look;
      final still = l.reduced || MediaQuery.disableAnimationsOf(context);
      final leave = await showGeneralDialog<bool>(
        context: context,
        barrierDismissible: true,
        barrierLabel: l.stay,
        barrierColor: const Color(0x99000000),
        transitionDuration: Duration(milliseconds: still ? 0 : 180),
        pageBuilder: (_, _, _) => SafeArea(child: BusinessExit(l)),
        transitionBuilder: (context, a, _, child) => FadeTransition(
          opacity: a,
          child: ScaleTransition(
            scale: Tween<double>(
              begin: .96,
              end: 1,
            ).animate(CurvedAnimation(parent: a, curve: Curves.easeOut)),
            child: child,
          ),
        ),
      );
      if (leave == true && foreground && Platform.isAndroid) {
        await _native.invokeMethod<bool>('background');
      }
    } on PlatformException {
      /* Keep the session intact if Android is busy. */
    } finally {
      deciding = false;
    }
  }

  Future<void> _awaitPermissionResume() async {
    // Android may deliver a permission result just before resuming the activity.
    if (!mounted || !background) return;
    final resumed = Completer<void>();
    final listener = AppLifecycleListener(onResume: resumed.complete);
    try {
      await resumed.future.timeout(const Duration(seconds: 2));
    } finally {
      listener.dispose();
    }
  }

  bool _locating = false, _scanning = false;

  Future<bool> _employeeCamera(
    InAppWebViewController controller,
    JavaScriptHandlerFunctionData data,
  ) async {
    if (_scanning || _locating) return false;
    final page = document;
    bool active() =>
        foreground &&
        !loading &&
        !failed &&
        !_recovering &&
        !updating &&
        !deciding &&
        _ownsView(controller) &&
        page == document;
    _scanning = true;
    try {
      return await prepareEmployeeCamera(
        widget.app,
        mainFrame: data.isMainFrame,
        origin: data.origin,
        request: data.requestUrl,
        args: data.args,
        validTap: (finish) async =>
            active() &&
            await evaluate('window.__wowEmployeeCameraTap?.($finish)') ==
                true &&
            active(),
        resume: () async {
          await _awaitPermissionResume();
          // Returning from Android's dialog can trigger account revalidation.
          // Wait for that check before consuming the original button tap.
          if (active() &&
              await evaluate('window.WFAccountAccess?.isRevalidating?.()') ==
                  true &&
              active()) {
            await controller
                .callAsyncJavaScript(
                  functionBody:
                      'await window.WFAccountAccess?.whenRevalidated?.();',
                )
                .timeout(const Duration(seconds: 3));
          }
        },
      );
    } finally {
      _scanning = false;
    }
  }

  Future<GeolocationPermissionShowPromptResponse> locationPermission(
    InAppWebViewController controller,
    String origin,
  ) async {
    GeolocationPermissionShowPromptResponse answer(bool allow) =>
        GeolocationPermissionShowPromptResponse(
          origin: origin,
          allow: allow,
          retain: false,
        );
    final url = Uri.tryParse(origin);
    final id = document;
    bool active() =>
        foreground &&
        !loading &&
        !failed &&
        _ownsView(controller) &&
        id == document;
    Future<bool> validTap(bool finish) async =>
        active() &&
        await evaluate(
              "window.__wowLocationTap?.('${widget.app.name}', $finish)",
            ) ==
            true &&
        active();
    if (!Platform.isAndroid ||
        _locating ||
        _scanning ||
        url == null ||
        !trusted(url) ||
        (url.path.isNotEmpty && url.path != '/') ||
        url.hasQuery ||
        url.hasFragment) {
      return answer(false);
    }
    _locating = true;
    try {
      if (!await validTap(false)) return answer(false);
      final allowed = await const MethodChannel('mark/location')
          .invokeMethod<bool>('foreground')
          .timeout(const Duration(seconds: 20));
      if (allowed != true || !mounted) return answer(false);
      await _awaitPermissionResume();
      return answer(await validTap(true));
    } catch (_) {
      return answer(false);
    } finally {
      _locating = false;
    }
  }

  Future<PermissionResponse> permission(
    InAppWebViewController controller,
    PermissionRequest request,
  ) async {
    PermissionResponse answer(bool grant) => PermissionResponse(
      resources: request.resources,
      action: grant
          ? PermissionResponseAction.GRANT
          : PermissionResponseAction.DENY,
    );
    final page = document;
    bool active() =>
        foreground &&
        !loading &&
        !failed &&
        !updating &&
        !deciding &&
        _ownsView(controller) &&
        page == document;
    Future<bool> validPage() async {
      if (!active()) return false;
      final url = await controller.getUrl().timeout(const Duration(seconds: 2));
      return active() && url != null && widget.app.contains(url);
    }

    if (_scanning ||
        _locating ||
        !trusted(request.origin) ||
        request.resources.length != 1 ||
        request.resources.first != PermissionResourceType.CAMERA) {
      return answer(false);
    }
    _scanning = true;
    try {
      if (!await validPage()) return answer(false);
      if (!Platform.isAndroid) return answer(true);
      final allowed = await const MethodChannel('mark/scan')
          .invokeMethod<bool>('camera')
          .timeout(const Duration(seconds: 20));
      if (allowed != true || !mounted) return answer(false);
      await _awaitPermissionResume();
      return answer(await validPage());
    } catch (_) {
      return answer(false);
    } finally {
      _scanning = false;
    }
  }

  Future<void> openExternal(Uri url) async {
    if (url.scheme != 'https' ||
        url.userInfo.isNotEmpty ||
        url.host.isEmpty ||
        url.hasPort && url.port != 443) {
      return;
    }
    try {
      await launchUrl(url, mode: LaunchMode.externalApplication);
    } catch (_) {}
  }

  bool _savingDownload = false;

  Future<void> download(
    InAppWebViewController controller,
    DownloadStartRequest file,
  ) async {
    final revision = document;
    final active = await controller.getUrl();
    bool currentDownload() =>
        foreground &&
        _ownsView(controller) &&
        document == revision &&
        !failed;
    if (active == null || !widget.app.contains(active) || !currentDownload()) {
      return;
    }
    final source = file.url.toString();
    if (!source.startsWith('blob:https://$site/')) {
      await openExternal(file.url);
      return;
    }
    if (_savingDownload) return;
    _savingDownload = true;
    try {
      final scoped =
          Platform.isAndroid &&
          await _native.invokeMethod<bool>('downloadScope') == true;
      if (!currentDownload()) return;
      final data = await controller.callAsyncJavaScript(
        functionBody: '''
        const b=await (await fetch(source)).blob();
        if(b.size>32*1024*1024) return null;
        const reader=new FileReader();
        return await new Promise((resolve,reject)=>{
          reader.onerror=reject;
          reader.onload=()=>resolve(reader.result.split(',')[1]);
          reader.readAsDataURL(b);
        });
      ''',
        arguments: {'source': source},
      );
      if (!currentDownload()) return;
      final bytes = base64Decode(data!.value as String);
      if (bytes.isEmpty || bytes.length > 32 * 1024 * 1024) {
        throw const FormatException();
      }
      final original = file.suggestedFilename ?? 'WOW-document';
      final mime = file.mimeType ?? 'application/octet-stream';
      if (scoped) {
        final path = await _native.invokeMethod<String>('saveDownload', {
          'name': original,
          'type': mime,
          'bytes': bytes,
        });
        if (!currentDownload()) return;
        if (path != null) {
          final saved = switch (look.language) {
            'ar' => 'تم الحفظ في',
            'fr' => 'Enregistré dans',
            'tr' => 'Kaydedildi',
            'ru' => 'Сохранено в',
            _ => 'Saved to',
          };
          if (mounted) {
            ScaffoldMessenger.of(
              context,
            ).showSnackBar(SnackBar(content: Text('$saved \u2066$path\u2069')));
          }
          return;
        }
      }
      final name = original.replaceAll(
        RegExp(r'[^a-zA-Z0-9_.\u0600-\u06FF -]'),
        '_',
      );
      await FilePicker.saveFile(fileName: name, bytes: bytes, mimeType: mime);
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              arabic
                  ? 'تعذّر حفظ الملف. جرّب التصدير من المتصفح.'
                  : 'Cannot save file. Try exporting from your browser.',
            ),
          ),
        );
      }
    } finally {
      _savingDownload = false;
    }
  }

  void fail(int run, {bool renderer = false}) {
    if (!current(run)) return;
    stopTimers();
    web = null;
    document++;
    setState(() {
      loading = false;
      failed = true;
      _recovering = false;
      crashed = renderer;
    });
  }

  void retry() {
    stopTimers();
    web = null;
    document++;
    setState(() {
      attempt++;
      loading = true;
      failed = slow = crashed = _recovering = false;
    });
    watch();
  }

  @override
  Widget build(BuildContext context) {
    final run = attempt;
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (popped, _) {
        if (!popped) unawaited(back());
      },
      child: Scaffold(
        backgroundColor: look.dark
            ? const Color(0xff111215)
            : const Color(0xffffffff),
        body: SafeArea(
          child: Stack(
            fit: StackFit.expand,
            children: [
              if (!failed)
                ExcludeSemantics(
                  excluding: loading || _recovering,
                  child: IgnorePointer(
                    ignoring: loading || _recovering,
                    child: InAppWebView(
                      key: ValueKey(run),
                      initialUrlRequest: Platform.isAndroid
                          ? null
                          : URLRequest(url: WebUri.uri(widget.app.uri)),
                      initialSettings: InAppWebViewSettings(
                        geolocationEnabled: Platform.isAndroid,
                        javaScriptEnabled: true,
                        transparentBackground: true,
                        useShouldInterceptRequest: Platform.isAndroid,
                        domStorageEnabled: true,
                        allowFileAccess: false,
                        allowContentAccess: false,
                        javaScriptBridgeOriginAllowList: {'https://$site'},
                        javaScriptHandlersForMainFrameOnly: true,
                        javaScriptHandlersOriginAllowList: {'https://$site'},
                        useShouldOverrideUrlLoading: true,
                        applicationNameForUserAgent: Platform.isAndroid
                            ? 'MarkBusiness/1.1 AndroidBusiness/1 BusinessShare/1'
                                  '${widget.app == MarkApp.accounting ? ' BusinessEmployeeCamera/1' : ''}'
                            : 'MarkBusiness/1.1',
                        useOnDownloadStart: true,
                        useOnRenderProcessGone: true,
                      ),
                      shouldInterceptRequest: (c, request) =>
                          _pack.intercept(request),
                      onWebViewCreated: (c) {
                        if (!current(run)) return;
                        attach(c);
                        if (Platform.isAndroid) {
                          unawaited(_startAndroid(c, run));
                        }
                      },
                      shouldOverrideUrlLoading: (c, event) async {
                        final url = event.request.url;
                        if (!event.isForMainFrame ||
                            url != null && widget.app.contains(url)) {
                          return NavigationActionPolicy.ALLOW;
                        }
                        if (url != null) await openExternal(url);
                        return NavigationActionPolicy.CANCEL;
                      },
                      onPermissionRequest: permission,
                      onGeolocationPermissionsShowPrompt: Platform.isAndroid
                          ? locationPermission
                          : null,
                      onDownloadStarting: (c, file) async {
                        await download(c, file);
                        return null;
                      },
                      onReceivedError: (c, r, e) {
                        if (r.isForMainFrame == true &&
                            e.type != WebResourceErrorType.CANCELLED) {
                          fail(run);
                        }
                      },
                      onReceivedHttpError: (c, r, e) {
                        if (r.isForMainFrame == true &&
                            (e.statusCode ?? 0) >= 400) {
                          fail(run);
                        }
                      },
                      onRenderProcessGone: (c, detail) =>
                          fail(run, renderer: true),
                      onWebContentProcessDidTerminate: (c) =>
                          fail(run, renderer: true),
                      onLoadStart: (c, url) => started(run),
                      onPageCommitVisible: (c, url) {
                        if (current(run) && _ownsView(c) && loading) {
                          probe(document, immediate: true);
                        }
                      },
                      onLoadStop: (c, url) {
                        if (current(run)) {
                          unawaited(_native.invokeMethod<void>('portalReady').catchError((_) {}));
                        }
                        if (current(run) && loading) {
                          probe(document, immediate: true);
                        }
                      },
                    ),
                  ),
                ),
              if (loading || failed || _recovering)
                BusinessStartup(
                  look,
                  recovering: _recovering,
                  failed: failed,
                  slow: slow || _recovering,
                  crashed: crashed,
                  retry: retry,
                  open: () => openExternal(widget.app.uri),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
