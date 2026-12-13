/* Stable reaction IDs and plain-text fallbacks. Labels follow the chat locale order:
   English, Arabic, Turkish, French, Russian. Only the face controls drive the artwork. */
(function(root){
  'use strict';
  const groups=[],items=[];
  let group;
  function category(id,...labels){
    group=id;
    groups.push(Object.freeze({id,labels:Object.freeze(labels)}));
  }
  function face(id,emoji,eyes,brow,mouth,detail,motion,...labels){
    items.push(Object.freeze({id,group,emoji,labels:Object.freeze(labels),eyes,brow,mouth,detail,motion}));
  }

  category('daily',"Everyday","كل يوم","Günlük","Au quotidien","На каждый день");
  face('love','😍','heart','happy','smile','hearts','tilt',"Love it!","حبيتها!","Bayıldım!","J’adore !","В восторге!");
  face('wink','😉','wink','one','smirk','none','wink',"Wink","غمزة","Göz kırpma","Clin d’œil","Подмигиваю");
  face('laugh','😂','closed','happy','laugh','tears','laugh',"Tears of joy","دموع الضحك","Gülmekten ağladım","Mort de rire","Смеюсь до слёз");
  face('wow','😮','big','raised','wow','none','shock',"Wow!","واو!","Vay!","Waouh !","Ого!");
  face('nod','👍','blink','happy','smile','none','nod',"Yes!","إي نعم!","Evet!","Oui !","Да!");
  face('dance','🥳','star','happy','laugh','stars','dance',"Party time!","يلا نحتفل!","Parti zamanı!","C’est la fête !","Празднуем!");
  face('bored','🥱','sleep','flat','gasp','none','sigh',"So bored","يا للملل","Çok sıkıldım","Je m’ennuie","Скукотища");
  face('angry','😡','squint','angry','frown','flush','shake',"Angry","غضبان","Kızgınım","En colère","Злюсь");
  face('cry','😭','tears','sad','gasp','tears','shiver',"Crying","عم ببكي","Ağlıyorum","Je pleure","Плачу");
  face('kiss','😘','wink','happy','kiss','hearts','kiss',"Blowing a kiss","بوسة إلك","Öpücük","Un bisou","Лови поцелуй");
  face('no','🙅','closed','angry','flat','none','shake',"No way","مستحيل","Olmaz","Pas question","Ни за что");
  face('shy','☺️','shy','happy','smile','blush','peek',"Feeling shy","خجلت","Utandım","Un peu timide","Смущаюсь");

  category('joy',"Joy","فرحة","Neşe","Joie","Радость");
  face('grin','😁','squint','happy','teeth','blush','jump',"Big grin","ضحكة عريضة","Kocaman gülümseme","Grand sourire","Улыбка до ушей");
  face('giggle','🤭','shy','raised','grin','freckles','laugh',"Giggles","ضحكة خفيفة","Kıkır kıkır","Petit rire","Хихикаю");
  face('happy','😄','closed','happy','grin','blush','nod',"So happy","مبسوط كتير","Çok mutluyum","Quel bonheur !","Счастье!");
  face('rolling','🤣','cross','raised','laugh','tears','dance',"Can’t stop laughing","مو قادر وقف ضحك","Gülmekten kırıldım","Fou rire","Катаюсь от смеха");
  face('beaming','😃','open','raised','laugh','freckles','jump',"Beaming","فرحان من قلبي","İçim içime sığmıyor","Tout sourire","Сияю");
  face('finally','🙌','up','raised','grin','stars','jump',"Finally!","أخيرًا!","Sonunda!","Enfin !","Наконец-то!");
  face('hooray','🎉','closed','raised','laugh','stars','jump',"Hooray!","هيّا!","Yaşasın!","Youpi !","Ура!");
  face('lucky','🍀','wink','raised','teeth','stars','tilt',"Lucky me","يا حظي","Şanslıyım","Quelle chance !","Повезло!");
  face('cheer','📣','wide','happy','gasp','blush','dance',"Let’s cheer!","شجّعوا معنا!","Haydi tezahürata!","Tous ensemble !","Болеем вместе!");
  face('rainbow','🌈','big','happy','grin','stars','tilt',"What a day!","يا سلام ع هاليوم!","Ne güzel bir gün!","Quelle belle journée !","Чудесный день!");
  face('delight','😊','closed','happy','smile','freckles','tilt',"That made me smile","رسمت البسمة ع وجهي","Beni gülümsettin","Ça me fait sourire","Улыбаюсь");
  face('excited','🤩','star','raised','gasp','flush','shiver',"So excited!","متحمّس!","Çok heyecanlıyım!","J’ai trop hâte !","Не терпится!");

  category('affection',"Affection","محبّة","Sevgi","Tendresse","Тепло");
  face('hug','🤗','closed','happy','smile','hearts','nod',"Big hug","حضن كبير","Sımsıkı sarılıyorum","Gros câlin","Крепко обнимаю");
  face('dear','🥰','shy','happy','smile','hearts','tilt',"You’re precious","غالي ع قلبي","Çok değerlisin","Tu comptes pour moi","Ты мне очень дорог");
  face('miss','💌','up','sad','pout','hearts','sigh',"Miss you","اشتقتلك","Seni özledim","Tu me manques","Скучаю");
  face('smooch','😚','closed','happy','kiss','blush','kiss',"Sweet kiss","بوسة حلوة","Tatlı bir öpücük","Bisou tout doux","Нежно целую");
  face('forever','💞','heart','raised','grin','blush','dance',"Always together","سوا ع طول","Hep birlikte","Toujours ensemble","Всегда вместе");
  face('crush','💘','heart','one','pout','flush','peek',"Butterflies","دقّ قلبي","Kalbim kıpır kıpır","Le cœur qui bat","Сердце замирает");
  face('foryou','🌹','wink','happy','smile','hearts','peek',"For you","إلك أنت","Senin için","Pour toi","Для тебя");
  face('thanks','🙏','closed','sad','smile','blush','nod',"Thank you","يسلمو","Teşekkürler","Merci","Спасибо");
  face('melt','🫠','shy','sad','smirk','flush','sigh',"I’m melting","دبت خجل","Eriyorum","Je fonds","Таю");
  face('sweet','💗','big','happy','kiss','freckles','kiss',"So sweet","شو لطيف!","Çok tatlı","Trop adorable","Какая милота");
  face('sincere','❤️','open','happy','smile','hearts','nod',"From the heart","من القلب","Yürekten","De tout cœur","От всего сердца");
  face('touched','🥹','tears','happy','smile','tear','tilt',"I’m touched","تأثّرت","Duygulandım","Ça me touche","До глубины души");

  category('fun',"Playful","مزح","Şakalar","Pour rire","Шутки");
  face('tease','😜','wink','one','tongue','freckles','wink',"Just teasing","عم بمزح","Şaka yapıyorum","Je te taquine","Шучу");
  face('goofy','🤪','cross','one','tongue','blush','shake',"Goofy","هبل بهبل","Şapşallık","Grimace","Дурачусь");
  face('cheeky','😏','side','one','smirk','none','tilt',"Cheeky","يا خبيث!","Seni gidi!","Petit malin !","Вот хитрец!");
  face('cool','😎','glasses','flat','smirk','none','nod',"So cool","على رواق","Havalı","Trop cool","Круто");
  face('smarty','🤓','glasses','one','teeth','freckles','wink',"Know-it-all","أبو العُرّيف","Çokbilmiş","Monsieur Je-sais-tout","Знайка");
  face('peekaboo','🫣','shy','raised','wow','blush','peek',"Peekaboo!","طلّيت!","Ce-ee!","Coucou !","Ку-ку!");
  face('innocent','😇','up','happy','smile','stars','peek',"Wasn’t me","مو أنا","Ben yapmadım","C’est pas moi","Это не я");
  face('oops','😅','squint','sad','grin','sweat','tilt',"Oops!","أوبس!","Eyvah!","Oups !","Ой!");
  face('gotcha','😈','side','angry','grin','flush','wink',"Got you!","قفشتك!","Yakaladım!","Je t’ai eu !","Попался!");
  face('please','🥺','big','sad','pout','tear','peek',"Pretty please","دخيلك","Ne olur","S’il te plaît","Ну пожалуйста");
  face('dizzy','😵','cross','flat','wave','stars','shake',"Dizzy","دخت","Başım döndü","Ça tourne","Голова кругом");
  face('yummy','😋','closed','happy','tongue','blush','tilt',"Yummy","يا لذيذ!","Nefis","Miam","Вкусно");

  category('wonder',"Surprise","دهشة","Şaşkınlık","Surprise","Удивление");
  face('shock','😱','wide','raised','gasp','sweat','shock',"What?!","شو؟!","Ne?!","Quoi ?!","Что?!");
  face('mindblown','🤯','cross','raised','wow','stars','shock',"Mind blown","طار عقلي","Aklım uçtu","Incroyable","С ума сойти");
  face('amazed','😲','star','raised','wow','stars','peek',"Amazing!","يا عيني!","İnanılmaz!","Épatant !","Потрясающе!");
  face('really','🤨','side','one','flat','none','peek',"Really?","عن جد؟","Gerçekten mi?","Vraiment ?","Серьёзно?");
  face('think','🤔','up','one','pout','none','tilt',"Thinking","عم فكّر","Düşünüyorum","Je réfléchis","Думаю");
  face('confused','😕','open','sad','wave','none','shake',"I’m confused","احترت","Kafam karıştı","Je m’y perds","Не понимаю");
  face('suspicious','🧐','squint','one','pout','freckles','peek',"Let me see","خليني شوف","Bir bakayım","Voyons voir","Дай взглянуть");
  face('speechless','😶','wide','flat','flat','none','shiver',"Speechless","ما عندي كلام","Diyecek sözüm yok","Sans voix","Нет слов");
  face('curious','👀','side','raised','wow','freckles','peek',"Tell me more","كمّل الحكي","Anlat bakalım","Raconte-moi","Расскажи ещё");
  face('idea','💡','big','one','grin','stars','jump',"I have an idea!","عندي فكرة!","Bir fikrim var!","J’ai une idée !","Есть идея!");
  face('puzzled','❓','open','one','wow','sweat','tilt',"How so?","كيف يعني؟","Nasıl yani?","Comment ça ?","Это как?");
  face('startled','😳','wide','raised','pout','flush','shock',"You startled me","خضّيتني","Ödümü kopardın","Quelle frayeur !","Вот это испуг!");

  category('moods',"Tough moments","لحظات صعبة","Zor anlar","Moments difficiles","Трудные минуты");
  face('sad','😢','tears','sad','frown','tear','sigh',"I’m sad","زعلان","Üzgünüm","Ça me rend triste","Мне грустно");
  face('broken','💔','closed','sad','wave','tears','shake',"Heartbroken","انكسر خاطري","Kalbim kırıldı","Cœur brisé","Сердце разбито");
  face('upset','😞','sleep','sad','frown','none','sigh',"Disappointed","خاب أملي","Hayal kırıklığı","Quelle déception","Как обидно");
  face('annoyed','😒','side','flat','pout','none','sigh',"Not amused","ما عجبتني","Hiç komik değil","Pas drôle","Не смешно");
  face('eyeroll','🙄','up','flat','flat','none','shake',"Here we go again","رجعنا لنفس الحكي","Yine mi?","Et c’est reparti","Опять за своё");
  face('grumpy','😠','open','angry','pout','blush','tilt',"Grumpy","معكّر مزاجي","Huysuzum","De mauvaise humeur","Не в духе");
  face('steam','😤','closed','angry','wave','flush','shiver',"Fuming","عم غلي","Küplere bindim","Je bouillonne","Киплю");
  face('worried','😟','big','sad','frown','sweat','peek',"Worried","قلقان","Endişeliyim","Ça m’inquiète","Волнуюсь");
  face('scared','😨','wide','sad','teeth','sweat','shiver',"Scared","خفت","Korktum","J’ai peur","Страшно");
  face('awkward','😬','side','raised','teeth','sweat','shake',"Awkward","يا للإحراج","Ne utanç verici","Malaise","Неловко");
  face('enough','😣','squint','sad','wave','tear','shake',"Enough!","بكفّي!","Yeter!","Ça suffit !","Хватит!");
  face('sigh','😔','closed','sad','pout','none','sigh',"Deep sigh","آخ يا قلبي","Derin bir iç çekiş","Gros soupir","Тяжело вздыхаю");

  category('support',"Encouragement","تشجيع","Destek","Encouragements","Поддержка");
  face('strong','💪','open','angry','grin','stars','nod',"You’ve got this!","قدّها!","Yapabilirsin!","Tu peux le faire !","У тебя получится!");
  face('bravo','👏','blink','raised','laugh','stars','nod',"Bravo!","برافو!","Bravo!","Bravo !","Браво!");
  face('proud','🏆','closed','raised','smirk','stars','tilt',"Proud of you","فخور فيك","Seninle gurur duyuyorum","Tu fais ma fierté","Горжусь тобой");
  face('champ','🥇','glasses','raised','grin','stars','jump',"Champion!","يا بطل!","Şampiyon!","Champion !","Чемпион!");
  face('onfire','🔥','star','angry','grin','flush','dance',"You’re on fire!","مولّعها!","Alev alevsin!","Tu mets le feu !","Зажигаешь!");
  face('withyou','🤝','blink','sad','smile','freckles','nod',"I’m with you","أنا معك","Yanındayım","Je suis avec toi","Я с тобой");
  face('hope','🤞','up','sad','smile','stars','shiver',"Fingers crossed","يا رب تزبط","Umarım olur","Je croise les doigts","Держу кулачки");
  face('relax','😌','closed','flat','smile','none','sigh',"Take it easy","روّق شوي","Rahat ol","Du calme","Спокойно");
  face('sorry','🙇','shy','sad','frown','blush','nod',"I’m sorry","حقّك عليّ","Özür dilerim","Pardon","Прости");
  face('better','🌷','open','sad','smile','hearts','tilt',"Feel better soon","سلامتك","Geçmiş olsun","Bon rétablissement","Поправляйся");
  face('shine','✨','star','happy','smile','freckles','wink',"You shine!","منوّر!","Parlıyorsun!","Tu rayonnes !","Ты сияешь!");
  face('go','🚀','wide','angry','teeth','stars','jump',"Go for it!","انطلق!","Haydi başla!","Fonce !","Вперёд!");

  category('rest',"Break time","استراحة","Mola","Pause","Перерыв");
  face('morning','🌞','big','raised','smile','blush','jump',"Good morning","صباح الخير","Günaydın","Bonjour","Доброе утро");
  face('night','🌙','sleep','happy','smile','stars','sigh',"Good night","تصبح على خير","İyi geceler","Bonne nuit","Спокойной ночи");
  face('sleepy','😴','closed','flat','wow','none','tilt',"Falling asleep","غلبني النعاس","Uykum geldi","Je m’endors","Засыпаю");
  face('dream','💤','sleep','happy','kiss','hearts','tilt',"Sweet dreams","أحلام سعيدة","Tatlı rüyalar","Fais de beaux rêves","Сладких снов");
  face('tired','😩','sleep','sad','gasp','sweat','sigh',"Exhausted","تعبان كتير","Çok yoruldum","À bout de forces","Сил нет");
  face('coffee','☕','sleep','one','smirk','freckles','nod',"Coffee time","وقت القهوة","Kahve vakti","Pause café","Время кофе");
  face('hungry','🍕','big','sad','tongue','none','peek',"I’m hungry","جوعان","Acıktım","J’ai faim","Хочу есть");
  face('sick','🤒','sleep','sad','wave','flush','shiver',"Feeling sick","مو بخير","Hastayım","Ça ne va pas","Нездоровится");
  face('cold','🥶','cross','sad','teeth','none','shiver',"Freezing","بردان","Donuyorum","Je gèle","Замерзаю");
  face('hot','🥵','sleep','sad','tongue','sweat','sigh',"Too hot","شو هالحرّ!","Çok sıcak","Quelle chaleur !","Жарко!");
  face('holiday','🏖️','glasses','happy','smile','blush','dance',"On vacation","بإجازة","Tatildeyim","En vacances","В отпуске");
  face('back','👋','wink','raised','grin','freckles','jump',"I’m back!","رجعت!","Döndüm!","Me revoilà !","Я снова здесь!");

  category('team',"Team chat","مع الفريق","Ekip sohbeti","En équipe","В команде");
  face('hello','🙋','open','raised','grin','blush','wink',"Hello!","أهلين!","Merhaba!","Salut !","Привет!");
  face('ready','🫡','wink','flat','smile','none','nod',"Ready!","جاهز!","Hazırım!","En place !","Всё готово!");
  face('done','✅','closed','happy','teeth','stars','nod',"Done","تمّ","Tamamlandı","C’est fait","Готово");
  face('agreed','👌','wink','happy','grin','none','nod',"Agreed","اتفقنا","Anlaştık","D’accord","Договорились");
  face('perfect','💯','star','happy','teeth','stars','jump',"Perfect","مية بالمية","Dört dörtlük","Parfait","На все сто");
  face('wait','⏳','open','one','pout','sweat','sigh',"One moment","لحظة بس","Bir saniye","Un instant","Секунду");
  face('busy','💻','glasses','angry','flat','sweat','shake',"Busy right now","مشغول هلق","Şu an meşgulüm","En plein travail","Сейчас занят");
  face('checking','🔍','glasses','one','wow','none','peek',"Checking","عم بتأكّد","Kontrol ediyorum","Je vérifie","Проверяю");
  face('call','📞','side','happy','gasp','none','tilt',"Call me","اتصل فيني","Beni ara","Appelle-moi","Позвони мне");
  face('late','⏰','wide','sad','wave','sweat','jump',"Running late","رح أتأخّر","Gecikiyorum","Je suis en retard","Опаздываю");
  face('quiet','🤫','side','flat','kiss','none','peek',"Shh…","هسّ…","Şşşt…","Chut…","Тише…");
  face('bye','🖐️','shy','one','smile','tear','wink',"See you!","بشوفك!","Görüşürüz!","À bientôt !","До встречи!");

  root.WFStickerCatalog=Object.freeze({groups:Object.freeze(groups),items:Object.freeze(items)});
})(globalThis);
