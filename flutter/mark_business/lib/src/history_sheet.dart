part of '../mark_business.dart';

class BusinessHistorySheet extends StatelessWidget {
  const BusinessHistorySheet({
    super.key,
    required this.look,
    required this.rows,
  });

  final BusinessLook look;
  final List<Map<String, dynamic>> rows;

  String get _heading {
    final count = rows.length;
    return look._pick([
      'الإشعارات الفائتة ($count)',
      count == 1 ? '1 missed notification' : '$count missed notifications',
      'Kaçırılan bildirimler ($count)',
      count == 1 ? '1 notification manquée' : '$count notifications manquées',
      'Пропущенные уведомления ($count)',
    ]);
  }

  @override
  Widget build(BuildContext context) {
    final still = look.reduced || MediaQuery.disableAnimationsOf(context);
    final scale = MediaQuery.textScalerOf(context).scale(17) / 17;
    final compact =
        MediaQuery.sizeOf(context).width < 392 * scale || scale > 1.4;
    final heading = Text(_heading, style: look.type(17, 720));
    final close = look._pick(const [
      'إغلاق',
      'Close',
      'Kapat',
      'Fermer',
      'Закрыть',
    ]);
    return Directionality(
      textDirection: look.direction,
      child: SafeArea(
        minimum: const EdgeInsets.all(12),
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 540, maxHeight: 720),
            child: Material(
              color: look.sheet,
              borderRadius: BorderRadius.circular(28),
              clipBehavior: Clip.antiAlias,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  ColoredBox(
                    color: look.accent.withValues(alpha: look.dark ? .22 : .08),
                    child: Padding(
                      padding: const EdgeInsetsDirectional.fromSTEB(
                        16,
                        10,
                        8,
                        10,
                      ),
                      child: Row(
                        children: [
                          if (!compact) ...[
                            look.logo(46),
                            const SizedBox(width: 10),
                          ],
                          Expanded(
                            child: Semantics(
                              header: true,
                              namesRoute: true,
                              // Reserve space for the list and keep Close reachable.
                              // The full title and count remain readable at large scales.
                              child:
                                  scale > 1.4 ||
                                      (compact &&
                                          MediaQuery.sizeOf(context).height <
                                              420)
                                  ? ConstrainedBox(
                                      constraints: BoxConstraints(
                                        maxHeight:
                                            MediaQuery.sizeOf(context).height *
                                            .58,
                                      ),
                                      child: SingleChildScrollView(
                                        child: heading,
                                      ),
                                    )
                                  : heading,
                            ),
                          ),
                          IconButton(
                            key: const ValueKey('history-close'),
                            tooltip: close,
                            onPressed: () => Navigator.of(context).pop(),
                            style: IconButton.styleFrom(
                              minimumSize: const Size.square(48),
                              foregroundColor: look.ink,
                              splashFactory: still
                                  ? NoSplash.splashFactory
                                  : null,
                            ),
                            icon: const Icon(Icons.close_rounded),
                          ),
                        ],
                      ),
                    ),
                  ),
                  Flexible(
                    child: ListView.separated(
                      shrinkWrap: rows.length < 5,
                      padding: const EdgeInsets.symmetric(
                        horizontal: 20,
                        vertical: 4,
                      ),
                      itemCount: rows.length,
                      separatorBuilder: (_, _) => Divider(
                        height: 1,
                        color: look.muted.withValues(alpha: .18),
                      ),
                      itemBuilder: (_, index) {
                        final row = rows[index];
                        final title = row['title'] as String;
                        final body = row['body'] as String;
                        return Semantics(
                          key: ValueKey('history-${row['eventId']}'),
                          container: true,
                          excludeSemantics: true,
                          label: '$title\n$body',
                          child: Padding(
                            padding: const EdgeInsets.symmetric(vertical: 15),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(title, style: look.type(16, 700)),
                                const SizedBox(height: 5),
                                Text(
                                  body,
                                  style: look.type(14, 480, look.muted),
                                ),
                              ],
                            ),
                          ),
                        );
                      },
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
