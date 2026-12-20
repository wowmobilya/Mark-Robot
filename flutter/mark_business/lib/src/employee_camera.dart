part of '../mark_business.dart';

// Bind one request to the visible employee editor, including the account that
// opened it. The Android permission sheet may pause the app between the checks.
const _employeeCameraGuard = r'''(() => {
  if (window !== top || window.__wowEmployeeCameraTap) return;
  const selector = '#page-payroll.active .wf-staff-photo-editor button[data-pay-action="photoCamera"]';
  const account = () => {
    const s = window.WFAccountAccess?.service?.getSnapshot?.();
    return s && JSON.stringify([s.workspaceId, s.userId, s.currentAccount?.id, s.authGeneration]);
  };
  const valid = b => {
    const d = document.documentElement.dataset;
    if (!b?.isConnected || !b.matches(selector) || document.hidden ||
        d.markApp !== 'accounting' || d.wfAccountState !== 'ready' ||
        window.WFAccountAccess?.isRevalidating?.() !== false ||
        !window.WFAccountAccess.can?.('payroll.view') || !window.WFAccountAccess.can?.('payroll.edit') ||
        b.closest('[hidden],[inert],[data-wf-access-hidden]') ||
        b.getAttribute('aria-disabled') === 'true' || !b.getClientRects().length) return false;
    const style = getComputedStyle(b);
    return style.visibility === 'visible' && style.opacity !== '0' &&
      b.checkVisibility?.({checkOpacity: true, checkVisibilityCSS: true}) !== false;
  };
  let tap;
  document.addEventListener('click', event => {
    if (!event.isTrusted) return;
    const button = event.target.closest?.(selector);
    tap = valid(button) && !button.disabled
      ? {button, scope: account(), time: performance.now(), claimed: false}
      : null;
  }, true);
  Object.defineProperty(window, '__wowEmployeeCameraTap', {value: finish => {
    const current = tap;
    tap = null;
    if (!current || current.claimed !== finish || !valid(current.button) ||
        !current.scope || current.scope !== account() ||
        performance.now() - current.time > (finish ? 24000 : 3000)) return false;
    if (!finish) tap = {...current, claimed: true};
    return true;
  }});
})();''';

/// Preflight for the accounting WebView's native image input. No paths, files
/// or capture data travel through the permission channel.
Future<bool> prepareEmployeeCamera(
  MarkApp app, {
  required bool mainFrame,
  required Uri origin,
  required Uri request,
  required List<dynamic> args,
  required Future<bool> Function(bool finish) validTap,
  required Future<void> Function() resume,
}) async {
  if (app != MarkApp.accounting ||
      !mainFrame ||
      !trusted(origin) ||
      !app.contains(request) ||
      args.isNotEmpty) {
    return false;
  }
  try {
    if (!await validTap(false)) return false;
    final granted = await const MethodChannel('mark/scan')
        .invokeMethod<bool>('employeeCamera')
        .timeout(const Duration(seconds: 20));
    if (granted != true) return false;
    await resume();
    return await validTap(true);
  } catch (_) {
    return false;
  }
}
