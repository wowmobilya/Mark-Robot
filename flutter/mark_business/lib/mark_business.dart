import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/services.dart';
import 'package:flutter_inappwebview/flutter_inappwebview.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

const site = 'markrobot.wowfurniture.com.tr';

enum MarkApp {
  showroom('مارك الصالة'),
  accounting('مارك المحاسبة');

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

class _BusinessPageState extends State<BusinessPage> {
  InAppWebViewController? web;
  bool failed = false, loading = true;
  int attempt = 0;
  bool get arabic =>
      View.of(context).platformDispatcher.locale.languageCode == 'ar';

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

  void fail(int run) {
    if (mounted && run == attempt) {
      setState(() {
        loading = false;
        failed = true;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final run = attempt;
    return PopScope(
      canPop: failed,
      onPopInvokedWithResult: (popped, _) async {
        if (popped) return;
        final back = await web?.evaluateJavascript(
          source: "typeof goBack==='function' && (document.getElementById('sidebar')?.classList.contains('open') ? (closeSidebar(),true) : getCurrentPage()!=='dashboard' ? (goBack(),true) : false)",
        );
        if (back != true && Platform.isAndroid) await SystemNavigator.pop();
      },
      child: Scaffold(
        body: SafeArea(
          child: Stack(
            fit: StackFit.expand,
            children: [
              if (!failed)
                InAppWebView(
                  key: ValueKey(run),
                  initialUrlRequest: URLRequest(
                    url: WebUri.uri(widget.app.uri),
                  ),
                  initialSettings: InAppWebViewSettings(
                    javaScriptEnabled: true,
                    domStorageEnabled: true,
                    allowFileAccess: false,
                    allowContentAccess: false,
                    javaScriptBridgeOriginAllowList: {'https://$site'},
                    useShouldOverrideUrlLoading: true,
                    applicationNameForUserAgent: 'MarkBusiness/1.0',
                    useOnDownloadStart: true,
                  ),
                  onWebViewCreated: (c) => web = c,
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
                  onLoadStop: (c, url) {
                    if (mounted && run == attempt) {
                      setState(() => loading = false);
                    }
                  },
                ),
              if (loading)
                const Align(
                  alignment: Alignment.topCenter,
                  child: LinearProgressIndicator(),
                ),
              if (failed)
                Center(
                  child: SingleChildScrollView(
                    padding: const EdgeInsets.all(24),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          widget.app.title,
                          style: Theme.of(context).textTheme.titleLarge,
                        ),
                        const SizedBox(height: 12),
                        Text(
                          arabic
                              ? 'تحقّق من الاتصال ثم أعد المحاولة.'
                              : 'Check your connection and retry.',
                        ),
                        const SizedBox(height: 16),
                        FilledButton(
                          style: widget.app == MarkApp.accounting
                              ? FilledButton.styleFrom(
                                  backgroundColor: const Color(0xff445e77),
                                  foregroundColor: const Color(0xffffffff),
                                  minimumSize: const Size(44, 48),
                                  shape: RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(14),
                                  ),
                                )
                              : null,
                          onPressed: () => setState(() {
                            attempt++;
                            failed = false;
                            loading = true;
                          }),
                          child: Text(arabic ? 'إعادة المحاولة' : 'Retry'),
                        ),
                        TextButton(
                          onPressed: () => openExternal(widget.app.uri),
                          child: Text(
                            arabic ? 'فتح بالمتصفح' : 'Open in browser',
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
