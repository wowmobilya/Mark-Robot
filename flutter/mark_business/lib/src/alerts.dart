part of '../mark_business.dart';

// The WebView owns the verified cloud session. Only a salted-by-app digest
// and the server's bounded display projection may cross into Android.
const _installNoticeSignal = r'''(() => {
  if (top !== self || window.__wowNoticeSignal) return;
  let state = '', timer;
  const check=()=>window.flutter_inappwebview?.callHandler('businessCheckNotices').catch(()=>{});
  const signal = (force=false,booksChanged=false) => {
    const s=window.WFCloud?.getSnapshot?.();
    const next=JSON.stringify([s?.userId,s?.workspaceId,s?.authGeneration,
      s?.authenticated,s?.allowedApps,s?.connection,s?.currentAccount?.bookAccess,
      document.documentElement.dataset.wfAccountState,document.documentElement.dataset.wfBooks]);
    if(!force && state===next)return;
    state=next;
    clearTimeout(timer);
    if(booksChanged)check();
    else timer=setTimeout(check,180);
  };
  window.__wowNoticeSignal=true;
  addEventListener('online',()=>signal(true));
  addEventListener('wf-cloud-session-change',()=>signal());
  new MutationObserver(records=>{
    const switched=records.some(r=>r.attributeName==='data-wf-books');
    if(switched){
      // Discard an unfinished read even on a rapid switch back to the same user.
      window.__wowNoticeRead?.abort();
      window.__wowNoticeRead=undefined;
    }
    signal(switched,switched);
  }).observe(document.documentElement,
    {attributes:true,attributeFilter:['data-wf-account-state','data-wf-books']});
  signal();
})()''';

const _noticePage = r'''
if(document.documentElement.dataset.wfBooks!==undefined)return {scope:''};
const api=window.WFCloud;
if(top!==self||!api?.getSnapshot)return {retry:true};
const s={...api.getSnapshot()};
if (!s.authenticated||!s.workspaceId||!s.userId) {
  return s.offlineVerified?{wait:true}:{scope:''};
}
if(['second','none'].includes(s.currentAccount?.bookAccess))return {scope:''};
if(Array.isArray(s.allowedApps)&&!s.allowedApps.includes(app))return {scope:''};
const read=window.__wowNoticeRead??=new AbortController();
const inactive=()=>document.documentElement.dataset.wfBooks!==undefined?{scope:''}:
  read.signal.aborted?{wait:true}:{retry:true};
const current=()=>{
  if(read.signal.aborted||document.documentElement.dataset.wfBooks!==undefined)return false;
  const t=api.getSnapshot();
  return !['second','none'].includes(t.currentAccount?.bookAccess)&&t.authenticated&&t.userId===s.userId&&t.workspaceId===s.workspaceId&&
    t.authGeneration===s.authGeneration&&t.sessionVersion===s.sessionVersion&&
    !document.hidden&&document.documentElement.dataset.wfAccountState==='ready'&&
    !window.WFAccountAccess?.isRevalidating?.()&&
    (!Array.isArray(t.allowedApps)||t.allowedApps.includes(app));
};
if (!current()||!navigator.onLine) return {retry:true};
const scope=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',
  new TextEncoder().encode([app,s.workspaceId,s.userId].join('/')))),
  x=>x.toString(16).padStart(2,'0')).join('');
if(!current())return inactive();
window.__wowNoticeCurrent=()=>current()?scope:'';
if(probe)return {scope};
if(scope!==expected)return {retry:true};
try {
  const p=await api.request('app.'+app+'.catchup',{language,after,history:true},
    {signal:read.signal,assertAuthorized:()=>{if(!current())throw Error('inactive')}});
  if(!current())return inactive();
  return {scope,items:p.items,next:p.next,more:p.more};
} catch(error) {
  if(!current())return inactive();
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

  RawDialogRoute<void>? _sheet;
  String? _visibleScope;
  Timer? _expiry;
  Timer? _guard;

  void _close() {
    _expiry?.cancel();
    _guard?.cancel();
    final route = _sheet;
    _sheet = null;
    _visibleScope = null;
    if (route != null && route.isActive) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (route.isActive) route.navigator?.removeRoute(route);
      });
      WidgetsBinding.instance.scheduleFrame();
    }
  }

  Future<void> _checkSheet() async {
    final route = _sheet;
    if (route == null) return;
    final current = await host.evaluate('window.__wowNoticeCurrent?.()');
    if (_sheet == route && (!_ready || current != _visibleScope)) _close();
  }

  Future<bool> _show(
    String scope,
    List<Map<String, dynamic>> rows,
    int until,
    bool Function() valid,
  ) async {
    if (!_ready || !valid() || !host.mounted) return false;
    _close();
    final l = host.look;
    final still = l.reduced || MediaQuery.disableAnimationsOf(host.context);
    final route = RawDialogRoute<void>(
      barrierDismissible: true,
      barrierLabel: l._pick(const [
        'إغلاق',
        'Close',
        'Kapat',
        'Fermer',
        'Закрыть',
      ]),
      barrierColor: const Color(0x99000000),
      transitionDuration: Duration(milliseconds: still ? 0 : 180),
      pageBuilder: (_, _, _) => SafeArea(
        child: BusinessHistorySheet(look: l, rows: rows),
      ),
      transitionBuilder: (_, animation, _, child) => FadeTransition(
        opacity: animation,
        child: ScaleTransition(
          scale: Tween<double>(begin: .96, end: 1).animate(animation),
          child: child,
        ),
      ),
    );
    _sheet = route;
    _visibleScope = scope;
    unawaited(
      Navigator.of(host.context).push(route).whenComplete(() {
        if (_sheet == route) {
          _expiry?.cancel();
          _guard?.cancel();
          _sheet = null;
          _visibleScope = null;
        }
      }),
    );
    _expiry = Timer(
      Duration(
        milliseconds: math.max(
          0,
          until - DateTime.now().millisecondsSinceEpoch,
        ),
      ),
      _close,
    );
    _guard = Timer.periodic(const Duration(seconds: 1), (_) {
      if (_sheet != route) return;
      if (!valid()) return _close();
      unawaited(_checkSheet());
    });
    await WidgetsBinding.instance.endOfFrame;
    return valid() && route.isCurrent && _sheet == route;
  }

  void stop() {
    _close();
    _timer?.cancel();
    _generation++;
    _again = false;
  }

  void request([int retry = 0]) {
    if (!_ready) return;
    // Recheck the visible sheet before waiting for the recovery debounce.
    if (retry == 0 && _sheet != null) unawaited(_checkSheet());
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
    final all = <String, Map<String, dynamic>>{};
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
          if (_visibleScope != null && key != _visibleScope) _close();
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
          if (item is! Map) return;
          final id = item['eventId'];
          final expiry = item['expiresAtMs'];
          if (id is! String ||
              item['title'] is! String ||
              item['body'] is! String ||
              expiry is! int) {
            return;
          }
          if (expiry > DateTime.now().millisecondsSinceEpoch) {
            all[id] = Map<String, dynamic>.from(item);
          }
        }
        if (row['more'] != true) {
          if (!valid() ||
              await host.evaluate('window.__wowNoticeCurrent?.()') != scope ||
              !valid()) {
            return;
          }
          final plan = await native({
            'action': 'plan',
            'scope': scope,
            'ids': all.keys.toList(),
          });
          if (!valid() || plan is! Map || plan['ids'] is! List) return;
          final unseen = [
            for (final id in plan['ids'] as List)
              if (all.containsKey(id)) all[id]!,
          ];
          if (unseen.isEmpty) return;
          if (plan['individual'] == true) {
            while (unseen.isNotEmpty) {
              if (!valid() ||
                  await host.evaluate('window.__wowNoticeCurrent?.()') !=
                      scope ||
                  !valid()) {
                return;
              }
              final item = unseen.first;
              final status = await native({
                ...item.cast<String, Object>(),
                'action': 'post',
                'scope': scope,
                'quiet': quiet,
              });
              if (status == 'full' || status == 'disabled') break;
              unseen.removeAt(0);
              if (status == 'posted') {
                quiet = true;
                if (unseen.isNotEmpty) {
                  await Future<void>.delayed(const Duration(milliseconds: 320));
                }
              }
            }
          }
          if (unseen.isEmpty ||
              !valid() ||
              await host.evaluate('window.__wowNoticeCurrent?.()') != scope ||
              !valid()) {
            return;
          }
          final now = DateTime.now().millisecondsSinceEpoch;
          unseen.removeWhere((r) => (r['expiresAtMs'] as int) <= now);
          if (unseen.isEmpty) return;
          final until = unseen
              .map((r) => r['expiresAtMs'] as int)
              .reduce(math.min);
          if (!await _show(scope, unseen, until, valid)) return;
          if (!valid() ||
              await host.evaluate('window.__wowNoticeCurrent?.()') != scope ||
              !valid()) {
            _close();
            return;
          }
          await native({
            'action': 'presented',
            'scope': scope,
            'ids': unseen.map((r) => r['eventId'] as String).toList(),
            'expiresAtMs': until,
            'review': plan['review'] == true,
          });
          return;
        }
        if (next.compareTo(after) <= 0 || next.length != 53) return;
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
