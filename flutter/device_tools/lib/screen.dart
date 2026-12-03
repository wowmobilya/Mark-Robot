import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';

typedef DeviceAction = Future<String> Function(String action);

class DeviceTools extends StatelessWidget {
  const DeviceTools({super.key, required this.language, required this.dispatch});
  final String language;
  final DeviceAction dispatch;

  @override
  Widget build(BuildContext context) {
    const locales = [Locale('ar'), Locale('tr'), Locale('en'), Locale('fr'), Locale('ru')];
    final locale = locales.firstWhere(
      (value) => language.toLowerCase().startsWith(value.languageCode),
      orElse: () => const Locale('en'),
    );
    return MaterialApp(
      debugShowCheckedModeBanner: false,
      locale: locale,
      supportedLocales: locales,
      localizationsDelegates: GlobalMaterialLocalizations.delegates,
      theme: ThemeData(colorSchemeSeed: const Color(0xff205766), useMaterial3: true),
      home: _ToolsPage(locale.languageCode, dispatch),
    );
  }
}

class _ToolsPage extends StatefulWidget {
  const _ToolsPage(this.language, this.dispatch);
  final String language;
  final DeviceAction dispatch;
  @override
  State<_ToolsPage> createState() => _ToolsState();
}

class _ToolsState extends State<_ToolsPage> {
  static const copy = {
    'en': ['Files & location','Choose file','Open','Save a copy','Share','Find my location','Open in Maps','Close','Use basic controls','Unable to complete this action'],
    'ar': ['الملفات والموقع','اختر ملفاً','فتح','حفظ نسخة','مشاركة','تحديد موقعي','فتح في الخرائط','إغلاق','استخدام الواجهة المبسّطة','تعذّر إتمام العملية'],
    'tr': ['Dosyalar ve konum','Dosya seç','Aç','Kopyasını kaydet','Paylaş','Konumumu bul','Haritada aç','Kapat','Basit görünüm','İşlem tamamlanamadı'],
    'fr': ['Fichiers et position','Choisir un fichier','Ouvrir','Enregistrer une copie','Partager','Me localiser','Ouvrir la carte','Fermer','Vue simplifiée','Action impossible'],
    'ru': ['Файлы и местоположение','Выбрать файл','Открыть','Сохранить копию','Поделиться','Определить местоположение','Открыть карту','Закрыть','Простой вид','Не удалось выполнить действие'],
  };
  List<String> get words => copy[widget.language]!;
  String fileName = '';
  String point = '';
  String status = '';
  bool busy = false;

  Future<void> perform(String action) async {
    if (busy) return;
    setState(() {
      busy = true;
      status = '';
      if (action == 'locate') point = '';
    });
    try {
      final result = await widget.dispatch(action);
      if (!mounted) return;
      setState(() {
        if (action == 'choose' && result.isNotEmpty) fileName = result;
        if (action == 'locate') point = result;
      });
    } catch (error) {
      if (mounted) setState(() => status = error.toString().replaceFirst(RegExp(r'^.*?Error:\s*'), ''));
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final hasFile = fileName.isNotEmpty && !busy;
    return Scaffold(
      appBar: AppBar(title: Text(words[0]), actions: [
        IconButton(tooltip: words[7], icon: const Icon(Icons.close), onPressed: () => widget.dispatch('close')),
      ]),
      body: SafeArea(child: ListView(padding: const EdgeInsets.all(16), children: [
        FilledButton.icon(onPressed: busy ? null : () => perform('choose'), icon: const Icon(Icons.folder_open), label: Text(words[1])),
        if (fileName.isNotEmpty) Padding(padding: const EdgeInsets.symmetric(vertical: 8), child: Text(fileName)),
        Wrap(spacing: 8, children: [
          for (final pair in const [('open',2),('save',3),('share',4)])
            OutlinedButton(onPressed: hasFile ? () => perform(pair.$1) : null, child: Text(words[pair.$2])),
        ]),
        const Divider(height: 32),
        OutlinedButton.icon(onPressed: busy ? null : () => perform('locate'), icon: const Icon(Icons.my_location), label: Text(words[5])),
        if (point.isNotEmpty) ...[
          Directionality(textDirection: TextDirection.ltr, child: SelectableText(point, textAlign: TextAlign.center)),
          TextButton(onPressed: () => perform('map'), child: Text(words[6])),
        ],
        if (busy) const LinearProgressIndicator(),
        if (status.isNotEmpty) Semantics(liveRegion: true, child: Text(status)),
        TextButton(onPressed: () => widget.dispatch('basic'), child: Text(words[8])),
      ])),
    );
  }
}
