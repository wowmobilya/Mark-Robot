part of '../mark_business.dart';

// A privilege for one concrete Share or Print button tap, never a browser-wide share
// permission. Install after the launch document has been replaced.
const _shareGuard = r'''(() => {
  if (window !== top || window.__wowShareTap) return;
  let grant, started, printing;
  document.addEventListener('click', event => {
    if (!event.isTrusted) return;
    grant=null;
    const b=event.target.closest?.('button');
    if (!b || b.disabled || !b.getClientRects().length || document.hidden ||
        b.closest('[hidden],[inert],[data-wf-access-hidden]')) return;
    printing=b.hasAttribute('data-wow-print');
    if (printing && (!b.isConnected || b.getAttribute('aria-disabled')==='true' ||
        b.checkVisibility?.({checkOpacity:true,checkVisibilityCSS:true})===false)) return;
    if (printing) grant=b.dataset.wowPrint;
    else if (b.matches('#wf13PdfOriginal,#wf13PdfReview,#wf13ExcelOriginal,#wf13ExcelReview')) grant='invoices.export';
    else if (b.matches('[data-preview=share],[data-action=shareReady],[data-action=share],[data-action=shareExcel]')) grant='payments.export';
    else grant=b.dataset.wowShare;
    started=performance.now();
  }, true);
  Object.defineProperty(window,'__wowShareTap',{value: key=>{
    const ok=key===grant && printing===key.endsWith('.print') && performance.now()-started<4500;
    grant=null;
    return ok;
  }});
})();''';

/// The caller supplies a reference owned by the active top document. Remote
/// URLs, filesystem paths and arbitrary base64 strings never cross this bridge.
bool validDocumentShare(
  MarkApp app, {
  required bool mainFrame,
  required Uri origin,
  required Uri request,
  required List<dynamic> args,
  bool printPdf = false,
}) {
  if (!mainFrame ||
      !trusted(origin) ||
      !app.contains(request) ||
      args.length != 3 ||
      args.any((x) => x is! String)) {
    return false;
  }
  final blob = args[0] as String;
  final filename = args[1] as String;
  if (filename.length > 512) return false;
  if (printPdf) {
    if (args[2] != 'invoices.print' && args[2] != 'payments.print') {
      return false;
    }
    if (!RegExp(
      r'^[^/\\\x00-\x1f]+\.pdf$',
      caseSensitive: false,
    ).hasMatch(filename)) {
      return false;
    }
  } else {
    if (args[2] != 'invoices.export' && args[2] != 'payments.export') {
      return false;
    }
    if (!RegExp(r'^.+\.(pdf|xlsx)$', caseSensitive: false).hasMatch(filename)) {
      return false;
    }
  }
  return blob.startsWith('blob:https://$site/') &&
      RegExp(r'^[a-fA-F0-9]{8}(?:-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}$')
          .hasMatch(blob.substring('blob:https://$site/'.length));
}

extension _DocumentSharing on _BusinessPageState {
  Future<bool> _shareDocument(
    InAppWebViewController c,
    JavaScriptHandlerFunctionData data, {
    bool printPdf = false,
  }) async {
    final revision = document;
    bool active() =>
        mounted &&
        foreground &&
        !failed &&
        !loading &&
        c == web &&
        document == revision;
    if (_savingDownload ||
        !active() ||
        !validDocumentShare(
          widget.app,
          mainFrame: data.isMainFrame,
          origin: data.origin,
          request: data.requestUrl,
          args: data.args,
          printPdf: printPdf,
        )) {
      return false;
    }
    _savingDownload = true;
    try {
      final grant = data.args[2] as String;
      if (await _BusinessPageState._native.invokeMethod<bool>(
                'documentShareScope',
                grant,
              ) !=
              true ||
          !active()) {
        return false;
      }
      final dataUrl = await c.callAsyncJavaScript(
        functionBody: r'''
        const blob=await (await fetch(source)).blob();
        if (!blob.size || blob.size>32*1024*1024) return null;
        return await new Promise((resolve,reject)=>{
          const reader=new FileReader();
          reader.onerror=reject;
          reader.onload=()=>resolve(reader.result.split(',')[1]);
          reader.readAsDataURL(blob);
        });
      ''',
        arguments: {'source': data.args[0]},
      );
      if (!active() || dataUrl?.value is! String) return false;
      final bytes = base64Decode(dataUrl!.value as String);
      if (bytes.isEmpty || bytes.length > 32 * 1024 * 1024) return false;
      return await _BusinessPageState._native.invokeMethod<bool>(
            'shareDocument',
            {'name': data.args[1], 'bytes': bytes},
          ) ==
          true;
    } catch (_) {
      return false;
    } finally {
      _savingDownload = false;
    }
  }
}
