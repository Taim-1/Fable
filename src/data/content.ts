import type { ContentCard, ContentItem, GameId, Language, Localized } from '@/domain/types';
import { OUTSIDE_EXTRA_ITEMS } from '@/data/outside-categories';

const t=(ar:string,en:string,fr:string,es:string):Localized=>({ar,en,fr,es});
const card=(id:string,title:Localized,prompt:Localized,extra:Partial<ContentCard>={}):ContentItem<ContentCard>=>({
  id,familyId:id,value:{title,prompt,...extra},
});

const outsideBase:readonly ContentItem<ContentCard>[]=[
  card('place-home',t('البيت','Home','Maison','Casa'),t('مكان السكن اليومي.','A place where people live.','Un lieu où les personnes habitent.','Un lugar donde vive la gente.')),
  card('place-school',t('المدرسة','School','École','Escuela'),t('مكان يذهب إليه الطلاب للتعلم.','A place where students go to learn.','Un lieu où les élèves vont apprendre.','Un lugar al que van los estudiantes para aprender.')),
  card('place-hospital',t('المستشفى','Hospital','Hôpital','Hospital'),t('مكان يقدم الرعاية الطبية.','A place that provides medical care.','Un lieu qui fournit des soins médicaux.','Un lugar donde se ofrece atención médica.')),
  card('place-restaurant',t('المطعم','Restaurant','Restaurant','Restaurante'),t('مكان يذهب إليه الناس لتناول الطعام.','A place where people go to eat.','Un lieu où les gens vont manger.','Un lugar al que la gente va a comer.')),
  card('place-cafe',t('المقهى','Coffee shop','Café-restaurant','Cafetería'),t('مكان لشراء القهوة والمشروبات.','A place to buy coffee and drinks.','Un lieu où acheter du café et des boissons.','Un lugar donde comprar café y bebidas.')),
  card('place-shop',t('المتجر','Shop','Magasin','Tienda'),t('مكان لشراء الأغراض اليومية.','A place to buy everyday items.','Un lieu où acheter des produits du quotidien.','Un lugar donde comprar artículos cotidianos.')),
  card('place-market',t('السوق','Market','Marché','Mercado'),t('مكان يبيع فيه التجار أنواعاً مختلفة من السلع.','A place where vendors sell different goods.','Un lieu où les commerçants vendent différents produits.','Un lugar donde los comerciantes venden distintos productos.')),
  card('place-park',t('الحديقة العامة','Public park','Parc public','Parque público'),t('مساحة خضراء للجلوس والمشي.','A green space for walking and relaxing.','Un espace vert pour se promener et se détendre.','Un espacio verde para pasear y descansar.')),
  card('place-stadium',t('الملعب','Stadium','Stade','Estadio'),t('مكان تقام فيه المباريات الرياضية.','A place where sports matches are held.','Un lieu où se jouent des rencontres sportives.','Un lugar donde se celebran partidos deportivos.')),
  card('place-library',t('المكتبة','Library','Bibliothèque','Biblioteca'),t('مكان للقراءة واستعارة الكتب.','A place to read and borrow books.','Un lieu pour lire et emprunter des livres.','Un lugar para leer y tomar libros prestados.')),
  card('place-airport',t('المطار','Airport','Aéroport','Aeropuerto'),t('مكان إقلاع الطائرات وهبوطها.','A place where planes take off and land.','Un lieu où les avions décollent et atterrissent.','Un lugar donde despegan y aterrizan los aviones.')),
  card('place-train-station',t('محطة القطار','Train station','Gare','Estación de tren'),t('مكان صعود الركاب إلى القطارات.','A place where passengers board trains.','Un lieu où les voyageurs prennent le train.','Un lugar donde los pasajeros suben al tren.')),
  card('place-hotel',t('الفندق','Hotel','Hôtel','Hotel'),t('مكان يقيم فيه المسافرون.','A place where travellers stay.','Un lieu où séjournent les voyageurs.','Un lugar donde se alojan los viajeros.')),
  card('place-beach',t('الشاطئ','Beach','Plage','Playa'),t('منطقة رملية أو صخرية بجانب البحر.','A sandy or rocky area beside the sea.','Une zone de sable ou de rochers au bord de la mer.','Una zona de arena o rocas junto al mar.')),
  card('place-mountain',t('الجبل','Mountain','Montagne','Montaña'),t('ارتفاع طبيعي كبير في الأرض.','A large natural rise in the land.','Une grande élévation naturelle du terrain.','Una gran elevación natural del terreno.')),
  card('place-village',t('القرية','Village','Village','Pueblo'),t('تجمع سكني صغير.','A small group of homes.','Un petit ensemble d’habitations.','Un pequeño núcleo de viviendas.')),
  card('place-city',t('المدينة','City','Ville','Ciudad'),t('منطقة سكنية كبيرة تضم أحياء ومباني كثيرة.','A large populated area with many neighbourhoods and buildings.','Une grande zone habitée avec de nombreux quartiers et bâtiments.','Una zona poblada grande con muchos barrios y edificios.')),
  card('place-supermarket',t('السوبرماركت','Supermarket','Supermarché','Supermercado'),t('متجر كبير لشراء الطعام والأغراض المنزلية.','A large store for food and household items.','Un grand magasin pour acheter de la nourriture et des produits ménagers.','Una tienda grande para comprar comida y artículos del hogar.')),
  card('place-pharmacy',t('الصيدلية','Pharmacy','Pharmacie','Farmacia'),t('مكان لصرف الأدوية وشراء مستلزمات صحية.','A place to get medicines and health supplies.','Un lieu où obtenir des médicaments et des produits de santé.','Un lugar para conseguir medicamentos y productos de salud.')),
  card('place-bakery',t('المخبز','Bakery','Boulangerie','Panadería'),t('مكان يصنع ويبيع الخبز والمعجنات.','A place that makes and sells bread and pastries.','Un lieu qui prépare et vend du pain et des pâtisseries.','Un lugar donde se hace y vende pan y bollería.')),
  card('place-bank',t('البنك','Bank','Banque','Banco'),t('مكان لحفظ الأموال وإجراء المعاملات المالية.','A place to keep money and make financial transactions.','Un lieu pour déposer de l’argent et effectuer des opérations financières.','Un lugar para guardar dinero y realizar operaciones financieras.')),
  card('place-police-station',t('مركز الشرطة','Police station','Commissariat','Comisaría'),t('مقر يعمل فيه رجال ونساء الشرطة.','A place where police officers work.','Un lieu où travaillent les policiers.','Un lugar donde trabaja la policía.')),
  card('place-post-office',t('مكتب البريد','Post office','Bureau de poste','Oficina de correos'),t('مكان لإرسال واستلام الرسائل والطرود.','A place to send and receive letters and parcels.','Un lieu pour envoyer et recevoir des lettres et des colis.','Un lugar para enviar y recibir cartas y paquetes.')),
  card('place-bus-station',t('محطة الحافلات','Bus station','Gare routière','Estación de autobuses'),t('مكان انتظار الحافلات وركوبها.','A place to wait for and board buses.','Un lieu où attendre et prendre les bus.','Un lugar donde esperar y tomar autobuses.')),
  card('place-museum',t('المتحف','Museum','Musée','Museo'),t('مكان يعرض أشياء تاريخية أو فنية.','A place that displays historical or artistic objects.','Un lieu qui présente des objets historiques ou artistiques.','Un lugar que expone objetos históricos o artísticos.')),
  card('place-university',t('الجامعة','University','Université','Universidad'),t('مؤسسة للتعليم العالي.','An institution for higher education.','Un établissement d’enseignement supérieur.','Una institución de educación superior.')),
  card('place-shopping-mall',t('المركز التجاري','Shopping mall','Centre commercial','Centro comercial'),t('مبنى يضم متاجر ومطاعم متعددة.','A building with many shops and restaurants.','Un bâtiment qui regroupe de nombreux magasins et restaurants.','Un edificio que reúne muchas tiendas y restaurantes.')),
  card('place-farm',t('المزرعة','Farm','Ferme','Granja'),t('أرض تُزرع فيها المحاصيل أو تُربّى فيها الحيوانات.','Land used to grow crops or raise animals.','Un terrain utilisé pour cultiver ou élever des animaux.','Un terreno donde se cultivan plantas o se crían animales.')),
  card('place-swimming-pool',t('المسبح','Swimming pool','Piscine','Piscina'),t('مكان مخصص للسباحة.','A place designed for swimming.','Un lieu aménagé pour la natation.','Un lugar preparado para nadar.')),
  card('place-grocery-store',t('البقالة','Grocery store','Épicerie','Tienda de comestibles'),t('متجر صغير لشراء المواد الغذائية اليومية.','A small store for everyday groceries.','Un petit magasin pour les courses quotidiennes.','Una tienda pequeña para comprar alimentos diarios.')),
  card('place-cinema',t('سينما','Cinema','Cinéma','Cine'),t('مكان لمشاهدة الأفلام على شاشة كبيرة.','A place to watch films on a large screen.','Un lieu où regarder des films sur grand écran.','Un lugar para ver películas en una pantalla grande.')),
  card('place-theatre',t('مسرح','Theatre','Théâtre','Teatro'),t('مكان تُعرض فيه المسرحيات والعروض الحية.','A place for plays and live performances.','Un lieu pour les pièces et les spectacles.','Un lugar para obras y espectáculos en directo.')),
  card('place-zoo',t('حديقة حيوان','Zoo','Zoo','Zoológico'),t('مكان تُعرض فيه حيوانات من أنواع مختلفة.','A place where different kinds of animals can be seen.','Un lieu où observer différentes espèces animales.','Un lugar donde se pueden ver distintos animales.')),
  card('place-aquarium',t('حوض أسماك','Aquarium','Aquarium','Acuario'),t('مكان يضم أحواضاً للكائنات المائية.','A place with tanks for aquatic life.','Un lieu avec des bassins pour la vie aquatique.','Un lugar con tanques para la vida acuática.')),
  card('place-fire-station',t('مركز إطفاء','Fire station','Caserne de pompiers','Estación de bomberos'),t('مقر يعمل فيه رجال الإطفاء.','A place where firefighters work.','Un lieu où travaillent les pompiers.','Un lugar donde trabajan los bomberos.')),
  card('place-bus-stop',t('موقف حافلات','Bus stop','Arrêt de bus','Parada de autobús'),t('مكان مخصص لانتظار الحافلات.','A place where people wait for a bus.','Un endroit où attendre le bus.','Un lugar donde esperar el autobús.')),
  card('place-gas-station',t('محطة وقود','Gas station','Station-service','Gasolinera'),t('مكان تتوقف فيه المركبات للتزود بالوقود.','A place where vehicles stop for fuel.','Un lieu où les véhicules font le plein.','Un lugar donde los vehículos repostan.')),
  card('place-parking-lot',t('موقف سيارات','Parking lot','Parking','Aparcamiento'),t('مكان مخصص لركن السيارات.','A place where cars are parked.','Un endroit où garer les voitures.','Un lugar donde aparcar coches.')),
  card('place-playground',t('ملعب أطفال','Playground','Aire de jeux','Parque infantil'),t('مساحة مخصصة للعب الأطفال.','An area designed for children to play.','Un espace aménagé pour les jeux des enfants.','Un espacio preparado para que jueguen los niños.')),
  card('place-garden',t('حديقة','Garden','Jardin','Jardín'),t('مساحة تُزرع فيها النباتات والزهور.','An area where plants and flowers grow.','Un espace où poussent des plantes et des fleurs.','Un espacio donde crecen plantas y flores.')),
  card('place-forest',t('غابة','Forest','Forêt','Bosque'),t('مساحة واسعة تغطيها الأشجار.','A large area covered with trees.','Une vaste zone couverte d’arbres.','Una zona extensa cubierta de árboles.')),
  card('place-lake',t('بحيرة','Lake','Lac','Lago'),t('مسطح مائي تحيط به اليابسة.','A body of water surrounded by land.','Une étendue d’eau entourée de terre.','Una masa de agua rodeada de tierra.')),
  card('place-river',t('نهر','River','Rivière','Río'),t('مجرى مائي طبيعي.','A natural flowing body of water.','Un cours d’eau naturel.','Una corriente natural de agua.')),
  card('place-waterfall',t('شلال','Waterfall','Cascade','Cascada'),t('ماء يهبط من ارتفاع صخري.','Water flowing down from a height.','De l’eau qui tombe depuis une hauteur.','Agua que cae desde cierta altura.')),
  card('place-island',t('جزيرة','Island','Île','Isla'),t('قطعة أرض تحيط بها المياه.','Land surrounded by water.','Une terre entourée d’eau.','Una extensión de tierra rodeada de agua.')),
  card('place-desert',t('صحراء','Desert','Désert','Desierto'),t('منطقة واسعة قليلة الأمطار.','A large region with very little rain.','Une vaste région où il pleut très peu.','Una región extensa donde llueve muy poco.')),
  card('place-cave',t('كهف','Cave','Grotte','Cueva'),t('تجويف طبيعي داخل صخر أو جبل.','A natural hollow in rock or a mountain.','Une cavité naturelle dans la roche ou une montagne.','Una cavidad natural en la roca o una montaña.')),
  card('place-bridge',t('جسر','Bridge','Pont','Puente'),t('منشأة تعبر فوق نهر أو طريق.','A structure built over a river or road.','Une construction qui franchit une rivière ou une route.','Una estructura construida sobre un río o una carretera.')),
  card('place-tunnel',t('نفق','Tunnel','Tunnel','Túnel'),t('ممر يمر داخل جبل أو تحت طريق.','A passage through a mountain or beneath a road.','Un passage sous une montagne ou une route.','Un paso que atraviesa una montaña o pasa bajo una carretera.')),
  card('place-gym',t('صالة رياضية','Gym','Salle de sport','Gimnasio'),t('مكان لممارسة التمارين الرياضية.','A place for exercise and fitness.','Un lieu pour faire de l’exercice.','Un lugar para hacer ejercicio.')),
  card('place-factory',t('مصنع','Factory','Usine','Fábrica'),t('مكان تُصنع فيه المنتجات.','A place where products are made.','Un lieu où sont fabriqués des produits.','Un lugar donde se fabrican productos.')),
  card('place-office',t('مكتب','Office','Bureau','Oficina'),t('مكان يعمل فيه الموظفون.','A place where people do office work.','Un lieu où travaillent les employés.','Un lugar donde trabaja el personal.')),
  card('place-port',t('ميناء','Port','Port','Puerto'),t('مكان ترسو فيه السفن.','A place where ships dock.','Un lieu où les navires accostent.','Un lugar donde atracan los barcos.')),
  card('place-town-hall',t('مبنى البلدية','Town hall','Mairie','Ayuntamiento'),t('مقر الإدارة المحلية للمدينة أو البلدة.','The main office of a town or city government.','Le siège de l’administration municipale.','La sede de la administración municipal.')),
  card('place-clinic',t('عيادة','Clinic','Clinique','Clínica'),t('مكان يقدم خدمات طبية أولية.','A place that provides basic medical care.','Un lieu qui fournit des soins médicaux de première ligne.','Un lugar que ofrece atención médica básica.')),
  card('place-dentist-office',t('عيادة أسنان','Dentist’s office','Cabinet dentaire','Consultorio dental'),t('مكان لفحص الأسنان وعلاجها.','A place for dental checkups and treatment.','Un lieu pour les examens et les soins dentaires.','Un lugar para revisiones y tratamientos dentales.')),
  card('place-kindergarten',t('روضة أطفال','Kindergarten','École maternelle','Jardín de infancia'),t('مكان يتعلم فيه الأطفال الصغار ويلعبون.','A place where young children learn and play.','Un lieu où les jeunes enfants apprennent et jouent.','Un lugar donde los niños pequeños aprenden y juegan.')),
  card('place-high-school',t('مدرسة ثانوية','High school','Lycée','Instituto'),t('مدرسة للمرحلة الثانوية.','A school for secondary education.','Un établissement d’enseignement secondaire.','Un centro de educación secundaria.')),
  card('place-daycare-center',t('حضانة أطفال','Daycare center','Garderie','Guardería'),t('مكان لرعاية الأطفال خلال النهار.','A place where children are cared for during the day.','Un lieu où les enfants sont gardés pendant la journée.','Un lugar donde cuidan a los niños durante el día.')),
  card('place-courthouse',t('محكمة','Courthouse','Palais de justice','Tribunal'),t('مبنى تُعقد فيه جلسات المحاكم.','A building where court hearings take place.','Un bâtiment où se tiennent les audiences judiciaires.','Un edificio donde se celebran vistas judiciales.')),
  card('place-embassy',t('سفارة','Embassy','Ambassade','Embajada'),t('مقر يمثل دولة في دولة أخرى.','An office representing one country in another.','Un bureau qui représente un pays dans un autre.','Una oficina que representa a un país en otro.')),
  card('place-community-center',t('مركز مجتمعي','Community center','Centre communautaire','Centro comunitario'),t('مكان للأنشطة والخدمات المجتمعية.','A place for community activities and services.','Un lieu pour les activités et les services communautaires.','Un lugar para actividades y servicios comunitarios.')),
  card('place-art-gallery',t('معرض فني','Art gallery','Galerie d’art','Galería de arte'),t('مكان تُعرض فيه اللوحات والأعمال الفنية.','A place where paintings and artworks are displayed.','Un lieu où sont exposés des tableaux et des œuvres d’art.','Un lugar donde se exponen pinturas y obras de arte.')),
  card('place-amusement-park',t('مدينة ملاهي','Amusement park','Parc d’attractions','Parque de atracciones'),t('مكان يضم ألعاباً ووسائل ترفيه.','A place with rides and entertainment.','Un lieu avec des manèges et des attractions.','Un lugar con atracciones y juegos.')),
  card('place-water-park',t('مدينة ألعاب مائية','Water park','Parc aquatique','Parque acuático'),t('مكان ترفيهي يضم ألعاباً ومسابح مائية.','A recreational place with water rides and pools.','Un lieu de loisirs avec des attractions et des bassins aquatiques.','Un lugar recreativo con atracciones y piscinas.')),
  card('place-circus',t('سيرك','Circus','Cirque','Circo'),t('مكان تُقام فيه عروض السيرك.','A place where circus performances take place.','Un lieu où se déroulent des spectacles de cirque.','Un lugar donde se presentan espectáculos de circo.')),
  card('place-bowling-alley',t('صالة بولينغ','Bowling alley','Salle de bowling','Bolera'),t('مكان لممارسة لعبة البولينغ.','A place to play bowling.','Un lieu pour jouer au bowling.','Un lugar para jugar a los bolos.')),
  card('place-ice-rink',t('حلبة تزلج على الجليد','Ice rink','Patinoire','Pista de hielo'),t('مكان مخصص للتزلج على الجليد.','A place designed for ice skating.','Un lieu aménagé pour le patinage sur glace.','Un lugar preparado para patinar sobre hielo.')),
  card('place-golf-course',t('ملعب غولف','Golf course','Terrain de golf','Campo de golf'),t('مساحة مخصصة للعب الغولف.','An area designed for playing golf.','Un espace aménagé pour jouer au golf.','Un espacio preparado para jugar al golf.')),
  card('place-tennis-court',t('ملعب تنس','Tennis court','Court de tennis','Pista de tenis'),t('ملعب مخصص لمباريات التنس.','A court designed for tennis matches.','Un terrain destiné aux matchs de tennis.','Una pista destinada a partidos de tenis.')),
  card('place-basketball-court',t('ملعب كرة سلة','Basketball court','Terrain de basket-ball','Cancha de baloncesto'),t('ملعب مخصص لكرة السلة.','A court designed for basketball.','Un terrain destiné au basket-ball.','Una cancha destinada al baloncesto.')),
  card('place-football-field',t('ملعب كرة قدم','Football field','Terrain de football','Campo de fútbol'),t('ملعب مخصص لمباريات كرة القدم.','A field designed for football matches.','Un terrain destiné aux matchs de football.','Un campo destinado a partidos de fútbol.')),
  card('place-campsite',t('موقع تخييم','Campsite','Terrain de camping','Camping'),t('مكان مخصص لنصب الخيام والتخييم.','A place designed for pitching tents and camping.','Un lieu aménagé pour installer des tentes et camper.','Un lugar preparado para instalar tiendas y acampar.')),
  card('place-picnic-area',t('منطقة نزهة','Picnic area','Aire de pique-nique','Área de pícnic'),t('مكان مجهز لتناول الطعام في الهواء الطلق.','A place set up for outdoor meals.','Un espace aménagé pour manger en plein air.','Un espacio preparado para comer al aire libre.')),
  card('place-national-park',t('حديقة وطنية','National park','Parc national','Parque nacional'),t('منطقة طبيعية تحظى بالحماية.','A protected natural area.','Une zone naturelle protégée.','Un área natural protegida.')),
  card('place-nature-reserve',t('محمية طبيعية','Nature reserve','Réserve naturelle','Reserva natural'),t('منطقة تحمى فيها النباتات والحيوانات.','An area where plants and animals are protected.','Une zone où les plantes et les animaux sont protégés.','Un área donde se protegen las plantas y los animales.')),
  card('place-botanical-garden',t('حديقة نباتية','Botanical garden','Jardin botanique','Jardín botánico'),t('حديقة مخصصة لعرض النباتات.','A garden dedicated to displaying plants.','Un jardin consacré à la présentation des plantes.','Un jardín dedicado a mostrar plantas.')),
  card('place-greenhouse',t('بيت زجاجي','Greenhouse','Serre','Invernadero'),t('مبنى شفاف تُزرع فيه النباتات.','A glass building where plants are grown.','Un bâtiment vitré où l’on cultive des plantes.','Un edificio de cristal donde se cultivan plantas.')),
  card('place-orchard',t('بستان','Orchard','Verger','Huerto frutal'),t('أرض تُزرع فيها أشجار الفاكهة.','Land where fruit trees are grown.','Un terrain où poussent des arbres fruitiers.','Un terreno donde se cultivan árboles frutales.')),
  card('place-vineyard',t('كرم عنب','Vineyard','Vignoble','Viñedo'),t('أرض تُزرع فيها كروم العنب.','Land where grapevines are grown.','Un terrain où sont cultivées des vignes.','Un terreno donde se cultivan viñas.')),
  card('place-lighthouse',t('منارة بحرية','Lighthouse','Phare','Faro'),t('برج ضوئي يرشد السفن قرب الساحل.','A tower with a light that guides ships near the coast.','Une tour lumineuse qui guide les navires près de la côte.','Una torre con luz que guía a los barcos cerca de la costa.')),
  card('place-castle',t('قلعة','Castle','Château','Castillo'),t('مبنى تاريخي كبير كان يستخدم للدفاع.','A large historic building once used for defense.','Un grand bâtiment historique autrefois utilisé pour la défense.','Un gran edificio histórico que antes se usaba para la defensa.')),
  card('place-palace',t('قصر','Palace','Palais','Palacio'),t('مبنى كبير وفخم كان مقراً للحكام أو العائلات الملكية.','A large, grand residence for rulers or royal families.','Une grande résidence destinée aux souverains ou aux familles royales.','Una gran residencia para gobernantes o familias reales.')),
  card('place-tower',t('برج','Tower','Tour','Torre'),t('بناء مرتفع ورفيع.','A tall, narrow structure.','Une construction haute et étroite.','Una construcción alta y estrecha.')),
  card('place-monument',t('نصب تذكاري','Monument','Monument','Monumento'),t('معلم يُقام لتخليد شخص أو حدث.','A structure built to remember a person or event.','Une construction érigée en mémoire d’une personne ou d’un événement.','Una construcción levantada para recordar a una persona o un acontecimiento.')),
  card('place-fountain',t('نافورة','Fountain','Fontaine','Fuente'),t('منشأة يندفع منها الماء للزينة.','A structure that sends water into the air for decoration.','Une installation qui projette de l’eau à des fins décoratives.','Una estructura que lanza agua al aire con fines decorativos.')),
  card('place-town-square',t('ساحة البلدة','Town square','Place du village','Plaza del pueblo'),t('ساحة عامة في وسط البلدة.','A public square in the center of a town.','Une place publique au centre d’un village ou d’une ville.','Una plaza pública en el centro de una localidad.')),
  card('place-pedestrian-street',t('شارع للمشاة','Pedestrian street','Rue piétonne','Calle peatonal'),t('شارع مخصص للمشاة.','A street reserved for pedestrians.','Une rue réservée aux piétons.','Una calle reservada para peatones.')),
  card('place-subway-station',t('محطة مترو','Subway station','Station de métro','Estación de metro'),t('محطة يتوقف فيها قطار الأنفاق.','A station where underground trains stop.','Une station où s’arrêtent les trains du métro.','Una estación donde paran los trenes del metro.')),
  card('place-ferry-terminal',t('محطة عبّارات','Ferry terminal','Terminal de ferry','Terminal de ferris'),t('مكان صعود الركاب إلى العبّارات.','A place where passengers board ferries.','Un lieu où les passagers embarquent sur les ferries.','Un lugar donde los pasajeros embarcan en ferris.')),
  card('place-taxi-stand',t('موقف سيارات أجرة','Taxi stand','Station de taxis','Parada de taxis'),t('مكان تنتظر فيه سيارات الأجرة الركاب.','A place where taxis wait for passengers.','Un endroit où les taxis attendent les passagers.','Un lugar donde los taxis esperan a los pasajeros.')),
  card('place-car-wash',t('مغسلة سيارات','Car wash','Station de lavage','Lavadero de coches'),t('مكان لغسل السيارات.','A place where cars are washed.','Un lieu où l’on lave les voitures.','Un lugar donde se lavan coches.')),
  card('place-repair-garage',t('ورشة تصليح سيارات','Auto repair shop','Garage automobile','Taller mecánico'),t('مكان لإصلاح السيارات وصيانتها.','A place where cars are repaired and serviced.','Un lieu où les voitures sont réparées et entretenues.','Un lugar donde se reparan y mantienen coches.')),
  card('place-bookstore',t('مكتبة لبيع الكتب','Bookstore','Librairie','Librería'),t('متجر يبيع الكتب.','A shop that sells books.','Un magasin qui vend des livres.','Una tienda que vende libros.')),
  card('place-toy-store',t('متجر ألعاب','Toy store','Magasin de jouets','Juguetería'),t('متجر يبيع ألعاب الأطفال.','A shop that sells children’s toys.','Un magasin qui vend des jouets pour enfants.','Una tienda que vende juguetes infantiles.')),
  card('place-clothing-store',t('متجر ملابس','Clothing store','Magasin de vêtements','Tienda de ropa'),t('متجر يبيع الملابس.','A shop that sells clothes.','Un magasin qui vend des vêtements.','Una tienda que vende ropa.')),
  card('place-shoe-store',t('متجر أحذية','Shoe store','Magasin de chaussures','Zapatería'),t('متجر يبيع الأحذية.','A shop that sells shoes.','Un magasin qui vend des chaussures.','Una tienda que vende zapatos.')),
  card('place-butcher-shop',t('ملحمة','Butcher shop','Boucherie','Carnicería'),t('متجر يبيع اللحوم.','A shop that sells meat.','Un magasin qui vend de la viande.','Una tienda que vende carne.')),
  card('place-florist',t('محل زهور','Florist','Fleuriste','Floristería'),t('متجر يبيع الزهور.','A shop that sells flowers.','Un magasin qui vend des fleurs.','Una tienda que vende flores.')),
  card('place-beauty-salon',t('صالون تجميل','Beauty salon','Salon de beauté','Salón de belleza'),t('مكان يقدم خدمات العناية والتجميل.','A place that provides beauty and personal-care services.','Un lieu qui propose des soins esthétiques et personnels.','Un lugar que ofrece servicios de belleza y cuidado personal.')),
  card('place-barber-shop',t('محل حلاقة','Barber shop','Barbier','Barbería'),t('مكان لقص الشعر والعناية به.','A place for haircuts and grooming.','Un lieu pour les coupes de cheveux et les soins capillaires.','Un lugar para cortarse el pelo y arreglarlo.')),
  card('place-laundromat',t('مغسلة ملابس','Laundromat','Laverie','Lavandería'),t('مكان لغسل الملابس وتجفيفها.','A place where clothes are washed and dried.','Un lieu où l’on lave et sèche les vêtements.','Un lugar donde se lava y seca la ropa.')),
  card('place-tailor-shop',t('محل خياطة','Tailor shop','Atelier de couture','Sastrería'),t('مكان لتفصيل الملابس وإصلاحها.','A place where clothes are made or altered.','Un lieu où les vêtements sont confectionnés ou retouchés.','Un lugar donde se confecciona o arregla ropa.')),
  card('place-hardware-store',t('متجر أدوات ومواد بناء','Hardware store','Quincaillerie','Ferretería'),t('متجر يبيع الأدوات ومستلزمات الإصلاح.','A shop that sells tools and repair supplies.','Un magasin qui vend des outils et du matériel de réparation.','Una tienda que vende herramientas y materiales de reparación.')),
  card('place-electronics-store',t('متجر إلكترونيات','Electronics store','Magasin d’électronique','Tienda de electrónica'),t('متجر يبيع الأجهزة الإلكترونية.','A shop that sells electronic devices.','Un magasin qui vend des appareils électroniques.','Una tienda que vende aparatos electrónicos.')),
  card('place-furniture-store',t('متجر أثاث','Furniture store','Magasin de meubles','Tienda de muebles'),t('متجر يبيع الأثاث المنزلي.','A shop that sells home furniture.','Un magasin qui vend des meubles pour la maison.','Una tienda que vende muebles para el hogar.')),
  card('place-pet-shop',t('متجر حيوانات أليفة','Pet shop','Animalerie','Tienda de mascotas'),t('متجر يبيع مستلزمات الحيوانات الأليفة.','A shop that sells pet supplies.','Un magasin qui vend des accessoires pour animaux de compagnie.','Una tienda que vende artículos para mascotas.')),
  card('place-travel-agency',t('وكالة سفر','Travel agency','Agence de voyages','Agencia de viajes'),t('مكتب يساعد الناس في حجز الرحلات.','An office that helps people book trips.','Un bureau qui aide à réserver des voyages.','Una oficina que ayuda a reservar viajes.')),
];

const outside:readonly ContentItem<ContentCard>[]=[
 ...outsideBase.map(item=>({...item,value:{...item.value,category:'places'}})),
 ...OUTSIDE_EXTRA_ITEMS,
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

const mostLikelyRows:readonly (readonly [string,Localized])[]=[
 ['ml-late',t('من الأغلب أن يتأخر عن الموعد؟','Who is most likely to arrive late?','Qui risque le plus d’arriver en retard ?','¿Quién tiene más probabilidades de llegar tarde?')],
 ['ml-laugh',t('من يضحك أولاً في موقف جدي؟','Who is most likely to laugh in a serious moment?','Qui risque de rire dans un moment sérieux ?','¿Quién se reiría en un momento serio?')],
 ['ml-travel',t('من قد يسافر فجأة دون تخطيط؟','Who is most likely to take a spontaneous trip?','Qui partirait en voyage sur un coup de tête ?','¿Quién haría un viaje espontáneo?')],
 ['ml-chef',t('من سيصبح طباخ المجموعة؟','Who is most likely to become the group chef?','Qui deviendrait le chef du groupe ?','¿Quién sería el cocinero del grupo?')],
 ['ml-famous',t('من قد يصبح مشهوراً؟','Who is most likely to become famous?','Qui pourrait devenir célèbre ?','¿Quién podría hacerse famoso?')],
 ['ml-lost',t('من سيضيع حتى مع استخدام الخريطة؟','Who is most likely to get lost with a map?','Qui risque de se perdre même avec une carte ?','¿Quién se perdería incluso con un mapa?')],
 ['ml-plan',t('من ينظم أفضل سهرة؟','Who is most likely to plan the best game night?','Qui organiserait la meilleure soirée ?','¿Quién organizaría la mejor noche de juegos?')],
 ['ml-sing',t('من يبدأ بالغناء دون أن يطلب منه أحد؟','Who is most likely to start singing unprompted?','Qui se mettrait à chanter sans qu’on le demande ?','¿Quién empezaría a cantar sin que nadie se lo pida?')],
 ['ml-memory',t('من يتذكر التفاصيل الصغيرة دائماً؟','Who is most likely to remember tiny details?','Qui se souvient toujours des petits détails ?','¿Quién recuerda siempre los pequeños detalles?')],
 ['ml-adventure',t('من يجرب نشاطاً جديداً أولاً؟','Who is most likely to try a new activity first?','Qui essaierait une nouvelle activité en premier ?','¿Quién probaría primero una actividad nueva?')],
 ['ml-phone',t('من يرد على الرسائل بأسرع وقت؟','Who is most likely to reply to messages fastest?','Qui répond le plus vite aux messages ?','¿Quién responde más rápido a los mensajes?')],
 ['ml-shopping',t('من يشتري شيئاً لمجرد أنه أعجبه؟','Who is most likely to buy something just because they like it?','Qui achèterait quelque chose sur un coup de cœur ?','¿Quién compraría algo solo porque le gustó?')],
 ['ml-dance',t('من يرقص أولاً عندما تبدأ الموسيقى؟','Who is most likely to dance first when music starts?','Qui danserait en premier quand la musique commence ?','¿Quién sería el primero en bailar cuando suena música?')],
 ['ml-invent',t('من يخترع أغرب فكرة؟','Who is most likely to come up with the strangest idea?','Qui aurait l’idée la plus étrange ?','¿Quién tendría la idea más extraña?')],
 ['ml-calm',t('من يحافظ على هدوئه في كل الظروف؟','Who is most likely to stay calm in every situation?','Qui garderait son calme en toute circonstance ?','¿Quién mantendría la calma en cualquier situación?')],
 ['ml-photo',t('من يلتقط أكبر عدد من الصور؟','Who is most likely to take the most photos?','Qui prendrait le plus de photos ?','¿Quién tomaría más fotos?')],
 ['ml-surprise',t('من يخطط لمفاجأة للجميع؟','Who is most likely to plan a surprise for everyone?','Qui préparerait une surprise pour tout le monde ?','¿Quién prepararía una sorpresa para todos?')],
 ['ml-book',t('من يقرأ كتاباً كاملاً في يوم واحد؟','Who is most likely to finish a book in one day?','Qui finirait un livre en une journée ?','¿Quién terminaría un libro en un día?')],
 ['ml-game',t('من يأخذ الألعاب على محمل الجد؟','Who is most likely to take games very seriously?','Qui prend les jeux très au sérieux ?','¿Quién se toma los juegos demasiado en serio?')],
 ['ml-story',t('من يحكي أطول قصة؟','Who is most likely to tell the longest story?','Qui raconterait l’histoire la plus longue ?','¿Quién contaría la historia más larga?')],
];
const mostLikelyItems:readonly ContentItem<ContentCard>[]=mostLikelyRows.map(([id,prompt])=>({
 id,familyId:id,value:{title:t('مين الأغلب؟','Most Likely To','Qui est le plus susceptible ?','¿Quién es más probable?'),prompt},
}));

const chainSeeds:Record<Language,readonly string[]>={
 ar:['قمر','وردة','مفتاح','بحر','كتاب','تفاحة','مدرسة','نجمة','باب','نهر','حديقة','سيارة','مطر','شمس','قلم','موسيقى'],
 en:['Apple','River','Tiger','Garden','Night','House','Eagle','Earth','Honey','Yellow','Window','Ocean','Notebook','Kite','Elephant','Tree'],
 fr:['Avion','Nuage','Étoile','École','Orange','Éléphant','Table','Livre','Eau','Arbre','Église','Image','Enfant','Train','Neige','Oiseau'],
 es:['Avión','Nube','Estrella','Escuela','Amigo','Oso','Oliva','Árbol','Libro','Ola','Anillo','Isla','Reloj','Naranja','Agua','Uva'],
};
const wordChainItems:readonly ContentItem<ContentCard>[]=chainSeeds.ar.map((_,index)=>({
 id:'chain-seed-'+index,familyId:'chain-seed-'+index,
 value:{
  title:{ar:chainSeeds.ar[index]!,en:chainSeeds.en[index]!,fr:chainSeeds.fr[index]!,es:chainSeeds.es[index]!},
  prompt:t('ابدأوا بهذه الكلمة، ثم اكتبوا كلمة تبدأ بآخر حرف من الكلمة السابقة.','Start with this word. Each next word must begin with the previous word’s last letter.','Commencez par ce mot. Chaque mot suivant doit commencer par la dernière lettre du précédent.','Empezad con esta palabra. Cada palabra debe comenzar con la última letra de la anterior.'),
 },
}));

export function getContentBank(gameId:GameId,language:Language):readonly ContentItem<ContentCard>[] {
  void language;
  switch(gameId) {
    case 'mafia': return [];
    case 'outside': return outside;
    case 'who': return identityItems;
    case 'word': return wordItems;
    case 'charades': return charadeItems;
    case 'most-likely': return mostLikelyItems;
    case 'word-chain': return wordChainItems;
    case 'draw': return drawItems;
  }
}

export const CONTENT_COUNTS:Readonly<Record<GameId,number>> = {
 mafia:0,outside:outside.length,who:identityItems.length,word:wordItems.length,
 charades:charadeItems.length,'most-likely':mostLikelyItems.length,
 'word-chain':wordChainItems.length,draw:drawItems.length,
};
