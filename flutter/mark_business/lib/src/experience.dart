part of '../mark_business.dart';

// The app ID, account, selected language and Android task are independent.
class BusinessLook {
  final MarkApp app;
  final String language;
  final bool dark, reduced, teal;
  const BusinessLook(
    this.app,
    this.language, {
    this.dark = false,
    this.reduced = false,
    this.teal = false,
  });
  int get _index => const ['ar', 'en', 'tr', 'fr', 'ru'].indexOf(language);
  String _pick(List<String> rows) => rows[_index < 0 ? 1 : _index];
  String get name => app == MarkApp.accounting
      ? _pick(const [
          'واو للمحاسبة',
          'WOW Accounting',
          'WOW Muhasebe',
          'WOW Comptabilité',
          'WOW Бухгалтерия',
        ])
      : _pick(const [
          'واو للمبيعات',
          'WOW Sales',
          'WOW Satış',
          'WOW Ventes',
          'WOW Продажи',
        ]);
  String get title => _pick([
    'الخروج من $name؟',
    'Exit $name?',
    '$name uygulamasından çıkılsın mı?',
    'Quitter $name ?',
    'Выйти из $name?',
  ]);
  String get body => _pick(const [
    'سيبقى حسابك مسجّلًا على هذا الجهاز.',
    'You’ll stay signed in on this device.',
    'Bu cihazda oturumunuz açık kalacak.',
    'Votre session restera ouverte sur cet appareil.',
    'На этом устройстве вы останетесь в аккаунте.',
  ]);
  String get stay => _pick(const ['بقاء', 'Stay', 'Kal', 'Rester', 'Остаться']);
  String get exit => _pick(const ['خروج', 'Exit', 'Çık', 'Quitter', 'Выйти']);
  String get retry => _pick(const [
    'إعادة المحاولة',
    'Retry',
    'Tekrar dene',
    'Réessayer',
    'Повторить',
  ]);
  String get browser => _pick(const [
    'فتح بالمتصفح',
    'Open in browser',
    'Tarayıcıda aç',
    'Ouvrir dans le navigateur',
    'Открыть в браузере',
  ]);
  String get problem => _pick(const [
    'تحقّق من الاتصال ثم أعد المحاولة.',
    'Check your connection and retry.',
    'Bağlantınızı kontrol edip yeniden deneyin.',
    'Vérifiez votre connexion et réessayez.',
    'Проверьте соединение и повторите попытку.',
  ]);
  String get resumeWarning => _pick(const [
    'تأخّر ظهور الصفحة. سنحاول استعادتها تلقائيًا. إعادة تحميلها يدويًا قد تفقدك التعديلات غير المحفوظة.',
    'The page is slow to return. We will keep checking. Reloading manually may discard unsaved changes.',
    'Sayfanın dönmesi gecikti. Kontrol sürüyor. Elle yeniden yükleme kaydedilmemiş değişiklikleri silebilir.',
    'La page tarde à revenir. La vérification continue. Un rechargement manuel peut effacer vos modifications non enregistrées.',
    'Страница долго открывается. Проверка продолжается. При ручной перезагрузке можно потерять несохранённые изменения.',
  ]);
  String get crashed => _pick(const [
    'توقفت الشاشة. قد تحتاج إلى إعادة إدخال ما لم تحفظه.',
    'The screen stopped. Unsaved edits may need to be entered again.',
    'Ekran durdu. Kaydedilmemiş değişiklikleri tekrar girmeniz gerekebilir.',
    'L’écran s’est arrêté. Les modifications non enregistrées peuvent être perdues.',
    'Экран перестал отвечать. Несохранённые изменения могут быть потеряны.',
  ]);
  Color get accent => app == MarkApp.accounting
      ? (teal ? const Color(0xff0b756e) : const Color(0xff445e77))
      : const Color(0xff3e7c95);
  Color get sheet => dark ? const Color(0xff222328) : const Color(0xffffffff);
  Color get ink => dark ? const Color(0xfff1f5f7) : const Color(0xff172b35);
  Color get muted => dark ? const Color(0xffb8c9d1) : const Color(0xff536b76);
  TextDirection get direction =>
      language == 'ar' ? TextDirection.rtl : TextDirection.ltr;
  TextStyle type(double size, double weight, [Color? color]) => TextStyle(
    fontFamily: language == 'ar' ? 'Alexandria' : 'Manrope',
    package: 'mark_business',
    fontSize: size,
    color: color ?? ink,
    fontVariations: [FontVariation('wght', weight)],
  );
  Widget logo(double size) => Image.asset(
    'assets/${app.name}.png',
    package: 'mark_business',
    width: size,
    height: size,
    excludeFromSemantics: true,
    filterQuality: FilterQuality.medium,
  );
}

class BusinessStartup extends StatelessWidget {
  final BusinessLook look;
  final bool failed, slow, crashed, recovering;
  final VoidCallback retry, open;
  const BusinessStartup(
    this.look, {
    super.key,
    required this.failed,
    required this.slow,
    this.recovering = false,
    required this.crashed,
    required this.retry,
    required this.open,
  });
  @override
  Widget build(BuildContext context) {
    final l = look;
    return Directionality(
      textDirection: l.direction,
      child: ColoredBox(
        color: l.dark ? const Color(0xff111215) : const Color(0xffffffff),
        child: LayoutBuilder(
          builder: (context, box) {
            final recovery = slow || failed || recovering;
            final shortest = math.min(box.maxWidth, box.maxHeight);
            final size = math.min(shortest * .56, recovery ? 108.0 : 244.0);
            return Center(
              child: SingleChildScrollView(
                padding: const EdgeInsets.all(12),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    if (!recovering) ...[
                      l.logo(size),
                      const SizedBox(height: 12),
                    ],
                    Semantics(
                      liveRegion: true,
                      child: Text(
                        l.name,
                        style: l.type(22, 760),
                        textAlign: TextAlign.center,
                      ),
                    ),
                    if (recovery) ...[
                      const SizedBox(height: 16),
                      if (failed || recovering)
                        Semantics(
                          liveRegion: true,
                          child: Text(
                            recovering
                                ? l.resumeWarning
                                : crashed
                                ? l.crashed
                                : l.problem,
                            style: l.type(14, 470, l.muted),
                            textAlign: TextAlign.center,
                          ),
                        ),
                      const SizedBox(height: 10),
                      Wrap(
                        alignment: WrapAlignment.center,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        spacing: 10,
                        runSpacing: 8,
                        children: [
                          FilledButton(
                            style: FilledButton.styleFrom(
                              minimumSize: const Size(90, 48),
                              backgroundColor: l.accent,
                              foregroundColor: Colors.white,
                            ),
                            onPressed: retry,
                            child: Text(
                              l.retry,
                              style: l.type(14, 670, Colors.white),
                              textAlign: TextAlign.center,
                            ),
                          ),
                          TextButton(
                            style: TextButton.styleFrom(
                              minimumSize: const Size(0, 48),
                            ),
                            onPressed: open,
                            child: Text(
                              l.browser,
                              style: l.type(14, 550),
                              textAlign: TextAlign.center,
                            ),
                          ),
                        ],
                      ),
                    ],
                  ],
                ),
              ),
            );
          },
        ),
      ),
    );
  }
}

class BusinessExit extends StatelessWidget {
  final BusinessLook look;
  const BusinessExit(this.look, {super.key});
  @override
  Widget build(BuildContext context) {
    final l = look;
    final compact = MediaQuery.sizeOf(context).height < 480;
    final still = l.reduced || MediaQuery.disableAnimationsOf(context);
    final size = compact ? 74.0 : 118.0;
    Widget button(bool leave) => FilledButton(
      style: FilledButton.styleFrom(
        backgroundColor: leave ? const Color(0xffb53647) : l.accent,
        foregroundColor: Colors.white,
        minimumSize: const Size(0, 50),
        padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 9),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
      ),
      onPressed: () => Navigator.of(context).pop(leave),
      child: Text(
        leave ? l.exit : l.stay,
        style: l.type(15, leave ? 650 : 700, Colors.white),
        textAlign: TextAlign.center,
      ),
    );
    return Directionality(
      textDirection: l.direction,
      child: Center(
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 500),
            child: Material(
              color: l.sheet,
              borderRadius: BorderRadius.circular(28),
              clipBehavior: Clip.antiAlias,
              child: SingleChildScrollView(
                padding: const EdgeInsets.all(22),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    if (still)
                      l.logo(size)
                    else
                      TweenAnimationBuilder<double>(
                        tween: Tween(begin: 0, end: 860),
                        duration: const Duration(milliseconds: 860),
                        child: l.logo(size),
                        builder: (context, t, logo) {
                          final closed = math
                              .min((t - 320) / 180, (860 - t) / 180)
                              .clamp(0.0, 1.0);
                          if (closed <= 0) return logo!;
                          final x = l.app == MarkApp.accounting ? 101.5 : 103.5;
                          final y = l.app == MarkApp.accounting ? 122.5 : 123.0;
                          return Stack(
                            children: [
                              logo!,
                              Positioned.fill(
                                child: CustomPaint(painter: _Lid(x, y, closed)),
                              ),
                              Positioned.fill(
                                child: ClipOval(
                                  clipper: _EyeClip(x, y),
                                  child: Transform.scale(
                                    scaleY: 1 - closed,
                                    alignment: Alignment(
                                      x / 96 - 1,
                                      y / 96 - 1,
                                    ),
                                    child: ClipOval(
                                      clipper: _EyeClip(x, y),
                                      child: logo,
                                    ),
                                  ),
                                ),
                              ),
                            ],
                          );
                        },
                      ),
                    const SizedBox(height: 10),
                    Semantics(
                      header: true,
                      namesRoute: true,
                      child: Text(
                        l.title,
                        textAlign: TextAlign.center,
                        style: l.type(20, 760),
                      ),
                    ),
                    const SizedBox(height: 7),
                    Text(
                      l.body,
                      textAlign: TextAlign.center,
                      style: l.type(14, 450, l.muted),
                    ),
                    const SizedBox(height: 20),
                    LayoutBuilder(
                      builder: (context, box) {
                        // Keep equal controls in RTL and LTR. When either label would
                        // split, give both buttons full width without shrinking text.
                        final width = (box.maxWidth - 10) / 2 - 14;
                        bool fits(bool leave) {
                          final painter = TextPainter(
                            text: TextSpan(
                              text: leave ? l.exit : l.stay,
                              style: l.type(15, leave ? 650 : 700),
                            ),
                            textScaler: MediaQuery.textScalerOf(context),
                            textDirection: l.direction,
                          )..layout();
                          final result = painter.width.ceilToDouble() <= width;
                          painter.dispose();
                          return result;
                        }

                        if (!fits(false) || !fits(true)) {
                          return Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              button(false),
                              const SizedBox(height: 10),
                              button(true),
                            ],
                          );
                        }
                        return Row(
                          children: [
                            Expanded(child: button(false)),
                            const SizedBox(width: 10),
                            Expanded(child: button(true)),
                          ],
                        );
                      },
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
}

class _EyeClip extends CustomClipper<Rect> {
  final double x, y;
  _EyeClip(this.x, this.y);
  @override
  Rect getClip(Size s) => Rect.fromCenter(
    center: Offset(x, y) * (s.width / 192),
    width: s.width * 19 / 192,
    height: s.width * 29 / 192,
  );
  @override
  bool shouldReclip(_EyeClip old) => x != old.x || y != old.y;
}

class _Lid extends CustomPainter {
  final double x, y, closed;
  _Lid(this.x, this.y, this.closed);
  @override
  void paint(Canvas c, Size s) {
    c.scale(s.width / 192);
    final erase = Paint()
      ..shader =
          const LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [Color(0xfff7f8fb), Color(0xffeaeef4)],
          ).createShader(
            Rect.fromCenter(center: Offset(x, y), width: 22, height: 32),
          );
    c.drawOval(
      Rect.fromCenter(center: Offset(x, y), width: 22, height: 31),
      erase,
    );
    c.drawPath(
      Path()
        ..moveTo(x - 8, y + 2)
        ..quadraticBezierTo(x, y - 7, x + 8, y + 2),
      Paint()
        ..strokeWidth = 3.6
        ..strokeCap = StrokeCap.round
        ..style = PaintingStyle.stroke
        ..color = const Color(0xff252529)
            .withAlpha((255 * ((closed - .63) / .37).clamp(0, 1)).round()),
    );
  }

  @override
  bool shouldRepaint(_Lid old) => closed != old.closed;
}
