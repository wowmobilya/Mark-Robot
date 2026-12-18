/* Explicit daily planning. Dates are plans, and tasks never change business records. */
(function(root,factory){
  'use strict';
  if(typeof module==='object'&&module.exports)module.exports=factory;else root.WFDailyTasks=factory(root,root.WFDailyTasksCore);
})(typeof window==='object'?window:globalThis,function(root,core){
  'use strict';
  const ops=root.WFOperations,document=root.document;if(!ops||!document||!core)return null;
  const locales=['ar','tr','en','fr','ru'];
  const words={
    title:['المهام اليومية','Günlük görevler','Daily tasks','Tâches quotidiennes','Ежедневные задачи'],
    subtitle:['خطّط للعمل وسجّل ما أنجزته','İşi planlayın ve tamamlananları kaydedin','Plan your work and record what is done','Planifiez le travail et notez les tâches terminées','Планируйте работу и отмечайте выполненное'],
    add:['إضافة مهمة','Görev ekle','Add task','Ajouter une tâche','Добавить задачу'],
    newTask:['مهمة جديدة','Yeni görev','New task','Nouvelle tâche','Новая задача'],
    editTask:['تعديل المهمة','Görevi düzenle','Edit task','Modifier la tâche','Изменить задачу'],
    taskTitle:['عنوان المهمة','Görev başlığı','Task title','Titre de la tâche','Название задачи'],
    notes:['ملاحظات','Notlar','Notes','Notes','Заметки'],
    priority:['الأولوية','Öncelik','Priority','Priorité','Приоритет'],
    high:['عالية','Yüksek','High','Haute','Высокий'],
    normal:['عادية','Normal','Normal','Normale','Обычный'],
    low:['منخفضة','Düşük','Low','Basse','Низкий'],
    dueDate:['التاريخ المخطّط','Planlanan tarih','Planned date','Date prévue','Плановая дата'],
    dueTime:['وقت الموعد','Planlanan saat','Scheduled time','Heure prévue','Назначенное время'],
    dateForTime:['اختر تاريخًا للموعد.','Bir tarih seçin.','Choose a date for this time.','Choisissez une date pour cette heure.','Выберите дату для этого времени.'],
    invalidTime:['اختر وقتًا متاحًا في هذا اليوم.','Bu gün için geçerli bir saat seçin.','Choose a valid time for this date.','Choisissez une heure valide pour cette date.','Выберите допустимое время для этой даты.'],
    reminderPast:['اختر موعدًا في المستقبل لتفعيل التذكير.','Hatırlatmak için gelecekte bir zaman seçin.','Choose a future time to set a reminder.','Choisissez une date future pour le rappel.','Выберите будущее время для напоминания.'],
    remind:['ذكّرني على هذا الجهاز','Bu cihazda hatırlat','Remind me on this device','Me le rappeler sur cet appareil','Напомнить на этом устройстве'],
    reminderSet:['تذكير','Hatırlatma','Reminder','Rappel','Напоминание'],
    reminderReady:['إشعارات هذا الجهاز مفعّلة.','Bu cihazda bildirimler açık.','Notifications are enabled on this device.','Les notifications sont activées sur cet appareil.','Уведомления на этом устройстве включены.'],
    reminderApproximate:['قد يصل التذكير بعد الموعد. يمكنك السماح بالتذكير الدقيق من إعدادات أندرويد.','Hatırlatma gecikebilir. Android ayarlarında kesin hatırlatıcılara izin verebilirsiniz.','Reminders may be delayed. You can allow exact reminders in Android settings.','Le rappel peut être retardé. Autorisez les rappels exacts dans les réglages Android.','Напоминание может прийти позже. Разрешите точные напоминания в настройках Android.'],
    reminderPermission:['فعّل إشعارات الجهاز لتتلقى التذكير.','Hatırlatmaları almak için cihaz bildirimlerini açın.','Turn on device notifications to receive reminders.','Activez les notifications de l’appareil pour recevoir les rappels.','Включите уведомления устройства для получения напоминаний.'],
    reminderUnavailable:['التذكير عند إغلاق التطبيق غير متاح على هذا الجهاز.','Uygulama kapalıyken hatırlatma bu cihazda kullanılamıyor.','Reminders while the app is closed are unavailable on this device.','Les rappels lorsque l’application est fermée sont indisponibles sur cet appareil.','Напоминания при закрытом приложении на этом устройстве недоступны.'],
    reminderOther:['التذكير مرتبط بحساب زميل آخر.','Hatırlatma başka bir iş arkadaşının hesabına bağlı.','This reminder belongs to a colleague.','Ce rappel appartient à un collègue.','Это напоминание принадлежит коллеге.'],
    reminderSettings:['إعدادات الإشعارات','Bildirim ayarları','Notification settings','Paramètres de notification','Настройки уведомлений'],
    reminderSaveFailed:['حُفظت المهمة. تعذّر تجهيز التذكير على هذا الجهاز.','Görev kaydedildi. Hatırlatma bu cihazda kurulamadı.','Task saved. The reminder could not be set up on this device.','Tâche enregistrée. Le rappel n’a pas pu être configuré sur cet appareil.','Задача сохранена. На этом устройстве не удалось настроить напоминание.'],
    reminderFailed:['تعذر فتح إعدادات التذكير.','Hatırlatma ayarları açılamadı.','Could not open reminder settings.','Impossible d’ouvrir les paramètres de rappel.','Не удалось открыть настройки напоминаний.'],
    tomorrow:['غدًا','Yarın','Tomorrow','Demain','Завтра'],
    voice:['أمْلِ المهمة','Görevi sesle yaz','Dictate task','Dicter la tâche','Продиктовать задачу'],
    voiceStop:['إنهاء الإملاء','Dikteyi bitir','Finish dictating','Terminer la dictée','Завершить диктовку'],
    voiceCancel:['إلغاء الإملاء','Dikteyi iptal et','Cancel dictation','Annuler la dictée','Отменить диктовку'],
    voiceAccept:['استخدم النص','Metni kullan','Use transcript','Utiliser le texte','Использовать текст'],
    voiceReady:['راجع النص والموعد ثم احفظ المهمة.','Metni ve zamanı kontrol edip görevi kaydedin.','Review the transcript and time, then save the task.','Vérifiez le texte et l’heure, puis enregistrez la tâche.','Проверьте текст и время, затем сохраните задачу.'],
    voiceListening:['أستمع…','Dinliyorum…','Listening…','Écoute en cours…','Слушаю…'],
    voicePreparing:['جارٍ تشغيل الميكروفون…','Mikrofon açılıyor…','Starting microphone…','Démarrage du microphone…','Включаю микрофон…'],
    voiceProcessing:['جارٍ تجهيز النص…','Metin hazırlanıyor…','Preparing the transcript…','Préparation du texte…','Подготавливаю текст…'],
    voiceTimedOut:['لم يصل ردّ من الميكروفون. أعد المحاولة، أو تابع الكتابة.','Mikrofon yanıt vermedi. Tekrar deneyin veya yazmaya devam edin.','The microphone did not respond. Try again or keep typing.','Le microphone ne répond pas. Réessayez ou continuez à saisir le texte.','Микрофон не ответил. Повторите попытку или продолжите ввод.'],
    voiceBusy:['الميكروفون مشغول الآن. أعد المحاولة بعد انتهاء استخدامه.','Mikrofon şu anda meşgul. Kullanımı bittikten sonra tekrar deneyin.','The microphone is busy. Try again when it is free.','Le microphone est occupé. Réessayez quand il sera disponible.','Микрофон занят. Повторите попытку, когда он освободится.'],
    voiceApplied:['أُضيف النص إلى المهمة. راجع الحقول ثم احفظها.','Metin göreve eklendi. Alanları kontrol edip kaydedin.','Transcript added. Check the fields and save the task.','Le texte a été ajouté. Vérifiez les champs et enregistrez la tâche.','Текст добавлен. Проверьте поля и сохраните задачу.'],
    voiceMissing:['لم يصل نص واضح. أعد المحاولة أو اكتب المهمة.','Net bir metin alınamadı. Tekrar deneyin veya görevi yazın.','No clear transcript. Try again or type the task.','Aucun texte clair. Réessayez ou saisissez la tâche.','Речь не распознана. Повторите попытку или введите задачу.'],
    voiceDenied:['اسمح للميكروفون أو اكتب المهمة.','Mikrofona izin verin veya görevi yazın.','Allow the microphone or type the task.','Autorisez le microphone ou saisissez la tâche.','Разрешите доступ к микрофону или введите задачу.'],
    voiceUnavailable:['الإملاء الصوتي غير متاح. يمكنك كتابة المهمة.','Sesle yazma kullanılamıyor. Görevi yazabilirsiniz.','Dictation is unavailable. You can type the task.','La dictée est indisponible. Vous pouvez saisir la tâche.','Диктовка недоступна. Задачу можно ввести вручную.'],
    voiceBrowser:['الإملاء يستخدم خدمة التعرّف على الكلام في المتصفح.','Dikte, tarayıcının konuşma tanıma hizmetini kullanır.','Dictation uses your browser speech recognition service.','La dictée utilise la reconnaissance vocale du navigateur.','Диктовка использует службу распознавания речи браузера.'],
    status:['الحالة','Durum','Status','État','Статус'],
    open:['مفتوحة','Açık','Open','Ouverte','Открыта'],
    done:['منجزة','Tamamlandı','Done','Terminée','Выполнена'],
    cancelled:['ملغاة','İptal edildi','Cancelled','Annulée','Отменена'],
    today:['اليوم','Bugün','Today','Aujourd’hui','Сегодня'],
    overdue:['متأخرة عن الموعد','Gecikmiş','Overdue','En retard','Просрочено'],
    upcoming:['قادمة','Yaklaşan','Upcoming','À venir','Предстоящие'],
    week:['خلال 7 أيام','Önümüzdeki 7 gün','Next 7 days','7 prochains jours','Ближайшие 7 дней'],
    linkFilter:['نوع الربط','Bağlantı türü','Record link','Lien au dossier','Тип связи'],
    sort:['الترتيب','Sıralama','Sort by','Trier par','Сортировка'],
    smart:['الأهم الآن','Şimdi en önemli','What needs attention','À traiter en priorité','Что требует внимания'],
    earliest:['الموعد الأقرب','En yakın tarih','Earliest due','Échéance la plus proche','Ближайший срок'],
    newest:['الأحدث إضافة','En yeni','Newest first','Plus récentes','Сначала новые'],
    duplicate:['تكرار المهمة','Görevi çoğalt','Duplicate task','Dupliquer la tâche','Дублировать задачу'],
    copyPlan:['نسخ قائمة المهام','Görev listesini kopyala','Copy task list','Copier la liste','Скопировать список'],
    copySelected:['نسخ المحدد','Seçilenleri kopyala','Copy selection','Copier la sélection','Скопировать выбранное'],
    planCopied:['نُسخت عناوين المهام ومواعيدها.','Görev başlıkları ve tarihleri kopyalandı.','Task titles and due dates copied.','Titres et échéances copiés.','Названия и сроки скопированы.'],
    copyFailed:['تعذّر النسخ.','Kopyalanamadı.','Could not copy the list.','La copie a échoué.','Не удалось скопировать список.'],
    selectMode:['تحديد مهام','Görev seç','Select tasks','Sélectionner des tâches','Выбрать задачи'],
    stopSelection:['إنهاء التحديد','Seçimi bitir','End selection','Fin de la sélection','Завершить выбор'],
    selectVisible:['تحديد المعروض','Görünenleri seç','Select shown tasks','Sélectionner les tâches affichées','Выбрать видимые задачи'],
    selectFirstBatch:['تحديد أول 100 مهمة','İlk 100 görevi seç','Select first 100 tasks','Sélectionner les 100 premières tâches','Выбрать первые 100 задач'],
    selectedTasks:['المهام المحددة','Seçili görevler','Selected tasks','Tâches sélectionnées','Выбранные задачи'],
    reschedule:['تغيير الموعد','Tarihi değiştir','Reschedule','Replanifier','Перенести срок'],
    batchAction:['إجراء على المحدد','Seçim işlemi','Selection action','Action sur la sélection','Действие с выбранными задачами'],
    batchApply:['تطبيق على المحدد','Seçilenlere uygula','Apply to selection','Appliquer à la sélection','Применить к выбранным'],
    batchReminder:['لتغيير موعد مهمة لها تذكير، افتحها وعدّل موعدها من داخلها.','Hatırlatmalı bir görevin tarihini görev içinden değiştirin.','Open a task to reschedule it if it has a reminder.','Ouvrez une tâche avec rappel pour la replanifier.','Задачу с напоминанием можно перенести в её карточке.'],
    batchOpenOnly:['يمكن تغيير موعد المهام المفتوحة فقط.','Yalnızca açık görevler yeniden planlanabilir.','Only open tasks can be rescheduled.','Seules les tâches ouvertes peuvent être replanifiées.','Перенести можно только открытые задачи.'],
    noDate:['بلا تاريخ','Tarih yok','No date','Sans date','Без даты'],
    all:['الكل','Tümü','All','Tout','Все'],
    search:['ابحث في المهام','Görevlerde ara','Search tasks','Rechercher des tâches','Поиск задач'],
    save:['حفظ المهمة','Görevi kaydet','Save task','Enregistrer la tâche','Сохранить задачу'],
    cancel:['إغلاق دون حفظ','Kaydetmeden kapat','Close without saving','Fermer sans enregistrer','Закрыть без сохранения'],
    saving:['جارٍ الحفظ…','Kaydediliyor…','Saving…','Enregistrement…','Сохранение…'],
    saved:['تم حفظ المهمة.','Görev kaydedildi.','Task saved.','Tâche enregistrée.','Задача сохранена.'],
    removed:['تم حذف المهمة.','Görev silindi.','Task deleted.','Tâche supprimée.','Задача удалена.'],
    saveError:['تعذّر حفظ المهمة. بقيت تعديلاتك في النموذج.','Görev kaydedilemedi. Düzenlemeleriniz formda korundu.','The task could not be saved. Your edits remain in the form.','Impossible d’enregistrer la tâche. Vos modifications restent dans le formulaire.','Не удалось сохранить задачу. Изменения остались в форме.'],
    readError:['تعذّر تحميل المهام المحفوظة. أعد التحديث.','Kayıtlı görevler yüklenemedi. Yenileyin.','Saved tasks could not be loaded. Refresh and retry.','Impossible de charger les tâches enregistrées. Actualisez.','Не удалось загрузить сохранённые задачи. Обновите список.'],
    conflict:['تغيّرت هذه المهمة. راجع أحدث نسخة قبل حفظ تعديلاتك.','Bu görev değişti. Kaydetmeden önce en son sürümü inceleyin.','This task changed. Review the latest version before saving your edits.','Cette tâche a changé. Consultez la dernière version avant d’enregistrer.','Эта задача изменилась. Проверьте последнюю версию перед сохранением.'],
    reload:['تحميل أحدث نسخة','Son sürümü yükle','Load latest version','Charger la dernière version','Загрузить последнюю версию'],
    required:['أدخل عنوانًا للمهمة.','Bir görev başlığı girin.','Enter a task title.','Saisissez un titre.','Введите название задачи.'],
    invalidDate:['اختر تاريخًا صحيحًا.','Geçerli bir tarih seçin.','Choose a valid date.','Choisissez une date valide.','Выберите корректную дату.'],
    capacity:['وصلت إلى حد المهام المحفوظة. احذف مهمة قديمة قبل الإضافة.','Kayıtlı görev sınırına ulaşıldı. Eklemeden önce eski bir görevi silin.','The task limit has been reached. Delete an old task before adding another.','La limite de tâches est atteinte. Supprimez une ancienne tâche avant d’en ajouter une.','Достигнут лимит задач. Удалите старую задачу перед добавлением новой.'],
    edit:['تعديل','Düzenle','Edit','Modifier','Изменить'],
    complete:['تم الإنجاز','Tamamlandı olarak işaretle','Mark done','Marquer terminée','Отметить выполненной'],
    reopen:['إعادة الفتح','Yeniden aç','Reopen','Rouvrir','Открыть снова'],
    delete:['حذف','Sil','Delete','Supprimer','Удалить'],
    askDelete:['حذف هذه المهمة؟','Bu görev silinsin mi?','Delete this task?','Supprimer cette tâche ?','Удалить эту задачу?'],
    confirmDelete:['حذف المهمة','Görevi sil','Delete task','Supprimer la tâche','Удалить задачу'],
    keep:['الاحتفاظ بها','Sakla','Keep task','Conserver','Сохранить задачу'],
    extraDetails:['تفاصيل إضافية','Ek ayrıntılar','More details','Détails supplémentaires','Дополнительные сведения'],
    escapeDirty:['لديك تعديلات في هذه المهمة. احفظها أو اختر الإغلاق دون حفظ.','Bu görevde değişiklikler var. Kaydedin veya kaydetmeden kapatın.','This task has changes. Save them or choose Close without saving.','Cette tâche a été modifiée. Enregistrez-la ou choisissez Fermer sans enregistrer.','В задаче есть изменения. Сохраните их или выберите закрытие без сохранения.'],
    results:['المهام المطابقة','Eşleşen görevler','Matching tasks','Tâches correspondantes','Найденные задачи'],
    clearSelection:['عرض قائمة المهام','Görev listesini göster','Show task list','Afficher la liste des tâches','Показать список задач'],
    referenceKind:['ربط بسجل اختياري','İsteğe bağlı kayıt bağlantısı','Optional record link','Lien facultatif vers un dossier','Связать с записью (необязательно)'],
    none:['بدون ربط','Bağlantı yok','No link','Aucun lien','Без связи'],
    invoice:['فاتورة','Fatura','Invoice','Facture','Счёт'],
    product:['منتج','Ürün','Product','Produit','Товар'],
    customer:['عميل','Müşteri','Customer','Client','Клиент'],
    referenceSearch:['ابحث عن السجل','Kayıt ara','Find a record','Rechercher un dossier','Найти запись'],
    reference:['السجل المرتبط','Bağlantılı kayıt','Linked record','Dossier lié','Связанная запись'],
    choose:['اختر سجلًا','Bir kayıt seçin','Choose a record','Choisissez un dossier','Выберите запись'],
    referenceLimit:['تظهر أول 100 نتيجة. ضيّق البحث للوصول إلى السجل.','İlk 100 sonuç gösterilir. Kaydı bulmak için aramayı daraltın.','The first 100 matches are shown. Narrow the search to find the record.','Les 100 premiers résultats sont affichés. Affinez la recherche.','Показаны первые 100 результатов. Уточните поиск.'],
    unavailable:['السجل الأصلي غير متاح','Asıl kayıt mevcut değil','Original record unavailable','Dossier initial indisponible','Исходная запись недоступна'],
    empty:['لا توجد مهام محفوظة. أضف أول مهمة عند الحاجة.','Kayıtlı görev yok. Gerektiğinde ilk görevinizi ekleyin.','No saved tasks yet. Add your first task when needed.','Aucune tâche enregistrée. Ajoutez-en une lorsque nécessaire.','Сохранённых задач пока нет. Добавьте первую задачу при необходимости.'],
    noMatch:['لا توجد مهام تطابق عوامل التصفية.','Filtrelerle eşleşen görev yok.','No tasks match these filters.','Aucune tâche ne correspond aux filtres.','Нет задач по выбранным фильтрам.'],
    more:['عرض المزيد','Daha fazla göster','Show more','Afficher plus','Показать ещё'],
    refresh:['تحديث المهام','Görevleri yenile','Refresh tasks','Actualiser les tâches','Обновить задачи']
  };
  const t=key=>words[key]?.[Math.max(0,locales.indexOf(ops.locale()))]||key;
  const titles=key=>Object.fromEntries(locales.map((lang,index)=>[lang,words[key][index]]));
  const make=(tag,className,value)=>{const node=document.createElement(tag);if(className)node.className=className;if(value!==undefined)node.textContent=String(value);return node;};
  const labels=new Map(),captions=new WeakMap(),ui={inputs:{},filterInputs:{}};
  const labelled=(tag,className,key)=>{const node=make(tag,className,t(key));labels.set(node,key);return node;};
  const glyphs={
    add:'M12 5v14M5 12h14',check:'m5 12 4 4L19 6',edit:'m14 6 4 4M4 20l4-1 12-12-3-3L5 16z',
    delete:'M4 7h16M10 7V4h4v3M7 7l1 13h8l1-13M10 10v6m4-6v6',
    refresh:'M20 7v5h-5M4 17v-5h5M6 9a7 7 0 0 1 12-3l2 2M4 16l2 2a7 7 0 0 0 12-3',
    reopen:'M9 9H4V4m0 5 4-4a8 8 0 1 1 0 14',
    clock:'M12 8v4l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
    calendar:'M5 6h14v14H5zM5 10h14M8 4v4m8-4v4',
    bell:'M5 17h14l-2-3v-3a5 5 0 0 0-10 0v3zM10 20h4',
    mic:'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM6 11a6 6 0 0 0 12 0m-6 6v4m-3 0h6',
    close:'m6 6 12 12m0-12L6 18',
    alert:'M12 8v5m0 3h.01M12 4l9 16H3z',copy:'M9 9h11v11H9zM15 4H4v11',
    select:'M4 4h16v16H4zM8 12l3 3 5-6'
  };
  const buttonIcon={add:'add',edit:'edit',save:'check',complete:'check',reopen:'reopen',reload:'refresh',
    refresh:'refresh',voice:'mic',voiceAccept:'check',voiceCancel:'close',delete:'delete',confirmDelete:'delete',
    keep:'check',close:'close',reminderSettings:'bell',duplicate:'copy',copyPlan:'copy',selectMode:'select',batchApply:'check'};
  function icon(name){
    if(!document.createElementNS)return make('span','wf-task-icon');
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
    for(const [key,value] of Object.entries({class:'wf-task-icon',viewBox:'0 0 24 24',fill:'none',
      stroke:'currentColor','stroke-width':'1.75','stroke-linecap':'round','stroke-linejoin':'round',
      'aria-hidden':'true',focusable:'false'}))svg.setAttribute(key,value);
    path.setAttribute('d',glyphs[name]);svg.append(path);return svg;
  }
  function button(key,action,kind=key,className='btn btn-s'){
    const node=make('button',className),caption=labelled('span','wf-task-action-label',key);
    node.type='button';node.dataset.wfTaskAction=kind;captions.set(node,caption);
    if(buttonIcon[kind])node.append(icon(buttonIcon[kind]));
    node.append(caption);
    const permission=['delete','confirmDelete'].includes(kind)?'tasks.delete':
      ['add','edit','save','complete','reopen','reload','voice','voiceAccept','today','tomorrow','duplicate','selectMode','batchApply'].includes(kind)?'tasks.edit':null;
    if(permission)node.dataset.wfPermission=permission;
    node.addEventListener('click',event=>{if(node.disabled||(permission&&!allow(permission)))return;return action(event);});
    return node;
  }
  let editing=null,busy=false,readSequence=0,message='',pendingDelete=null,referenceChoices=new Map(),visible=30,unique=0;
  const defaults={query:'',status:'open',due:'all',priority:'all',link:'all',sort:'priority',id:''};
  const filters={...defaults};
  const selection=new Map();
  let selecting=false, renderedRows=[];
  const metricFilters={
    open:{status:'open',due:'all',symbol:'clock'},today:{status:'open',due:'today',symbol:'calendar'},
    overdue:{status:'open',due:'overdue',symbol:'alert'},done:{status:'done',due:'all',symbol:'check'}
  };
  const rowButtons=new Map(),metrics=new Map();
  let dialogOrigin=null,dialogFeedback='',temporarilyLocked=false;
  const voiceLanguage={ar:'ar-SY',tr:'tr-TR',en:'en-US',fr:'fr-FR',ru:'ru-RU'};
  const VoiceRecognition=/MarkRobotAndroid/i.test(root.navigator?.userAgent||'')?null:
    root.SpeechRecognition||root.webkitSpeechRecognition;
  let dictation=null,transcript='',voiceState='',pendingNew=false,reminderError=false,lastReadScope;
  const voicePort=()=>root.MarkDailyTaskSpeechPort;
  const state=()=>ops.state()||{};
  const permitted=permission=>root.WFAccountAccess?.can?.(permission)!==false;
  const allow=permission=>permitted(permission)&&root.WFAccountAccess?.allow?.(permission)!==false;
  const usable=()=>permitted('tasks.view')&&!['checking','locked'].includes(document.documentElement?.dataset?.wfAccountState);
  const sessionIdentity=()=>{
    const cloud=root.WFCloud?.getSnapshot?.();
    return JSON.stringify([root.WFAccountAccess?.actor?.()?.id||'',cloud?.workspaceId||'',
      cloud?.userId||'',cloud?.sessionVersion||'']);
  };
  const session=()=>usable()?sessionIdentity():null;
  const reminderOwner=()=>root.WFAccountAccess?.actor?.()?.id||'';
  const canSetReminder=()=>!!reminderOwner()||root.WFCloud?.getSnapshot?.()?.mode!=='remote';
  const reminderBelongsToOther=()=>!!editing?.data.reminderOwner&&editing.data.reminderOwner!==reminderOwner();
  const today=()=>core.localDay(new Date());
  const dirty=()=>editing&&JSON.stringify(editing.data)!==editing.baseline;
  function getEntries(options={}){
    const rows=usable()?core.filter(state().settings,{today:today(),now:Date.now(),...options}):[];
    return Object.freeze(options.id?rows.filter(row=>row.id===options.id):rows);
  }
  function getSummary(){return core.summary(usable()?state().settings:{},today(),Date.now());}
  function signalChange(revision){
    try{root.dispatchEvent?.(new root.CustomEvent('wf-daily-tasks-change',{detail:{revision}}));}catch(_){}
  }
  function publish(saved){
    readSequence++;const current=state(),before=current.settings?.[core.field];
    if(!before||before.revision<=saved.revision)current.settings={...(current.settings||{}),[core.field]:saved};
    signalChange(saved.revision);
  }
  async function readLatest(){
    const scope=session();if(scope===null)return false;
    if(typeof root.wfReadRaw!=='function')return true;
    const sequence=++readSequence;
    try{
      const stored=await root.wfReadRaw('settings','get','main');if(sequence!==readSequence||scope!==session())return false;
      const snapshot=core.data(stored);const settings={...(state().settings||{})};
      if(Object.hasOwn(stored||{},core.field))settings[core.field]=stored[core.field];else delete settings[core.field];
      const previous=state().settings?.[core.field];state().settings=settings;
      const changed=lastReadScope!==scope||(previous?.revision??0)!==snapshot.revision;
      lastReadScope=scope;
      if(changed)signalChange(snapshot.revision);
      return true;
    }catch(_){if(scope===session()&&sequence===readSequence)message='readError';return false;}
  }
  function errorMessage(cause){return ({TASK_CHANGED:'conflict',MISSING_TASK:'conflict',INVALID_TASKS:'readError',INVALID_TITLE:'required',INVALID_DATE:'invalidDate',INVALID_TIME:'invalidTime',DATE_FOR_TIME:'dateForTime',INVALID_REMINDER:'invalidTime',TASK_CAPACITY:'capacity',TASK_BATCH_REMINDER:'batchReminder',TASK_BATCH_STATUS:'batchOpenOnly'})[cause?.message]||'saveError';}
  async function commit(intent,authorizeReminder=false){
    const scope=session();
    if(scope===null||busy||!allow(intent.type==='delete'?'tasks.delete':'tasks.edit'))return false;
    const reminders=root.WFDailyTasksReminders;
    const reminderScope=authorizeReminder?reminders?.scope?.():null;
    busy=true;message='saving';render();
    try{
      const result=await core.commit(intent,{writeBatch:operations=>root.wfWriteBatch(operations),publish:saved=>{
        if(scope===session())publish(saved);
      }});
      if(scope!==session())return false;
      let authorizationFailed=false;
      if(authorizeReminder&&result&&reminderScope){
        try{authorizationFailed=reminders?.authorize?.(result,reminderScope)===false;}catch(_){authorizationFailed=true;}
      }
      message=intent.type==='delete'?'removed':authorizationFailed?'reminderSaveFailed':'saved';return true;
    }catch(cause){
      if(scope!==session())return false;
      if(['TASK_CHANGED','MISSING_TASK'].includes(cause?.message))await readLatest();
      if(scope===session())message=errorMessage(cause);
      return false;
    }finally{busy=false;render();}
  }
  function assignFields(){
    for(const key of ['title','notes','priority','dueDate','dueTime','status'])ui.inputs[key].value=editing.data[key];
    ui.inputs.remind.checked=editing.data.remind&&!reminderBelongsToOther();
    ui.extraDetails.open=!!(editing.data.notes||editing.data.reference||
      editing.data.priority!=='normal'||editing.data.status!=='open');
    ui.inputs.referenceKind.value=editing.data.reference?.kind||'';ui.inputs.referenceSearch.value='';referenceOptions();
  }
  async function begin(id,duplicate=false){
    if(!usable()||!allow('tasks.edit')||busy)return false;
    cancelDictation(true);dialogFeedback='';
    busy=true;render();const loaded=await readLatest();busy=false;
    if(!loaded||(page.page&&!page.page.classList.contains('active'))){render();return false;}
    const row=id?getEntries().find(item=>item.id===id):null;
    if(id&&!row){message='conflict';render();return;}
    const data=row?{title:row.title,notes:row.notes,priority:row.priority,dueDate:row.dueDate,dueTime:row.dueTime,remind:row.remind,reminderOwner:row.reminderOwner,status:row.status,reference:row.reference?{...row.reference}:null}:{title:'',notes:'',priority:'normal',dueDate:'',dueTime:'',remind:false,reminderOwner:'',status:'open',reference:null};
    if(duplicate)Object.assign(data,{dueDate:'',dueTime:'',remind:false,reminderOwner:'',status:'open'});
    editing={id:!duplicate&&row?.id||'wf-task-'+(root.wfNewRecordId?.()||root.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+(++unique)),revision:duplicate?undefined:row?.revision,creating:duplicate||!row,duplicate,data,baseline:JSON.stringify(data),reminderTouched:false};
    message='';pendingDelete=null;dialogOrigin=id?{id,action:duplicate?'duplicate':'edit'}:null;
    assignFields();render();ui.editorBody.scrollTop=0;ui.inputs.title.focus?.({preventScroll:true});
  }
  async function save(){
    if(!usable()||!allow('tasks.edit')||!editing||busy)return false;
    dialogFeedback='';
    if(!editing.data.title.trim()){message='required';render();ui.inputs.title.focus?.();return;}
    const draft=editing.data,due=core.localDueAt(draft);
    if(draft.dueTime&&due===null){
      message=draft.dueDate?'invalidTime':'dateForTime';render();ui.inputs[draft.dueDate?'dueTime':'dueDate'].focus?.();return;
    }
    const baseline=JSON.parse(editing.baseline);
    if(draft.remind&&due<=Date.now()&&(editing.creating||!baseline.remind||baseline.dueDate!==draft.dueDate||baseline.dueTime!==draft.dueTime)){
      message='reminderPast';render();ui.inputs.dueTime.focus?.();return;
    }
    cancelDictation(true);
    const captured=editing,at=new Date().toISOString();
    const intent=captured.creating?{type:'create',task:{id:captured.id,...captured.data},at}:{type:'update',id:captured.id,expectedRevision:captured.revision,patch:{...captured.data},at};
    const timingChanged=draft.dueDate!==baseline.dueDate||draft.dueTime!==baseline.dueTime;
    const rememberedHere=(draft.remind&&!reminderBelongsToOther())||(baseline.remind&&
      (!baseline.reminderOwner||baseline.reminderOwner===reminderOwner()));
    if(await commit(intent,captured.reminderTouched||timingChanged&&rememberedHere)){
      editing=null;dialogFeedback='';render();restoreDialogFocus();
    }
  }
  function renderVoice(){
    if(!ui.voice)return;
    const phase=dictation?.phase;
    captions.get(ui.voice.mic).textContent=t(phase==='preparing'?'voiceCancel':phase==='processing'?'voiceProcessing':phase?'voiceStop':'voice');
    ui.voice.mic.disabled=busy||phase==='processing'||(!voicePort()&&!VoiceRecognition);
    ui.voice.mic.dataset.listening=String(!!dictation);
    ui.voice.cancel.hidden=(!dictation&&!transcript)||phase==='preparing';
    ui.voice.accept.hidden=!transcript;
    ui.voice.accept.disabled=busy||!permitted('tasks.edit');
    ui.voice.review.hidden=!transcript;ui.voice.review.textContent=transcript;
    ui.voice.status.textContent=voiceState?t(voiceState):!voicePort()?(VoiceRecognition?t('voiceBrowser'):t('voiceUnavailable')):'';
  }
  function cancelDictation(clearReview){
    const run=dictation;dictation=null;
    if(clearReview){transcript='';voiceState='';}
    if(run){
      root.clearTimeout?.(run.timeout);
      try{
        if(run.port){run.port.onmessage=null;run.port.postMessage(JSON.stringify({id:run.id,action:'cancel',lang:run.language}));}
        else run.recognition.abort();
      }catch(_){}
    }
    renderVoice();
  }
  function watchDictation(run,wait){
    root.clearTimeout?.(run.timeout);
    run.timeout=root.setTimeout?.(()=>{
      if(run!==dictation)return;
      cancelDictation(false);
      voiceState='voiceTimedOut';renderVoice();
    },wait);
  }
  function sameDictation(run){
    return run===dictation&&editing===run.editor&&run.scope===session()&&usable()
      &&permitted('tasks.edit')&&!document.hidden&&pageActive()&&dialogIsOpen(ui.editor);
  }
  function receiveDictation(run,status,result){
    if(!sameDictation(run))return;
    if(status==='started'){
      if(run.phase!=='preparing')return;
      run.phase='listening';watchDictation(run,55000);voiceState='voiceListening';renderVoice();return;
    }
    root.clearTimeout?.(run.timeout);
    dictation=null;if(run.port)run.port.onmessage=null;
    const content=typeof result==='string'?result.trim().slice(0,1000):'';
    transcript=status==='result'?content:'';
    if(status==='cancelled')voiceState='';
    else if(transcript)voiceState='voiceReady';
    else voiceState=({denied:'voiceDenied',busy:'voiceBusy',no_match:'voiceMissing',result:'voiceMissing'})[status]||'voiceUnavailable';
    renderVoice();
  }
  function startDictation(){
    if(!editing||busy||!usable()||!allow('tasks.edit')||document.hidden)return;
    if(dictation){
      if(dictation.phase==='preparing'){cancelDictation(true);return;}
      if(dictation.phase==='processing')return;
      try{
        const run=dictation;
        const {port,id,language,recognition}=run;
        run.phase='processing';watchDictation(run,8000);voiceState='voiceProcessing';renderVoice();
        if(port)port.postMessage(JSON.stringify({id,action:'stop',lang:language}));
        else recognition.stop();
      }catch(_){cancelDictation(true);voiceState='voiceUnavailable';renderVoice();}
      return;
    }
    const port=voicePort(),language=ops.locale();
    const run={port,language,editor:editing,scope:session(),phase:'preparing',
      id:'task-voice-'+(root.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+(++unique))};
    dictation=run;transcript='';voiceState='voicePreparing';watchDictation(run,55000);renderVoice();
    try{
      if(port){
        port.onmessage=event=>{
          let message;
          try{message=JSON.parse(event.data);}catch(_){return;}
          if(message?.id===run.id)receiveDictation(run,message.status,message.text);
        };
        port.postMessage(JSON.stringify({id:run.id,action:'listen',lang:language}));
        return;
      }
      const recognition=run.recognition=new VoiceRecognition();
      recognition.lang=voiceLanguage[language]||voiceLanguage.en;
      recognition.continuous=false;recognition.interimResults=false;
      recognition.onstart=()=>receiveDictation(run,'started');
      recognition.onresult=event=>receiveDictation(run,'result',event.results[event.resultIndex]?.[0]?.transcript);
      recognition.onerror=event=>receiveDictation(run,({
        'not-allowed':'denied','service-not-allowed':'denied','no-speech':'no_match',aborted:'cancelled'
      })[event.error]||'unavailable');
      recognition.onend=()=>receiveDictation(run,'no_match');
      recognition.start();
    }catch(_){receiveDictation(run,'unavailable');}
  }
  function acceptTranscript(){
    if(!transcript||!editing||!usable()||!allow('tasks.edit'))return;
    const next=core.parseDictation(transcript,ops.locale());
    editing.data.title=next.title;ui.inputs.title.value=next.title;
    if(next.dueDate){
      editing.data.dueDate=next.dueDate;editing.data.dueTime=next.dueTime;
      ui.inputs.dueDate.value=next.dueDate;ui.inputs.dueTime.value=next.dueTime;
      if(!next.dueTime){editing.data.remind=false;editing.data.reminderOwner='';ui.inputs.remind.checked=false;}
    }
    transcript='';voiceState='voiceApplied';renderVoice();renderReminder();
    ui.inputs.title.focus?.({preventScroll:true});
  }
  function setEditorDate(days){
    if(!editing)return;
    const date=new Date();date.setDate(date.getDate()+days);
    const value=core.localDay(date);
    ui.inputs.dueDate.value=value;editing.data.dueDate=value;
    renderReminder();
  }
  function reminderStatus(){
    return root.WFDailyTasksReminders?.status?.()||'unavailable';
  }
  function renderReminder(){
    if(!ui.reminder)return;
    const status=reminderStatus(),ready=({ready:'reminderReady',approximate:'reminderApproximate',
      permission:'reminderPermission',unavailable:'reminderUnavailable'})[status]||'reminderUnavailable';
    const other=reminderBelongsToOther();
    ui.reminder.status.textContent=t(other?'reminderOther':reminderError?'reminderFailed':ready);
    ui.reminder.status.dataset.status=other?'other':status;
    ui.reminder.enable.hidden=other||!['permission','approximate'].includes(status);
    ui.inputs.remind.disabled=busy||other||!canSetReminder()||!editing?.data.dueDate||!editing?.data.dueTime
      ||editing?.data.status!=='open';
    ui.today.disabled=ui.tomorrow.disabled=busy;
    const tomorrow=new Date();tomorrow.setDate(tomorrow.getDate()+1);
    ui.today.setAttribute('aria-pressed',String(editing?.data.dueDate===today()));
    ui.tomorrow.setAttribute('aria-pressed',String(editing?.data.dueDate===core.localDay(tomorrow)));
  }
  async function enableReminder(){
    reminderError=false;
    try{await root.WFDailyTasksReminders?.enable?.();}catch(_){reminderError=true;}
    renderReminder();
  }
  async function changeStatus(row,status){await commit({type:'update',id:row.id,expectedRevision:row.revision,patch:{status},at:new Date().toISOString()});}
  function sourceRows(kind){
    const current=state(),source=kind==='invoice'?current.invoices:kind==='product'?current.products:kind==='customer'?current.companies:[];
    return (Array.isArray(source)?source:[]).filter(row=>row&&row.id!=null).map(row=>({kind,id:String(row.id),label:String(kind==='invoice'?[row.invNo,row.companyName||row.buyerName].filter(Boolean).join(' · '):row.name||row.buyerName||row.id).slice(0,600)}));
  }
  function referenceOptions(){
    if(!editing)return;
    const kind=ui.inputs.referenceKind.value,query=ui.inputs.referenceSearch.value.trim().toLocaleLowerCase(),selected=editing.data.reference;
    const all=sourceRows(kind),found=all.filter(row=>!query||row.label.toLocaleLowerCase().includes(query)),shown=found.slice(0,100);
    if(selected?.kind===kind&&!shown.some(row=>row.id===selected.id))shown.unshift(all.find(row=>row.id===selected.id)||selected);
    referenceChoices=new Map(shown.map(row=>[row.id,row]));ui.inputs.reference.replaceChildren();
    const empty=make('option','',t('choose'));empty.value='';ui.inputs.reference.append(empty);
    for(const row of shown){const option=make('option','',row.label);option.value=row.id;ui.inputs.reference.append(option);}
    ui.inputs.reference.value=selected?.kind===kind?selected.id:'';
    ui.referenceFields.hidden=!kind;ui.referenceHint.hidden=found.length<=100;ui.referenceHint.textContent=t('referenceLimit');
  }
  function field(key,labelKey,tag='input',type='text'){
    const group=make('div','wf-task-field'),label=labelled('label','',labelKey);label.htmlFor='wfTask-'+key;
    const input=make(tag,'fi');input.id='wfTask-'+key;input.dataset.wfTaskField=key;if(tag==='input')input.type=type;
    ui.inputs[key]=input;group.append(label,input);return group;
  }
  function options(input,values){for(const value of values){const option=labelled('option','',value.key||value);option.value=value.value??value;input.append(option);}}
  function filterField(key,labelKey,values){
    const group=make('div','wf-task-filter'),label=labelled('label','',labelKey);label.htmlFor='wfTaskFilter-'+key;
    const input=make(values?'select':'input','fi');input.id='wfTaskFilter-'+key;input.dataset.wfTaskFilter=key;if(!values)input.type='search';else options(input,values);
    input.value=filters[key];input.addEventListener(values?'change':'input',()=>{
      filters.id='';filters[key]=input.value;visible=30;selection.clear();renderList();
    });ui.filterInputs[key]=input;group.append(label,input);return group;
  }
  const page=ops.register({id:'daily-tasks',parent:'dashboard',title:titles('title'),subtitle:titles('subtitle'),onEnter:async()=>{
    const create=pendingNew;pendingNew=false;
    if(create&&!editing){await begin();return;}
    await readLatest();render();
    if(create)ui.inputs.title.focus?.({preventScroll:true});
  },onLanguage:()=>{
    cancelDictation(true);for(const [node,key]of labels)node.textContent=t(key);
    if(editing)referenceOptions();render();
  }});
  ui.add=button('add',()=>begin(),'add','btn btn-p');ui.refresh=button('refresh',async()=>{await readLatest();render();});page.actions.append(ui.add,ui.refresh);
  const host=make('section','wf-daily-tasks');ui.notice=make('p','wf-task-notice');ui.notice.setAttribute('role','status');ui.notice.setAttribute('aria-live','polite');
  ui.metrics=make('div','wf-task-metrics');
  for(const [key,{symbol}] of Object.entries(metricFilters)){
    const control=make('button','wf-task-metric'),count=make('strong');
    control.type='button';control.dataset.wfTaskMetric=key;
    control.append(icon(symbol),count,labelled('span','',key));
    control.addEventListener('click',()=>{setMetric(key);renderList();});
    metrics.set(key,{control,count});ui.metrics.append(control);
  }
  const toolbar=make('div','wf-task-toolbar');toolbar.append(filterField('query','search'),
    filterField('status','status',['all','open','done','cancelled']),
    filterField('due','dueDate',['all','today','overdue','week','upcoming',{value:'none',key:'noDate'}]),
    filterField('priority','priority',['all','high','normal','low']),
    filterField('link','linkFilter',['all','invoice','product','customer','none']),
    filterField('sort','sort',['priority','smart','earliest','newest']));
  ui.editor=make('dialog','wf-task-editor');ui.editor.hidden=true;
  ui.editor.setAttribute('aria-labelledby','wfTaskEditorTitle');
  const editorHead=make('header','wf-task-dialog-head');
  ui.editorHeading=make('h2');ui.editorHeading.id='wfTaskEditorTitle';
  editorHead.append(icon('edit'),ui.editorHeading);
  ui.editorBody=make('div','wf-task-dialog-body');
  ui.editorNotice=make('p','wf-task-dialog-notice');ui.editorNotice.setAttribute('role','status');
  const grid=make('div','wf-task-editor-grid');const titleField=field('title','taskTitle');titleField.className+=' wf-task-wide';ui.inputs.title.maxLength=160;ui.inputs.title.required=true;
  const notesField=field('notes','notes','textarea');notesField.className+=' wf-task-wide';ui.inputs.notes.maxLength=2000;ui.inputs.notes.rows=3;
  const dateField=field('dueDate','dueDate','input','date');
  const quickDates=make('div','wf-task-quick-dates');
  ui.today=button('today',()=>setEditorDate(0));ui.tomorrow=button('tomorrow',()=>setEditorDate(1));
  quickDates.append(ui.today,ui.tomorrow);dateField.append(quickDates);
  const dueTimeField=field('dueTime','dueTime','input','time');
  const voice=make('div','wf-task-voice wf-task-wide'),voiceControls=make('div','wf-task-voice-controls');
  ui.voice={mic:button('voice',startDictation),cancel:button('voiceCancel',()=>cancelDictation(true)),
    accept:button('voiceAccept',acceptTranscript),status:make('p','wf-task-voice-status'),
    review:make('p','wf-task-voice-review')};
  ui.voice.mic.dataset.markDailyTaskMic='';ui.voice.mic.dataset.wfTaskIcon='mic';ui.voice.accept.dataset.wfTaskIcon='check';
  ui.voice.status.setAttribute('role','status');ui.voice.review.dir='auto';
  voiceControls.append(ui.voice.mic,ui.voice.cancel,ui.voice.accept);voice.append(voiceControls,ui.voice.status,ui.voice.review);
  const reminder=make('div','wf-task-reminder wf-task-wide'),reminderSwitch=make('label','wf-task-reminder-switch');
  ui.inputs.remind=make('input');ui.inputs.remind.type='checkbox';ui.inputs.remind.dataset.wfTaskField='remind';
  reminderSwitch.append(ui.inputs.remind,labelled('span','','remind'));
  ui.reminder={status:make('p','wf-task-reminder-status'),enable:button('reminderSettings',enableReminder)};
  ui.reminder.enable.setAttribute('data-mark-daily-task-reminders-enable','');
  ui.reminder.status.setAttribute('role','status');reminder.append(reminderSwitch,ui.reminder.status,ui.reminder.enable);
  const extraGrid=make('div','wf-task-details-grid');
  ui.extraDetails=make('details','wf-task-details wf-task-wide');
  ui.extraDetails.append(labelled('summary','','extraDetails'),extraGrid);
  grid.append(titleField,voice,dateField,dueTimeField,reminder,ui.extraDetails);
  extraGrid.append(notesField,field('priority','priority','select'),field('status','status','select'),
    field('referenceKind','referenceKind','select'));
  options(ui.inputs.priority,['normal','high','low']);options(ui.inputs.status,['open','done','cancelled']);options(ui.inputs.referenceKind,[{value:'',key:'none'},'invoice','product','customer']);
  ui.referenceFields=make('div','wf-task-reference-fields wf-task-wide');ui.referenceFields.append(field('referenceSearch','referenceSearch','input','search'),field('reference','reference','select'));ui.referenceHint=make('p','wf-ops-muted');ui.referenceFields.append(ui.referenceHint);extraGrid.append(ui.referenceFields);
  for(const key of ['title','notes','dueDate','dueTime','priority','status']){
    const changed=()=>{
      if(!editing)return;
      editing.data[key]=ui.inputs[key].value;
      if(['dueDate','dueTime','status'].includes(key)){
        if(!editing.data.dueDate||!editing.data.dueTime){
          editing.data.remind=false;editing.data.reminderOwner='';ui.inputs.remind.checked=false;
        }
        renderReminder();
      }
    };
    ui.inputs[key].addEventListener(['priority','status'].includes(key)?'change':'input',changed);
    if(['dueDate','dueTime'].includes(key))ui.inputs[key].addEventListener('change',changed);
  }
  ui.inputs.remind.addEventListener('change',()=>{
    if(!editing||ui.inputs.remind.disabled||!usable()||!allow('tasks.edit'))return;
    editing.reminderTouched=true;editing.data.remind=ui.inputs.remind.checked;
    editing.data.reminderOwner=editing.data.remind?reminderOwner():'';
  });
  ui.inputs.title.addEventListener('keydown',event=>{
    if(event.key==='Enter'&&!event.isComposing&&!dictation&&!transcript){event.preventDefault();save();}
  });
  ui.inputs.referenceKind.addEventListener('change',()=>{if(editing){editing.data.reference=null;ui.inputs.referenceSearch.value='';referenceOptions();}});
  ui.inputs.referenceSearch.addEventListener('input',referenceOptions);ui.inputs.reference.addEventListener('change',()=>{if(editing)editing.data.reference=referenceChoices.get(ui.inputs.reference.value)?{...referenceChoices.get(ui.inputs.reference.value)}:null;});
  const editorActions=make('footer','wf-task-editor-actions');
  ui.save=button('save',save,'save','btn btn-p');ui.close=button('cancel',closeEditor,'close');
  ui.reload=button('reload',()=>editing&&begin(editing.id));editorActions.append(ui.save,ui.close,ui.reload);
  ui.editorBody.append(ui.editorNotice,grid);ui.editor.append(editorHead,ui.editorBody,editorActions);
  ui.editor.addEventListener('cancel',event=>{
    event.preventDefault();
    if(busy)return;
    if(dirty()||dictation||transcript){dialogFeedback='escapeDirty';renderNotices();return;}
    closeEditor();
  });
  ui.editor.addEventListener('close',()=>{
    if(dialogIsOpen(ui.editor)||!editing||!pageActive()||!usable())return;
    if(busy||dirty()||dictation||transcript){syncDialogs();return;}
    closeEditor();
  });
  ui.deletePrompt=make('dialog','wf-task-delete-prompt');ui.deletePrompt.hidden=true;
  ui.deletePrompt.setAttribute('aria-labelledby','wfTaskDeleteTitle');
  ui.deletePrompt.setAttribute('aria-describedby','wfTaskDeleteTarget');
  const deleteHead=make('header','wf-task-dialog-head'),deleteHeading=labelled('h2','','askDelete');
  deleteHeading.id='wfTaskDeleteTitle';deleteHead.append(icon('alert'),deleteHeading);
  const deleteBody=make('div','wf-task-dialog-body');
  ui.deleteTitle=make('p','wf-task-delete-target');ui.deleteTitle.id='wfTaskDeleteTarget';ui.deleteTitle.dir='auto';
  ui.deleteNotice=make('p','wf-task-dialog-notice');ui.deleteNotice.setAttribute('role','status');
  deleteBody.append(ui.deleteTitle,ui.deleteNotice);
  const deleteActions=make('footer','wf-task-dialog-actions');
  ui.confirmDelete=button('confirmDelete',async()=>{
    if(!pendingDelete)return;
    const row=pendingDelete;
    if(await commit({type:'delete',id:row.id,expectedRevision:row.revision,at:new Date().toISOString()}))closeDelete(true);
  },'confirmDelete');
  ui.keep=button('keep',()=>closeDelete());deleteActions.append(ui.keep,ui.confirmDelete);
  ui.deletePrompt.append(deleteHead,deleteBody,deleteActions);
  ui.deletePrompt.addEventListener('cancel',event=>{event.preventDefault();if(!busy)closeDelete();});
  ui.deletePrompt.addEventListener('close',()=>{
    if(dialogIsOpen(ui.deletePrompt)||!pendingDelete||!pageActive()||!usable())return;
    if(busy){syncDialogs();return;}
    closeDelete();
  });
  const resultBar=make('div','wf-task-results');
  ui.results=make('p','wf-task-results-count');ui.results.setAttribute('role','status');
  ui.clearSelection=button('clearSelection',()=>{
    setFilters(defaults);renderList();ui.filterInputs.query.focus?.({preventScroll:true});
  });
  ui.selectMode=button('selectMode',()=>{
    selecting=!selecting;selection.clear();
    if(selecting){ui.batchAction.value='complete';ui.batchDate.value='';}
    renderList();
  });
  ui.copyPlan=button('copyPlan',copyTaskPlan);
  const resultActions=make('div','wf-task-result-actions');
  resultActions.append(ui.selectMode,ui.copyPlan,ui.clearSelection);
  resultBar.append(ui.results,resultActions);
  const batchBar=make('section','wf-task-batch');batchBar.setAttribute('aria-label',t('batchAction'));
  const batchTools=make('div','wf-task-batch-tools');
  ui.selectedTotal=make('p','wf-task-results-count');ui.selectedTotal.setAttribute('role','status');
  const selectShown=button('selectVisible',()=>{
    const available=renderedRows.slice(0,100),allSelected=available.every(row=>selection.has(row.id));
    selection.clear();
    if(!allSelected)for(const row of available)selection.set(row.id,row.revision);
    renderSelection();
  });
  const actionLabel=labelled('label','', 'batchAction');actionLabel.htmlFor='wfTaskBatchAction';
  const actionField=make('div','wf-task-filter');
  ui.batchAction=make('select','fi');ui.batchAction.id='wfTaskBatchAction';
  ui.batchAction.dataset.wfTaskBatch='action';
  options(ui.batchAction,['complete','reopen','reschedule']);ui.batchAction.value='complete';
  ui.batchAction.addEventListener('change',renderSelection);actionField.append(actionLabel,ui.batchAction);
  const batchDateField=make('div','wf-task-filter');
  const batchDateLabel=labelled('label','','dueDate');batchDateLabel.htmlFor='wfTaskBatchDate';
  ui.batchDate=make('input','fi');ui.batchDate.id='wfTaskBatchDate';ui.batchDate.type='date';
  ui.batchDate.dataset.wfTaskBatch='date';ui.batchDate.addEventListener('input',renderSelection);
  batchDateField.append(batchDateLabel,ui.batchDate);
  ui.batchApply=button('batchApply',applyBatch,'batchApply','btn btn-p');
  ui.batchHint=make('p','wf-ops-muted');
  batchTools.append(selectShown,actionField,batchDateField,ui.batchApply);
  batchBar.append(ui.selectedTotal,batchTools,ui.batchHint);
  ui.list=make('div','wf-task-list');ui.empty=make('p','wf-task-empty wf-ops-muted');ui.more=button('more',()=>{visible+=30;renderList();});
  host.append(ui.notice,ui.metrics,toolbar,resultBar,batchBar,ui.empty,ui.list,ui.more,ui.editor,ui.deletePrompt);page.body.append(host);
  function setFilters(values){
    Object.assign(filters,values);visible=30;
    selection.clear();
    for(const key of Object.keys(ui.filterInputs))ui.filterInputs[key].value=filters[key];
  }
  function setMetric(key){
    if(!Object.hasOwn(metricFilters,key))return false;
    const {status,due}=metricFilters[key];setFilters({...defaults,status,due});return true;
  }
  async function copyTaskPlan(){
    if(busy||!usable()||!root.navigator?.clipboard?.writeText)return;
    const scope=session();
    const tasks=renderedRows.filter(row=>!selecting||selection.has(row.id));
    if(!tasks.length)return;
    const plan=tasks.map(row=>{
      const name=row.title.replace(/\s+/g,' ').trim();
      const due=[row.dueDate,row.dueTime].filter(Boolean).join(' ');
      return due?`${name} — ${due}`:name;
    }).join('\n');
    try{await root.navigator.clipboard.writeText(plan);if(scope===session())message='planCopied';}
    catch(_){if(scope===session())message='copyFailed';}
    renderNotices();
  }
  function renderSelection(){
    const active=selecting&&usable()&&permitted('tasks.edit'),targets=renderedRows.filter(row=>selection.has(row.id));
    const rescheduling=ui.batchAction.value==='reschedule';
    const reason=rescheduling&&targets.some(row=>row.remind)?'batchReminder':
      rescheduling&&targets.some(row=>row.status!=='open')?'batchOpenOnly':'';
    const count=new Intl.NumberFormat(ops.locale(),{numberingSystem:'latn'}).format(targets.length);
    const choices=renderedRows.slice(0,100);
    batchBar.hidden=!active;batchBar.setAttribute('aria-label',t('batchAction'));
    ui.selectedTotal.textContent=t('selectedTasks')+' · '+count;
    captions.get(ui.selectMode).textContent=t(active?'stopSelection':'selectMode');
    ui.selectMode.setAttribute('aria-pressed',String(active));
    ui.selectMode.hidden=!usable()||!permitted('tasks.edit');
    selectShown.disabled=busy||!choices.length;
    captions.get(selectShown).textContent=t(renderedRows.length>choices.length?'selectFirstBatch':'selectVisible');
    selectShown.setAttribute('aria-pressed',String(!!choices.length&&choices.every(row=>selection.has(row.id))));
    batchDateField.hidden=!rescheduling;
    ui.batchDate.disabled=busy;
    ui.batchAction.disabled=busy;
    ui.batchHint.hidden=!reason;ui.batchHint.textContent=reason?t(reason):'';
    ui.batchApply.disabled=busy||!targets.length||!!reason||(rescheduling&&!ui.batchDate.value);
    captions.get(ui.copyPlan).textContent=t(active?'copySelected':'copyPlan');
    ui.copyPlan.disabled=busy||!(selecting?targets.length:renderedRows.length);
    ui.copyPlan.hidden=!root.navigator?.clipboard?.writeText||!usable();
    for(const [id,controls] of rowButtons){
      if(!controls.select)continue;
      controls.select.checked=selection.has(id);
      controls.select.disabled=busy||(!selection.has(id)&&selection.size>=100);
    }
  }
  async function applyBatch(){
    if(!selecting||!selection.size||!allow('tasks.edit'))return;
    const items=renderedRows.filter(row=>selection.has(row.id)).map(row=>({id:row.id,expectedRevision:selection.get(row.id)}));
    if(!items.length)return;
    const intent={type:'batch',action:ui.batchAction.value,items,dueDate:ui.batchDate.value,at:new Date().toISOString()};
    if(await commit(intent)){selection.clear();selecting=false;renderList();ui.selectMode.focus?.({preventScroll:true});}
    else if(message==='conflict'){selection.clear();renderSelection();}
  }
  function pageActive(){return !page.page||page.page.classList.contains('active');}
  function dialogIsOpen(dialog){return dialog.open||dialog.hasAttribute?.('open');}
  function syncDialog(dialog,active){
    if(active){
      dialog.hidden=false;
      if(!dialogIsOpen(dialog)){
        if(typeof dialog.showModal==='function')dialog.showModal();
        else dialog.setAttribute('open','');
      }
    }else{
      if(dialogIsOpen(dialog)){
        if(typeof dialog.close==='function')dialog.close();
        else dialog.removeAttribute('open');
      }
      dialog.hidden=true;
    }
  }
  function syncDialogs(){
    const active=pageActive()&&usable();
    syncDialog(ui.editor,active&&!!editing);
    syncDialog(ui.deletePrompt,active&&!!pendingDelete);
  }
  function restoreDialogFocus(){
    const origin=dialogOrigin;dialogOrigin=null;
    if(!pageActive()||!usable())return;
    const control=rowButtons.get(origin?.id)?.[origin?.action]||ui.add;
    (control.disabled?ui.refresh:control).focus?.({preventScroll:true});
  }
  function closeEditor(){
    if(!editing||busy)return;
    cancelDictation(true);editing=null;message='';dialogFeedback='';render();restoreDialogFocus();
  }
  function closeDelete(success=false){
    if(!pendingDelete||busy)return;
    pendingDelete=null;if(!success)message='';
    render();restoreDialogFocus();
  }
  function renderNotices(){
    const editorActive=pageActive()&&usable()&&!!editing,deleteActive=pageActive()&&usable()&&!!pendingDelete;
    for(const [target,key] of [[ui.notice,editorActive||deleteActive?'':message],
      [ui.editorNotice,editorActive?(dialogFeedback||message):''],[ui.deleteNotice,deleteActive?message:'']]){
      const text=key?t(key):'';
      if(target.textContent!==text)target.textContent=text;
      target.hidden=!key;target.dataset.error=String(!!key&&!['saving','saved','removed','escapeDirty','planCopied'].includes(key));
    }
  }
  function renderList(){
    let rows,summary;
    try{rows=getEntries(filters);summary=getSummary();}
    catch(_){
      message='readError';renderNotices();
      ui.metrics.hidden=resultBar.hidden=true;renderedRows=[];selection.clear();rowButtons.clear();ui.list.replaceChildren();ui.empty.hidden=ui.more.hidden=true;
      renderSelection();
      return;
    }
    ui.metrics.hidden=resultBar.hidden=false;
    const format=new Intl.NumberFormat(locales.includes(ops.locale())?ops.locale():'en',{numberingSystem:'latn'});
    for(const [key,{control,count}] of metrics){
      const target=metricFilters[key],value=format.format(summary[key]);
      if(count.textContent!==value)count.textContent=value;
      control.disabled=!usable();
      control.setAttribute('aria-pressed',String(!filters.id&&filters.status===target.status&&filters.due===target.due));
    }
    const resultText=t('results')+' · '+(visible<rows.length?format.format(visible)+' / ':'')+format.format(rows.length);
    if(ui.results.textContent!==resultText)ui.results.textContent=resultText;
    ui.clearSelection.hidden=!filters.id;
    ui.empty.hidden=!!rows.length;ui.empty.textContent=t(summary.total?'noMatch':'empty');
    rowButtons.clear();ui.list.replaceChildren();renderedRows=rows.slice(0,visible);
    for(const row of renderedRows){
      const card=make('article','wf-task-card');card.dataset.wfTaskId=row.id;card.dataset.status=row.status;
      const head=make('div','wf-task-card-head'),title=make('h3','',row.title),status=make('span','wf-task-tag');
      status.dataset.status=row.status;
      status.append(icon(row.status==='done'?'check':row.status==='cancelled'?'close':'clock'),make('span','',t(row.status)));
      let select;
      if(selecting&&permitted('tasks.edit')){
        const tap=make('label','wf-task-row-selection');
        select=make('input');select.type='checkbox';select.dataset.wfTaskSelect=row.id;
        select.setAttribute('aria-label',t('selectedTasks')+' · '+row.title);
        select.addEventListener('change',()=>{
          if(select.checked&&selection.size<100)selection.set(row.id,row.revision);
          else selection.delete(row.id);
          renderSelection();
        });
        tap.append(select);head.append(tap);
      }
      head.append(title,status);
      const meta=make('div','wf-task-card-meta'),priority=make('span','wf-task-priority',t('priority')+': '+t(row.priority));priority.dataset.priority=row.priority;meta.append(priority);
      const timing=make('div','wf-task-timing');
      const date=make('span','',row.dueDate||t('noDate'));
      if(row.status==='open'&&row.dueDate&&core.isOverdue(row,today(),Date.now())){
        date.className='wf-task-overdue';date.textContent=t('overdue')+' · '+row.dueDate;
      }
      timing.append(date);
      if(row.dueTime){
        const time=make('time','wf-task-time',row.dueTime);time.dir='ltr';
        time.dateTime=row.dueDate+'T'+row.dueTime;timing.append(time);
      }
      if(row.remind&&row.status==='open'&&core.localDueAt(row)>Date.now()){
        const bell=make('span','wf-task-time');bell.dataset.wfTaskIcon='bell';
        bell.append(icon('bell'),make('span','',t('reminderSet')));timing.append(bell);
      }
      meta.append(timing);card.append(head,meta);
      if(row.notes)card.append(make('p','wf-task-notes',row.notes));
      if(row.reference)card.append(make('p','wf-task-reference',t(row.reference.kind)+': '+row.reference.label));
      const actions=make('div','wf-task-card-actions');
      const outcome=button(row.status==='open'?'complete':'reopen',()=>changeStatus(row,row.status==='open'?'done':'open'),row.status==='open'?'complete':'reopen');
      const edit=button('edit',()=>begin(row.id));
      const duplicate=button('duplicate',()=>begin(row.id,true));
      const remove=button('delete',()=>{
        if(busy||editing||pendingDelete)return;
        pendingDelete=row;dialogOrigin={id:row.id,action:'delete'};message='';
        render();ui.keep.focus?.({preventScroll:true});
      });
      outcome.dataset.wfTaskIcon=row.status==='open'?'check':'reopen';
      edit.dataset.wfTaskIcon='edit';remove.dataset.wfTaskIcon='delete';
      rowButtons.set(row.id,{complete:outcome,edit,duplicate,delete:remove,select});
      for(const control of [outcome,edit,duplicate,remove]){control.disabled=busy||!!editing||!!pendingDelete;actions.append(control);}
      actions.hidden=!!select;card.append(actions);ui.list.append(card);
    }
    ui.more.hidden=rows.length<=visible;
    renderSelection();
    for(const node of labels.keys())if(node.isConnected===false)labels.delete(node);
  }
  function render(){
    host.dir=ops.locale()==='ar'?'rtl':'ltr';host.lang=ops.locale();renderNotices();
    ui.add.disabled=busy||!!editing||!!pendingDelete||!usable()||!permitted('tasks.edit');
    ui.refresh.disabled=busy||!usable();ui.editorHeading.textContent=t(editing?.duplicate?'duplicate':editing?.creating?'newTask':'editTask');
    for(const input of Object.values(ui.inputs))input.disabled=busy;ui.save.disabled=busy;ui.close.disabled=busy;ui.reload.hidden=message!=='conflict'||!editing;ui.reload.disabled=busy;
    ui.deleteTitle.textContent=pendingDelete?.title||'';ui.confirmDelete.disabled=busy;ui.keep.disabled=busy;
    renderVoice();renderReminder();renderList();syncDialogs();
  }
  function registerGuard(){root.WFAppUpdates?.registerGuard?.('daily-tasks',()=>!!busy||!!dirty()||!!dictation||!!transcript);}
  registerGuard();root.addEventListener?.('load',registerGuard,{once:true});
  function open(id){
    if(!usable())return false;
    if(id)setFilters({...defaults,status:'all',id:String(id)});
    else if(filters.id)setFilters(defaults);
    render();return ops.open('daily-tasks');
  }
  function openMetric(key){
    if(!usable()||!setMetric(key))return false;
    render();return ops.open('daily-tasks');
  }
  function openNew(){
    if(!usable()||!allow('tasks.edit'))return false;
    pendingNew=true;const opened=ops.open('daily-tasks');
    if(!opened||(page.page&&!page.page.classList.contains('active')))pendingNew=false;
    return opened;
  }
  let activeScope=session();
  function scopeChanged(){
    const next=session();
    if(next===activeScope){
      if(temporarilyLocked&&next!==null){temporarilyLocked=false;render();}
      return;
    }
    if(next===null&&root.WFAccountAccess?.isRevalidating?.()&&sessionIdentity()===activeScope){
      temporarilyLocked=true;cancelDictation(true);syncDialogs();return;
    }
    temporarilyLocked=false;
    activeScope=next;lastReadScope=undefined;readSequence++;pendingNew=false;editing=null;pendingDelete=null;message='';
    dialogOrigin=null;dialogFeedback='';selecting=false;
    cancelDictation(true);
    for(const key of ['title','notes','dueDate','dueTime','referenceSearch'])ui.inputs[key].value='';
    ui.inputs.remind.checked=false;ui.inputs.reference.replaceChildren();referenceChoices.clear();
    setFilters(defaults);
    render();
  }
  root.addEventListener?.('wf-account-access-change',scopeChanged);
  root.addEventListener?.('wf-cloud-session-change',scopeChanged);
  root.addEventListener?.('wf-daily-task-reminders-status',()=>{reminderError=false;renderReminder();});
  root.addEventListener?.('pagehide',()=>cancelDictation(true));
  document.addEventListener?.('visibilitychange',()=>{if(document.hidden)cancelDictation(true);});
  if(page.page&&root.MutationObserver)new root.MutationObserver(()=>{
    if(!pageActive()){
      cancelDictation(true);
      if(pendingDelete){pendingDelete=null;dialogOrigin=null;}
      syncDialogs();
    }
  }).observe(page.page,{attributes:true,attributeFilter:['class']});
  render();return {open,openNew,openMetric,getEntries,getSummary,refresh:async()=>{await readLatest();render();},hasUnsavedChanges:()=>!!dirty()};
});
