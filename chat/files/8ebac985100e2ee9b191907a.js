(function(i){"use strict";if(i.WOWEmojiNames)return;const f=`
😀|grinning/وجه_ضاحك ضحكة/sırıtan/tout_sourire/улыбка
😃|smiling_wide/ابتسامة_عريضة/gülen/grand_sourire/широкая_улыбка
😄|laughing_eyes/عيون_ضاحكة مبسوط/gülen_gözler/yeux_rieurs/смеющиеся_глаза
😁|beaming/ابتسامة_أسنان/dişlek/sourire_dents/сияющая_улыбка
😆|laughing/ضحك_شديد/kahkaha/rire_yeux_fermés/хохот
😅|sweat_smile nervous/ابتسامة_محرجة عرق/terli_gülüş/rire_gêné/неловкая_улыбка
🤣|rolling_laughing rofl/ميت_من_الضحك ههه/yerlerde/mort_de_rire/катаюсь_со_смеху
😂|tears_of_joy joy/دموع_الفرح ضحك/sevinç_gözyaşı/larmes_de_joie/слёзы_радости
🙂|slight_smile/ابتسامة_خفيفة/hafif_gülümseme/léger_sourire/лёгкая_улыбка
🙃|upside_down/وجه_مقلوب/baş_aşağı/à_l_envers/вверх_ногами
😉|wink/غمزة/göz_kırpma/clin_d_oeil/подмигивание
😊|blushing_smile/ابتسامة_خجولة/utangaç_gülümseme/sourire_ravi/румяная_улыбка
😇|angel innocent/ملاك بريء/melek masum/ange innocent/ангел
🥰|smiling_hearts/محبة قلوب/sevgi_dolu/amoureux/влюблён
😍|heart_eyes/عيون_قلوب/kalp_gözler/yeux_coeur/глаза_сердечки
🤩|star_struck/مبهور نجوم/hayran/ébloui/в_восторге
😘|blowing_kiss/بوسة قبلة/öpücük/bisou/воздушный_поцелуй
😋|yummy_face/لذيذ/lezzetli/miam/вкусно
😜|joking/مزح لسان/şakacı/blague langue/шутка
🤪|crazy/مجنون/çılgın/loufoque/чокнутый
🤗|hugging/حضن/sarılma/câlin/обнимаю
🤔|thinking/تفكير/düşünen/pensif/задумался
🤐|zipper_mouth secret/فم_مغلق سر/fermuar_ağız/bouche_cousue/рот_на_замке
😐|neutral/عادي محايد/nötr/neutre/без_эмоций
😏|smirking/ابتسامة_خبيثة/sinsi_gülüş/sourire_narquois/ухмылка
😒|unamused/غير_راضي/memnuniyetsiz/blasé/недоволен
🙄|eye_roll/تقليب_العيون/göz_devirme/yeux_au_ciel/закатил_глаза
😴|sleeping/نائم نوم/uyuyan/endormi/спит
😷|mask/كمامة/maske/masque/маска
🤒|thermometer_face fever/حرارة مريض/ateşli/fiévreux/температура
🤕|bandage_face injured/مصاب جرح/yaralı/blessé/ранен
🤧|sneezing/عطس زكام/hapşırık/éternue rhume/чихает
🤯|mind_blown/انفجار_الدماغ/beyni_yandı/tête_qui_explose/взрыв_мозга
😎|sunglasses/نظارة_شمس/güneş_gözlüğü/lunettes_de_soleil/в_очках
🤓|nerd/ذكي نظارة/inek/intello/умник
😕|confused_face/محتار/kafası_karışık/perplexe/растерян
😟|worried_face/قلق/endişeli/inquiet/обеспокоен
😳|flushed/مندهش_خجول/kızarmış/rouge/покраснел
🥺|pleading/توسل/yalvaran/suppliant/умоляю
😢|crying/بكاء دمعة/ağlayan/pleure/плачет
😭|loudly_crying/بكاء_شديد/hüngür/en_larmes/рыдает
😱|screaming/صراخ خوف/çığlık/cri/кричит
😡|angry_red/غاضب/öfkeli/furieux/в_ярости
😈|devil/شيطان/şeytan/diable/чертёнок
💀|skull/جمجمة/kurukafa/crâne/череп
👻|ghost/شبح/hayalet/fantôme/привидение
🤖|robot/روبوت/robot/robot/робот
💩|poop/براز/kaka/caca/какашка
👋|waving_hand/تلويح سلام/el_sallama/salut_de_la_main/машет_рукой
✋|raised_hand/يد_مرفوعة/kaldırılmış_el/main_levée/поднятая_рука
👌|ok_hand/تمام_يد/tamam_eli/ok/окей
✌️|victory peace/نصر سلام_بالأصابع/zafer/victoire/победа
🤞|fingers_crossed/أصابع_متقاطعة حظ/şans_dileme/doigts_croisés/скрещённые_пальцы
👈|left/يسار/sol/gauche/налево
👉|right/يمين/sağ/droite/направо
👆|up/فوق أعلى/yukarı/haut/вверх
👇|down/تحت أسفل/aşağı/bas/вниз
☝️|one attention/واحد انتبه/bir dikkat/un attention/один внимание
👍|thumbs_up like/إعجاب لايك/beğen baş_parmak_yukarı/pouce_levé j_aime/лайк палец_вверх
👎|thumbs_down dislike/عدم_إعجاب/beğenmedim/pouce_baissé/дизлайк палец_вниз
✊|fist/قبضة/yumruk/poing/кулак
👊|punch/لكمة/yumruk_at/coup_de_poing/удар
👏|clapping applause/تصفيق/alkış/applaudir/аплодисменты
🙌|raised_hands/أيادي_مرفوعة/eller_havaya/mains_en_l_air/руки_вверх
🤝|handshake deal/مصافحة اتفاق/tokalaşma/poignée_de_main/рукопожатие
🙏|please_thanks pray/رجاء شكر دعاء/dua teşekkür/prière merci/молитва спасибо
✍️|writing_hand/كتابة/yazan_el/écrit/пишет
💪|muscle/عضلة قوة/kas/biceps/бицепс
👂|ear/أذن/kulak/oreille/ухо
👃|nose/أنف/burun/nez/нос
👀|eyes/عيون/gözler/yeux/глаза
👁️|eye/عين/göz/oeil/глаз
👄|mouth/فم/ağız/bouche/рот
👶|baby/طفل بيبي/bebek/bébé/малыш
👦|boy/ولد صبي/erkek_çocuk/garçon/мальчик
👧|girl/بنت/kız_çocuk/fille/девочка
👨|man/رجل/adam/homme/мужчина
👩|woman/امرأة سيدة/kadın/femme/женщина
👴|old_man/رجل_مسن جد/dede/vieil_homme/дедушка
👵|old_woman/سيدة_مسنة جدة/nine/vieille_femme/бабушка
👷|builder worker/عامل عمال/işçi/ouvrier/строитель рабочий
👮|police/شرطي شرطة/polis/policier/полицейский
👨‍💼|employee manager/موظف مدير/memur müdür/employé/сотрудник
👨‍🔧|mechanic technician/فني ميكانيكي/tamirci/mécanicien/мастер
👨‍🎨|artist painter/رسام دهان/ressam/peintre/художник
👨‍👩‍👧|family/عائلة/aile/famille/семья
👰|bride/عروس/gelin/mariée/невеста
🎅|santa/بابا_نويل/noel_baba/père_noël/дед_мороз
❤️|red_heart love/قلب_أحمر حب/kırmızı_kalp/coeur_rouge/красное_сердце
🧡|orange_heart/قلب_برتقالي/turuncu_kalp/coeur_orange/оранжевое_сердце
💛|yellow_heart/قلب_أصفر/sarı_kalp/coeur_jaune/жёлтое_сердце
💚|green_heart/قلب_أخضر/yeşil_kalp/coeur_vert/зелёное_сердце
💙|blue_heart/قلب_أزرق/mavi_kalp/coeur_bleu/синее_сердце
💜|purple_heart/قلب_بنفسجي/mor_kalp/coeur_violet/фиолетовое_сердце
🖤|black_heart/قلب_أسود/siyah_kalp/coeur_noir/чёрное_сердце
🤍|white_heart/قلب_أبيض/beyaz_kalp/coeur_blanc/белое_сердце
🤎|brown_heart/قلب_بني/kahverengi_kalp/coeur_marron/коричневое_сердце
💔|broken_heart/قلب_مكسور/kırık_kalp/coeur_brisé/разбитое_сердце
💋|kiss_mark/أثر_قبلة/ruj_izi/trace_de_bisou/след_поцелуя
💬|speech_bubble message/فقاعة_كلام رسالة/konuşma_balonu/bulle/сообщение
🐶|dog/كلب/köpek/chien/собака
🐱|cat/قطة قط/kedi/chat/кошка кот
🐭|mouse/فأر/fare/souris/мышь
🐰|rabbit/أرنب/tavşan/lapin/кролик заяц
🦊|fox/ثعلب/tilki/renard/лиса
🐻|bear/دب/ayı/ours/медведь
🐼|panda/باندا/panda/panda/панда
🦁|lion/أسد/aslan/lion/лев
🐯|tiger/نمر/kaplan/tigre/тигр
🐮|cow/بقرة/inek_hayvan/vache/корова
🐷|pig/خنزير/domuz/cochon/свинья
🐸|frog/ضفدع/kurbağa/grenouille/лягушка
🐵|monkey/قرد/maymun/singe/обезьяна
🙈|see_no_evil/قرد_يغطي_عينيه/görmedim/singe_ne_voit_rien/ничего_не_вижу
🐔|chicken/دجاجة فروج/tavuk/poule/курица
🐦|bird/طائر عصفور/kuş/oiseau/птица
🦅|eagle/نسر/kartal/aigle/орёл
🐺|wolf/ذئب/kurt/loup/волк
🐴|horse/حصان خيل/at/cheval/лошадь
🐝|bee/نحلة/arı/abeille/пчела
🦋|butterfly/فراشة/kelebek/papillon/бабочка
🐟|fish/سمكة سمك/balık/poisson/рыба
🐬|dolphin/دلفين/yunus/dauphin/дельфин
🐪|camel/جمل/deve/chameau/верблюд
🐑|sheep/خروف غنم/koyun/mouton/овца
🐾|paw_prints/آثار_أقدام/pati_izi/pattes/лапы
🌹|rose/وردة_حمراء وردة ورد/gül/rose/роза
🌷|tulip/توليب/lale/tulipe/тюльпан
🌸|cherry_blossom/زهرة_الكرز زهرة/kiraz_çiçeği/fleur_de_cerisier/сакура
🌻|sunflower/عباد_الشمس/ayçiçeği/tournesol/подсолнух
💐|bouquet/باقة_ورد باقة/buket/bouquet/букет
🌳|tree/شجرة/ağaç/arbre/дерево
🌴|palm/نخلة/palmiye/palmier/пальма
🌵|cactus/صبار/kaktüs/cactus/кактус
🍀|four_leaf_clover luck/برسيم حظ/yonca/trèfle/клевер
🌱|sprout plant/نبتة/filiz/pousse/росток
☀️|sun/شمس/güneş/soleil/солнце
🌙|moon/هلال قمر/ay/lune/луна
⭐|star/نجمة/yıldız/étoile/звезда
☁️|cloud/غيمة غيوم/bulut/nuage/облако
🌧️|rain/مطر/yağmur/pluie/дождь
⛈️|storm/عاصفة/fırtına/orage/гроза
❄️|snowflake snow/ثلج/kar_tanesi/neige/снежинка снег
⚡|lightning electricity/برق كهرباء/şimşek elektrik/éclair électricité/молния
🔥|fire/نار/ateş/feu/огонь
💧|water_drop/قطرة_ماء ماء/su_damlası/goutte_eau/капля вода
🌊|wave sea/موجة بحر/dalga deniz/vague mer/волна море
🌈|rainbow/قوس_قزح/gökkuşağı/arc_en_ciel/радуга
🌍|earth world/كرة_أرضية عالم/dünya/terre monde/земля мир
🍎|apple/تفاحة تفاح/elma/pomme/яблоко
🍌|banana/موز/muz/banane/банан
🍇|grapes/عنب/üzüm/raisin/виноград
🍓|strawberry/فراولة فريز/çilek/fraise/клубника
🍉|watermelon/بطيخ/karpuz/pastèque/арбуз
🍊|orange mandarin/برتقال/portakal/orange/апельсин
🍋|lemon/ليمون/limon/citron/лимон
🍒|cherries/كرز/kiraz/cerises/вишня
🥑|avocado/أفوكادو/avokado/avocat/авокадо
🍅|tomato/بندورة طماطم/domates/tomate/помидор
🥔|potato/بطاطا/patates/pomme_de_terre/картофель
🥕|carrot/جزر/havuç/carotte/морковь
🌶️|hot_pepper/فلفل_حار/acı_biber/piment/острый_перец
🍞|bread/خبز/ekmek/pain/хлеб
🧀|cheese/جبنة جبن/peynir/fromage/сыр
🥚|egg/بيضة بيض/yumurta/oeuf/яйцо
🍗|chicken_leg meat/فخذ_دجاج/tavuk_but/cuisse_de_poulet/куриная_ножка
🥩|steak/لحم لحمة/et/viande/мясо
🍔|burger/برغر همبرغر/hamburger/hamburger/бургер
🍟|fries/بطاطا_مقلية/patates_kızartması/frites/картошка_фри
🍕|pizza/بيتزا/pizza/pizza/пицца
🥙|falafel_wrap shawarma/شاورما فلافل/dürüm döner/kebab/шаурма
🥗|salad/سلطة/salata/salade/салат
🍚|rice/رز أرز/pilav/riz/рис
🍲|pot_of_food soup/طبخة شوربة/yemek çorba/ragoût soupe/суп
🍰|cake_slice/كيك قالب/pasta/gâteau/торт
🎂|birthday_cake/كعكة_عيد_ميلاد/doğum_günü_pastası/gâteau_d_anniversaire/праздничный_торт
🍫|chocolate/شوكولا/çikolata/chocolat/шоколад
🍬|candy/سكاكر حلوى/şeker/bonbon/конфета
🍦|ice_cream/بوظة آيس_كريم/dondurma/glace/мороженое
☕|coffee/قهوة/kahve/café/кофе
🍵|tea/شاي/çay/thé/чай
🥤|soft_drink juice/عصير مشروب/içecek/boisson/напиток
💊|pill medicine/دواء حبة/ilaç hap/médicament/таблетка
🍽️|plate restaurant/صحن مطعم/tabak restoran/assiette restaurant/тарелка ресторан
⚽|football/كرة_قدم/futbol/football/футбол
🏀|basketball/كرة_سلة/basketbol/basket/баскетбол
🏐|volleyball/كرة_طائرة/voleybol/volley/волейбол
🏆|trophy cup/كأس بطولة/kupa/trophée/кубок
🥇|gold_medal first/ميدالية_ذهبية الأول/altın_madalya/médaille_d_or/золотая_медаль
🎮|video_game/لعبة_فيديو/oyun/jeu_vidéo/видеоигра
🎨|palette colours/ألوان_رسم ألوان/palet renkler/palette couleurs/палитра краски
🎵|music/موسيقى نغمة/müzik/musique/музыка
🎤|microphone/ميكروفون/mikrofon/micro/микрофон
🎁|gift present/هدية/hediye/cadeau/подарок
🎈|balloon/بالون/balon/ballon/шарик
🎉|party_popper/مفرقعات احتفال/konfeti/confettis/хлопушка
🚗|car/سيارة/araba/voiture/машина
🚕|taxi/تكسي تاكسي/taksi/taxi/такси
🚌|bus/باص/otobüs/bus/автобус
🚚|delivery_truck/شاحنة_توصيل شاحنة/kamyon/camion_de_livraison/грузовик
🚛|lorry/شاحنة_كبيرة/tır/semi_remorque/фура
🚲|bicycle/دراجة بسكليت/bisiklet/vélo/велосипед
🏍️|motorcycle/دراجة_نارية موتور/motosiklet/moto/мотоцикл
✈️|airplane flight/طائرة سفر/uçak/avion/самолёт
🚢|ship/سفينة باخرة/gemi/bateau/корабль
🚦|traffic_light/إشارة_مرور/trafik_ışığı/feu_de_circulation/светофор
⛽|fuel/بنزين وقود/benzin/essence/заправка
🏠|house home/بيت منزل/ev/maison/дом
🏢|office building/بناية مكتب/ofis bina/bureau immeuble/офис здание
🏭|factory/مصنع معمل/fabrika/usine/завод
🏬|store showroom/معرض متجر/mağaza/magasin/магазин
🏥|hospital/مستشفى مشفى/hastane/hôpital/больница
🏫|school/مدرسة/okul/école/школа
🕌|mosque/جامع مسجد/cami/mosquée/мечеть
🕋|kaaba/الكعبة/kabe/kaaba/кааба
🏨|hotel/فندق/otel/hôtel/отель
📍|location_pin/دبوس_موقع موقع/konum_iğnesi/épingle/метка
🗺️|map/خريطة/harita/carte/карта
🛋️|sofa couch furniture/كنبة أريكة صوفا/koltuk kanepe/canapé/диван
🪑|chair/كرسي/sandalye/chaise/стул
🛏️|bed/سرير تخت/yatak/lit/кровать
🚪|door/باب/kapı/porte/дверь
🪟|window/شباك نافذة/pencere/fenêtre/окно
🪞|mirror/مرآة/ayna/miroir/зеркало
🖼️|picture_frame painting/لوحة إطار/tablo çerçeve/cadre tableau/картина
💡|light_bulb lamp idea/لمبة مصباح ضوء/ampul lamba/ampoule/лампочка
🕯️|candle/شمعة/mum/bougie/свеча
🔨|hammer/شاكوش مطرقة/çekiç/marteau/молоток
🔧|wrench/مفتاح_ربط/ingiliz_anahtarı/clé_à_molette/гаечный_ключ
🔩|screw bolt/برغي/vida/vis boulon/болт
🪛|screwdriver/مفك/tornavida/tournevis/отвёртка
🪚|saw/منشار/testere/scie/пила
🪵|wood/خشب/odun ahşap/bois/дерево_брёвна
✂️|scissors/مقص/makas/ciseaux/ножницы
🧵|thread/خيط خيطان/iplik/fil/нитка
🪡|needle sewing/إبرة خياطة/iğne/aiguille/игла
📐|set_square/مثلث_قياس/gönye/équerre/угольник
📏|ruler/مسطرة/cetvel/règle/линейка
📦|box package/صندوق طرد كرتونة/kutu koli/colis/коробка посылка
🧰|toolbox/صندوق_عدة عدة/alet_çantası/boîte_à_outils/ящик_с_инструментами
🧹|broom/مكنسة/süpürge/balai/метла
🔑|key/مفتاح/anahtar/clé/ключ
🔒|lock/قفل مقفول/kilit/cadenas/замок
📱|mobile_phone/موبايل جوال/cep_telefonu/téléphone_portable/мобильный
☎️|telephone/هاتف_أرضي/telefon/téléphone/телефон
💻|laptop computer/لابتوب كمبيوتر/dizüstü bilgisayar/ordinateur_portable/ноутбук
🖨️|printer/طابعة/yazıcı/imprimante/принтер
📷|camera/كاميرا/kamera/appareil_photo/фотоаппарат
📺|television/تلفزيون/televizyon/télévision/телевизор
🔋|battery/بطارية/pil/pile/батарейка
📄|document/مستند ورقة/belge/document/документ
📋|clipboard list/قائمة لائحة/pano liste/presse_papiers/список
📎|paperclip/مشبك مرفق/ataş/trombone/скрепка
📌|pushpin/دبوس/raptiye/punaise/кнопка
📅|calendar/تقويم رزنامة/takvim/calendrier/календарь
📊|bar_chart report/تقرير رسم_بياني/grafik rapor/graphique/график
📈|growing_chart/ارتفاع/yükselen_grafik/hausse/рост
📉|falling_chart/انخفاض/düşen_grafik/baisse/падение
✉️|envelope mail/ظرف بريد/zarf posta/enveloppe/письмо
📧|email/بريد_إلكتروني إيميل/e_posta/courriel/почта
💰|money_bag/كيس_مال مصاري/para_çantası/sac_d_argent/мешок_денег
💵|dollar/دولار/dolar/dollar/доллар
💶|euro/يورو/euro/euro/евро
💳|credit_card/بطاقة_بنك/kredi_kartı/carte_bancaire/карта_банка
🧾|receipt/إيصال فاتورة/fiş/reçu/чек
⏰|alarm_clock/منبه/alarm/réveil/будильник
⌛|hourglass/ساعة_رملية/kum_saati/sablier/песочные_часы
🕐|clock/ساعة/saat/horloge/часы
🔔|bell notification/جرس تنبيه/zil bildirim/cloche/колокольчик
🔕|silent/صامت بدون_تنبيه/sessiz/silencieux/без_звука
🔍|magnifying_glass/عدسة بحث/büyüteç/loupe/лупа
📚|books/كتب/kitaplar/livres/книги
✏️|pencil/قلم_رصاص قلم/kurşun_kalem/crayon/карандаш
🖊️|pen/قلم_حبر/tükenmez_kalem/stylo/ручка
👕|t_shirt clothes/قميص ملابس/tişört/t_shirt/футболка
👗|dress/فستان/elbise/robe/платье
👞|shoe/حذاء/ayakkabı/chaussure/ботинок
👜|handbag/حقيبة_يد/el_çantası/sac_à_main/сумка
💍|ring/خاتم/yüzük/bague/кольцо
👑|crown/تاج/taç/couronne/корона
💎|diamond/ألماس جوهرة/elmas/diamant/алмаз
🛒|shopping_cart/عربة_تسوق/alışveriş_arabası/caddie/тележка
🛍️|shopping_bags/أكياس_تسوق تسوق/alışveriş/sacs_de_courses/покупки
🗑️|bin trash/سلة_مهملات زبالة/çöp_kutusu/corbeille/корзина
🚿|shower/دوش/duş/douche/душ
🛁|bathtub/حوض_حمام حمام/küvet/baignoire/ванна
🚽|toilet/تواليت/tuvalet/toilettes/туалет
🧼|soap/صابون/sabun/savon/мыло
🚬|cigarette/سيجارة/sigara/cigarette/сигарета
✅|check_mark done/صح تم/onay_işareti/coche_verte/галочка
❌|cross wrong/خطأ غلط/çarpı/croix/крестик
❓|question_mark/علامة_سؤال/soru_işareti/point_d_interrogation/вопросительный_знак
❗|exclamation/علامة_تعجب/ünlem/point_d_exclamation/восклицательный_знак
⚠️|warning/تحذير انتبه/uyarı/attention_danger/внимание
🚫|forbidden/ممنوع/yasak_işareti/interdit/запрещено
⛔|no_entry/ممنوع_الدخول/girilmez/sens_interdit/въезд_запрещён
💯|hundred/مية/yüz/cent/сто
➡️|right_arrow/سهم_يمين/sağ_ok/flèche_droite/стрелка_вправо
⬅️|left_arrow/سهم_يسار/sol_ok/flèche_gauche/стрелка_влево
⬆️|up_arrow/سهم_فوق/yukarı_ok/flèche_haut/стрелка_вверх
⬇️|down_arrow/سهم_تحت/aşağı_ok/flèche_bas/стрелка_вниз
🔄|refresh again/تحديث إعادة/yenile/actualiser/обновить
➕|plus add/زائد إضافة/artı/plus/плюс
➖|minus/ناقص/eksi/moins/минус
🔴|red_circle/دائرة_حمراء أحمر/kırmızı/rond_rouge/красный
🟢|green_circle/دائرة_خضراء أخضر/yeşil/rond_vert/зелёный
🔵|blue_circle/دائرة_زرقاء أزرق/mavi/rond_bleu/синий
🟡|yellow_circle/دائرة_صفراء أصفر/sarı/rond_jaune/жёлтый
⚫|black_circle/دائرة_سوداء أسود/siyah/rond_noir/чёрный
⚪|white_circle/دائرة_بيضاء أبيض/beyaz/rond_blanc/белый
🟤|brown_circle/دائرة_بنية بني/kahverengi/rond_marron/коричневый
🏳️|white_flag/علم_أبيض/beyaz_bayrak/drapeau_blanc/белый_флаг
🏁|finish_flag/علم_النهاية/bitiş_bayrağı/drapeau_à_damier/финиш
`.trim().split("\n");const D=f.map(Y=>{const ae=Y.indexOf("|");return[Y.slice(0,ae),Y.slice(ae+1).split("/").map(qe=>qe.split(" ").filter(Boolean).map(ve=>ve.replaceAll("_"," ")))]}),$=new Map(D);const tt=["en","ar","tr","fr","ru"],P=tt.map(Y=>{try{return new Intl.DisplayNames([Y],{type:"region",fallback:"none"})}catch{return null}});const F=Y=>[...Y].map(ae=>String.fromCharCode(ae.codePointAt(0)-127462+65)).join("");function j(Y,ae){try{return/^\p{RI}\p{RI}$/u.test(Y)&&P[ae]?.of(F(Y))||""}catch{return""}}i.WOWEmojiNames=Object.freeze({list:D,name:(Y,ae)=>$.get(Y)?.[1][ae]?.[0]||$.get(Y+"️")?.[1][ae]?.[0]||j(Y,ae),country:j})})(globalThis);(function(i){"use strict";const f=i.WFStickerCatalog,D=i.WOWEmojiNames;if(!f||!D||i.WOWStickerWords)return;const $=`
thanks w-thanks wink sincere l-thanks|🙏 💐 🌹 🤝|thanks thank_you thankyou thx grateful appreciate / شكرا شكرًا مشكور تسلم يسلمو يسلموا يعطيك_العافية ممنون الشكر / teşekkür teşekkürler sağol sağ_ol eyvallah / merci remercie reconnaissant / спасибо благодарю спасибочки
dance hooray cheer finally bravo champ l-gift|🎉 🥳 👏 🎊 🎂 🎁|congratulations congrats party celebrate birthday happy_birthday festive / مبروك مبارك ألف_مبروك تهانينا عيد_ميلاد حفلة احتفال كل_عام_وأنتم_بخير عيد_مبارك / tebrikler tebrik kutlu_olsun doğum_günü parti kutlama / félicitations bravo anniversaire fête / поздравляю поздравления праздник с_днём_рождения вечеринка
w-morning morning coffee rainbow|☀️ 🌞 🌅 ☕|good_morning morning sunrise / صباح_الخير صباح صباحو صباح_النور الصباح / günaydın sabah hayırlı_sabahlar / bonjour matin / доброе_утро утро
night dream sleepy|🌙 😴 💤 🌃|good_night night sleep bedtime / تصبح_على_خير ليلة_سعيدة مساء_الخير مساء ليل نوم نعسان / iyi_geceler gece uyku iyi_akşamlar akşam / bonne_nuit bonsoir nuit dormir sommeil / спокойной_ночи добрый_вечер ночь вечер спать
hello back bye l-welcome|👋 🤚 🖐️|hello hi hey welcome greetings / مرحبا أهلا أهلين هلا السلام_عليكم سلام أهلا_وسهلا يا_هلا / merhaba selam hoş_geldin hoş_geldiniz / salut bienvenue coucou / привет здравствуйте добро_пожаловать
bye|👋 🖐️|bye goodbye see_you later / مع_السلامة وداعا إلى_اللقاء بشوفك باي / görüşürüz hoşça_kal güle_güle / au_revoir à_bientôt adieu / пока до_свидания до_встречи увидимся
w-ready done shine w-approved|📦 ✅ ✔️|ready order_ready prepared finished complete / جاهز جاهزة الطلب_جاهز تجهز صار_جاهز خلص / hazır hazırlandı tamamlandı bitti / prêt prête terminé fini / готов готово готова закончил
w-way go w-delivered l-van|🚚 🚛 🛻 📦 🚗|on_the_way delivery shipping shipped truck driver transport coming / في_الطريق بالطريق جاي توصيل شحن شاحنة سيارة سائق نقل / yolda geliyor teslimat nakliye kargo kamyon şoför yola_çıktı / en_route livraison camion transport chauffeur arrive / в_пути доставка едет грузовик водитель перевозка
w-delivered w-installed done|🏠 📦 ✅ 🏡|delivered arrived received home house / تم_التسليم تسليم وصل وصلت استلمت استلام بيت منزل / teslim teslim_edildi teslim_aldım ulaştı geldi ev / livré livrée reçu arrivé maison / доставлено доставили получил получила дом
w-installed relax|🛋️ 🪑 🛠️ 🏠|installed installation assembly assembled fitting sofa furniture / تركيب تم_التركيب مركب كنبة كنب صوفا أثاث مفروشات / montaj kurulum kuruldu koltuk mobilya kanepe / installé installation montage canapé meuble meubles / установка установили установлено монтаж диван мебель
w-paid w-invoice|💰 💵 💸 🪙 🤑|paid payment money received_payment cash transfer / دفعة وصلت_الدفعة دفعت مدفوع فلوس مصاري مال كاش حوالة تحويل قبض / ödendi ödeme para nakit havale ödeme_alındı / payé paiement argent virement espèces / оплачено оплата деньги наличные перевод оплатил
w-pay w-invoice|💳 🧾 🏦|payment_due pay due balance deposit card awaiting_payment / بانتظار_الدفعة ادفع الباقي رصيد عربون بطاقة مستحق / ödeme_bekleniyor kalan bakiye kapora kart borç / solde acompte à_payer carte paiement_attendu / остаток предоплата задаток карта ждём_оплату долг
w-price w-pay|🏷️ 💲 💯|price final_price cost discount offer last_price expensive cheap / سعر السعر نهائي آخر_سعر خصم تخفيض عرض غالي رخيص كم / fiyat son_fiyat indirim teklif pahalı ucuz kaça / prix prix_final remise réduction offre cher combien / цена стоимость скидка окончательная дорого дёшево сколько
w-approve wait please|✍️ 📝 ⏳ 🙏|waiting_for_your_approval approval approve sign signature confirm / موافقتك بانتظار_موافقتك وافق توقيع وقع اعتماد تأكيد / onay onayınızı onaylar_mısınız imza onay_bekliyor / accord approbation signature signer valider / согласование согласуйте подпись подпишите подтвердите
w-approved agreed nod done perfect|🆗 ✅ 👍 👌 🤝|approved okay ok yes agreed accepted deal confirmed fine / موافق تمت_الموافقة تمام أوكي نعم إي اتفقنا ماشي أكيد مقبول طيب / onaylandı tamam evet anlaştık kabul olur peki / approuvé d’accord oui accepté entendu ok / согласовано хорошо да договорились согласен ладно одобрено
w-urgent late go|🚨 ⚡ 🔥 ⏰ ❗|urgent asap emergency hurry quickly now / مستعجل ضروري عاجل بسرعة طارئ الآن هلق فورا / acil hemen çabuk hızlı ivedi / urgent vite rapidement urgence immédiatement / срочно быстро скорее немедленно
w-making busy w-measure|🔨 🪚 🛠️ 🏭 🪵 🔧|production in_production making manufacturing working workshop factory wood / تصنيع قيد_التصنيع إنتاج ورشة مصنع نجارة تنجيد شغل خشب / üretim üretimde imalat atölye fabrika ahşap döşeme / fabrication production atelier usine bois en_cours / производство производстве цех фабрика изготовление дерево
w-measure w-making|📐 📏|measure measuring measurements size dimensions width height / قياس قياسات مقاس مقاسات أبعاد عرض طول ارتفاع / ölçü ölçüler ölçüm boyut en boy / mesure mesures dimensions taille largeur hauteur / замер замеры размер размеры измерить ширина высота
w-fabric w-new|🧵 🧶 🎨 🪡|fabric cloth color colour choose material leather velvet / قماش أقمشة لون ألوان اختر جلد مخمل خامة / kumaş renk seç seçin deri kadife / tissu couleur choisir cuir velours matière / ткань цвет выбрать кожа бархат материал
w-order w-new hooray|🛎️ 🛒 📋|order new_order customer sale buy sold / طلب طلب_جديد طلبية زبون بيع شراء انباع مبيعات / sipariş yeni_sipariş müşteri satış satıldı / commande nouvelle_commande client vente vendu / заказ новый_заказ клиент продажа продано
w-invoice|🧾 📄 📑|invoice bill receipt proforma document / فاتورة الفاتورة فواتير وصل بروفورما مستند إيصال / fatura fiş proforma belge / facture reçu proforma document / счёт накладная чек проформа документ
w-late sorry late oops|⌛ ⏰ 🙇 😅|sorry_for_the_delay delay delayed late apology / تأخير تأخرنا نعتذر عن_التأخير متأخر تأخرت بتأخر / gecikme geciktik geç_kaldım gecikiyorum / retard en_retard désolé_pour_le_retard / задержка опоздал опаздываю задержались
sorry w-late please oops|🙇 😔 💐 🤲|sorry apologize apologies my_bad pardon / آسف آسفة أسف اعتذر أعتذر سامحني عذرا معلش / özür özür_dilerim kusura_bakma pardon affedersin / désolé désolée pardon excuse excusez-moi / извини извините прости простите прошу_прощения
w-date call|📅 🗓️ 🕐 📆|appointment date schedule meeting confirmed calendar tomorrow / موعد الموعد ميعاد اجتماع تاريخ حجز بكرا غدا / randevu tarih toplantı takvim yarın / rendez-vous date réunion calendrier demain / встреча дата запись календарь завтра
w-photo curious|📸 📷 🖼️|photo picture send_a_photo camera image / صورة صور صورلي ابعت_صورة أرسل_صورة تصوير كاميرا / fotoğraf resim foto kamera / photo image appareil_photo envoyez_une_photo / фото фотография снимок пришлите_фото камера
w-place w-way|📍 🗺️ 📌 🧭|location address place map where send_your_location / موقع الموقع عنوان مكان خريطة وين أين لوكيشن / konum adres yer harita nerede neredesin / adresse lieu carte où position / адрес место карта где локация
w-new shine wow|🆕 ✨ 🎁|new new_arrival arrival fresh collection / جديد وصل_حديثا تشكيلة وصل_جديد حديث / yeni yeni_geldi koleksiyon / nouveau nouveauté nouvelle collection / новинка новый новая коллекция
l-robot l-face l-walk l-swing l-sofa l-van l-welcome l-gift l-thanks|🤖 🏢|wow logo brand sign robot furniture wow_furniture company / واو شعار لوجو روبوت فرنتشر فيرنتشر فينتشر فرنيتشر ماركة لافتة رمز شركة رمز_الشركة / wow logo marka robot tabela şirket / wow logo marque robot enseigne entreprise / wow вау логотип бренд робот вывеска компания
w-sale w-price w-new|🛍️ 🏷️ 💥|sale special_offer discount promotion bargain / عرض_خاص عرض تخفيضات تنزيلات خصم حسم / özel_teklif indirim kampanya fırsat / offre_spéciale promotion soldes remise / акция скидка распродажа выгодно
w-visit w-place|🏬 🏪 🚪|showroom shop store visit_us / معرض المعرض تفضلوا زيارة محل صالة / mağaza showroom bekleriz ziyaret / magasin showroom visite boutique / салон магазин приходите шоурум
w-sew w-fabric w-making|✂️ 🧵 🪡|upholstery sewing sew stitching cutting / تنجيد خياطة قص درز تفصيل / döşeme dikiş kesim / tapisserie couture coudre / обивка шитьё пошив
w-paint w-making|🎨 🖌️ 🪣|paint painting varnish lacquer finish / دهان دهن بخ لكر صباغ / boya boyama vernik cila / peinture vernis laque / краска красим покраска лак
w-packed w-ready|🎁 📦|packed packing wrapped packaging / تغليف مغلف توضيب تم_التغليف / paketlendi paket ambalaj / emballé emballage paquet / упаковано упаковка пакуем
w-fixed w-installed done|🔧 🛠️ 🪛|repaired repair fixed fix maintenance service / تصليح إصلاح تم_الإصلاح صيانة تصلح / tamir tamir_edildi servis bakım onarım / réparé réparation entretien / починили ремонт исправили обслуживание
w-out no sad|⛔ 📭|out_of_stock unavailable sold_out not_available / غير_متوفر خلصت_الكمية نفذ غير_موجود / stokta_yok tükendi mevcut_değil / rupture épuisé indisponible / нет_в_наличии закончился распродано
w-problem worried w-urgent|⚠️ 🆘|problem issue damage broken_item complaint help / مشكلة عطل كسر شكوى خطأ مساعدة / sorun problem hasar şikayet / problème souci dégât réclamation / проблема поломка брак жалоба
dizzy tired|😵 😵‍💫|dizzy headache / دخت دايخ دوخة / başım_dönüyor / vertige étourdi / голова_кружится
eyeroll annoyed|🙄|whatever here_we_go_again / رجعنا_لنفس_الحكي نفس_الحكي / yine_mi / encore_ça / опять_двадцать_пять
ready go done|🫡 💪|at_your_service yes_sir / حاضر على_راسي أمرك / emredersiniz hazırım / à_vos_ordres / слушаюсь так_точно
melt shy hot|🫠|melting / دبت ذبت / eriyorum / je_fonds / таю
w-safe strong|🛡️ 🔒 ✅|warranty guarantee protected safe quality / كفالة مكفول ضمان مضمون جودة أمان / garanti garantili güvenli kalite / garantie garanti sécurité qualité / гарантия качество надёжно безопасно
w-team bravo proud strong perfect|⭐ 👏 🏆 💪 🌟|well_done great_job good_job team teamwork excellent / أحسنت أحسنتم فريق ممتاز عمل_رائع برافو شغل_حلو كفو / aferin harika_iş ekip eline_sağlık elinize_sağlık bravo süper / bravo bon_travail équipe excellent génial / молодец молодцы отлично команда супер браво
love dear sincere hug sweet forever crush|❤️ 😍 🥰 😘 💕 💖|love heart like adore i_love_you / حب قلب بحبك أحبك بحب حبيبي حبيبتي عشق حبيتها غرام / aşk sevgi kalp seviyorum bayıldım canım / amour coeur cœur aime j’adore t’aime / любовь сердце люблю обожаю
kiss smooch dear|😘 💋 😚|kiss kisses / بوسة قبلة بوسات / öpücük öptüm / bisou bisous baiser / поцелуй целую
miss dear crush|💌 🥺 💭|miss_you miss missing / اشتقت اشتقتلك مشتاق وحشتني / özledim özlem / manques me_manques / скучаю соскучился
hug withyou dear|🤗 🫂|hug hugs cuddle / حضن عناق ضمة / sarıl kucak sarılma / câlin étreinte / обнимаю объятие
laugh rolling giggle grin|😂 🤣 😆 😹|laugh funny haha hahaha lol lmao joke / ضحك هههه ههههه هههههه مضحك نكتة خخخ / komik gülme hahaha ahaha şaka / rire drôle mdr ptdr haha blague / смешно ахаха хаха ржу шутка лол
happy beaming grin delight excited|😄 😊 😁 🙂|happy glad joy smile great / سعيد فرحان مبسوط فرح ابتسامة سعادة / mutlu sevinç gülümse neşe / heureux content joie sourire / счастлив радость рад улыбка
wow amazed shock startled mindblown|😮 🤯 😱 😲|wow amazing surprised omg incredible unbelievable / واو مذهل مدهش يا_سلام عجيب صدمة معقول / vay inanılmaz şaşırdım harika / waouh incroyable surpris oh_là_là / ого вау невероятно удивлён
sad cry broken touched upset|😢 😭 💔 😞 😿|sad cry crying tears heartbroken upset / حزين زعلان بكاء دموع زعل حزن ببكي / üzgün ağlamak ağlıyorum üzüldüm / triste pleurer larmes / грустно плачу печаль слёзы
angry steam grumpy annoyed no|😡 😠 🤬 😤|angry mad furious annoyed / عصبي معصب غاضب زعلان_منك نرفزة / kızgın sinirli sinirlendim öfke / colère énervé fâché furieux / злой злюсь сердит бесит
no enough quiet|🚫 ❌ 🙅 ⛔|no never stop refuse not_allowed cancel / لا ممنوع أبدا رفض وقف إلغاء مرفوض / hayır olmaz dur yasak iptal / non jamais interdit arrête annuler / нет нельзя стоп отмена никогда
think puzzled confused really curious suspicious|🤔 ❓ 🧐 🤨|think question why hmm what how / فكر سؤال ليش لماذا كيف شو ماذا همم استفسار / düşün soru neden nasıl hmm acaba / pense question pourquoi comment quoi / думаю вопрос почему как что хмм
idea smarty checking|💡 🧠 🤓|idea solution clever smart / فكرة حل ذكي اقتراح / fikir çözüm öneri akıllı / idée solution intelligent suggestion / идея решение предложение умный
checking curious busy|🔍 👀 🔎|checking check look search looking / أتأكد تأكد شوف بشوف دور بحث فحص / bakıyorum kontrol kontrol_ediyorum ara / vérifie regarder chercher contrôle / проверяю проверка смотрю поиск
wait w-approve busy late|⏳ ✋ 🕐|wait moment one_moment minute second / انتظر لحظة دقيقة شوي استنى ثانية / bekle bir_dakika bir_saniye az_sonra / attends attendez minute moment instant / подожди подождите минуту секунду момент
busy tired w-making|💻 😮‍💨 📊|busy working work meeting / مشغول شغل دوام عمل اجتماع / meşgul çalışıyorum iş mesai / occupé travail bureau / занят работаю работа
call w-date|📞 📱 ☎️|call phone call_me ring / اتصل اتصال هاتف تلفون مكالمة اتصل_فيني رن / ara arayın telefon ara_beni aradım / appelle appelez téléphone appel / звонок позвони позвоните телефон
coffee relax w-morning|☕ 🍵 🫖|coffee tea break drink / قهوة شاي استراحة كاسة_شاي / kahve çay mola / café thé pause / кофе чай перерыв
hungry yummy|🍕 🍔 😋 🥙 🍽️|hungry food eat lunch dinner delicious yummy / جوعان أكل غدا عشا لذيذ طعام طيب_كتير / acıktım yemek öğle_yemeği lezzetli afiyet_olsun / faim manger déjeuner délicieux bon_appétit / голоден еда обед вкусно приятного_аппетита
sick tired worried|🤒 🤕 🤧 💊|sick ill fever get_well headache / مريض تعبان سخونة سلامتك وجع_راس / hasta geçmiş_olsun ateş baş_ağrısı / malade fièvre bon_rétablissement / болею болен температура выздоравливай
tired sleepy sigh bored|😩 😫 🥱|tired exhausted bored boring / تعب مرهق ملل زهقان طفشان / yorgun yoruldum sıkıldım / fatigué épuisé ennui / устал устала скучно
hot holiday|🥵 🔥 🌡️|hot heat warm / حر شوب حار / sıcak çok_sıcak / chaud chaleur / жарко жара
cold|🥶 ❄️ ⛄|cold snow winter freezing / برد ثلج بارد شتا / soğuk kar üşüdüm / froid neige hiver / холодно снег зима
holiday relax cool|🏖️ ✈️ 🌴|holiday vacation travel beach trip / إجازة عطلة سفر بحر رحلة / tatil izin deniz seyahat / vacances congé voyage plage / отпуск каникулы море путешествие
strong go onfire champ|💪 🏋️ 🔥|strong power energy come_on you_can / قوي قوة يلا همة طاقة شد_حيلك / güçlü güç haydi enerji / fort force allez énergie courage / сильный сила давай энергия
onfire strong go excited|🔥 💥 🚀|fire lit hot_deal awesome / نار ولعت حماس رهيب / ateş yanıyor efsane müthiş / feu ça_chauffe génial / огонь круто пушка
perfect agreed bravo champ|💯 👌 🌟|perfect hundred exactly excellent top / ممتاز مية_بالمية رائع بالضبط كامل / mükemmel yüzde_yüz aynen harika / parfait exactement excellent top / идеально сто_процентов точно отлично
hope lucky please|🤞 🍀 🤲|hope good_luck luck lucky inshallah god_willing / إن_شاء_الله انشالله بالتوفيق حظ أمل يارب / inşallah umarım bol_şans şans kolay_gelsin / espère bonne_chance chance / надеюсь удачи удача
please shy innocent|🥺 🙏|please pls / لو_سمحت من_فضلك بليز رجاء أرجوك الله_يخليك / lütfen rica ederim_lütfen / svp s’il_te_plaît s’il_vous_plaît / пожалуйста прошу
better foryou relax|🌷 🌹 💐 🌸|better flower rose get_better / أحسن ورد وردة أفضل / çiçek gül daha_iyi / fleur rose mieux / цветы роза лучше
scared worried shock|😨 😰 👻|scared afraid worried fear / خايف خوف قلقان قلق / korktum korku endişe / peur inquiet effrayé / страшно боюсь тревога
shy oops awkward peekaboo|☺️ 😅 🙈|shy embarrassed oops awkward / خجلان خجل محرج أوبس يا_خجلي / utandım utangaç hay_aksi / gêné timide oups / стесняюсь неловко упс
cool cheeky smarty gotcha|😎 😏 🕶️|cool boss style / كول رايق زعيم فخم / havalı karizma patron / cool classe style / круто стиль босс
quiet speechless|🤫 😶 🤐|quiet silence secret shh / هدوء اسكت سر بدون_صوت / sessiz sus sır / silence chut secret / тихо тишина секрет
withyou hug strong|🤝 🫶|with_you support together help / معك سوا ندعمك مساعدة / yanındayım birlikte destek yardım / avec_toi ensemble soutien aide / вместе поддержка помощь
goofy tease cheeky silly|🤪 😜 😝|silly crazy joking kidding / مجنون مزح بمزح جنان / çılgın şaka_yapıyorum deli / fou blague rigole / шучу сумасшедший прикол
`.trim().split("\n");const tt=n=>n.toLowerCase().replace(/œ/g,"oe").replace(/[کﮎ]/g,"ك").replace(/[یے]/g,"ي").replace(/گ/g,"ك").replace(/ß/g,"ss").normalize("NFKD").replace(/\p{M}/gu,"").replace(/[ًٌٍَُِّْـ]/g,"").replace(/[أإآٱ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه").replace(/ؤ/g,"و").replace(/ئ/g,"ي").replace(/ı/g,"i").replace(/ё/g,"е").replace(/[’'`´]/g,"’");const P=n=>tt(String(n||"")).replace(/[^\p{L}\p{N}’\s-]/gu," ").replace(/\s+/g," ").trim();const F=new Map,j=n=>{let w=F.get(n);if(w===void 0){w=/^[\u0600-\u06ff]/.test(n)&&n.length>4?n.replace(/^(?:وال|بال|فال|كال|لل|ال)/,""):n;if(F.size>12e3)F.clear();F.set(n,w)}return w};const Y=$.map(n=>{const[w,S,O]=n.split("|");return{ids:w.trim().split(" ").filter(B=>f.all.some(le=>le.id===B)),emoji:S.trim().split(" "),words:O.split(/[\/\s]+/).filter(Boolean).map(B=>P(B.replaceAll("_"," ")))}});const ae=D.list.map(([n,w])=>({e:n,words:w.flat().map(P)}));const qe=[];let ve=0;function at(n){for(;n-- >0&&ve<676;ve++){const w=String.fromCodePoint(127462+(ve/26|0),127462+ve%26),S=[0,1,2,3,4].map(O=>D.country(w,O)).filter(Boolean).map(P);if(S.length>2)qe.push({e:w,words:S})}return ve>=676}const pt=()=>{at(676);return qe};const Le=[...f.all,...f.words.items].map(n=>({item:n,words:n.labels.map(P)})),rt=new Map(Le.map(n=>[n.item.id,n.item]));function Ge(n,w){if(mt(n.length-w.length)>1)return false;let S=0,O=0,B=0;while(S<n.length&&O<w.length){if(n[S]===w[O]){S++;O++;continue}if(++B>1)return false;if(n.length>w.length)S++;else if(n.length<w.length)O++;else{S++;O++}}return B+(n.length-S)+(w.length-O)<=1}const mt=Math.abs;function nt(n,w){if(w===n)return 6;const S=j(n),O=j(w);if(S===O)return 5;if(w.startsWith(n)||O.startsWith(S))return 4;if((" "+w).includes(" "+n))return 3;if(n.length>=3&&w.includes(n))return 2;if(Math.abs(w.length-n.length)>4&&w.length<n.length)return 0;if(S.length>=4&&O.length>=4&&!w.includes(" ")&&(Ge(S,O)||O.length>S.length&&Ge(S,O.slice(0,S.length))))return 1.5;return 0}function it(n){const w=String(n||"").trim(),S=P(w),O=new Map,B=new Map;const le=(E,ne)=>{if(ne>(O.get(E)||0))O.set(E,ne)},G=(E,ne)=>{if(ne>(B.get(E)||0))B.set(E,ne)};for(const E of f.all)if(w&&w.includes(E.emoji))le(E.id,9);if(S){const E=S.split(" ");const ne=H=>{let oe=0;for(const K of H)oe=Fe(oe,nt(S,K)*1.2);if(E.length>1){let K=0;for(const Te of E){let De=0;for(const ht of H)De=Fe(De,nt(Te,ht));if(!De){K=0;break}K+=De}oe=Fe(oe,K/E.length)}return oe};for(const{item:H,words:oe}of Le){const K=ne(oe);if(K)le(H.id,K+.6)}Y.forEach(H=>{const oe=ne(H.words);if(!oe)return;H.ids.forEach((K,Te)=>le(K,oe-Te*.12));H.emoji.forEach((K,Te)=>G(K,oe-Te*.1))});for(const{e:H,words:oe}of ae){const K=ne(oe);if(K>2||K&&S.length>3)G(H,K+.8)}if(S.length>2)for(const{e:H,words:oe}of pt()){const K=ne(oe);if(K>=3)G(H,K-.3)}}const ce=Fe(0,...O.values(),...B.values()),g=ce>=4.8?2.4:0;const V=E=>[...E].filter(ne=>ne[1]>=g).sort((ne,H)=>H[1]-ne[1]).map(([ne])=>ne);const re=V(O).map(E=>rt.get(E));return{stickers:re.filter(E=>!E.words),phrases:re.filter(E=>E.words),emoji:V(B)}}const st=new Set("من في على عن الى مع هل ما لا ان انا هذا هذه يا the and for you are with this that from what der ein bir bu ve ne için les des une pour avec est que qui это что как все для при или".split(" ").map(n=>P(n)));function ft(n){const w=new Set(P(String(n||"").slice(-160)).split(" ").filter(B=>B.length>2&&!st.has(B)).map(j));if(!w.size)return null;let S=null,O=0;for(const{item:B,words:le}of Le){if(!B.words)continue;for(const G of le){const ce=G.split(" ").filter(re=>re.length>2&&!st.has(re)).map(j);if(!ce.length)continue;let g=0;for(const re of ce)if(w.has(re))g+=re.length>4?1.4:1;const V=g/Math.sqrt(ce.length);if(g>=1.4&&V>O){O=V;S=B}}}return O>=.9?S:null}const Fe=Math.max;const he=new Set(["ok","hi","لا","да"]);function be(n){const w=P(String(n||"").slice(-90));if(w.length<2)return[];const S=w.split(" ").slice(-6),O=S.join(" "),B=new Map;for(const le of Y)for(const G of le.words){if(G.length<3&&!he.has(G))continue;let ce=0;const g=G.includes(" ");if(g){const V=(" "+O+" ").lastIndexOf(" "+G+" ");if(V>=0)ce=4+G.length*.05+V*.01}else for(let V=S.length-1;V>=0;V--){const re=S[V];if(re===G||G.length>3&&j(re)===j(G)){ce=2+G.length*.05-(S.length-1-V)*.35;break}if(/^(?:ه{3,}|х?(?:ха){2,}|(?:ha){2,}h?)$/.test(re)&&/^(?:هههه|хаха|haha)$/.test(G)){ce=3;break}}if(ce>1)le.ids.slice(0,3).forEach((V,re)=>{const E=ce-re*.4;if(E>(B.get(V)||0))B.set(V,E)})}return[...B].sort((le,G)=>G[1]-le[1]).slice(0,3).map(([le])=>f.all.find(G=>G.id===le))}const Ie=()=>[...new Set([...D.list.map(n=>n[0]),...Y.flatMap(n=>n.emoji)])];i.WOWStickerWords=Object.freeze({search:it,suggest:be,phrase:ft,some:at,clean:P,emoji:Ie,name:D.name,concepts:Y.length,missing:f.all.filter(n=>!Y.some(w=>w.ids.includes(n.id))).map(n=>n.id)})})(globalThis);(function(i){"use strict";const f=i.WFChatStickers,D=i.WFStickerCatalog,$=i.WOWStickerPlayer,tt=i.WOWStickerArt,P=i.WOWStickerWords,F=i.WOWEmoji;if(!f||!D?.work||!$||!P||!F||i.WOWStickerPicker)return;const j=i.document,Y=["en","ar","tr","fr","ru"];const ae={stickers:["Stickers","ملصقات","Çıkartmalar","Autocollants","Стикеры"],emoji:["Emoji","إيموجي","Emoji","Emojis","Эмодзи"],search:["Search: thanks, delivery, happy…","ابحث: شكرا، توصيل، فرحان…","Ara: teşekkür, teslimat, mutlu…","Chercher : merci, livraison, joie…","Поиск: спасибо, доставка, радость…"],find:["Search","بحث","Ara","Chercher","Поиск"],leave:["Leave the search","إنهاء البحث","Aramadan çık","Quitter la recherche","Выйти из поиска"],clear:["Clear search","امسح البحث","Aramayı temizle","Effacer la recherche","Очистить поиск"],erase:["Delete","مسح","Sil","Effacer","Стереть"],recent:["Recent","الأخيرة","Son kullanılanlar","Récents","Недавние"],favourites:["Favourites","المفضلة","Favoriler","Favoris","Избранное"],fits:["Fits the talk","يناسب الحديث","Sohbete uygun","Pour cette discussion","К разговору"],now:["For you now","يناسبك الآن","Şu an size uygun","Pour vous maintenant","Подойдёт сейчас"],quick:["Now","الآن","Şimdi","Maintenant","Сейчас"],hold:["Press and hold a sticker to see it large and add it to your favourites.","اضغط مطولاً على أي ملصق لتراه كبيراً وتضيفه إلى المفضلة.","Büyük görmek ve favorilere eklemek için çıkartmaya basılı tutun.","Appuyez longuement sur un autocollant pour le voir en grand et l’ajouter aux favoris.","Удерживайте стикер, чтобы увидеть его крупно и добавить в избранное."],send:["Send","إرسال","Gönder","Envoyer","Отправить"],add:["Add to favourites","أضف إلى المفضلة","Favorilere ekle","Ajouter aux favoris","В избранное"],remove:["Remove from favourites","أزل من المفضلة","Favorilerden çıkar","Retirer des favoris","Убрать из избранного"],back:["Close preview","إغلاق المعاينة","Önizlemeyi kapat","Fermer l’aperçu","Закрыть просмотр"],none:["Nothing found. Try another word.","لا توجد نتيجة. جرّب كلمة أخرى.","Sonuç yok. Başka bir kelime deneyin.","Aucun résultat. Essayez un autre mot.","Ничего не найдено. Попробуйте другое слово."],groups:["Groups","المجموعات","Gruplar","Groupes","Группы"],suggest:["Suggest stickers while I type","اقترح ملصقات أثناء الكتابة","Yazarken çıkartma öner","Suggérer des autocollants pendant la saisie","Подсказывать стикеры при наборе"],hide:["Hide suggestions","إخفاء الاقتراحات","Önerileri gizle","Masquer les suggestions","Скрыть подсказки"],off:["Turn off","إيقاف","Kapat","Désactiver","Выключить"],failed:["The full set comes as soon as the connection is back.","تصل المجموعة الكاملة فور عودة الاتصال.","Tam liste bağlantı gelince yüklenecek.","La liste complète arrive dès le retour de la connexion.","Полный набор появится, когда вернётся связь."],tones:["Skin tone","لون البشرة","Ten rengi","Teinte","Оттенок кожи"]};const qe=[["Smileys & Emotion","😀",["Faces","وجوه","Yüzler","Visages","Лица"]],["People & Body","👋",["People","أشخاص","İnsanlar","Personnes","Люди"]],["Animals & Nature","🐱",["Nature","طبيعة","Doğa","Nature","Природа"]],["Food & Drink","🍎",["Food","طعام","Yiyecek","Nourriture","Еда"]],["Travel & Places","🚗",["Places","أماكن","Yerler","Lieux","Места"]],["Activities","⚽",["Activities","أنشطة","Etkinlik","Activités","Занятия"]],["Objects","💡",["Objects","أشياء","Nesneler","Objets","Предметы"]],["Symbols","💟",["Symbols","رموز","Semboller","Symboles","Символы"]],["Flags","🚩",["Flags","أعلام","Bayraklar","Drapeaux","Флаги"]]];const ve="w-thanks nod l-robot w-way hello love laugh agreed done".split(" ");const at="p-team-4 p-order-2 p-thanks-2 p-del-1 p-time-1 p-shop-3 p-cheer-1 p-money-2 p-help-2 p-sorry-4 p-inst-2 p-hello-3 p-sales-1 p-mat-1".split(" ");const pt="👍 ❤️ 😂 🙏 👏 🌹 😊 😍 🎉 ✅ 👌 💯 🔥 😢 😮 🤝 💪 ⭐ 📦 🚚 🏠 🛋️ 📐 💰".split(" ");const Le="wow-stickers";const rt=()=>{try{const t=JSON.parse(i.localStorage.getItem(Le)||"{}");return t&&typeof t==="object"&&!Array.isArray(t)?t:{}}catch{return{}}};const Ge=t=>Array.isArray(t)?[...new Set(t)].filter(a=>f.item(a)):[];const mt=t=>Array.isArray(t)?[...new Set(t)].filter(a=>typeof a==="string"&&a.length<=40&&f.lone(a)&&(F.can(a)||F.isFlag(a))):[];const nt=t=>Object.fromEntries(Object.entries(t&&typeof t==="object"?t:{}).filter(([a,o])=>f.item(a)&&o>0).sort((a,o)=>o[1]-a[1]).slice(0,40).map(([a,o])=>[a,Math.min(60,+o||0)]));const it=(t,a)=>{t.c[a]=(t.c[a]||0)+1;if(t.c[a]>30)for(const o in t.c)t.c[o]/=2};const st=[[5,11,"w-morning morning coffee hello"],[11,14,"w-way hungry w-ready"],[14,18,"coffee w-way done"],[18,21,"relax bravo w-thanks"],[21,24,"night dream w-thanks"],[0,5,"night sleepy dream"]];const ft=[["dance hooray cheer","l-gift"],["w-way w-delivered w-order","l-van"],["hello w-morning morning","l-welcome"],["thanks w-thanks","l-thanks"]];function Fe(t,a,o){const m=he(t),C=new Map,v=(l,k)=>{if(f.item(l))C.set(l,(C.get(l)||0)+k)},b=new Date().getHours(),c=Math.max(3,...Object.values(m.c));P.suggest(a).forEach((l,k)=>v(l.id,6-k));const y=f.suggested(a);if(y)v(y,3);(st.find(([l,k])=>b>=l&&b<k)?.[2]||"").split(" ").forEach((l,k)=>v(l,2.2-k*.4));const x=P.phrase(a);if(x)v(x.id,5.4);const A=new Set([y,...P.suggest(a).map(l=>l.id)]);const d=ft.find(([l])=>l.split(" ").some(k=>A.has(k)));if(d)v(d[1],4.6);for(const[l,k]of Object.entries(m.c))v(l,3.4*k/c);ve.forEach((l,k)=>v(l,1-k*.08));return[...C].sort((l,k)=>k[1]-l[1]).slice(0,o).map(([l])=>f.item(l))}function he(t){const a=rt()[t.account||"-"]||{};return{r:Ge(a.r).slice(0,16),f:Ge(a.f).slice(0,24),e:mt(a.e).slice(0,32),q:a.q===1?1:0,d:Math.min(9,a.d|0),v:a.v==="s"||a.v==="e"?a.v:"",s:Math.max(0,Math.min(5,a.s|0)),c:nt(a.c)}}function be(t,a){const o=rt(),m=he(t);a(m);o[t.account||"-"]={...m,t:Date.now()};const C=Object.entries(o).sort((v,b)=>(b[1]?.t||0)-(v[1]?.t||0)).slice(0,5);try{i.localStorage.setItem(Le,JSON.stringify(Object.fromEntries(C)))}catch{}return m}const Ie=(t,a,o)=>[a,...t.filter(m=>m!==a)].slice(0,o);let n=null,w=null,S=false;function O(){if(n)return Promise.resolve(n);return w||=(async()=>{const t=new AbortController,a=i.setTimeout(()=>t.abort(),8e3);try{const o=await i.fetch(new URL("/modules/chat/emoji-data-18.json",i.location.href),{credentials:"same-origin",cache:"force-cache",signal:t.signal});if(!o.ok)throw Error("EMOJI");const m=await o.text();if(m.length>28e4)throw Error("EMOJI");const C=JSON.parse(m),v=new Map,b=new Map,c=new Map;if(C?.version!=="18.0")throw Error("EMOJI");for(const[y]of qe){const x=C.groups?.[y];if(!Array.isArray(x)||!x.length)throw Error("EMOJI");const A=[];for(const d of x){if(!Array.isArray(d)||typeof d[0]!=="string"||typeof d[1]!=="string"||!d[0]||d[0].length>40||d[1].length>250)throw Error("EMOJI");const l=F.plain(d[0]);if(l!==d[0]&&/skin tone/.test(d[1])){if(!/tone.*tone/.test(d[1])){const k=l.replace(/\uFE0F/g,"");(b.get(k)||b.set(k,[]).get(k)).push(d[0])}continue}A.push(d[0]);c.set(d[0],d[1])}v.set(y,A)}return n={groups:v,tones:b,names:c,words:null}}finally{i.clearTimeout(a)}})().finally(()=>{w=null})}const B="wow-emoji-fit",le=()=>(i.navigator?.userAgent||"")+"|18|2";function G(t){S=true;if(!t.length)return;const a=new Set(t);for(const[o,m]of n.groups)n.groups.set(o,m.filter(C=>!a.has(C)))}function ce(){if(!n||S||ce.busy)return;try{const o=JSON.parse(i.localStorage.getItem(B)||"null");if(o?.k===le()&&Array.isArray(o.m)&&o.m.length<1600){F.know(o.m,+o.n||10);G(o.m);return}}catch{}ce.busy=true;let t=null;const a=o=>{const m=i.performance.now()+Math.min(4,o?Math.max(1,o.timeRemaining()-1):4);if(!t){if(!F.ask()){f.idle(a);return}t=F.doubt([...n.groups.values()].flat());if(t.length){f.idle(a);return}}while(t.length&&i.performance.now()<m){F.can(t.pop())}if(t.length){f.idle(a);return}ce.busy=false;const C=[...n.groups.values()].flat().filter(v=>F.lacks(v)&&!F.isFlag(v));G(C);try{i.localStorage.setItem(B,JSON.stringify({k:le(),n:F.newest(),m:C}))}catch{}};f.idle(a)}const g=(t,a,o)=>{const m=j.createElement(t);if(a)m.className=a;if(o)m.textContent=o;return m};const V=new WeakMap;const re=(t,a,o)=>{const m=j.createElement("sk-key");m.className=t;m.setAttribute("role","button");m.tabIndex=-1;m.setAttribute("aria-label",a);V.set(m,o);return m};const E=(t,a,o)=>{const m=g("button",t);m.type="button";m.setAttribute("aria-label",a);m.title=a;m.onclick=o;return m};const ne="http://www.w3.org/2000/svg";const H=(t,a)=>{const o=j.createElementNS(ne,"svg");o.setAttribute("viewBox","0 0 24 24");o.setAttribute("aria-hidden","true");if(a)o.setAttribute("class",a);for(const m of t.split("|")){const C=j.createElementNS(ne,"path");C.setAttribute("d",m);o.append(C)}return o};const oe="M10.500 4a6.500 6.500 0 1 0 0 13a6.500 6.500 0 0 0 0-13Z|M15.300 15.300L20 20",K="M6 6L18 18M18 6L6 18",Te="M12 3.800L14.600 9.200L20.400 10L16.200 14.100L17.200 19.900L12 17.100L6.800 19.900L7.800 14.100L3.600 10L9.400 9.200Z",De="M12 4a8 8 0 1 0 0 16a8 8 0 0 0 0-16Z|M12 8V12.300L15 14",ht="M6 9.500L12 15.500L18 9.500",Nt="M9 5.500H19A1.500 1.500 0 0 1 20.500 7V17A1.500 1.500 0 0 1 19 18.500H9L3 12Z|M11.500 9.500L16.500 14.500M16.500 9.500L11.500 14.500";const Ne={side:"",top:{},at:0};const gt=t=>Math.max(4,Math.min(9,Math.floor(t/86))),xt=t=>Math.max(6,Math.floor(t/52)),Re=16,Rt=34;const ot=t=>Math.floor((t-Re)/gt(t-Re));function St(t,a,o,m,C){const v=g("div","sk-body"),b=g("div","sk-strip"),c=g("div","sk-chips"),y=g("div","sk-list");c.setAttribute("role","group");c.setAttribute("aria-label",t);b.append(c);v.append(b,y);let x=[],A=[],d=[],l=-1,k=0,I=0,M=false,U=0,J=null;const ue=new Map;const ge=new i.IntersectionObserver(z=>{for(const N of z){const Q=ue.get(N.target);if(!Q)continue;N.isIntersecting?pe(Q):de(Q)}},{root:y,rootMargin:"300px 0px"});function pe(z){if(z.full||M)return;z.full=true;z.node.append(...z.items.map(N=>z.part.make(N)))}function de(z){if(!z.full||z.node.contains(j.activeElement))return;z.full=false;for(const N of z.node.querySelectorAll("canvas"))N.width=N.height=0;z.node.replaceChildren()}function me(z,N,Q=y.clientHeight){ge.disconnect();ue.clear();x=o(z).filter(q=>q.items.length);A=[];d=[];let se=0;const je=j.createDocumentFragment(),Ee=j.createDocumentFragment();x.forEach((q,Oe)=>{const ee=g("section","sk-part"),Xe=g("h4","sk-title",q.name);ee.dataset.leaf=q.id;ee.setAttribute("aria-label",q.name);Xe.setAttribute("aria-hidden","true");ee.append(Xe);d.push(se);se+=Rt;const Ze=q.cols*(q.card?5:q.size>60?2:3);for(let We=0;We<q.items.length;We+=Ze){const Ve=q.items.slice(We,We+Ze),Ae=g("div","sk-block "+(q.card?"sk-cards":q.size>60?"wf-sticker-grid":"wf-chat-emoji-grid")),Je=Math.ceil(Ve.length/q.cols)*q.size;Ae.style.cssText=`block-size:${Je}px;grid-template-columns:repeat(${q.cols},minmax(0,1fr));grid-auto-rows:${q.size}px`;ee.append(Ae);se+=Je;const _t={node:Ae,items:Ve,part:q,full:false,y:se-Je,high:Je};ue.set(Ae,_t)}je.append(ee);if(q.plain){A.push(null);return}const ze=re("sk-chip"+(q.word?" sk-pill":""),q.name,()=>Ce(Oe,true));ze.tabIndex=0;ze.dataset[a]=q.id;ze.append(q.word?g("span","",q.word):q.icon());if(q.early&&Ee.children[q.early])Ee.insertBefore(ze,Ee.children[q.early]);else Ee.append(ze);A.push(ze)});const _e=m?.();if(_e)je.append(_e);const W=[...ue.values()].filter(q=>q.y<N+Q+20&&q.y+q.high>N-60);(W.length?W:[...ue.values()].slice(0,2)).forEach(pe);y.replaceChildren(je);c.replaceChildren(Ee);l=-1;U=N;if(N)y.scrollTop=N;He(false,N);i.requestAnimationFrame(()=>{if(!M)for(const q of ue.keys())ge.observe(q)})}function Be(z,N){while(z>0&&!A[z])z--;if(z===l)return;l=z;A.forEach((se,je)=>se?.setAttribute("aria-pressed",String(je===z)));const Q=A[z];if(Q&&(N||z>3))i.requestAnimationFrame(()=>{if(!M&&c.clientWidth)c.scrollTo({left:Q.offsetLeft-(c.clientWidth-Q.offsetWidth)/2,behavior:N&&!f.still()?"smooth":"instant"})})}function He(z,N=y.scrollTop){const Q=N+12;let se=0;while(se+1<d.length&&d[se+1]<=Q)se++;Be(se,z)}function Ce(z,N){const Q=Math.abs(y.scrollTop-d[z])>y.clientHeight*2.2;Be(z,true);I=i.performance.now()+(Q?60:450);J=[d[z],i.performance.now()+700];for(const se of ue.values())if(se.part===x[z]&&se.y<d[z]+y.clientHeight+80)pe(se);y.scrollTo({top:d[z],behavior:N&&!Q&&!f.still()?"smooth":"instant"})}y.addEventListener("scroll",()=>{if(y.isConnected)U=y.scrollTop;k||=i.requestAnimationFrame(()=>{k=0;if(!M&&i.performance.now()>I)He(true)})},{passive:true});return{box:v,view:y,strip:b,build:me,top:()=>J&&i.performance.now()<J[1]?J[0]:U,go:z=>{const N=x.findIndex(Q=>Q.id===z);if(N>=0)Ce(N,false)},at:()=>x[l]?.id||"",refresh:()=>{if(y.clientWidth)me(y.clientWidth,y.scrollTop)},end(){M=true;i.cancelAnimationFrame(k);ge.disconnect();ue.clear()}}}const jt=t=>t.owner?.closest(".wf-chat-main")?.querySelector(".wf-chat-feed"),Et=t=>new Set(jt(t)?.querySelectorAll(".wf-chat-sticker"));function At(t,a,o,m,C){const v=jt(t),b=v?.closest("#page-chat");if(!b||!o?.width||f.still()||j.hidden)return;let c=14;const y=()=>{const x=[...v.querySelectorAll(`.wf-chat-line.own .wf-chat-sticker[data-sticker="${a}"]`)].filter(me=>!C.has(me)).at(-1);if(!x){if(--c>0)i.requestAnimationFrame(y);return}v.scrollTop=v.scrollHeight;for(const me of x.closest(".wf-chat-bubble")?.getAnimations?.()||[])me.cancel();const A=x.getBoundingClientRect(),d=v.getBoundingClientRect();if(!A.width||A.bottom<d.top||A.top>d.bottom)return;const l=g("canvas","wf-sticker-fly"),k=Math.min(420,Math.round(A.width*$.dots()));l.width=l.height=k;l.setAttribute("aria-hidden","true");$.paint(l,a,0,m);l.style.cssText=`left:${A.left}px;top:${A.top}px;inline-size:${A.width}px;block-size:${A.width}px`;x.dataset.coming="";b.append(l);const I=o.left+o.width/2-(A.left+A.width/2),M=o.top+o.height/2-(A.top+A.height/2),U=o.width/A.width,J=I>0?-9:9;let ue=false;const ge=()=>{if(ue)return;ue=true;i.clearTimeout(pe);delete x.dataset.coming;i.requestAnimationFrame(()=>{l.remove();l.width=l.height=0})},pe=i.setTimeout(ge,460);const de=l.animate?.([{transform:`translate(${I}px,${M}px) scale(${U})`,easing:"cubic-bezier(.3,.1,.3,1)"},{transform:`translate(${I*.34}px,${M*.42-26}px) scale(${U+(1.1-U)*.8}) rotate(${J}deg)`,offset:.55,easing:"cubic-bezier(.3,0,.3,1)"},{transform:"translate(0,0) scale(1.07)",offset:.84,easing:"ease-out"},{transform:"none"}],{duration:340});if(de)de.onfinish=ge;else ge()};y()}const $e=new WeakMap;let Pe=null;function $t(t){const{menu:a,group:o,summary:m,locale:C,stickers:v}=t,b=Math.max(0,Y.indexOf(C)),c=e=>ae[e][b],y=!!v,x=()=>t.dock&&t.dock.of()===a?t.dock:null;const A=()=>String(v.context?.()||"").replace(/\s*\[WOW(?::[a-z0-9-]+)?\]\s*$/,"");let d="",l=false,k=null,I=null,M=null,U=false,J=false,ue=0,ge="",pe=0,de=he(t).s;const me=new AbortController;const Be=e=>{if(t.dock)t.leave();else{o.open=false;if(e)m.focus({preventScroll:true})}};a.lang=C;const He=g("div","sk-top"),Ce=g("div","sk-bar"),z=g("div","sk-switch"),N=g("span","sk-grab");const Q=E("sk-tab",c("emoji"),()=>vt("emoji")),se=E("sk-tab wf-sticker-tab",c("stickers"),()=>vt("stickers"));Q.textContent=c("emoji");se.textContent=c("stickers");z.append(Q);if(y)z.append(se);const je=E("sk-round sk-glass",c("find"),()=>Ue(true));je.append(H(oe));const Ee=E("sk-round sk-close",v?.closeLabel||"×",()=>Be(true));Ee.append(H(ht));Ce.append(je,z,Ee);const _e=g("div","sk-find"),W=g("input","wf-chat-emoji-search");W.type="search";W.maxLength=60;const q=()=>{W.dir=W.value?"auto":b===1?"rtl":"ltr"};q();W.placeholder=c("search");W.setAttribute("aria-label",c("search"));W.enterKeyHint="search";W.autocomplete="off";const Oe=E("sk-round sk-wipe",c("leave"),()=>{if(W.value){W.value="";Me();W.focus({preventScroll:true})}else Ue(false)});Oe.append(H(K));_e.append(H(oe),W,Oe);_e.hidden=true;He.append(N,Ce,_e);const ee=g("div","sk-results");ee.hidden=true;ee.setAttribute("aria-live","polite");const Xe=()=>Math.round((ot(pe||360)-8)*$.dots());function Ze(e,r){const s=re("sk-cell",(r?c("fits")+" · ":"")+c("send")+" · "+e.labels[b],()=>{if(J){J=false;return}Ae(e,s)});s.dataset.sendSticker=e.id;if(r)s.dataset.suggested="";const u=j.createElement("canvas");s.append(u);let p=true;const T=()=>{const h=Xe();if(l||u.width===h||!p&&!u.isConnected)return;u.width=u.height=h;u.getContext("2d").drawImage($.picture(e.id,C,h),0,0)};if($.has(e.id,C,Xe()))T();else{p=false;$.later(u,T)}return s}const ze=e=>g("p","sk-title",e);function We(e){const r=re("sk-words",c("send")+" · "+e.labels[b],()=>{if(J){J=false;return}Ae(e,r)}),s=j.createElement("canvas"),u=Math.round(48*$.dots()),p=e.pose+"~";r.dataset.sendSticker=e.id;r.append(s,g("span","",e.labels[b]));const T=h=>{if(l||!h&&!s.isConnected)return;s.width=s.height=u;s.getContext("2d").drawImage($.picture(p,C,u),0,0)};if($.has(p,C,u))T(true);else $.later(s,()=>T(false));return r}const Ve=e=>e<350?1:e<700?2:3;function Ae(e,r){const s=i.performance.now();if(l||!o.open||s-ue<(ge===e.id?700:260))return;const u=(_?_.canvas:r?.querySelector("canvas")||r)?.getBoundingClientRect(),p=Et(t);if(!v.send(f.encode(e,C)))return;ue=s;ge=e.id;f.buzz(8);be(t,T=>{T.r=Ie(T.r,e.id,16);it(T,e.id);T.v="s"});At(t,e.id,u,C,p);if(_)dt();if(t.dock){x()?.half();if(!_e.hidden)Ue(false)}else Be(true)}const Je=e=>()=>H(e,"sk-icon sk-line");function _t(){const e=g("div","sk-foot"),r=g("label","sk-switchline"),s=g("input");s.type="checkbox";s.setAttribute("role","switch");s.checked=!he(t).q;s.onchange=()=>be(t,u=>{u.q=s.checked?0:1;u.d=0});r.append(g("span","",c("suggest")),s);e.append(g("p","sk-note",c("hold")),r);return e}function Jt(){const e=r=>{const s=he(t),u=ot(r),p=gt(r-Re),T=Fe(t,A(),p);const h=(L,X,fe,we)=>({id:L,name:X,word:fe,plain:!fe,items:we,size:u,cols:p,make:zt=>Ze(zt,L==="mine")});const Z=D.groups.map(L=>h(L.id,L.labels[b],L.labels[b],D.items.filter(X=>X.group===L.id)));Z.splice(1,0,h("work",D.work.group.labels[b],D.work.group.labels[b],D.work.items));Z.unshift(h("wow",D.sign.group.labels[b],D.sign.group.labels[b],D.sign.items));const te=Object.keys(s.c).map(f.item).filter(L=>L?.words).slice(0,4),ke=[...new Set([...te,...at.map(f.item).filter(Boolean)])].slice(0,14),R=(L,X,fe,we)=>({id:L,name:X,word:fe,plain:!fe,early:2,items:we,card:true,size:70,cols:Ve(r),make:We});if(D.words.items.length)Z.push(R("words",D.words.group.labels[b],D.words.group.labels[b],ke),...D.words.groups.map(L=>R("p:"+L.id,L.labels[b],"",D.words.items.filter(X=>X.group===L.id))));return[h("mine",c("now"),c("quick"),T),h("fav",c("favourites"),"",s.f.map(f.item)),h("recent",c("recent"),"",s.r.map(f.item).filter(L=>!T.includes(L)).slice(0,p)),...Z]};return k=St(c("groups"),"stickerGroup",e,_t)}const Yt=e=>{if(!de||!n)return e;const r=n.tones.get(e.replace(/\uFE0F/g,""));return r?.[de-1]&&F.can(r[de-1])?r[de-1]:e};const Gt=e=>b===0&&n?.names.get(F.plain(e))||P.name(F.plain(e),b)||e;function kt(e,r){const s=r?e:Yt(e),u=re("sk-emoji",Gt(e),()=>{if(J){J=false;return}qt(s)});u.dataset.emoji=s;if(e==="🇸🇾"||F.isFlag(e)&&!F.can(e)){const p=g("img");p.alt="";p.width=28;p.height=21;p.decoding="async";p.onerror=()=>{p.remove();u.textContent=e};p.src=F.flag(e);u.append(p)}else u.textContent=s;return u}function qt(e){if(l||!t.insert(e,true))return;f.buzz(6);const r=t.owner;if(r&&r.selectionEnd===r.value.length)r.scrollTop=r.scrollHeight;be(t,s=>{s.e=Ie(s.e,e,32);s.v="e"})}function bt(){const e=t.owner;if(!e||e.disabled||l)return;let r=e.selectionStart,s=e.selectionEnd;if(r===s){if(!r)return;const u=e.value.slice(Math.max(0,r-60),r),p=i.Intl?.Segmenter?[...new i.Intl.Segmenter("en",{granularity:"grapheme"}).segment(u)].at(-1).segment.length:1;r-=p}e.setRangeText("",r,s,"end");e.dispatchEvent(new Event("input"));f.buzz(4)}function Kt(){const e=h=>{const Z=xt(h-Re),te=he(t),ke=[...te.e,...pt.filter(X=>F.can(X)&&!te.e.includes(X))].slice(0,Math.max(Z*3,Math.min(24,Z*4))),R=(X,fe,we,zt)=>({id:X,name:fe,icon:we,items:zt,size:50,cols:Z,make:Dt=>kt(Dt,X==="recent"&&te.e.includes(Dt))});const L=[R("recent",c("recent"),Je(De),ke)];if(n){ce();for(const[X,fe,we]of qe)L.push(R(X,we[b],()=>g("span","sk-icon sk-glyph",fe),n.groups.get(X)))}else L.push(R("known",c("emoji"),()=>g("span","sk-icon sk-glyph","😀"),P.emoji().filter(X=>F.can(X)&&!ke.includes(X))));return L};const r=()=>{if(n)return null;const h=g("p","sk-note",c("failed"));h.setAttribute("role","status");h.hidden=!I?.bad;return h};I=St(c("groups"),"kind",e,r);const s=E("sk-round sk-erase",c("erase"),h=>{if(!h.detail)bt()});s.append(H(Nt));I.strip.append(s);let u=0;const p=()=>{s.hidden=!t.owner?.value};p();t.owner?.addEventListener("input",p,{signal:me.signal});const T=()=>{i.clearTimeout(u);u=0};me.signal.addEventListener("abort",T);s.addEventListener("pointerdown",h=>{if(h.button)return;h.preventDefault();T();bt();const Z=()=>{bt();u=i.setTimeout(Z,70)};u=i.setTimeout(Z,420)});for(const h of["pointerup","pointercancel","pointerleave"])s.addEventListener(h,T);if(!n)O().then(()=>{if(!l)I.refresh()},()=>{if(l)return;I.bad=true;I.refresh();i.setTimeout(()=>{if(!l)O().then(()=>{if(!l)I.refresh()},()=>{})},9e3)});return I}function Xt(e,r){const s=F.plain(e),u=n?.tones.get(s.replace(/\uFE0F/g,""))?.filter(F.can);if(!u?.length)return false;a.querySelector(".sk-tones")?.remove();const p=g("div","sk-tones");p.setAttribute("role","group");p.setAttribute("aria-label",c("tones"));[s,...u.slice(0,5)].forEach((te,ke)=>{const R=kt(te,true);V.set(R,()=>{qt(te);p.remove();if(de!==ke){de=ke;be(t,L=>{L.s=ke});I?.refresh()}});p.append(R)});const T=r.getBoundingClientRect(),h=a.getBoundingClientRect();p.style.top=Math.max(6,T.top-h.top-58)+"px";a.append(p);const Z=te=>{if(!p.contains(te.target)){p.remove();j.removeEventListener("pointerdown",Z,true)}};i.setTimeout(()=>j.addEventListener("pointerdown",Z,{capture:true,signal:me.signal}),0);return true}let yt=0,Tt=false;function Ue(e){if(e)Tt=x()?.state()==="half";_e.hidden=!e;Ce.hidden=e;a.toggleAttribute("data-seek",e);if(e){x()?.full();W.focus({preventScroll:true})}else{if(Tt)x()?.half();W.value="";Me();if(j.activeElement===W||j.activeElement===j.body){a.tabIndex=-1;a.focus({preventScroll:true})}}}function wt(e){if(k)k.box.hidden=!e||d!=="stickers";if(I)I.box.hidden=!e||d!=="emoji"}function Me(){q();i.clearTimeout(yt);const e=W.value.trim();Oe.title=c(W.value?"clear":"leave");Oe.setAttribute("aria-label",Oe.title);if(!e){ee.hidden=true;ee.replaceChildren();wt(true);return}yt=i.setTimeout(()=>{if(l)return;const r=P.search(e),s=e.length<2,u=y?r.stickers.slice(0,s?8:20):[],p=y?r.phrases.slice(0,s?6:24):[],T=new Set(r.emoji.filter(R=>F.isFlag(R)?!n||n.names.has(R):F.can(R)));f.lone(e)?.forEach(R=>T.add(R));if(n){const R=P.clean(e).split(" ").filter(Boolean);n.words||=[...n.groups.values()].flat().map(L=>[L," "+P.clean(n.names.get(L))]);if(R.length)for(const[L,X]of n.words){if(T.size>=(s?24:64))break;if(R.every(fe=>X.includes(" "+fe)))T.add(L)}}else O().then(()=>{if(!l&&W.value.trim()===e)Me()},()=>{});const h=a.clientWidth||360,Z=ot(h),te=[],ke=(R,L,X,fe)=>{const we=g("div",R);we.style.cssText=`grid-template-columns:repeat(${L},minmax(0,1fr));grid-auto-rows:${X}px`;we.append(...fe);return we};pe=h;if(u.length)te.push([ze(c("stickers")),ke("wf-sticker-grid",gt(h-Re),Z,u.map(R=>Ze(R)))]);if(p.length)te.push([ze(D.words.group.labels[b]),ke("sk-cards",Ve(h),70,p.map(We))]);if(T.size)te.push([ze(c("emoji")),ke("wf-chat-emoji-grid",xt(h-Re),50,[...T].map(R=>kt(R)))]);if(d==="emoji")te.sort((R,L)=>(L[0].textContent===c("emoji"))-(R[0].textContent===c("emoji")));ee.replaceChildren(...te.length?te.flat():[g("p","sk-note",c("none"))]);ee.scrollTop=0;ee.hidden=false;wt(false)},70)}W.addEventListener("input",Me);W.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();W.blur()}if(e.key==="Escape"&&!_e.hidden){e.preventDefault();e.stopPropagation();if(W.value){W.value="";Me()}else Ue(false)}});let _=null,Se="",ut=null;function Ct(e,r){const s=f.item(e);if(!s)return;if(!_){ut=j.activeElement;_=g("div","sk-card");_.setAttribute("role","dialog");_.setAttribute("aria-modal","true");_.big=g("div","sk-big");_.canvas=g("canvas");_.big.append(_.canvas);_.name=g("strong","sk-name");_.fav=E("sk-fav","",()=>{const T=be(t,h=>{h.f=h.f.includes(Se)?h.f.filter(Z=>Z!==Se):Ie(h.f,Se,24)});f.buzz(8);Ot(T);k?.refresh()});_.fav.append(H(Te));_.send=E("sk-send",c("send"),()=>Ae(f.item(Se)));_.send.textContent=c("send");const u=E("sk-round sk-back",c("back"),dt);u.append(H(K));const p=g("div","sk-row");p.append(_.fav,_.send);_.append(u,_.big,_.name,p);_.addEventListener("click",T=>{if(T.target===_&&!J)dt()});a.append(_)}if(Se!==e||!M){M?.();Se=e;const u=Math.round(Math.min(240,_.big.clientWidth||200)*$.dots());_.canvas.width=_.canvas.height=u;M=$.live(_.canvas,e,C)}_.setAttribute("aria-label",s.labels[b]);_.name.textContent=s.labels[b];Ot(he(t));if(r)_.send.focus({preventScroll:true})}function Ot(e){const r=e.f.includes(Se),s=c(r?"remove":"add");_.fav.setAttribute("aria-pressed",String(r));_.fav.setAttribute("aria-label",s);_.fav.title=s}function dt(){M?.();M=null;Se="";if(_){_.canvas.width=_.canvas.height=0;_.remove()}_=null;if(ut?.isConnected&&!l)ut.focus({preventScroll:true});ut=null}let Ye=0,Qe=null;const et=()=>{i.clearTimeout(Ye);Ye=0;Qe=null};const Wt=e=>e?.closest?.("[data-send-sticker],.sk-emoji");function Lt(e,r){if(!e||_&&!U)return;if(e.dataset.sendSticker){f.buzz(12);Ct(e.dataset.sendSticker,r);return true}return Xt(e.dataset.emoji,e)}const xe=(e,r,s)=>a.addEventListener(e,r,{...s,signal:me.signal});xe("pointerdown",e=>{J=false;et();const r=Wt(e.target);if(!r||e.button||!e.isPrimary||_)return;Qe=[e.clientX,e.clientY];Ye=i.setTimeout(()=>{Ye=0;if(Lt(r)){U=!!r.dataset.sendSticker;J=true}},300)});xe("pointermove",e=>{if(Ye&&Qe&&Math.hypot(e.clientX-Qe[0],e.clientY-Qe[1])>9)et();if(U){_.style.pointerEvents="none";const r=j.elementFromPoint(e.clientX,e.clientY)?.closest?.("[data-send-sticker]");_.style.pointerEvents="";if(r&&a.contains(r)&&r.dataset.sendSticker!==Se){f.buzz(6);Ct(r.dataset.sendSticker)}}});for(const e of["pointerup","pointercancel"])xe(e,()=>{et();U=false;if(J)i.setTimeout(()=>{J=false},60)});xe("touchmove",e=>{if(U)e.preventDefault()},{passive:false});xe("contextmenu",e=>{const r=Wt(e.target);if(!r)return;e.preventDefault();if(!_&&!Ye)Lt(r,true)});xe("click",e=>{const r=e.target.closest?.("sk-key");if(r&&a.contains(r))V.get(r)?.()});const Zt=()=>{const e=It();if(!e||e.querySelector('[tabindex="0"].sk-cell,[tabindex="0"].sk-emoji'))return;const r=e.querySelector(".sk-cell,.sk-emoji");if(r)r.tabIndex=0};xe("focusin",Zt);xe("keydown",e=>{if((e.key==="Enter"||e.key===" ")&&e.target.matches?.("sk-key")){e.preventDefault();e.target.click();return}if(e.key==="Escape"){const te=a.querySelector(".sk-tones");if(te)te.remove();else if(_)dt();else if(!_e.hidden)Ue(false);else Be(true);e.preventDefault();e.stopPropagation();return}const r=j.activeElement?.closest?.(".sk-cell,.sk-emoji");if(!r||!/^Arrow|^Home$|^End$/.test(e.key))return;const s=r.closest(".sk-list,.sk-results,.sk-tones")||r.parentElement,u=[...s.querySelectorAll(".sk-cell,.sk-emoji")],p=u.indexOf(r),T=i.getComputedStyle(r.parentElement).gridTemplateColumns.split(" ").length||1,h=i.getComputedStyle(a).direction==="rtl"?-1:1;const Z={ArrowRight:p+h,ArrowLeft:p-h,ArrowDown:p+T,ArrowUp:p-T,Home:0,End:u.length-1}[e.key];if(u[Z]){e.preventDefault();u[Z].focus()}});xe("sk-drag",()=>{et();a.querySelector(".sk-tones")?.remove()});xe("pointerover",e=>{if(e.pointerType!=="mouse"||f.still())return;const r=e.target.closest?.(".sk-cell");if(!r||r.dataset.live)return;const s=r.querySelector("canvas"),u=r.dataset.sendSticker;if(!s?.width)return;r.dataset.live="1";const p=$.live(s,u,C);r.addEventListener("pointerleave",()=>{p();delete r.dataset.live},{once:true})});function vt(e){const r=d==="",s=r?he(t):null;e||=Ne.side||(s?.v==="s"?"stickers":"emoji");if(e==="stickers"&&!y)e="emoji";d=Ne.side=e;a.toggleAttribute("data-stickers",d==="stickers");a.setAttribute("aria-label",c(d));se.setAttribute("aria-pressed",String(d==="stickers"));Q.setAttribute("aria-pressed",String(d==="emoji"));if(r){a.append(He,ee);if(!t.dock)v?.fitPicker?.();else t.dock.grip(He,me.signal)}let u=d==="stickers"?k:I;const p=r&&t.dock?.size(),T=p?.w||a.clientWidth||360;pe=T;wt(true);if(!u){u=d==="stickers"?Jt():Kt();const h=i.Date.now()-Ne.at<3e5?Ne.top[d]||0:0;if(p&&!h){u.build(T,0,p.h-104);a.insertBefore(u.box,ee)}else{a.insertBefore(u.box,ee);u.build(T,h)}}if(!r)be(t,h=>{h.v=d==="stickers"?"s":"e"});if(W.value)Me()}const Ft=new i.ResizeObserver(()=>{if(l)return;if(!a.isConnected){i.setTimeout(()=>{if(!a.isConnected){Mt(a);t.leave?.()}},1200);return}const e=a.clientWidth;if(!e||e===pe)return;pe=e;k?.refresh();I?.refresh();if(W.value)Me()});Ft.observe(a);const It=()=>!ee.hidden?ee:(d==="stickers"?k:I)?.view,Vt=()=>!ee.hidden?ee.scrollTop:(d==="stickers"?k:I)?.top()||0;return{show:vt,go:e=>(d==="stickers"?k:I)?.go(e),saved:()=>({q:W.value,seek:!_e.hidden,top:Vt(),typing:j.activeElement===W}),restore(e){if(e.q||e.seek){_e.hidden=false;Ce.hidden=true;W.value=e.q||"";Me()}else{const r=It();if(r)r.scrollTop=e.top}if(e.typing)W.focus({preventScroll:true})},end(){if(l)return;for(const[e,r]of[["stickers",k],["emoji",I]])if(r)Ne.top[e]=r.top();Ne.at=i.Date.now();l=true;me.abort();Ft.disconnect();et();i.clearTimeout(yt);M?.();M=null;k?.end();I?.end();for(const e of a.querySelectorAll("canvas"))e.width=e.height=0;a.replaceChildren();a.removeAttribute("data-stickers");a.removeAttribute("data-seek");$.trim()}}}function Pt(t,a){let o=$e.get(t.menu);if(!o){if(Pe)Pe.end();o=$t(t);$e.set(t.menu,o);Pe=o;o.show("")}if(a)o.restore(a);ye();const m=j.activeElement;if(m!==t.summary&&!t.menu.contains(m)){t.menu.tabIndex=-1;t.menu.focus({preventScroll:true})}}function Mt(t){const a=$e.get(t);if(!a)return;$e.delete(t);a.end();if(Pe===a)Pe=null}let ie=null,lt="",Ke=0,ct=null;function ye(){i.clearTimeout(Ke);if(ct){ct.removeAttribute("data-sk-hints");ct=null}if(ie){for(const t of ie.querySelectorAll("canvas"))t.width=t.height=0;ie.remove();ie=null}}function Bt(t,a,o){if(o==="blur"){i.clearTimeout(Ke);Ke=i.setTimeout(()=>{if(j.activeElement!==t&&!ie?.contains(j.activeElement))ye()},220);return}i.clearTimeout(Ke);const m=t.value;if(!m.trim()){lt="";ye();return}Ke=i.setTimeout(()=>{if(!t.isConnected||j.activeElement!==t||a.group.open||lt)return ye();const C=he(a);if(C.q)return ye();const v=t.closest(".wf-chat-composer");if(!v||[...v.querySelectorAll(".wf-chat-mentions,.wow-draft-ideas")].some(M=>M.offsetHeight))return ye();const b=P.suggest(m);if(!b.length)return ye();const c=b.map(M=>M.id).join();if(ie?.dataset.key===c&&ie.isConnected)return;const y=Math.max(0,Y.indexOf(a.locale)),x=Math.round(54*$.dots()),A=!ie;ye();ie=g("div","wf-sticker-hints");ie.dataset.key=c;ie.setAttribute("role","group");ie.setAttribute("aria-label",ae.fits[y]);if(A)ie.dataset.fresh="";for(const M of b){const U=E("sk-hint",ae.send[y]+" · "+M.labels[y],()=>{const ue=U.getBoundingClientRect(),ge=Et(a),pe=a.group.isConnected&&a.stickers.send(f.encode(M,a.locale));if(!pe)return;f.buzz(8);At(a,M.id,ue,a.locale,ge);be(a,de=>{de.r=Ie(de.r,M.id,16);it(de,M.id);de.d=0});lt="sent";ye();t.focus({preventScroll:true})});U.dataset.hintSticker=M.id;const J=j.createElement("canvas");U.append(J);$.later(J,()=>{J.width=J.height=x;J.getContext("2d").drawImage($.picture(M.id,a.locale,x),0,0)});ie.append(U)}if(C.d>1){const M=E("sk-off",ae.off[y],()=>{be(a,U=>{U.q=1});ye();t.focus({preventScroll:true})});M.textContent=ae.off[y];ie.append(M)}const d=E("sk-hide",ae.hide[y],()=>{be(a,M=>{M.d=Math.min(9,M.d+1)});lt="hidden";ye();t.focus({preventScroll:true})});d.append(H(K));ie.append(d);ie.addEventListener("pointerdown",M=>M.preventDefault());const l=v.parentElement,k=l?.querySelector(".wf-chat-feed"),I=k&&k.scrollHeight-k.scrollTop-k.clientHeight<40;v.append(ie);if(l&&I){l.dataset.skHints="";ct=l;k.scrollTop=k.scrollHeight}},160)}function Ht(){let t="ar";try{t=i.localStorage.wf_lang||j.documentElement.lang||"ar"}catch{}const a=j.querySelector("#page-chat .wf-chat-main"),o=a?.clientWidth||i.innerWidth,m=Math.round((ot(o)-8)*$.dots());const C=[...new Set([...ve,"morning","w-morning","night","coffee",...D.items.slice(0,12).map(x=>x.id),...D.work.items.slice(0,8).map(x=>x.id)])].map(x=>[x,m]);let v=0;const b=()=>{const x=i.performance.now()+4;while(i.performance.now()<x)if(P.some(8)){if(!n)return;const A=n.every||=[...n.groups.values()].flat(),d=n.soon||=[];if(v>=A.length){n.words||=d;return}for(const l of A.slice(v,v+=20))d.push([l," "+P.clean(n.names.get(l))])}f.idle(b)};let c=0;const y=x=>{if(x&&!x.didTimeout&&x.timeRemaining()<7&&++c<9){f.idle(y,1500);return}c=0;const A=C.shift();if(!A){O().then(()=>{ce();f.idle(b)},()=>{});return}$.picture(A[0],t,A[1]);f.idle(y,1500)};f.idle(y,1500)}i.WOWStickerPicker=Object.freeze({open:Pt,close:Mt,go:(t,a)=>$e.get(t)?.go(a),saved:t=>$e.get(t)?.saved()||null,typing:Bt,prepare:Ht,mine:he,stats:()=>({open:!!Pe,hints:!!ie,emoji:n?[...n.groups.values()].reduce((t,a)=>t+a.length,0):0,fitted:S})})})(globalThis);
