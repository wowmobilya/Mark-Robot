// No network call. Hand-off by the workshop, not an automated supplier order.
export function requestDrawing(items){
  const list=[...new Map(items.map(f=>[f.id,f])).values()].sort((a,b)=>a.id-b.id);
  return [
    'Doctor Sofa · Teknik belge talebi',
    'Merhaba,',
    'Listede yer alan ürünler için ürün sayfası numarasına ve varyanta göre güncel teknik doküman rica ediyoruz.',
    '• Revizyon ve yön bilgisiyle birlikte STEP modeli ve ölçülendirilmiş montaj resmi',
    '• mm biriminde 1:1 DXF delik şablonu, sıfır noktası, referans yüz ve yön',
    '• Delik merkezleri, çap, derinlik, havşa ve geçme/kör delik ayrımı',
    '• Bağlantı elemanlarının tipi, ölçüsü, adedi ve taşıyıcı için malzeme ve kalınlık şartları',
    '• Hareketli parçaların açık/kapalı konumları, çalışma boşluğu, yük ve kontrol talimatları',
    '• Uygulamada 3B gösterim ve kullanım koşulları',
    'Aynı ürün koduyla farklı ürünler bulunabildiği için lütfen sayfa numarasını da teyit edin.',
    'Teşekkürler.', '',
    ...list.map(f=>f.code+' · '+f.id+' · '+f.tr+'\r\n'+f.url+'\r\n')
  ].join('\r\n');
}
