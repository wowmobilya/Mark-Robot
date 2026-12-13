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

const site = 'markrobot.wowfurniture.com.tr';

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
  Timer? _probe, _watch, _checks, _firstCheck;
  BusinessLook? prefs;
  bool get arabic => look.language == 'ar';
  BusinessLook get look =>
      prefs ??
      BusinessLook(
        widget.app,
        View.of(context).platformDispatcher.locale.languageCode,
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
    WidgetsBinding.instance.removeObserver(this);
    if (Platform.isAndroid) _native.setMethodCallHandler(null);
    stopTimers();
    super.dispose();
  }

  Future<void> restoreLook() async {
    try {
      final data = await _native.invokeMapMethod<String, dynamic>(
        'readAppearance',
      );
      if (!mounted || prefs != null || data == null) return;
      setState(() => appearance({...data, 'lang': data['language'] ?? 'ar'}));
    } on MissingPluginException {
      return;
    } on PlatformException {
      return;
    }
  }

  void stopTimers() {
    _probe?.cancel();
    _watch?.cancel();
    _checks?.cancel();
    _firstCheck?.cancel();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    final hidden = state != AppLifecycleState.resumed;
    if (!mounted || hidden == background) return;
    setState(() => background = hidden);
    if (hidden) {
      stopTimers();
      return;
    }
    if (failed) return;
    if (loading) {
      watch();
      probe(document);
    } else {
      // Do not reload on resume. Account revalidation belongs to the active web document.
      unawaited(evaluate('window.WFAppUpdates?.check?.();void 0'));
      scheduleChecks();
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
      if (!foreground || loading || failed || deciding) return false;
      final safe = await evaluate(_safeWorkspace);
      return safe == true && foreground && !loading && !deciding;
    }
    if (call.method == 'updateVisible') {
      updating = call.arguments == true;
      await evaluate(
        "document.documentElement.toggleAttribute('data-mark-native-update-open',$updating);window.dispatchEvent(new CustomEvent('wf-native-update-visibility',{detail:{open:$updating}}));",
      );
    }
  }

  Future<bool> check(bool manual) async {
    if (!Platform.isAndroid ||
        !foreground ||
        loading ||
        failed ||
        deciding ||
        updating) {
      return false;
    }
    final state = await evaluate(_readWorkspace);
    if (!foreground || state is! Map || state['ready'] != true) return false;
    appearance(state);
    try {
      await _native.invokeMethod('appearance', {
        'lang': look.language,
        'dark': look.dark,
        'teal': look.teal,
        'reduced': look.reduced,
      });
      if (!foreground || deciding || loading) return false;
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

  void attach(InAppWebViewController c) {
    web = c;
    if (!Platform.isAndroid) return;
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

  void watch() {
    _watch?.cancel();
    _watch = Timer(const Duration(seconds: 12), () {
      if (foreground && loading && !failed) setState(() => slow = true);
    });
  }

  void appearance(Map state) {
    final lang = state['lang'];
    if (lang is! String || !['ar', 'en', 'tr', 'fr', 'ru'].contains(lang)) {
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
    if (!current(run)) return;
    document++;
    stopTimers();
    if (!loading) {
      setState(() {
        loading = true;
        slow = false;
      });
    }
    if (!background) {
      watch();
      probe(document);
    }
  }

  void probe(int id, [bool confirmed = false]) {
    _probe?.cancel();
    if (!foreground || failed || !loading || id != document) return;
    _probe = Timer(
      Duration(
        milliseconds: confirmed
            ? 45
            : loading && slow
            ? 520
            : 140,
      ),
      () async {
        final state = await evaluate(_readWorkspace);
        if (!foreground || failed || id != document || !loading) return;
        if (state is Map && state['ready'] == true) {
          if (!confirmed) {
            probe(id, true);
            return;
          }
          appearance(state);
          _watch?.cancel();
          setState(() {
            loading = false;
            slow = false;
          });
          scheduleChecks();
        } else {
          probe(id);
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

  Future<PermissionResponse> permission(
    InAppWebViewController controller,
    PermissionRequest request,
  ) async {
    final active = await controller.getUrl();
    var grant =
        active != null &&
        widget.app.contains(active) &&
        trusted(request.origin) &&
        request.resources.length == 1 &&
        request.resources.first == PermissionResourceType.CAMERA;
    if (grant && Platform.isAndroid) {
      try {
        grant =
            await const MethodChannel('mark/scan')
                .invokeMethod<bool>('camera') ==
            true;
      } catch (_) {
        grant = false;
      }
    }
    return PermissionResponse(
      resources: request.resources,
      action: grant
          ? PermissionResponseAction.GRANT
          : PermissionResponseAction.DENY,
    );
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

  Future<void> download(
    InAppWebViewController controller,
    DownloadStartRequest file,
  ) async {
    final active = await controller.getUrl();
    if (active == null || !widget.app.contains(active)) return;
    final source = file.url.toString();
    if (!source.startsWith('blob:https://$site/')) {
      await openExternal(file.url);
      return;
    }
    try {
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
      final bytes = base64Decode(data!.value as String);
      final name = (file.suggestedFilename ?? 'Mark-document').replaceAll(
        RegExp(r'[^a-zA-Z0-9_.\u0600-\u06FF -]'),
        '_',
      );
      await FilePicker.saveFile(
        fileName: name,
        bytes: bytes,
        mimeType: file.mimeType ?? 'application/octet-stream',
      );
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
      failed = slow = crashed = false;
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
                  excluding: loading,
                  child: IgnorePointer(
                    ignoring: loading,
                    child: InAppWebView(
                      key: ValueKey(run),
                      initialUrlRequest: URLRequest(
                        url: WebUri.uri(widget.app.uri),
                      ),
                      initialSettings: InAppWebViewSettings(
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
                            ? 'MarkBusiness/1.1 AndroidBusiness/1'
                            : 'MarkBusiness/1.1',
                        useOnDownloadStart: true,
                        useOnRenderProcessGone: true,
                      ),
                      shouldInterceptRequest: (c, request) =>
                          _pack.intercept(request),
                      onWebViewCreated: (c) {
                        if (current(run)) attach(c);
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
                      onLoadStop: (c, url) {
                        if (current(run) && loading) probe(document);
                      },
                    ),
                  ),
                ),
              if (loading || failed)
                TickerMode(
                  enabled: !background,
                  child: BusinessStartup(
                    look,
                    failed: failed,
                    slow: slow,
                    crashed: crashed,
                    retry: retry,
                    open: () => openExternal(widget.app.uri),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
