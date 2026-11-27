import type { GameId, Language } from '@/domain/types';

export interface GameRuleText {
  readonly goal: string;
  readonly steps: readonly string[];
  readonly scoring: string;
}

export const GAME_RULEBOOK: Readonly<Record<GameId, Readonly<Record<Language, GameRuleText>>>> = {
  mafia: {
    ar: {
      goal: 'يفوز أهل المدينة عندما يخرج جميع أفراد المافيا. وتفوز المافيا عندما يصبح عدد أفرادها الأحياء مساوياً لبقية الأحياء أو أكبر.',
      steps: [
        'تُوزّع الأدوار سراً: مافيا واحدة من 4 إلى 6 لاعبين، واثنتان من 7 إلى 10، وثلاث من 11 إلى 18؛ ويوجد مسعف ومحقق واحد. تظهر لأفراد المافيا أسماء زملائهم على بطاقاتهم الخاصة.',
        'في الليل يصوّت كل فرد مافيا حيّ سراً لاختيار لاعب غير مافيا. الهدف صاحب أكثر الأصوات يُختار؛ وإذا تعادل التصويت فلا يُستهدف أحد.',
        'إذا اختارت المافيا هدفاً، يحاول المسعف حماية لاعب حي واحد ويمكنه حماية نفسه أيضاً. ويختار المحقق لاعباً حياً آخر غير نفسه ليفحص دوره سراً، حتى لو لم تتفق المافيا على هدف. إذا أُقصي لاعب في الليل، يظهر اسمه ودوره في تقرير النهار.',
        'في النهار يناقش اللاعبون ما حدث، ثم يصوّت كل لاعب حي لشخص آخر. يخرج صاحب أعلى عدد أصوات إذا كان متصدراً وحده؛ والتعادل لا يُخرج أحداً.',
        'تتكرر دورة الليل والنهار حتى يتحقق شرط فوز أحد الفريقين.',
      ],
      scoring: 'يحصل كل لاعب حي من الفريق الفائز على 3 نقاط. اللاعبون الذين خرجوا لا يحصلون على نقاط الفوز.',
    },
    en: {
      goal: 'The Town wins when every Mafia member is eliminated. The Mafia wins when its living members equal or outnumber all other living players.',
      steps: [
        'Roles are private: 1 Mafia for 4–6 players, 2 for 7–10, and 3 for 11–18, plus one Doctor and one Detective. Mafia members see their teammates’ names on their private role cards.',
        'At night, every living Mafia member privately votes for a non-Mafia target. The most-voted target is selected; a tie means no target is chosen.',
        'If the Mafia selects a target, the Doctor chooses one living player to protect and may protect themselves. The Detective privately checks one other living player and sees their role, even if the Mafia vote is tied.',
        'During the day, living players discuss and then each votes for someone else. A sole highest-voted player is eliminated and their role is revealed; a tie eliminates nobody.',
        'Night and day repeat until one team meets its win condition.',
      ],
      scoring: 'Each surviving member of the winning team earns 3 points. Eliminated players do not receive the win bonus.',
    },
    fr: {
      goal: 'La Ville gagne lorsque tous les membres de la Mafia sont éliminés. La Mafia gagne lorsque ses membres encore en vie sont aussi nombreux ou plus nombreux que les autres joueurs vivants.',
      steps: [
        'Les rôles sont secrets : 1 Mafieux pour 4 à 6 joueurs, 2 pour 7 à 10 et 3 pour 11 à 18, avec un Médecin et un Détective. Les membres de la Mafia voient les noms de leurs coéquipiers sur leurs cartes privées.',
        'La nuit, chaque Mafieux vivant vote secrètement pour une cible qui ne fait pas partie de la Mafia. La cible ayant le plus de voix est retenue ; en cas d’égalité, aucune cible n’est choisie.',
        'Si la Mafia choisit une cible, le Médecin protège un joueur vivant et peut se protéger lui-même. Le Détective examine secrètement un autre joueur vivant et découvre son rôle, même si le vote de la Mafia est à égalité.',
        'Le jour, les joueurs vivants discutent puis votent chacun pour une autre personne. Seul le joueur ayant le plus de voix est éliminé et son rôle est révélé ; en cas d’égalité, personne ne sort.',
        'La nuit et le jour se répètent jusqu’à ce qu’une équipe remplisse sa condition de victoire.',
      ],
      scoring: 'Chaque survivant de l’équipe gagnante reçoit 3 points. Les joueurs éliminés ne reçoivent pas ce bonus.',
    },
    es: {
      goal: 'La Ciudad gana cuando elimina a todos los miembros de la Mafia. La Mafia gana cuando sus miembros vivos igualan o superan al resto de jugadores vivos.',
      steps: [
        'Los roles son secretos: 1 mafioso para 4–6 jugadores, 2 para 7–10 y 3 para 11–18, además de un Médico y un Detective. Los miembros de la Mafia ven los nombres de sus compañeros en sus tarjetas privadas.',
        'Por la noche, cada mafioso vivo vota en secreto por un objetivo que no sea de la Mafia. Se elige al más votado; si hay empate, no se elige objetivo.',
        'Si la Mafia elige un objetivo, el Médico protege a un jugador vivo y puede protegerse a sí mismo. El Detective investiga en secreto a otro jugador vivo y descubre su rol, incluso si el voto de la Mafia termina en empate.',
        'Durante el día, los jugadores vivos debaten y luego cada uno vota por otra persona. Se elimina al único jugador con más votos y se revela su rol; en caso de empate, nadie sale.',
        'La noche y el día se repiten hasta que un equipo cumpla su condición de victoria.',
      ],
      scoring: 'Cada integrante superviviente del equipo ganador recibe 3 puntos. Los eliminados no reciben esta bonificación.',
    },
  },
  outside: {
    ar: {
      goal: 'اكتشفوا اللاعب الوحيد الذي لم تصله الكلمة، بينما يحاول هو فهم الموضوع من تلميحات المجموعة.',
      steps: [
        'اختاروا تصنيفاً من التصنيفات العشرة. يحصل جميع اللاعبين ما عدا الدخيل على الكلمة نفسها سراً؛ أما الدخيل فلا يرى الكلمة.',
        'مرّروا الهاتف حسب ترتيب اللاعبين. بعد كشف البطاقات، يتبادل الجميع التلميحات والأسئلة من دون قول الكلمة صراحةً أو كشفها مباشرةً.',
        'يصوّت كل لاعب مرة واحدة لشخص آخر، ولا يجوز التصويت للنفس. إذا تعادل أعلى عدد من الأصوات فلا يُكشف الدخيل.',
        'إذا كان للدخيل أعلى عدد أصوات وحده، يُكشف ويُمنح فرصة أخيرة لتخمين الكلمة. وإذا لم يتصدر وحده، ينجو.',
      ],
      scoring: 'عند كشف الدخيل: نقطتان لكل لاعب صوّت له، و3 نقاط إضافية للدخيل إذا خمّن الكلمة. إذا نجا الدخيل يحصل على نقطتين. التعادل بلا نقاط.',
    },
    en: {
      goal: 'Find the one player who never received the secret word while that player tries to infer the topic from the group’s clues.',
      steps: [
        'Choose one of the ten categories. Everyone except the outsider privately receives the same word; the outsider does not see it.',
        'Pass the phone in player order. Once cards are revealed, exchange clues and questions without saying or directly exposing the word.',
        'Each player casts one vote for someone else; self-voting is not allowed. If the highest vote count is tied, the outsider is not caught.',
        'If the outsider is the sole top-voted player, they are revealed and get one final chance to guess the word. Otherwise, they escape.',
      ],
      scoring: 'When caught, each correct voter earns 2 points, and the outsider earns 3 more by guessing the word. An outsider who escapes earns 2 points. A tie earns no points.',
    },
    fr: {
      goal: 'Trouvez la seule personne qui n’a pas reçu le mot secret, tandis qu’elle tente de comprendre le sujet grâce aux indices du groupe.',
      steps: [
        'Choisissez l’une des dix catégories. Tous les joueurs sauf l’intrus reçoivent secrètement le même mot ; l’intrus ne le voit pas.',
        'Faites passer le téléphone dans l’ordre des joueurs. Après la révélation des cartes, échangez des indices et des questions sans dire ni dévoiler directement le mot.',
        'Chaque joueur vote une fois pour une autre personne ; il est interdit de voter pour soi-même. Si le meilleur score est à égalité, l’intrus n’est pas trouvé.',
        'Si l’intrus est seul en tête, son rôle est révélé et il a une dernière chance de deviner le mot. Sinon, il s’échappe.',
      ],
      scoring: 'Lorsque l’intrus est trouvé, chaque bon votant gagne 2 points et l’intrus en gagne 3 de plus s’il devine le mot. S’il s’échappe, il gagne 2 points. Une égalité ne rapporte aucun point.',
    },
    es: {
      goal: 'Descubrid a la única persona que no recibió la palabra secreta, mientras intenta deducir el tema a partir de las pistas del grupo.',
      steps: [
        'Elegid una de las diez categorías. Todos menos el infiltrado reciben en secreto la misma palabra; el infiltrado no la ve.',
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
