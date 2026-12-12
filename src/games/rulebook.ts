import type { GameId, Language } from '@/domain/types';

export interface GameRuleText {
  readonly goal: string;
  readonly steps: readonly string[];
  readonly scoring: string;
}

export const GAME_RULEBOOK: Readonly<Partial<Record<GameId, Readonly<Record<Language, GameRuleText>>>>> = {
  mafia: {
    ar: {
      goal: 'يفوز أهل المدينة عند خروج جميع أفراد المافيا، وتفوز المافيا عندما يصبح عدد أفرادها الأحياء مساوياً لبقية الأحياء أو أكبر.',
      steps: [
        'اختاروا طريقة الحكم: يمرّر التطبيق الهاتف ليشاهد كل لاعب دوره سراً، أو يدير شخص خارجي الجولة من لوحة تعرض له الأدوار وحالة اللاعبين والتعليمات. شيخ المافيا دور ثابت واحد؛ ويمكن تعديل أعداد المافيا العادية ومافيا التسكيت والمسعفين والمحققين والقنّاصين والقادة الجيدين والولد الطيب، ويملأ المواطنون المقاعد المتبقية.',
        'ابدؤوا الليل بعد توزيع الأدوار سراً. أولوية القتل هي شيخ المافيا ما دام حياً، ثم عضو مافيا عادية بالتناوب بين الأحياء إذا خرج الشيخ، ثم عضو من مافيا التسكيت بالتناوب إذا خرج الشيخ وجميع المافيا العادية.',
        'بعد اختيار هدف القتل، يختار كل عضو حي من مافيا التسكيت لاعباً حياً واحداً ليُمنع من الكلام في النهار التالي. يمكن أن يكون الهدف من المافيا أو أن يكون عضو التسكيت نفسه. وإذا تولت مافيا التسكيت صلاحية القتل، يبقى اختيار القتل منفصلاً عن اختيار التسكيت.',
        'يملك كل قنّاص رصاصة واحدة طوال المباراة، ويمكنه إطلاقها في أي ليلة أو تخطي دوره والاحتفاظ بها لليلة لاحقة. إذا أصاب لاعباً من المافيا يُقصى الهدف وحده؛ وإذا أصاب لاعباً من المدينة يُقصى القنّاص والهدف معاً. يمكن لحماية المسعف أن تمنع إصابة الهدف.',
        'يختار كل مسعف حياً لاعباً واحداً لحمايته، ويمكنه حماية نفسه أو حماية اللاعب نفسه في ليالٍ متتالية. إذا حمى أي مسعف هدف القتل أو هدف القنّاص نجا ذلك الهدف. ويستطيع كل محقق حي فحص لاعب آخر حياً ومعرفة دوره سراً.',
        'في النهار يصوّت المواطنون والقائد الجيد فقط. يصوّت كل لاعب مؤهل مرة واحدة لشخص آخر، ويمكنه اختيار عدم إقصاء أحد. اللاعب المسكّت لا يتكلم لكنه يستطيع التصويت، ولا يجوز التصويت للنفس. إذا تعادل أعلى الأصوات أو فاز خيار عدم الإقصاء فلا يخرج أحد.',
        'إذا تلقى القائد الجيد تصويتاً ضده، يمكنه كشف هويته؛ عند كشفها يصبح صوته بثلاثة أصوات في نتيجة التصويت الحالية والجولات التالية. إذا خرج شيخ المافيا من اللعبة، يحصل على فرصة انتقام أخيرة يختار فيها لاعباً حياً ليخرج معه. وإذا خرج الولد الطيب، يختار لاعباً حياً ليخرج معه أو يختار ألا يأخذ أحداً. تُنفّذ هذه القدرات قبل فحص شرط الفوز، وقد تؤدي إلى سلسلة خروج إضافية إذا كان الهدف المختار يملك قدرة خروج خاصة. تتكرر دورة الليل والنهار حتى يتحقق شرط فوز أحد الفريقين.',
      ],
      scoring: 'يحصل كل لاعب حي من الفريق الفائز على 3 نقاط. اللاعبون الذين خرجوا لا يحصلون على نقاط الفوز.',
    },
    en: {
      goal: 'The Town wins when every Mafia member is eliminated. The Mafia wins when its living members equal or outnumber the other living players.',
      steps: [
        'Choose a moderator style: the app can pass the phone so each player privately sees their role, or an external moderator can use a board showing every role, status, and instruction. There is exactly one fixed Mafia Boss. You can configure regular Mafia, Silencer Mafia, Doctors, Detectives, Snipers, Good Leaders, and one Good Boy; Citizens fill the remaining seats.',
        'After roles are privately distributed, begin the night. Kill priority is the living Boss, then a rotating living regular Mafia member if the Boss is out, then a rotating living Silencer if both the Boss and every regular Mafia member are out.',
        'After the kill target is selected, every living Silencer chooses one living player who cannot speak during the following day. The target may be a Mafia member or the Silencer themselves. If Silencer Mafia takes over kill duty, the kill choice remains separate from the silence choice.',
        'Each Sniper has one bullet for the entire match. They may fire on any night or skip and keep the bullet for a later night. If the target is Mafia, only the target is eliminated; if the target belongs to the Town, both the Sniper and target are eliminated. Doctor protection can prevent the target from being hit.',
        'Each living Doctor protects one player and may protect themselves or choose the same player on consecutive nights. Any Doctor protecting the Mafia kill target or a Sniper target saves that target. Each living Detective may secretly inspect another living player and see their role.',
        'Only Citizens and the Good Leader vote during the day. Each eligible player casts one vote for another player or chooses no elimination. A silenced player may still vote but cannot speak; self-voting is not allowed. A top-vote tie or a winning no-elimination choice removes nobody.',
        'If the Good Leader receives a vote against them, they may reveal their identity. Once revealed, their vote counts as three votes for the current result and all later rounds. If the Mafia Boss is eliminated, they get one final revenge choice and select a living player to leave with them. If Good Boy is eliminated, they choose one living player to leave with them or choose nobody. These abilities resolve before the win condition is checked and may trigger another special elimination if the chosen player has a post-elimination ability. Night and day repeat until one team meets its win condition.',
      ],
      scoring: 'Each surviving member of the winning team earns 3 points. Eliminated players do not receive the win bonus.',
    },
    fr: {
      goal: 'La Ville gagne lorsque tous les membres de la Mafia sont éliminés. La Mafia gagne lorsque ses membres vivants sont aussi nombreux ou plus nombreux que les autres joueurs vivants.',
      steps: [
        'Choisissez le mode arbitre : l’application fait passer le téléphone pour révéler chaque rôle en privé, ou une personne extérieure utilise un panneau affichant les rôles, les états et les consignes. Il y a exactement un Chef de la Mafia fixe. Vous pouvez régler les Mafieux ordinaires, les Mafieux silencieux, les Médecins, les Détectives, les Tireurs d’élite, les Bons leaders et un Gentil garçon ; les Citoyens occupent les places restantes.',
        'Après la distribution secrète des rôles, commencez la nuit. La priorité du meurtre est le Chef vivant, puis un Mafieux ordinaire choisi à tour de rôle si le Chef est éliminé, puis un Mafieux silencieux choisi à tour de rôle si le Chef et tous les Mafieux ordinaires sont éliminés.',
        'Après le choix de la victime du meurtre, chaque Mafieux silencieux vivant choisit une personne vivante qui ne pourra pas parler le jour suivant. La cible peut être mafieuse ou être le Mafieux silencieux lui-même. Si la Mafia silencieuse reprend le meurtre, le choix de la victime reste séparé du choix de la personne réduite au silence.',
        'Chaque Tireur d’élite possède une seule balle pour toute la partie. Il peut tirer lors d’une nuit ou passer son tour et garder sa balle pour une nuit ultérieure. Si la cible appartient à la Mafia, elle seule est éliminée ; si elle appartient à la Ville, le Tireur et la cible sont éliminés ensemble. La protection d’un Médecin peut empêcher que la cible soit touchée.',
        'Chaque Médecin vivant protège une personne et peut se protéger lui-même ou protéger la même personne plusieurs nuits de suite. Toute protection visant la cible du meurtre mafieux ou du tir du Tireur la sauve. Chaque Détective vivant peut examiner secrètement une autre personne vivante et découvrir son rôle.',
        'Seuls les Citoyens et le Bon leader votent le jour. Chaque joueur éligible vote une fois pour une autre personne ou choisit de n’éliminer personne. Une personne réduite au silence peut voter sans parler ; il est interdit de voter pour soi-même. Une égalité en tête ou une majorité pour l’absence d’élimination ne fait sortir personne.',
        'Si le Bon leader reçoit un vote contre lui, il peut révéler son identité. Une fois révélé, son vote compte triple pour le résultat actuel et les manches suivantes. Si le Chef de la Mafia est éliminé, il obtient un dernier choix de revanche et désigne une personne vivante qui part avec lui. Si le Gentil garçon est éliminé, il choisit une personne vivante qui part avec lui ou ne choisit personne. Ces capacités sont résolues avant de vérifier la victoire et peuvent déclencher une autre élimination spéciale si la cible possède une capacité après élimination. La nuit et le jour se répètent jusqu’à la victoire d’une équipe.',
      ],
      scoring: 'Chaque survivant de l’équipe gagnante reçoit 3 points. Les joueurs éliminés ne reçoivent pas ce bonus.',
    },
    es: {
      goal: 'La Ciudad gana cuando elimina a todos los miembros de la Mafia. La Mafia gana cuando sus miembros vivos igualan o superan al resto de jugadores vivos.',
      steps: [
        'Elegid el modo de moderación: la aplicación pasa el teléfono para mostrar cada rol en privado, o una persona externa usa un panel con todos los roles, estados e instrucciones. Siempre hay un único Jefe de la Mafia fijo. Se pueden configurar la Mafia normal, la Mafia Silenciadora, los Médicos, los Detectives, los Francotiradores, los Buenos líderes y un Buen Chico; los Ciudadanos ocupan los puestos restantes.',
        'Después de repartir los roles en secreto, comienza la noche. La prioridad del asesinato es el Jefe si sigue vivo; después un miembro de la Mafia normal, por turnos, si el Jefe ha salido; y finalmente un miembro de la Mafia Silenciadora, también por turnos, si el Jefe y toda la Mafia normal han salido.',
        'Después de elegir el objetivo del asesinato, cada integrante vivo de la Mafia Silenciadora elige a una persona viva que no podrá hablar durante el día siguiente. El objetivo puede ser alguien de la Mafia o el propio Silenciador. Si la Mafia Silenciadora asume el asesinato, la elección de la víctima sigue separada de la elección de a quién silenciar.',
        'Cada Francotirador tiene una sola bala para toda la partida. Puede disparar en cualquier noche o saltarse el turno y guardar la bala para otra noche. Si el objetivo pertenece a la Mafia, solo queda eliminado el objetivo; si pertenece a la Ciudad, quedan eliminados tanto el Francotirador como el objetivo. La protección de un Médico puede impedir que el objetivo sea alcanzado.',
        'Cada Médico vivo protege a una persona y puede protegerse a sí mismo o a la misma persona durante noches consecutivas. Cualquier Médico que proteja al objetivo del asesinato mafioso o del disparo del Francotirador lo salva. Cada Detective vivo puede investigar en secreto a otra persona viva y conocer su rol.',
        'Solo votan los Ciudadanos y el Buen líder durante el día. Cada jugador habilitado emite un voto por otra persona o elige no eliminar a nadie. Una persona silenciada puede votar, pero no hablar; no está permitido votarse a uno mismo. Un empate en cabeza o una opción de no eliminación que gane evita cualquier expulsión.',
        'Si el Buen líder recibe un voto en su contra, puede revelar su identidad. Una vez revelada, su voto cuenta como tres votos para el resultado actual y las rondas siguientes. Si eliminan al Jefe de la Mafia, obtiene una última oportunidad de venganza y elige a una persona viva para que salga con él. Si eliminan al Buen Chico, elige a una persona viva que salga con él o no elige a nadie. Estas habilidades se resuelven antes de comprobar la victoria y pueden activar otra eliminación especial si el objetivo elegido tiene una habilidad posterior a su eliminación. La noche y el día se repiten hasta que un equipo cumpla su condición de victoria.',
      ],
      scoring: 'Cada integrante superviviente del equipo ganador recibe 3 puntos. Los eliminados no reciben esta bonificación.',
    },
  },
  outside: {
    ar: {
      goal: 'اكتشفوا اللاعب الوحيد الذي لم تصله الكلمة، بينما يحاول هو فهم الموضوع من تلميحات المجموعة.',
      steps: [
        'اختاروا تصنيفاً من التصنيفات الثمانية. يحصل جميع اللاعبين ما عدا الدخيل على الكلمة نفسها سراً؛ أما الدخيل فلا يرى الكلمة.',
        'مرّروا الهاتف حسب ترتيب اللاعبين. بعد كشف البطاقات، يتبادل الجميع التلميحات والأسئلة من دون قول الكلمة صراحةً أو كشفها مباشرةً.',
        'يصوّت كل لاعب مرة واحدة لشخص آخر، ولا يجوز التصويت للنفس. إذا تعادل أعلى عدد من الأصوات فلا يُكشف الدخيل.',
        'إذا كان للدخيل أعلى عدد أصوات وحده، يُكشف ويُمنح فرصة أخيرة لتخمين الكلمة. وإذا لم يتصدر وحده، ينجو.',
      ],
      scoring: 'عند كشف الدخيل: نقطتان لكل لاعب صوّت له، و3 نقاط إضافية للدخيل إذا خمّن الكلمة. إذا نجا الدخيل يحصل على نقطتين. التعادل بلا نقاط.',
    },
    en: {
      goal: 'Find the one player who never received the secret word while that player tries to infer the topic from the group’s clues.',
      steps: [
        'Choose one of the eight categories. Everyone except the outsider privately receives the same word; the outsider does not see it.',
        'Pass the phone in player order. Once cards are revealed, exchange clues and questions without saying or directly exposing the word.',
        'Each player casts one vote for someone else; self-voting is not allowed. If the highest vote count is tied, the outsider is not caught.',
        'If the outsider is the sole top-voted player, they are revealed and get one final chance to guess the word. Otherwise, they escape.',
      ],
      scoring: 'When caught, each correct voter earns 2 points, and the outsider earns 3 more by guessing the word. An outsider who escapes earns 2 points. A tie earns no points.',
    },
    fr: {
      goal: 'Trouvez la seule personne qui n’a pas reçu le mot secret, tandis qu’elle tente de comprendre le sujet grâce aux indices du groupe.',
      steps: [
        'Choisissez l’une des huit catégories. Tous les joueurs sauf l’intrus reçoivent secrètement le même mot ; l’intrus ne le voit pas.',
        'Faites passer le téléphone dans l’ordre des joueurs. Après la révélation des cartes, échangez des indices et des questions sans dire ni dévoiler directement le mot.',
        'Chaque joueur vote une fois pour une autre personne ; il est interdit de voter pour soi-même. Si le meilleur score est à égalité, l’intrus n’est pas trouvé.',
        'Si l’intrus est seul en tête, son rôle est révélé et il a une dernière chance de deviner le mot. Sinon, il s’échappe.',
      ],
      scoring: 'Lorsque l’intrus est trouvé, chaque bon votant gagne 2 points et l’intrus en gagne 3 de plus s’il devine le mot. S’il s’échappe, il gagne 2 points. Une égalité ne rapporte aucun point.',
    },
    es: {
      goal: 'Descubrid a la única persona que no recibió la palabra secreta, mientras intenta deducir el tema a partir de las pistas del grupo.',
      steps: [
        'Elegid una de las ocho categorías. Todos menos el infiltrado reciben en secreto la misma palabra; el infiltrado no la ve.',
        'Pasad el teléfono siguiendo el orden de los jugadores. Después de revelar las tarjetas, intercambiad pistas y preguntas sin decir ni revelar directamente la palabra.',
        'Cada jugador vota una vez por otra persona; no se puede votar a uno mismo. Si hay empate en el máximo de votos, no se descubre al infiltrado.',
        'Si el infiltrado queda como único jugador más votado, se revela su rol y tiene una última oportunidad de adivinar la palabra. De lo contrario, escapa.',
      ],
      scoring: 'Cuando lo descubren, cada votante correcto gana 2 puntos y el infiltrado gana 3 más si adivina la palabra. Si escapa, gana 2 puntos. Un empate no da puntos.',
    },
  },
  who: {
    ar: {
      goal: 'يحاول لاعب واحد معرفة هويته المخفية من خلال إجابات بقية المجموعة.',
      steps: [
        'يحصل جميع اللاعبين ما عدا اللاعب المختار على الهوية نفسها سراً. اللاعب المختار يرى علامة استفهام بدلاً من الإجابة.',
        'يطرح اللاعب المختار خمسة أسئلة بالضبط، ويجب أن تكون إجابة كل سؤال نعم أو لا.',
        'تجيب المجموعة معاً عن الأسئلة الخمسة، ثم يحاول اللاعب تخمين هويته بعد إجابة السؤال الخامس.',
      ],
      scoring: 'يحصل اللاعب صاحب الهوية المخفية على 3 نقاط إذا خمّن الإجابة الصحيحة، ولا تُمنح نقاط إذا كانت إجابته خاطئة.',
    },
    en: {
      goal: 'One player must discover their hidden identity using the rest of the group’s answers.',
      steps: [
        'Everyone except the selected identity player privately sees the same identity. The selected player sees a question mark instead.',
        'The identity player asks exactly five questions, each answerable with yes or no.',
        'The group answers each question together. The player makes a final guess after the fifth answer.',
      ],
      scoring: 'The identity player earns 3 points for a correct guess. An incorrect guess earns no points.',
    },
    fr: {
      goal: 'Un joueur doit découvrir son identité secrète grâce aux réponses du reste du groupe.',
      steps: [
        'Tous les joueurs sauf celui dont l’identité est cachée voient secrètement la même identité. Le joueur choisi voit un point d’interrogation.',
        'Le joueur pose exactement cinq questions auxquelles on répond par oui ou non.',
        'Le groupe répond ensemble à chaque question. Le joueur fait une dernière proposition après la cinquième réponse.',
      ],
      scoring: 'Le joueur à l’identité cachée gagne 3 points s’il devine correctement. Une mauvaise réponse ne rapporte aucun point.',
    },
    es: {
      goal: 'Un jugador debe descubrir su identidad oculta con ayuda de las respuestas del resto del grupo.',
      steps: [
        'Todos menos el jugador elegido ven en secreto la misma identidad. El jugador elegido ve un signo de interrogación.',
        'El jugador hace exactamente cinco preguntas que se responden con sí o no.',
        'El grupo responde en conjunto a cada pregunta. El jugador hace su intento final después de la quinta respuesta.',
      ],
      scoring: 'El jugador con la identidad oculta gana 3 puntos si acierta. Una respuesta incorrecta no da puntos.',
    },
  },
  word: {
    ar: {
      goal: 'اجمعوا نقاطاً لفريقكم بشرح كلمات سرية بسرعة ومن دون نطق الكلمة نفسها.',
      steps: [
        'يتناوب اللاعبون على الأدوار بالتبادل بين الفريق الأول والثاني بحسب ترتيب الأسماء.',
        'في دورك، اطلع على الكلمة واشرحها لزملائك من دون نطقها. لديكم حتى 45 ثانية، ويمكن للاعب التخطي قبل انتهاء الوقت.',
        'اضغط «صحيح» عندما يخمّن الفريق الكلمة، أو «تخطّي» للانتقال من دون نقطة. ثم ينتقل الدور إلى اللاعب التالي.',
      ],
      scoring: 'كل كلمة صحيحة تمنح لاعب الدور نقطة شخصية ونقطة لفريقه. التخطي أو انتهاء الوقت لا يمنح نقطة.',
    },
    en: {
      goal: 'Score for your team by describing secret words quickly without saying the word itself.',
      steps: [
        'Players alternate between Team A and Team B according to the player order.',
        'On your turn, view the word and describe it to your teammates without saying it. Each turn has up to 45 seconds; the active player may skip before time runs out.',
        'Tap Correct when your team guesses the word, or Skip to move on without a point. Then the next player takes a turn.',
      ],
      scoring: 'Each correct word gives the active player one personal point and their team one point. A skip or timeout gives no point.',
    },
    fr: {
      goal: 'Marquez des points pour votre équipe en décrivant rapidement des mots secrets sans les prononcer.',
      steps: [
        'Les joueurs alternent entre l’équipe A et l’équipe B selon l’ordre des joueurs.',
        'À votre tour, regardez le mot et décrivez-le à votre équipe sans le prononcer. Chaque tour dure jusqu’à 45 secondes ; le joueur actif peut passer avant la fin du temps.',
        'Appuyez sur Correct lorsque votre équipe trouve le mot, ou sur Passer pour continuer sans point. Le joueur suivant prend alors son tour.',
      ],
      scoring: 'Chaque mot trouvé rapporte un point personnel au joueur actif et un point à son équipe. Passer ou manquer de temps ne rapporte aucun point.',
    },
    es: {
      goal: 'Sumad puntos para vuestro equipo describiendo palabras secretas rápidamente sin decirlas.',
      steps: [
        'Los jugadores alternan entre el Equipo A y el Equipo B según el orden de la lista.',
        'En tu turno, mira la palabra y descríbela a tus compañeros sin pronunciarla. Cada turno dura hasta 45 segundos; el jugador activo puede saltar antes de que termine el tiempo.',
        'Pulsa Correcto cuando tu equipo adivine la palabra, o Saltar para seguir sin punto. Después juega la siguiente persona.',
      ],
      scoring: 'Cada palabra acertada da un punto personal al jugador activo y un punto a su equipo. Saltar o quedarse sin tiempo no da puntos.',
    },
  },
  charades: {
    ar: {
      goal: 'اجعلوا المجموعة تخمّن الكلمة من تمثيلك الصامت من دون كلام.',
      steps: [
        'يستلم لاعب واحد الكلمة سراً ويمثلها بالإشارات والحركة فقط، من دون نطق أو إصدار تلميح صوتي.',
        'لدى المجموعة حتى 60 ثانية للتخمين، ويمكن للاعب إنهاء الدور قبل ذلك. ثم يحدد اللاعب هل خُمّنت الكلمة أم لا.',
        'ينتقل الدور إلى اللاعب التالي، وتُحفظ سلسلة الإجابات الصحيحة لكل لاعب طوال جلسة التمثيل الصامت الحالية.',
      ],
      scoring: 'الإجابة الصحيحة تمنح 1 نقطة، وترتفع إلى نقطتين ثم 3 كحد أقصى مع استمرار اللاعب في الإجابات الصحيحة. الإجابة الخاطئة تصفّر سلسلته.',
    },
    en: {
      goal: 'Help the group guess your word using silent acting only.',
      steps: [
        'One player privately receives a word and acts it out using movement and gestures only, with no speech or sound clues.',
        'The group has up to 60 seconds to guess; the player may end the turn earlier. The player then records whether the word was guessed.',
        'The turn moves to the next player. Each player’s correct-answer streak is tracked during the current Charades session.',
      ],
      scoring: 'A correct act earns 1 point, rising to 2 and then a maximum of 3 points for a continuing streak. An incorrect result resets that player’s streak.',
    },
    fr: {
      goal: 'Faites deviner votre mot au groupe uniquement par le mime, sans parler.',
      steps: [
        'Un joueur reçoit secrètement un mot et le mime avec des gestes et des mouvements, sans parole ni indice sonore.',
        'Le groupe dispose de 60 secondes au maximum pour deviner ; le joueur peut terminer le tour plus tôt. Il indique ensuite si le mot a été trouvé.',
        'Le tour passe au joueur suivant. La série de bonnes réponses de chaque joueur est suivie pendant la session de Mimes en cours.',
      ],
      scoring: 'Un mime trouvé rapporte 1 point, puis 2 et jusqu’à 3 points au maximum si la série continue. Une réponse incorrecte remet la série à zéro.',
    },
    es: {
      goal: 'Ayudad al grupo a adivinar la palabra usando solo mímica y sin hablar.',
      steps: [
        'Un jugador recibe una palabra en secreto y la representa solo con gestos y movimientos, sin hablar ni dar pistas sonoras.',
        'El grupo tiene hasta 60 segundos para adivinar; el jugador puede terminar antes. Después indica si se acertó.',
        'El turno pasa al siguiente jugador. La racha de aciertos de cada persona se conserva durante la sesión actual de Mímica.',
      ],
      scoring: 'Un acierto da 1 punto; la racha aumenta la recompensa a 2 y hasta un máximo de 3 puntos. Un fallo reinicia la racha de ese jugador.',
    },
  },
  'most-likely': {
    ar: {
      goal: 'اكتشفوا من الشخص الذي يراه الجميع الأكثر انطباقاً على العبارة.',
      steps: [
        'تظهر عبارة واحدة للجميع، ويمرّر اللاعبون الهاتف ليصوّت كل واحد سراً لشخص واحد، ويمكن التصويت للنفس.',
        'بعد تسجيل كل الأصوات، تُعرض النتيجة. لا يمكن للاعب التصويت أكثر من مرة في الجولة.',
      ],
      scoring: 'إذا كان هناك فائز وحيد، يحصل على عدد الأصوات التي نالها كنقاط. إذا تعادل لاعبان أو أكثر على المركز الأول فلا يحصل أحد على نقاط.',
    },
    en: {
      goal: 'Find out which person the group thinks best matches the prompt.',
      steps: [
        'Everyone sees the same prompt. The phone is passed around so each player secretly votes for one person; voting for yourself is allowed.',
        'Once every vote is recorded, the result is revealed. Each player gets only one vote per round.',
      ],
      scoring: 'A sole winner receives points equal to their vote count. If two or more players tie for first, nobody receives points.',
    },
    fr: {
      goal: 'Découvrez quelle personne correspond le mieux à la phrase selon le groupe.',
      steps: [
        'Tout le monde voit la même phrase. Le téléphone passe de joueur en joueur et chacun vote secrètement pour une personne ; voter pour soi-même est autorisé.',
        'Lorsque tous les votes sont enregistrés, le résultat est révélé. Chaque joueur ne vote qu’une fois par manche.',
      ],
      scoring: 'Un gagnant unique reçoit autant de points que de votes. Si plusieurs personnes sont à égalité en tête, personne ne marque.',
    },
    es: {
      goal: 'Descubrid qué persona cree el grupo que encaja mejor con la frase.',
      steps: [
        'Todos ven la misma frase. Se pasa el teléfono y cada jugador vota en secreto por una persona; está permitido votarse a sí mismo.',
        'Cuando se registran todos los votos, se muestra el resultado. Cada jugador tiene un solo voto por ronda.',
      ],
      scoring: 'Si hay un único ganador, recibe tantos puntos como votos obtuvo. Si varias personas empatan en primer lugar, nadie suma puntos.',
    },
  },
  'word-chain': {
    ar: {
      goal: 'حافظوا على سلسلة كلمات صحيحة؛ كل كلمة جديدة تبدأ بآخر حرف من الكلمة السابقة.',
      steps: [
        'تبدأ الجولة بكلمة يختارها التطبيق. يكتب كل لاعب كلمة واحدة في دوره.',
        'يجب أن تكون كلمة حقيقية واحدة، وتبدأ بالحرف الأخير من الكلمة السابقة، وألا تكون قد استُخدمت في السلسلة. التطبيق يفحص الحرف والتكرار فقط، والمجموعة تتحقق من صحة الكلمة.',
        'إذا ترك اللاعب الإدخال فارغاً يطلب التطبيق منه كتابة كلمة ولا تنتهي السلسلة. أما الكلمة المتعددة أو المكررة أو التي تبدأ بحرف خاطئ فتنهي السلسلة. لا يوجد مؤقت لهذه اللعبة.',
      ],
      scoring: 'يحصل اللاعب على نقطة واحدة عن كل كلمة صحيحة يضيفها إلى السلسلة. الكلمة الابتدائية لا تمنح نقطة.',
    },
    en: {
      goal: 'Keep a valid word chain going: each new word must begin with the final letter of the previous word.',
      steps: [
        'The app provides the starting word. Each player submits one word on their turn.',
        'Each entry must be one real word, begin with the previous word’s last letter, and be new to the chain. The app checks the letter and duplicates; the group confirms that the word is valid.',
        'An empty input is rejected and asks the player to enter a word; a multi-word, repeated, or wrong-letter entry ends the chain. There is no timer.',
      ],
      scoring: 'A player earns one point for each valid word they add. The starting word does not score.',
    },
    fr: {
      goal: 'Faites durer une chaîne de mots valide : chaque nouveau mot doit commencer par la dernière lettre du précédent.',
      steps: [
        'L’application fournit le mot de départ. Chaque joueur propose un mot à son tour.',
        'Chaque proposition doit être un vrai mot unique, commencer par la dernière lettre du mot précédent et ne pas avoir déjà été utilisée. L’application vérifie la lettre et les doublons ; le groupe confirme la validité du mot.',
        'Une saisie vide est refusée et demande au joueur d’entrer un mot ; une entrée composée de plusieurs mots, répétée ou commençant par la mauvaise lettre met fin à la chaîne. Il n’y a pas de chronomètre.',
      ],
      scoring: 'Un joueur gagne un point pour chaque mot valide ajouté. Le mot de départ ne rapporte aucun point.',
    },
    es: {
      goal: 'Mantened una cadena válida: cada palabra nueva debe empezar por la última letra de la palabra anterior.',
      steps: [
        'La aplicación proporciona la palabra inicial. Cada jugador añade una palabra en su turno.',
        'Cada propuesta debe ser una palabra real, empezar por la última letra de la anterior y no haberse usado en la cadena. La aplicación comprueba la letra y los duplicados; el grupo confirma que la palabra es válida.',
        'Una entrada vacía se rechaza y pide escribir una palabra; una entrada con varias palabras, repetida o con una letra inicial incorrecta termina la cadena. No hay temporizador.',
      ],
      scoring: 'Cada jugador gana un punto por cada palabra válida que añade. La palabra inicial no da puntos.',
    },
  },
  draw: {
    ar: {
      goal: 'يوصل الرسام الكلمة إلى المجموعة عن طريق الرسم فقط.',
      steps: [
        'يختار التطبيق رساماً عشوائياً، ولا يختار الرسام نفسه في دورين متتاليين ما دام هناك لاعب آخر. ثم يكشف له كلمة سرية لا تظهر لبقية اللاعبين.',
        'يرسم اللاعب على اللوحة حتى 60 ثانية، ويمكنه إنهاء الرسم قبل انتهاء الوقت، مع استخدام الألوان وأحجام القلم والممحاة والتراجع والإعادة.',
        'بعد انتهاء الرسم، تقرر المجموعة هل تم تخمين الكلمة أم لا.',
      ],
      scoring: 'يحصل الرسام على نقطة واحدة إذا خمّنت المجموعة الكلمة، ولا يحصل على نقاط إذا لم تخمّنها.',
    },
    en: {
      goal: 'The artist communicates the secret word to the group through drawing alone.',
      steps: [
        'The app selects an artist at random and avoids choosing the same artist in consecutive turns when another player is available. It privately reveals a word that the other players do not see.',
        'The artist draws on the canvas for up to 60 seconds and may finish early, using colors, brush sizes, the eraser, undo, and redo.',
        'When drawing ends, the group decides whether the word was guessed.',
      ],
      scoring: 'The artist earns one point if the group guesses the word and no points otherwise.',
    },
    fr: {
      goal: 'Le dessinateur fait deviner le mot secret au groupe uniquement grâce au dessin.',
      steps: [
        'L’application choisit un dessinateur au hasard et évite de choisir la même personne deux fois de suite lorsqu’un autre joueur est disponible. Elle lui révèle en privé un mot que les autres ne voient pas.',
        'Le dessinateur utilise le canevas pendant 60 secondes au maximum et peut terminer plus tôt, avec les couleurs, les tailles de pinceau, la gomme, l’annulation et le rétablissement.',
        'À la fin du dessin, le groupe indique si le mot a été deviné.',
      ],
      scoring: 'Le dessinateur reçoit un point si le groupe trouve le mot, et aucun point dans le cas contraire.',
    },
    es: {
      goal: 'El artista comunica la palabra secreta al grupo únicamente mediante un dibujo.',
      steps: [
        'La aplicación elige un artista al azar y evita repetirlo en turnos consecutivos si hay otra persona disponible. Le muestra en privado una palabra que los demás no ven.',
        'El artista dibuja en el lienzo durante un máximo de 60 segundos y puede terminar antes, usando colores, tamaños de pincel, borrador, deshacer y rehacer.',
        'Al terminar, el grupo decide si ha adivinado la palabra.',
      ],
      scoring: 'El artista recibe un punto si el grupo adivina la palabra y ninguno si no la adivina.',
    },
  },
};
