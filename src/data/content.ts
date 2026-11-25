import type { ContentCard, ContentItem, GameId, Language, Localized } from '@/domain/types';

const t=(ar:string,en:string,fr:string,es:string):Localized=>({ar,en,fr,es});
const card=(id:string,title:Localized,prompt:Localized,extra:Partial<ContentCard>={}):ContentItem<ContentCard>=>({
  id,familyId:id,value:{title,prompt,...extra},
});

const outside:readonly ContentItem<ContentCard>[]=[
  card('place-observatory',t('المرصد الفلكي','Observatory','Observatoire','Observatorio'),t('تلسكوبات وسقف مفتوح وسماء مليئة بالنجوم.','Telescopes, an open roof and a sky full of stars.','Des télescopes, un toit ouvert et un ciel étoilé.','Telescopios, una cúpula abierta y un cielo lleno de estrellas.')),
  card('place-aquarium',t('حوض الأسماك','Aquarium','Aquarium','Acuario'),t('أنفاق زجاجية وكائنات مائية وأضواء زرقاء.','Glass tunnels, sea life and blue lighting.','Des tunnels de verre, des animaux marins et des lumières bleues.','Túneles de cristal, vida marina y luces azules.')),
  card('place-antique-market',t('سوق التحف','Antique market','Marché aux antiquités','Mercado de antigüedades'),t('أغراض قديمة وساعات وقطع لا تشبه بعضها.','Old objects, clocks and unusual collectibles.','Des objets anciens, des horloges et des trouvailles insolites.','Objetos antiguos, relojes y piezas curiosas.')),
  card('place-train-station',t('محطة القطار','Train station','Gare','Estación de tren'),t('أرصفة ومواعيد وحقائب ورحلات متتابعة.','Platforms, timetables, luggage and journeys.','Des quais, des horaires, des bagages et des départs.','Andenes, horarios, equipaje y salidas.')),
  card('place-botanical-garden',t('الحديقة النباتية','Botanical garden','Jardin botanique','Jardín botánico'),t('نباتات نادرة وممرات خضراء وبيوت زجاجية.','Rare plants, green paths and glasshouses.','Des plantes rares, des allées vertes et des serres.','Plantas poco comunes, senderos verdes e invernaderos.')),
  card('place-theatre',t('المسرح القديم','Old theatre','Vieux théâtre','Teatro antiguo'),t('ستائر مخملية وكواليس ومقاعد حمراء.','Velvet curtains, backstage corridors and red seats.','Des rideaux de velours, des coulisses et des sièges rouges.','Cortinas de terciopelo, camerinos y butacas rojas.')),
  card('place-airport',t('المطار الدولي','Airport','Aéroport','Aeropuerto'),t('بوابات سفر وشاشات رحلات وصالات انتظار.','Departure gates, flight screens and waiting lounges.','Des portes d’embarquement, des écrans et des salons.','Puertas de embarque, pantallas de vuelos y salas de espera.')),
  card('place-lighthouse',t('المنارة الساحلية','Coastal lighthouse','Phare côtier','Faro costero'),t('درج حلزوني وضوء قوي وصوت البحر.','A spiral staircase, a powerful beam and the sea.','Un escalier en spirale, un faisceau lumineux et la mer.','Una escalera de caracol, un haz potente y el mar.')),
  card('place-spaceport',t('ميناء فضائي','Spaceport','Port spatial','Puerto espacial'),t('مركبات مستقبلية وقاعات تحكم واستعداد للإقلاع.','Futuristic craft, control rooms and launch preparations.','Des vaisseaux futuristes, des salles de contrôle et des lancements.','Naves futuristas, salas de control y preparativos de despegue.')),
  card('place-mountain-cabin',t('كوخ جبلي','Mountain cabin','Cabane de montagne','Cabaña de montaña'),t('خشب دافئ ومدفأة ونوافذ تطل على الثلج.','Warm wood, a fireplace and snowy views.','Du bois chaleureux, une cheminée et des vues enneigées.','Madera cálida, chimenea y vistas nevadas.')),
  card('place-courthouse',t('قاعة المحكمة','Courtroom','Salle d’audience','Sala del tribunal'),t('مقاعد مرتبة ومنصة وشهادات رسمية.','Ordered benches, a raised desk and formal testimony.','Des bancs alignés, une estrade et des témoignages.','Bancos ordenados, estrado y testimonios formales.')),
  card('place-bakery',t('المخبز الحرفي','Artisan bakery','Boulangerie artisanale','Panadería artesanal'),t('عجين طازج وأفران ساخنة وروائح شهية.','Fresh dough, hot ovens and wonderful aromas.','De la pâte fraîche, des fours chauds et de bons parfums.','Masa fresca, hornos calientes y aromas deliciosos.')),
  card('place-planetarium',t('القبة السماوية','Planetarium','Planétarium','Planetario'),t('سقف يعرض المجرات ومقاعد تميل للخلف.','A galaxy projection ceiling and reclining seats.','Un plafond projetant des galaxies et des sièges inclinés.','Un techo con galaxias proyectadas y asientos reclinables.')),
  card('place-waterpark',t('المدينة المائية','Water park','Parc aquatique','Parque acuático'),t('منزلقات ومسابح وممرات مبللة.','Slides, pools and wet walkways.','Des toboggans, des piscines et des allées mouillées.','Toboganes, piscinas y pasillos mojados.')),
  card('place-art-gallery',t('معرض الفن','Art gallery','Galerie d’art','Galería de arte'),t('لوحات مضاءة وأرضيات هادئة وقاعات واسعة.','Illuminated paintings, quiet floors and wide rooms.','Des tableaux éclairés, des salles calmes et spacieuses.','Cuadros iluminados, salas tranquilas y amplias.')),
  card('place-camping-site',t('مخيم الغابة','Forest campsite','Campement en forêt','Campamento del bosque'),t('خيام ومصابيح وممرات بين الأشجار.','Tents, lanterns and paths between trees.','Des tentes, des lanternes et des sentiers entre les arbres.','Tiendas, linternas y senderos entre árboles.')),
  card('place-library',t('المكتبة المركزية','Central library','Bibliothèque centrale','Biblioteca central'),t('رفوف طويلة وكتب نادرة وقاعات قراءة.','Tall shelves, rare books and reading halls.','De hautes étagères, des livres rares et des salles de lecture.','Estanterías altas, libros raros y salas de lectura.')),
  card('place-rooftop-cafe',t('مقهى على السطح','Rooftop café','Café sur le toit','Café en la azotea'),t('طاولات صغيرة وإطلالة على أضواء المدينة.','Small tables and a view over city lights.','De petites tables et une vue sur les lumières de la ville.','Mesas pequeñas y vistas a las luces de la ciudad.')),
];

const wordRows=[
 ['word-compass','بوصلة','Compass','Boussole','Brújula','أداة تحدد الاتجاهات.','A tool that shows direction.','Un outil qui indique la direction.','Una herramienta que indica el rumbo.'],
 ['word-telescope','منظار فلكي','Telescope','Télescope','Telescopio','أداة لرؤية الأجسام البعيدة في السماء.','An instrument for viewing distant objects in the sky.','Un instrument pour observer les objets lointains du ciel.','Un instrumento para observar objetos lejanos del cielo.'],
 ['word-hourglass','ساعة رملية','Hourglass','Sablier','Reloj de arena','تقيس الوقت بحركة الرمل.','It measures time as sand flows.','Il mesure le temps avec du sable qui s’écoule.','Mide el tiempo mientras cae la arena.'],
 ['word-parachute','مظلة هبوط','Parachute','Parachute','Paracaídas','تفتح في الهواء لتبطئ السقوط.','It opens in the air to slow a descent.','Il s’ouvre dans les airs pour ralentir une descente.','Se abre en el aire para frenar un descenso.'],
 ['word-accordion','أكورديون','Accordion','Accordéon','Acordeón','آلة موسيقية تتمدد وتنضغط.','A musical instrument that expands and contracts.','Un instrument de musique qui s’étire et se replie.','Un instrumento musical que se estira y se comprime.'],
 ['word-origami','أوريغامي','Origami','Origami','Origami','فن تحويل الورق إلى أشكال.','The art of folding paper into shapes.','L’art de plier le papier en formes.','El arte de doblar papel para crear figuras.'],
 ['word-chameleon','حرباء','Chameleon','Caméléon','Camaleón','زاحف معروف بلسانه الطويل.','A reptile known for its long tongue.','Un reptile connu pour sa longue langue.','Un reptil conocido por su lengua larga.'],
 ['word-pendulum','رقّاص','Pendulum','Pendule','Péndulo','جسم يتأرجح ذهاباً وإياباً.','An object that swings back and forth.','Un objet qui oscille d’avant en arrière.','Un objeto que oscila de un lado a otro.'],
 ['word-lighthouse','منارة','Lighthouse','Phare','Faro','برج يوجه السفن بضوئه.','A tower that guides ships with its light.','Une tour qui guide les bateaux grâce à sa lumière.','Una torre que guía barcos con su luz.'],
 ['word-kaleidoscope','منظار الأشكال','Kaleidoscope','Kaléidoscope','Caleidoscopio','أنبوب يصنع أنماطاً ملونة متناظرة.','A tube that creates symmetrical color patterns.','Un tube qui crée des motifs colorés symétriques.','Un tubo que crea patrones de colores simétricos.'],
 ['word-volcano','بركان','Volcano','Volcan','Volcán','جبل قد يطلق حمماً ورماداً.','A mountain that can release lava and ash.','Une montagne pouvant rejeter de la lave et des cendres.','Una montaña que puede expulsar lava y ceniza.'],
 ['word-thermometer','ميزان حرارة','Thermometer','Thermomètre','Termómetro','أداة تقيس درجة الحرارة.','A tool that measures temperature.','Un outil qui mesure la température.','Una herramienta que mide la temperatura.'],
 ['word-satellite','قمر صناعي','Satellite','Satellite','Satélite','جسم يدور حول كوكب.','An object that orbits a planet.','Un objet qui tourne autour d’une planète.','Un objeto que orbita un planeta.'],
 ['word-velvet','مخمل','Velvet','Velours','Terciopelo','قماش ناعم ذو وبر قصير.','A soft fabric with a short pile.','Un tissu doux à poils courts.','Una tela suave con pelo corto.'],
 ['word-jigsaw','أحجية تركيب','Jigsaw puzzle','Puzzle','Rompecabezas','قطع صغيرة تتجمع لتشكل صورة.','Small pieces that form a picture when joined.','De petites pièces qui forment une image une fois assemblées.','Piezas pequeñas que forman una imagen al encajarlas.'],
 ['word-geyser','نافورة حارة','Geyser','Geyser','Géiser','ينبوع يقذف الماء الساخن والبخار.','A spring that shoots hot water and steam.','Une source qui projette de l’eau chaude et de la vapeur.','Un manantial que expulsa agua caliente y vapor.'],
 ['word-magnifier','عدسة مكبرة','Magnifying glass','Loupe','Lupa','عدسة تجعل التفاصيل تبدو أكبر.','A lens that makes details look larger.','Une lentille qui agrandit les détails.','Una lente que hace que los detalles parezcan mayores.'],
 ['word-meteorite','نيزك','Meteorite','Météorite','Meteorito','قطعة صخر فضائي تصل إلى الأرض.','A piece of space rock that reaches Earth.','Un fragment de roche spatiale qui atteint la Terre.','Un fragmento de roca espacial que llega a la Tierra.'],
 ['word-windmill','مطحنة هواء','Windmill','Moulin à vent','Molino de viento','آلة تديرها الرياح.','A machine powered by the wind.','Une machine entraînée par le vent.','Una máquina impulsada por el viento.'],
 ['word-cipher','شفرة','Cipher','Code secret','Cifrado','طريقة لكتابة رسالة بشكل سري.','A way to write a message secretly.','Une façon d’écrire un message de manière secrète.','Una forma de escribir un mensaje en secreto.'],
 ['word-terrarium','حوض نباتي زجاجي','Terrarium','Terrarium','Terrario','وعاء زجاجي تنمو داخله نباتات صغيرة.','A glass container where small plants grow.','Un récipient en verre où poussent de petites plantes.','Un recipiente de cristal donde crecen plantas pequeñas.'],
 ['word-compost','سماد عضوي','Compost','Compost','Compost','مواد طبيعية تتحلل لتغذي التربة.','Natural material that breaks down to enrich soil.','Matière naturelle décomposée qui enrichit le sol.','Materia natural descompuesta que enriquece la tierra.'],
 ['word-pendrive','ذاكرة محمولة','USB drive','Clé USB','Memoria USB','قطعة صغيرة تحفظ الملفات وتنقلها.','A small device that stores and transfers files.','Un petit appareil qui stocke et transfère des fichiers.','Un dispositivo pequeño que guarda y transfiere archivos.'],
 ['word-sundial','مزولة شمسية','Sundial','Cadran solaire','Reloj de sol','أداة تحدد الوقت بواسطة ظل الشمس.','A device that tells time using the Sun’s shadow.','Un instrument qui indique l’heure grâce à l’ombre du Soleil.','Un instrumento que indica la hora con la sombra del Sol.'],
] as const;

const identityRows=[
 ['who-astronaut','رائد فضاء','Astronaut','Astronaute','Astronauta'],
 ['who-archaeologist','عالم آثار','Archaeologist','Archéologue','Arqueólogo'],
 ['who-cartographer','رسام خرائط','Cartographer','Cartographe','Cartógrafo'],
 ['who-conductor','قائد أوركسترا','Orchestra conductor','Chef d’orchestre','Director de orquesta'],
 ['who-oceanographer','عالم محيطات','Oceanographer','Océanographe','Oceanógrafo'],
 ['who-inventor','مخترع','Inventor','Inventeur','Inventor'],
 ['who-magician','ساحر','Magician','Magicien','Mago'],
 ['who-photographer','مصور حياة برية','Wildlife photographer','Photographe animalier','Fotógrafo de naturaleza'],
 ['who-lighthouse-keeper','حارس منارة','Lighthouse keeper','Gardien de phare','Farero'],
 ['who-pastry-chef','طاهي حلويات','Pastry chef','Pâtissier','Pastelero'],
 ['who-roboticist','مهندس روبوتات','Robotics engineer','Ingénieur en robotique','Ingeniero de robótica'],
 ['who-meteorologist','خبير أرصاد جوية','Meteorologist','Météorologue','Meteorólogo'],
 ['who-deep-sea-diver','غواص أعماق','Deep-sea diver','Plongeur en eaux profondes','Buzo de aguas profundas'],
 ['who-clockmaker','صانع ساعات','Clockmaker','Horloger','Relojero'],
 ['who-stage-director','مخرج مسرحي','Theatre director','Metteur en scène','Director teatral'],
 ['who-gemologist','خبير أحجار كريمة','Gemologist','Gemmologue','Gemólogo'],
 ['who-train-driver','سائق قطار','Train driver','Conducteur de train','Maquinista'],
 ['who-botanist','عالم نبات','Botanist','Botaniste','Botánico'],
 ['who-illustrator','رسام توضيحي','Illustrator','Illustrateur','Ilustrador'],
 ['who-astronomer','عالم فلك','Astronomer','Astronome','Astrónomo'],
 ['who-game-designer','مصمم ألعاب','Game designer','Concepteur de jeux','Diseñador de juegos'],
 ['who-wildlife-ranger','حارس محمية','Wildlife ranger','Garde forestier','Guarda de fauna'],
 ['who-chef','طاهٍ','Chef','Chef cuisinier','Chef de cocina'],
 ['who-pilot','طيار','Pilot','Pilote','Piloto'],
] as const;

const charadeRows=[
 ['charade-kangaroo','كنغر يقفز في حقل','A kangaroo hopping across a field','Un kangourou qui saute dans un champ','Un canguro saltando por un campo'],
 ['charade-penguin','بطريق ينزلق على الجليد','A penguin sliding on ice','Un pingouin qui glisse sur la glace','Un pingüino deslizándose sobre hielo'],
 ['charade-robot','روبوت يتعلم المشي','A robot learning to walk','Un robot qui apprend à marcher','Un robot aprendiendo a caminar'],
 ['charade-chef','طاهٍ يقلب فطيرة في الهواء','A chef flipping a pancake','Un chef qui fait sauter une crêpe','Un chef volteando un panqueque'],
 ['charade-tightrope','بهلوان يمشي على حبل وسط الرياح','A tightrope walker in a strong wind','Un funambule dans un vent fort','Un equilibrista con mucho viento'],
 ['charade-magician','ساحر ينفذ خدعة اختفاء','A magician performing a disappearing trick','Un magicien qui réalise un tour de disparition','Un mago haciendo un truco de desaparición'],
 ['charade-astronaut','رائد فضاء يقفز على القمر','An astronaut bouncing on the Moon','Un astronaute qui rebondit sur la Lune','Un astronauta saltando en la Luna'],
 ['charade-sneeze','محاولة منع العطاس في مكتبة هادئة','Trying not to sneeze in a quiet library','Essayer de ne pas éternuer dans une bibliothèque','Intentar no estornudar en una biblioteca'],
 ['charade-surf','ركوب موجة ضخمة بلوح التزلج','Catching a huge wave while surfing','Surfer sur une énorme vague','Atrapar una ola enorme haciendo surf'],
 ['charade-lost-tourist','سائح تائه يحاول قراءة خريطة معقدة','A lost tourist reading a confusing map','Un touriste perdu lisant une carte compliquée','Un turista perdido leyendo un mapa complicado'],
 ['charade-grandparent','جد يحاول استخدام هاتف ذكي','A grandparent trying to use a smartphone','Un grand-parent qui essaie un smartphone','Un abuelo intentando usar un móvil'],
 ['charade-dragon','تنين يستيقظ من نوم طويل','A dragon waking from a long sleep','Un dragon qui se réveille après un long sommeil','Un dragón despertando tras dormir mucho'],
 ['charade-pizza','عامل توصيل يوازن علب البيتزا','A delivery rider balancing pizza boxes','Un livreur qui équilibre des boîtes à pizza','Un repartidor equilibrando cajas de pizza'],
 ['charade-conductor','قائد أوركسترا يقود فرقة ضخمة','A conductor leading a giant orchestra','Un chef d’orchestre dirigeant un immense orchestre','Un director dirigiendo una gran orquesta'],
 ['charade-cold-tent','نصب خيمة في طقس شديد البرودة','Putting up a tent in freezing weather','Monter une tente par un froid glacial','Montar una tienda con muchísimo frío'],
 ['charade-invisible-wall','المشي والاصطدام بجدار غير مرئي','Walking into an invisible wall','Se cogner contre un mur invisible','Chocar contra un muro invisible'],
 ['charade-slow-football','تسجيل هدف الفوز بالحركة البطيئة','Scoring a winning goal in slow motion','Marquer le but gagnant au ralenti','Marcar el gol ganador a cámara lenta'],
 ['charade-butterfly','فراشة تخرج من شرنقتها','A butterfly emerging from a cocoon','Un papillon sortant de sa chrysalide','Una mariposa saliendo de su crisálida'],
 ['charade-mirror','الرقص وتقليد انعكاسك في المرآة','Dancing while copying your mirror reflection','Danser en imitant son reflet','Bailar copiando tu reflejo'],
 ['charade-sleepy-pilot','طيار نعسان يحاول البقاء مستيقظاً','A sleepy pilot trying to stay alert','Un pilote fatigué qui essaie de rester éveillé','Un piloto con sueño intentando mantenerse alerta'],
] as const;

const drawRows=[
 ['draw-floating-city','مدينة عائمة فوق الغيوم','A floating city above the clouds','Une ville flottante au-dessus des nuages','Una ciudad flotando sobre las nubes'],
 ['draw-underwater-library','مكتبة مخفية تحت البحر','A library hidden under the sea','Une bibliothèque cachée sous la mer','Una biblioteca escondida bajo el mar'],
 ['draw-tree-hotel','فندق مبني داخل شجرة عملاقة','A hotel built inside a giant tree','Un hôtel construit dans un arbre géant','Un hotel construido dentro de un árbol gigante'],
 ['draw-moon-market','سوق ليلي على سطح القمر','A night market on the Moon','Un marché nocturne sur la Lune','Un mercado nocturno en la Luna'],
 ['draw-cat-boat','قط يقود قارباً صغيراً','A cat captaining a tiny boat','Un chat commandant un petit bateau','Un gato capitaneando un barquito'],
 ['draw-cloud-train','قطار يسافر فوق الغيوم','A train travelling across clouds','Un train voyageant au-dessus des nuages','Un tren viajando sobre las nubes'],
 ['draw-secret-door','باب سري في جدار حديقة','A secret door in a garden wall','Une porte secrète dans un mur de jardin','Una puerta secreta en un muro del jardín'],
 ['draw-dancing-teapot','إبريق شاي يرقص على مسرح','A teapot dancing on a stage','Une théière qui danse sur scène','Una tetera bailando en un escenario'],
 ['draw-ice-castle','قلعة مصنوعة من بلورات الجليد','A castle made of ice crystals','Un château fait de cristaux de glace','Un castillo hecho de cristales de hielo'],
 ['draw-giant-turtle','سلحفاة عملاقة تحمل قرية صغيرة','A giant turtle carrying a small village','Une tortue géante portant un petit village','Una tortuga gigante llevando un pueblo pequeño'],
 ['draw-robot-garden','روبوت يزرع الزهور في بيت زجاجي','A robot growing flowers in a greenhouse','Un robot cultivant des fleurs dans une serre','Un robot cultivando flores en un invernadero'],
 ['draw-desert-ship','سفينة تعبر صحراء من الرمال الذهبية','A ship crossing a golden sand desert','Un navire traversant un désert de sable doré','Un barco cruzando un desierto de arena dorada'],
 ['draw-bakery-dragon','تنين لطيف يعمل في مخبز','A friendly dragon working in a bakery','Un dragon gentil travaillant dans une boulangerie','Un dragón amable trabajando en una panadería'],
 ['draw-underwater-bus','حافلة تعبر نفقاً تحت الماء','A bus travelling through an underwater tunnel','Un bus traversant un tunnel sous-marin','Un autobús cruzando un túnel submarino'],
 ['draw-stargazing-picnic','نزهة تحت سماء مليئة بالشهب','A picnic beneath shooting stars','Un pique-nique sous les étoiles filantes','Un picnic bajo estrellas fugaces'],
 ['draw-clockwork-bird','طائر آلي يوصل رسالة صغيرة','A mechanical bird delivering a tiny letter','Un oiseau mécanique livrant une petite lettre','Un pájaro mecánico entregando una carta'],
 ['draw-mountain-cafe','مقهى على حافة جبل','A café perched on a mountain edge','Un café au bord d’une montagne','Un café al borde de una montaña'],
 ['draw-mushroom-house','بيت صغير داخل فطر عملاق','A tiny house inside a giant mushroom','Une petite maison dans un champignon géant','Una casa pequeña dentro de una seta gigante'],
 ['draw-space-lighthouse','منارة ترشد سفن الفضاء','A lighthouse guiding spaceships','Un phare guidant les vaisseaux spatiaux','Un faro guiando naves espaciales'],
 ['draw-penguin-chef','بطريق طاهٍ يصنع جبلاً من الفطائر','A penguin chef making a mountain of pancakes','Un chef pingouin préparant une montagne de crêpes','Un chef pingüino preparando una montaña de tortitas'],
] as const;

const missionRows=[
 ['mission-cloud',t('استخدم كلمة «غيمة» ثلاث مرات بشكل طبيعي.','Naturally use the word “cloud” three times.','Utilise naturellement le mot « nuage » trois fois.','Usa la palabra «nube» tres veces de forma natural.'),t('من كرر الكلمة الغريبة؟','Who kept using the unusual word?','Qui répétait le mot inhabituel ?','¿Quién repetía la palabra poco común ?')],
 ['mission-compliments',t('امدح لاعبين مختلفين مدحاً صادقاً.','Give two sincere compliments to different players.','Fais deux compliments sincères à des joueurs différents.','Haz dos cumplidos sinceros a personas distintas.'),t('من كان يوزع المجاملات؟','Who was generous with compliments?','Qui distribuait les compliments ?','¿Quién repartía cumplidos?')],
 ['mission-weather',t('اسأل شخصين عن الطقس المثالي بالنسبة لهما.','Ask two players about their ideal weather.','Demande à deux personnes leur météo idéale.','Pregunta a dos personas por su clima ideal.'),t('من بدأ حديث الطقس؟','Who started the weather conversation?','Qui a lancé la conversation météo ?','¿Quién inició la conversación del clima?')],
 ['mission-colours',t('اذكر ثلاثة ألوان وأنت تصف أشياء عادية.','Mention three colours while describing ordinary things.','Mentionne trois couleurs en décrivant des objets ordinaires.','Menciona tres colores al describir cosas cotidianas.'),t('من لاحظ الألوان أكثر؟','Who noticed colours the most?','Qui remarquait le plus les couleurs ?','¿Quién se fijaba más en los colores?')],
 ['mission-song',t('اسأل عن أغنية تذكّر أحدهم بذكرى سعيدة.','Ask about a song that brings back a happy memory.','Demande quelle chanson rappelle un bon souvenir.','Pregunta por una canción que recuerde algo feliz.'),t('من فتح موضوع ذكريات الأغاني؟','Who started the music-memory chat?','Qui a lancé la discussion sur les souvenirs musicaux ?','¿Quién inició la charla sobre recuerdos musicales?')],
 ['mission-dessert',t('اطلب من المجموعة التصويت على الحلوى المفضلة.','Ask the group to vote for a favourite dessert.','Demande au groupe de voter pour son dessert préféré.','Pide al grupo votar por su postre favorito.'),t('من حوّل الحديث إلى تصويت؟','Who turned the chat into a poll?','Qui a transformé la discussion en sondage ?','¿Quién convirtió la charla en una votación?')],
 ['mission-travel',t('اسأل أحدهم عن مكان يرغب بزيارته مجدداً.','Ask someone which place they would revisit.','Demande à quelqu’un quel endroit il reverrait.','Pregunta qué lugar volvería a visitar.'),t('من بدأ التخطيط لرحلة؟','Who started planning a trip?','Qui a commencé à planifier un voyage ?','¿Quién empezó a planear un viaje?')],
 ['mission-thanks',t('اشكر ثلاثة أشخاص على مساعدات بسيطة.','Thank three different people for small helpful things.','Remercie trois personnes pour de petits gestes utiles.','Da las gracias a tres personas por pequeñas ayudas.'),t('من كان الأكثر شكراً؟','Who was especially thankful?','Qui remerciait le plus ?','¿Quién estuvo más agradecido?')],
 ['mission-superpower',t('اسأل لاعبين عن قوة خارقة لطيفة يختارونها.','Ask two players which harmless superpower they would choose.','Demande à deux joueurs quel super-pouvoir inoffensif ils choisiraient.','Pregunta a dos jugadores qué superpoder inofensivo elegirían.'),t('من بدأ نقاش القوى الخارقة؟','Who started the superpower debate?','Qui a lancé le débat sur les super-pouvoirs ?','¿Quién inició el debate sobre superpoderes?')],
 ['mission-phrase',t('قل «هذه مفاجأة بالأحداث» عند حدوث شيء غير متوقع.','Say “what a plot twist” when something unexpected happens.','Dis « quel rebondissement » lorsqu’un événement inattendu arrive.','Di «vaya giro de guion» cuando ocurra algo inesperado.'),t('من استخدم عبارة سينمائية؟','Who used a movie-like phrase?','Qui a utilisé une phrase digne d’un film ?','¿Quién usó una frase de película?')],
 ['mission-game',t('اسأل أحدهم عن لعبة يضيفها لسهرة قادمة.','Ask someone which game they would add next time.','Demande quel jeu ajouter à la prochaine soirée.','Pregunta qué juego añadirían la próxima vez.'),t('من خطط لسهرة الألعاب القادمة؟','Who planned the next game night?','Qui a préparé la prochaine soirée jeux ?','¿Quién planeó la próxima noche de juegos?')],
 ['mission-object',t('أطلق لقباً مضحكاً على غرض واستخدمه مرتين.','Give an object a funny nickname and use it twice.','Donne un surnom drôle à un objet et utilise-le deux fois.','Pon un apodo gracioso a un objeto y úsalo dos veces.'),t('من اخترع اللقب؟','Who invented the nickname?','Qui a inventé le surnom ?','¿Quién inventó el apodo?')],
] as const;

const memoryRows=[
 ['memory-night',t('سماء الليل','Night sky','Ciel nocturne','Cielo nocturno'),{ar:['نجمة','قمر','مفتاح','تاج'],en:['Star','Moon','Key','Crown'],fr:['Étoile','Lune','Clé','Couronne'],es:['Estrella','Luna','Llave','Corona']}],
 ['memory-library',t('المكتبة الهادئة','Quiet library','Bibliothèque calme','Biblioteca tranquila'),{ar:['كتاب','ورقة','جرس','فانوس','صدفة'],en:['Book','Leaf','Bell','Lantern','Shell'],fr:['Livre','Feuille','Cloche','Lanterne','Coquillage'],es:['Libro','Hoja','Campana','Linterna','Concha']}],
 ['memory-rain',t('يوم ممطر','Rainy day','Jour de pluie','Día lluvioso'),{ar:['تفاحة','مظلة','طبل','نجمة','تفاحة','طبل'],en:['Apple','Umbrella','Drum','Star','Apple','Drum'],fr:['Pomme','Parapluie','Tambour','Étoile','Pomme','Tambour'],es:['Manzana','Paraguas','Tambor','Estrella','Manzana','Tambor']}],
 ['memory-observatory',t('المرصد','Observatory','Observatoire','Observatorio'),{ar:['تلسكوب','قمر','نجمة','مذنب','مفتاح'],en:['Telescope','Moon','Star','Comet','Key'],fr:['Télescope','Lune','Étoile','Comète','Clé'],es:['Telescopio','Luna','Estrella','Cometa','Llave']}],
 ['memory-garden',t('الحديقة الملكية','Royal garden','Jardin royal','Jardín real'),{ar:['نافورة','بجعة','عملة','وردة','تاج','بجعة'],en:['Fountain','Swan','Coin','Rose','Crown','Swan'],fr:['Fontaine','Cygne','Pièce','Rose','Couronne','Cygne'],es:['Fuente','Cisne','Moneda','Rosa','Corona','Cisne']}],
 ['memory-workshop',t('ورشة المخترع','Inventor’s workshop','Atelier de l’inventeur','Taller del inventor'),{ar:['صاروخ','مغناطيس','كوب','ترس','ريشة','جرس'],en:['Rocket','Magnet','Cup','Gear','Feather','Bell'],fr:['Fusée','Aimant','Tasse','Engrenage','Plume','Cloche'],es:['Cohete','Imán','Taza','Engranaje','Pluma','Campana']}],
 ['memory-winter',t('صباح شتوي','Winter morning','Matin d’hiver','Mañana de invierno'),{ar:['دراجة','ندفة ثلج','فراشة','فانوس','صدفة','وردة'],en:['Bicycle','Snowflake','Butterfly','Lantern','Shell','Rose'],fr:['Vélo','Flocon','Papillon','Lanterne','Coquillage','Rose'],es:['Bicicleta','Copo de nieve','Mariposa','Linterna','Concha','Rosa']}],
 ['memory-explorer',t('حقيبة المستكشف','Explorer’s bag','Sac de l’explorateur','Bolsa del explorador'),{ar:['بوصلة','خبز','نجمة','مفتاح','بوصلة','جرس','صدفة'],en:['Compass','Bread','Star','Key','Compass','Bell','Shell'],fr:['Boussole','Pain','Étoile','Clé','Boussole','Cloche','Coquillage'],es:['Brújula','Pan','Estrella','Llave','Brújula','Campana','Concha']}],
] as const;

const cases:readonly ContentItem<ContentCard>[]=[
 card('case-clock',t('ساعة المتحف المفقودة','The Missing Museum Clock','L’horloge disparue','El reloj desaparecido'),t('اختفت ساعة نحاسية من غرفة مغلقة. لا توجد نافذة مكسورة، ومفتاح الواجهة الأصلي هو الذي استُخدم.','A brass clock vanished from a locked room. No window was broken, and the original display key was used.','Une horloge en laiton a disparu d’une salle fermée. Aucune fenêtre n’est cassée et la clé originale a servi.','Un reloj de latón desapareció de una sala cerrada. No hay ventanas rotas y se usó la llave original.'),{
  clues:[
   t('وُجد أثر طلاء أزرق قرب الواجهة.','A trace of blue paint was found beside the display.','Une trace de peinture bleue a été trouvée près de la vitrine.','Se encontró pintura azul junto a la vitrina.'),
   t('كانت على كم الرسامة بقعة من الطلاء نفسه.','The artist had the same paint on her sleeve.','L’artiste avait la même peinture sur sa manche.','La artista tenía la misma pintura en la manga.'),
   t('كانت ترسم قرب الساعة قبل انقطاع الكهرباء.','She was sketching next to the clock before the power cut.','Elle dessinait près de l’horloge avant la panne.','Dibujaba junto al reloj antes del apagón.'),
  ],
  suspects:[
   {id:'artist',name:t('نورا الرسامة','Nora the artist','Nora l’artiste','Nora la artista'),detail:t('كانت ترسم بجانب الواجهة.','She was sketching by the display.','Elle dessinait près de la vitrine.','Dibujaba junto a la vitrina.')},
   {id:'guard',name:t('ميلو الحارس','Milo the guard','Milo le gardien','Milo el guardia'),detail:t('كان يتفقد الممر.','He was checking the corridor.','Il surveillait le couloir.','Vigilaba el pasillo.')},
   {id:'curator',name:t('إلياس أمين المتحف','Elias the curator','Elias le conservateur','Elias el conservador'),detail:t('كان يعرف مكان المفتاح.','He knew where the key was.','Il savait où se trouvait la clé.','Sabía dónde estaba la llave.')},
  ],
  culpritId:'artist',
  solution:t('سقطت الساعة في صندوق أدوات نورا أثناء الرسم. أثر الطلاء يربطها بالمكان، لكن الحادثة لم تكن مقصودة.','The clock slipped into Nora’s art case while she was sketching. The paint links her to the scene, but it was accidental.','L’horloge est tombée dans la boîte de Nora pendant qu’elle dessinait. La peinture la relie à la scène, mais c’était accidentel.','El reloj cayó en la caja de Nora mientras dibujaba. La pintura la relaciona con el lugar, pero fue accidental.'),
 }),
 card('case-greenhouse',t('خلط الصوبة الزراعية','The Greenhouse Mix-Up','Le mélange des serres','El lío del invernadero'),t('وُضعت بذور نادرة في الصينية الخطأ قبل معرض المدرسة.','Rare seeds were placed in the wrong tray before a school exhibition.','Des graines rares ont été placées dans le mauvais bac avant une exposition scolaire.','Unas semillas raras aparecieron en la bandeja equivocada antes de una exposición escolar.'),{
  clues:[
   t('بطاقتا صينيتين تبدلتا مكانهما.','Two tray labels were switched.','Deux étiquettes de bacs ont été échangées.','Se intercambiaron dos etiquetas.'),
   t('وُجد تراب مكان الصبّار على إحدى البطاقات.','Cactus soil was found on one label.','De la terre de cactus se trouvait sur une étiquette.','Había tierra de cactus en una etiqueta.'),
   t('شخص واحد فقط نقل الصواني في ذلك الصباح.','Only one person moved the trays that morning.','Une seule personne a déplacé les bacs ce matin-là.','Solo una persona movió las bandejas esa mañana.'),
  ],
  suspects:[
   {id:'omar',name:t('عمر المساعد','Omar the helper','Omar l’aide','Omar el ayudante'),detail:t('طبع بطاقات جديدة ونقل الصواني.','He printed new labels and moved the trays.','Il a imprimé de nouvelles étiquettes et déplacé les bacs.','Imprimió etiquetas nuevas y movió las bandejas.')},
   {id:'lena',name:t('لينا البستانية','Lena the gardener','Lena la jardinière','Lena la jardinera'),detail:t('سقت النباتات أولاً.','She watered the plants first.','Elle a arrosé les plantes en premier.','Regó las plantas primero.')},
   {id:'ivy',name:t('آيفي المصورة','Ivy the photographer','Ivy la photographe','Ivy la fotógrafa'),detail:t('صورت الصواني فقط.','She only photographed the trays.','Elle a seulement photographié les bacs.','Solo fotografió las bandejas.')},
  ],
  culpritId:'omar',
  solution:t('وضع عمر البطاقات البديلة بترتيب خاطئ أثناء نقل الصواني.','Omar placed the replacement labels in the wrong order while moving the trays.','Omar a placé les nouvelles étiquettes dans le mauvais ordre en déplaçant les bacs.','Omar colocó las etiquetas nuevas en el orden equivocado al mover las bandejas.'),
 }),
];

function fromRows(rows:readonly (readonly string[])[], kind:'word'|'identity'|'charade'|'draw', language:Language):readonly ContentItem<ContentCard>[] {
  return rows.map(([id,ar,en,fr,es,...extra])=>{
    const title=t(ar??'',en??'',fr??'',es??'');
    const prompt=kind==='word'
      ? t(extra[0]??'',extra[1]??'',extra[2]??'',extra[3]??'')
      : kind==='identity'
        ? t('اسأل أسئلة نعم أو لا لتكتشف هويتك.','Ask yes-or-no questions to discover your identity.','Pose des questions oui/non pour découvrir ton identité.','Haz preguntas de sí o no para descubrir tu identidad.')
        : kind==='charade'
          ? t('مثّل المطلوب دون كلام أو أصوات.','Act it out without words or sounds.','Mime sans paroles ni sons.','Represéntalo sin palabras ni sonidos.')
          : t('ارسم الفكرة دون كتابة حروف أو كلمات.','Draw the idea without writing letters or words.','Dessine sans écrire de lettres ou de mots.','Dibuja sin escribir letras ni palabras.');
    void language;
    return {id:id??'',familyId:id??'',value:{title,prompt}};
  });
}

function localizedRows(rows:readonly (readonly string[])[],kind:'word'|'identity'|'charade'|'draw',language:Language):readonly ContentItem<ContentCard>[] {
  return fromRows(rows,kind,language);
}
const wordItems=localizedRows(wordRows,'word','en');
const identityItems=localizedRows(identityRows,'identity','en');
const charadeItems=localizedRows(charadeRows,'charade','en');
const drawItems=localizedRows(drawRows,'draw','en');

const missionItems:readonly ContentItem<ContentCard>[] = missionRows.map(([id,mission,reveal])=>({
 id,familyId:id,value:{title:t('مهمة سرية','Secret mission','Mission secrète','Misión secreta'),prompt:mission,missionReveal:reveal},
}));
const memoryItems:readonly ContentItem<ContentCard>[] = memoryRows.map(([id,title,sequence])=>({
 id,familyId:id,value:{title,prompt:t('احفظ العناصر بالترتيب ثم أعدها.','Memorize the items in order, then repeat them.','Mémorise les éléments puis reproduis-les.','Memoriza los elementos y repítelos.'),sequence},
}));

const categories:Record<Language,readonly string[]> = {
 ar:['حيوان','طعام','بلد','مدينة','مهنة','آلة موسيقية','غرض يومي','نبات','رياضة','شخصية خيالية','وسيلة نقل','لون'],
 en:['Animal','Food','Country','City','Profession','Musical instrument','Everyday object','Plant','Sport','Fictional character','Type of transport','Colour'],
 fr:['Animal','Aliment','Pays','Ville','Métier','Instrument de musique','Objet courant','Plante','Sport','Personnage fictif','Moyen de transport','Couleur'],
 es:['Animal','Comida','País','Ciudad','Profesión','Instrumento musical','Objeto cotidiano','Planta','Deporte','Personaje ficticio','Medio de transporte','Color'],
};
const alphabet:Record<Language,readonly string[]> = {
 ar:'ابتثجحخدذرزسشصضطظعغفقكلمنهوي'.split(''),
 en:'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''),
 fr:'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''),
 es:'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ'.split(''),
};
function letterItems(language:Language):readonly ContentItem<ContentCard>[] {
 const selectedLetters=alphabet[language];
 return categories[language].flatMap((category,index)=>selectedLetters.map(letter=>({
  id:`letter-${index}-${letter}`,
  familyId:`letter-${index}-${letter}`,
  value:{
   title:t('سباق الحروف','Letter Race','Course aux lettres','Carrera de letras'),
   category:t('الفئة','Category','Catégorie','Categoría'),
   prompt:t(
    `اذكر ${category} يبدأ بحرف «${letter}»`,
    `Name a ${category.toLocaleLowerCase()} beginning with “${letter}”`,
    `Trouve ${category.toLocaleLowerCase()} commençant par « ${letter} »`,
    `Di ${category.toLocaleLowerCase()} que empiece por « ${letter} »`,
   ),
   letter:{ar:letter,en:letter,fr:letter,es:letter},
  },
 })));
}

export function getContentBank(gameId:GameId,language:Language):readonly ContentItem<ContentCard>[] {
  switch(gameId) {
    case 'mafia': return [];
    case 'outside': return outside;
    case 'who': return identityItems;
    case 'word': return wordItems;
    case 'charades': return charadeItems;
    case 'draw': return drawItems;
    case 'case': return cases;
    case 'mission': return missionItems;
    case 'memory': return memoryItems;
    case 'letter': return letterItems(language);
  }
}

export const CONTENT_COUNTS:Readonly<Record<GameId,number>> = {
 mafia:0,outside:outside.length,who:identityItems.length,word:wordItems.length,
 charades:charadeItems.length,draw:drawItems.length,case:cases.length,
 mission:missionItems.length,memory:memoryItems.length,letter:12*26,
};