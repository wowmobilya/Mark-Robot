part of '../mark_business.dart';

/// One short-lived health check per foreground transition. A stale callback
/// may not show recovery, touch the next page, or restart update checks.
class BusinessResumeGuard {
  Timer? _timer;
  int _generation = 0;

  void cancel() {
    _generation++;
    _timer?.cancel();
    _timer = null;
  }

  void start({
    required bool Function() active,
    required Future<bool> Function() probe,
    required VoidCallback showRecovery,
    required VoidCallback restored,
  }) {
    cancel();
    final current = _generation;
    var misses = 0;
    bool valid() => current == _generation && active();
    Future<void> check() async {
      if (!valid()) return;
      var visible = false;
      try {
        visible = await probe().timeout(const Duration(seconds: 4));
      } catch (_) {
        // The bridge can be unavailable until the platform view reattaches.
      }
      if (!valid()) return;
      if (visible) {
        restored();
        return;
      }
      misses++;
      if (misses >= 3) showRecovery();
      if (!valid()) return;
      _timer = Timer(
        Duration(
          seconds: misses < 3
              ? 2
              : misses < 7
              ? 3
              : 10,
        ),
        check,
      );
    }

    // Keep the first frame free and let rapid lock/unlock pairs coalesce.
    _timer = Timer(const Duration(milliseconds: 120), check);
  }
}
