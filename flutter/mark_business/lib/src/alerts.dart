part of '../mark_business.dart';

// The WebView owns the verified cloud session. Only a salted-by-app digest
// and the server's bounded display projection may cross into Android.
const _installNoticeSignal = r'''(() => {
  if (top !== self || window.__wowNoticeSignal) return;
  let state = '', timer;
  const signal = (force=false) => {
    const s=window.WFCloud?.getSnapshot?.();
    const next=JSON.stringify([s?.userId,s?.workspaceId,s?.authGeneration,
      s?.authenticated,s?.allowedApps,s?.connection,document.documentElement.dataset.wfAccountState]);
    if(!force && state===next)return;
    state=next;
    clearTimeout(timer);
    timer=setTimeout(()=>window.flutter_inappwebview?.callHandler('businessCheckNotices').catch(()=>{}),180);
  };
  window.__wowNoticeSignal=true;
  addEventListener('online',()=>signal(true));
  addEventListener('wf-cloud-session-change',()=>signal());
  new MutationObserver(()=>signal()).observe(document.documentElement,
    {attributes:true,attributeFilter:['data-wf-account-state']});
  signal();
})()''';

const _noticePage = r'''
const api=window.WFCloud;
if(top!==self||!api?.getSnapshot)return {retry:true};
const s=api.getSnapshot();
if (!s.authenticated||!s.workspaceId||!s.userId) {
  return s.offlineVerified?{wait:true}:{scope:''};
}
if(Array.isArray(s.allowedApps)&&!s.allowedApps.includes(app))return {scope:''};
const current=()=>{
  const t=api.getSnapshot();
  return t.authenticated&&t.userId===s.userId&&t.workspaceId===s.workspaceId&&
    t.authGeneration===s.authGeneration&&t.sessionVersion===s.sessionVersion&&
    !document.hidden&&document.documentElement.dataset.wfAccountState==='ready'&&
    !window.WFAccountAccess?.isRevalidating?.()&&
    (!Array.isArray(t.allowedApps)||t.allowedApps.includes(app));
};
if (!current()||!navigator.onLine) return {retry:true};
const scope=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',
  new TextEncoder().encode([app,s.workspaceId,s.userId].join('/')))),
  x=>x.toString(16).padStart(2,'0')).join('');
if(!current())return {retry:true};
window.__wowNoticeCurrent=()=>current()?scope:'';
if(probe)return {scope};
if(scope!==expected)return {retry:true};
try {
  const p=await api.request('app.'+app+'.catchup',{language,after},
    {assertAuthorized:()=>{if(!current())throw Error('inactive')}});
  if(!current())return {retry:true};
  return {scope,items:p.items,next:p.next,more:p.more};
} catch(error) {
  return error?.code==='RECOVERY_DENIED'||error?.code==='APP_ACCESS_DENIED'?
    {scope:''}:{retry:true};
}
''';

class _BusinessAlerts {
  _BusinessAlerts(this.host);
  final _BusinessPageState host;
  Timer? _timer;
  int _generation = 0;
  bool _busy = false, _again = false;

  bool get _ready =>
      Platform.isAndroid &&
      host.foreground &&
      !host.failed &&
      !host.loading &&
      host.web != null;

  void stop() {
    _timer?.cancel();
    _generation++;
    _again = false;
  }

  void request([int retry = 0]) {
    if (!_ready) return;
    _timer?.cancel();
    _timer = Timer(
      Duration(
        milliseconds: retry == 0
            ? 150
            : retry == 1
            ? 1500
            : 5000,
      ),
      () {
        if (!_ready) return;
        if (_busy) {
          _again = true;
          return;
        }
        unawaited(_recover(retry));
      },
    );
  }

  Future<void> _recover(int retry) async {
    _busy = true;
    final page = host.document;
    final generation = _generation;
    final c = host.web!;
    bool valid() =>
        _ready &&
        generation == _generation &&
        c == host.web &&
        page == host.document;
    Future<Object?> native(Map<String, Object> values) => _BusinessPageState
        ._native
        .invokeMethod<Object>('businessAlerts', values);
    var scope = '', after = '';
    var quiet = false;
    try {
      while (valid()) {
        final url = await c.getUrl().timeout(const Duration(seconds: 2));
        if (!valid() || url == null || !host.widget.app.contains(url)) return;
        final answer = await c
            .callAsyncJavaScript(
              functionBody: _noticePage,
              arguments: {
                'app': host.widget.app.name,
                'language': host.look.language,
                'after': after,
                'probe': scope.isEmpty,
                'expected': scope,
              },
            )
            .timeout(const Duration(seconds: 20));
        if (!valid()) return;
        final row = answer?.value;
        if (row is! Map || row['retry'] == true) {
          if (retry < 2) request(retry + 1);
          return;
        }
        if (row['wait'] == true) return;
        final key = row['scope'];
        if (key is! String ||
            (key.isNotEmpty && !RegExp(r'^[0-9a-f]{64}$').hasMatch(key))) {
          return;
        }
        if (scope.isEmpty || key.isEmpty) {
          final allowed = await native({'action': 'scope', 'scope': key});
          if (key.isEmpty || allowed != true) return;
          scope = key;
          continue;
        }
        if (key != scope) return;
        final items = row['items'], next = row['next'];
        if (items is! List ||
            items.length > 32 ||
            next is! String ||
            row['more'] is! bool) {
          return;
        }
        for (final item in items) {
          if (!valid() || item is! Map) return;
          if (await host.evaluate('window.__wowNoticeCurrent?.()') != scope ||
              !valid()) {
            return;
          }
          final id = item['eventId'],
              title = item['title'],
              body = item['body'],
              expiry = item['expiresAtMs'];
          if (id is! String ||
              title is! String ||
              body is! String ||
              expiry is! int) {
            continue;
          }
          final result = await native({
            'action': 'post',
            'scope': scope,
            'eventId': id,
            'title': title,
            'body': body,
            'expiresAtMs': expiry,
            'quiet': quiet,
          });
          if (result == 'full' || result == 'disabled') return;
          if (result == 'posted') {
            quiet = true;
            await Future<void>.delayed(const Duration(milliseconds: 320));
          }
        }
        if (row['more'] != true ||
            next.compareTo(after) <= 0 ||
            next.length != 53) {
          return;
        }
        after = next;
      }
    } catch (_) {
      if (valid() && retry < 2) request(retry + 1);
    } finally {
      _busy = false;
      if (_again) {
        _again = false;
        request();
      }
    }
  }
}
