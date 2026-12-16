import type { Language } from '@/domain/types';
import type { MafiaRole, MafiaRoleCounts } from '@/games/mafia/rules';
type RoleCountKey = keyof MafiaRoleCounts;

export const roleText: Record<Language, Record<MafiaRole, string>> = {
  ar: {
    'mafia-boss': 'شيخ المافيا',
    'silencer-mafia': 'مافيا التسكيت',
    mafia: 'مافيا عادية',
    citizen: 'مواطن',
    doctor: 'مسعف',
    detective: 'محقق',
    sniper: 'قنّاص',
    'good-leader': 'القائد الجيد',
    'good-boy': 'الولد الطيب',
  },
  en: {
    'mafia-boss': 'Mafia Boss',
    'silencer-mafia': 'Silencer Mafia',
    mafia: 'Regular Mafia',
    citizen: 'Citizen',
    doctor: 'Doctor',
    detective: 'Detective',
    sniper: 'Sniper',
    'good-leader': 'Good Leader',
    'good-boy': 'Good Boy',
  },
  fr: {
    'mafia-boss': 'Chef de la Mafia',
    'silencer-mafia': 'Mafieux silencieux',
    mafia: 'Mafieux ordinaire',
    citizen: 'Citoyen',
    doctor: 'Médecin',
    detective: 'Détective',
    sniper: 'Tireur d’élite',
    'good-leader': 'Bon chef',
    'good-boy': 'Gentil garçon',
  },
  es: {
    'mafia-boss': 'Jefe de la Mafia',
    'silencer-mafia': 'Mafia Silenciadora',
    mafia: 'Mafia normal',
    citizen: 'Ciudadano',
    doctor: 'Médico',
    detective: 'Detective',
    sniper: 'Francotirador',
    'good-leader': 'Buen líder',
    'good-boy': 'Buen chico',
  },
};

export const roleInstructions: Record<Language, Record<MafiaRole, string>> = {
  ar: {
    'mafia-boss': 'أنت صاحب قرار القتل الوحيد ما دمت حياً، وتملك انتقاماً أخيراً إذا خرجت من اللعبة: تختار لاعباً حياً ليخرج معك. اختر لاعباً من خارج المافيا كل ليلة.',
    'silencer-mafia': 'بعد اختيار القتل، اختر لاعباً حياً واحداً ليُمنع من الكلام في النهار التالي. يمكنك اختيار أي لاعب حي، بما في ذلك عضو من المافيا أو نفسك. وإذا تولت مافيا التسكيت صلاحية القتل، يبقى اختيار القتل منفصلاً عن اختيار التسكيت.',
    mafia: 'لا تختار القتل ما دام شيخ المافيا حياً. إذا خرج الشيخ من اللعبة، يختار التطبيق عضواً من المافيا العادية بالتناوب ليتولى القتل في تلك الليلة. وإذا خرجت المافيا العادية كلها، تنتقل الصلاحية إلى مافيا التسكيت.',
    citizen: 'راقبوا الأحداث واستخدموا النقاش والتصويت لكشف أفراد المافيا.',
    doctor: 'اختر لاعباً حياً لحمايته من القتل الليلي، ويمكنك حماية نفسك.',
    detective: 'افحص لاعباً حياً آخر لتعرف دوره سراً.',
    sniper: 'يمكنك اختيار لاعب حي واحد لإطلاق طلقة عليه ليلاً أو الامتناع. إذا أصبت مافيا يخرج الهدف وحده؛ وإذا أصبت بريئاً تخرج أنت والهدف.',
    'good-leader': 'يمكنك أثناء نقاش النهار أن تعلن هويتك شفهياً للمجموعة متى أردت. بعد ذلك، اختر «نعم» في شاشة تصويتك الخاصة ليُحسب صوتك بثلاثة. التطبيق لا يعلن هويتك ولا يكشف تصويتك.',
    'good-boy': 'إذا خرجت من اللعبة، اختر لاعباً حياً ليخرج معك، أو اختر ألا تأخذ أحداً.',
  },
  en: {
    'mafia-boss': 'You are the only night killer while alive. If eliminated, you get one final revenge choice to take a living player out with you. Choose one non-Mafia player each night.',
    'silencer-mafia': 'After the night kill is selected, choose one living player who cannot speak during the next day. The target may be any living player, including a Mafia member or yourself. When Silencer Mafia takes over kill duty, its kill choice remains separate from its silence choice.',
    mafia: 'Do not choose a kill while the Boss is alive. Once the Boss is out, the app rotates the kill choice among living regular Mafia members each night. If they are all eliminated, the Silencer Mafia takes over.',
    citizen: 'Watch what happens and use discussion and voting to uncover the Mafia.',
    doctor: 'Choose one living player to protect from the night kill. You may protect yourself.',
    detective: 'Secretly inspect another living player to learn their role.',
    sniper: 'You may choose one living player to shoot at night or skip your shot. If you hit Mafia, only the target is eliminated; if you hit an innocent player, both you and the target are eliminated.',
    'good-leader': 'During daytime discussion, you may announce your identity aloud whenever you choose. Then privately select “Yes” on your own ballot so your vote counts as three. The app does not announce your identity or reveal your vote.',
    'good-boy': 'If you are eliminated, choose one living player to leave with you, or choose nobody.',
  },
  fr: {
    'mafia-boss': 'Tu es le seul à choisir la victime tant que tu es en vie. Si tu es éliminé, tu disposes d’un dernier choix de revanche pour faire sortir une personne vivante avec toi.',
    'silencer-mafia': 'Après le choix du meurtre, choisis une personne vivante qui ne pourra pas parler le lendemain. La cible peut être mafieuse ou être le Mafieux silencieux lui-même. Si la Mafia silencieuse reprend le meurtre, le choix de la victime reste séparé du choix de la personne réduite au silence.',
    mafia: 'Ne choisis aucune victime tant que le Chef de la Mafia est vivant. Après son élimination, l’application fait tourner le choix du meurtre entre les Mafieux ordinaires encore en vie. S’ils sont tous éliminés, le Mafieux silencieux prend le relais.',
    citizen: 'Observez les événements et utilisez la discussion et le vote pour démasquer la Mafia.',
    doctor: 'Choisis une personne vivante à protéger du meurtre nocturne. Tu peux te protéger toi-même.',
    detective: 'Examine secrètement une autre personne vivante pour découvrir son rôle.',
    sniper: 'Tu peux choisir une personne vivante à viser la nuit ou ne pas tirer. Si tu touches un membre de la Mafia, seule cette personne est éliminée ; si tu touches un innocent, vous êtes tous les deux éliminés.',
    'good-leader': 'Pendant la discussion du jour, tu peux annoncer ton identité à voix haute quand tu le souhaites. Ensuite, choisis « Oui » en privé sur ton bulletin pour que ta voix compte triple. L’application n’annonce pas ton identité et ne révèle pas ton vote.',
    'good-boy': 'Si tu es éliminé, choisis une personne vivante qui part avec toi, ou ne choisis personne.',
  },
  es: {
    'mafia-boss': 'Eres quien elige a la víctima mientras sigas vivo. Si te eliminan, tienes una última oportunidad de venganza para sacar contigo a una persona viva.',
    'silencer-mafia': 'Después de elegir el asesinato, elige a una persona viva que no podrá hablar al día siguiente. El objetivo puede ser alguien de la Mafia o el propio Silenciador. Cuando la Mafia Silenciadora asume el asesinato, la elección de la víctima es independiente de la elección de a quién silenciar.',
    mafia: 'No elijas a quién eliminar mientras el Jefe siga vivo. Cuando quede eliminado, la aplicación alterna la elección del asesinato entre los miembros vivos de la Mafia normal. Si todos quedan eliminados, la Mafia Silenciadora toma el relevo.',
    citizen: 'Observad lo ocurrido y usad el debate y la votación para descubrir a la Mafia.',
    doctor: 'Elige a una persona viva para protegerla del asesinato nocturno. Puedes protegerte a ti mismo.',
    detective: 'Investiga en secreto a otra persona viva para conocer su rol.',
    sniper: 'Puedes elegir a una persona viva para disparar por la noche o no disparar. Si aciertas a alguien de la Mafia, solo esa persona queda eliminada; si aciertas a una persona inocente, ambos quedáis eliminados.',
    'good-leader': 'Durante el debate diurno, puedes anunciar tu identidad en voz alta cuando quieras. Después, selecciona «Sí» en privado en tu propia papeleta para que tu voto cuente como tres. La aplicación no anuncia tu identidad ni revela tu voto.',
    'good-boy': 'Si te eliminan, elige a una persona viva para que salga contigo, o no elijas a nadie.',
  },
};

export const modeCopy: Record<Language, {
  title: string;
  passTitle: string;
  passBody: string;
  externalTitle: string;
  externalBody: string;
  countTitle: string;
  bossFixed: string;
  autoCitizens: string;
  roles: Record<RoleCountKey, string>;
  moderatorTitle: string;
  moderatorBody: string;
  roleSetupScript: string;
  alive: string;
  eliminated: string;
  nightScript: string;
  killScript: string;
  silenceScript: string;
  doctorScript: string;
  detectiveScript: string;
  sniperScript: string;
  dayScript: string;
  voteScript: string;
  noElimination: string;
  goodLeaderPrompt: string;
  goodLeaderReveal: string;
  goodLeaderKeepSecret: string;
  bossRevengePrompt: string;
  goodBoyPrompt: string;
  goodBoyNobody: string;
  sniperSkip: string;
  voteResultScript: string;
  moderatorReturnPrompt: string;
  resultScript: string;
  silencerFallback: string;
  killTargetLabel: string;
  silencedLabel: string;
  protectedLabel: string;
  investigationLabel: string;
  voteLogLabel: string;
  invalidRoles: string;
}> = {
  ar: {
    title: 'طريقة إدارة اللعبة',
    passTitle: 'الحكم التلقائي · مرّروا الهاتف',
    passBody: 'التطبيق يمرّر الأدوار والاختيارات السرية لاعباً بعد لاعب.',
    externalTitle: 'حكم خارجي · شاشة الحكم',
    externalBody: 'شخص واحد يدير الجولة ويقرأ التعليمات، ويشاهد الأدوار وأحداث الليل وحالة اللاعبين. تبقى أصوات النهار الفردية سرية ولا تظهر له.',
    countTitle: 'توزيع الأدوار',
    bossFixed: 'شيخ المافيا: 1 (ثابت)',
    autoCitizens: 'المواطنون: يُحسب عددهم تلقائياً من اللاعبين المتبقين.',
    roles: { regularMafia: 'مافيا عادية', silencerMafia: 'مافيا التسكيت', doctors: 'المسعفون', detectives: 'المحققون', snipers: 'القنّاصون', goodLeaders: 'القادة الجيدون', goodBoys: 'الولد الطيب' },
    moderatorTitle: 'لوحة الحكم الخارجي',
    moderatorBody: 'أنت الحكم: اقرأ التعليمات ونظّم أدوار الليل. مرّر الهاتف لكل مصوّت على حدة، ولا تنظر إلى اختياره. لوحة الحكم لا تعرض أهداف التصويت الفردية، بل النتيجة فقط.',
    roleSetupScript: 'قبل بدء اللعب، استخدم قائمة الأدوار الظاهرة أمامك وأخبر كل لاعب بدوره على انفراد من دون أن يسمع الآخرون. أبقِ شاشة الحكم معك، ولا تعرضها على اللاعبين. بعد أن يعرف الجميع أدوارهم، أعلن بدء الليل.',
    alive: 'على قيد اللعب',
    eliminated: 'خرج',
    nightScript: 'أعلن بدء الليل واطلب من الجميع إغماض أعينهم، ثم نفّذ أدوار الليل بالتسلسل الظاهر أمامك.',
    killScript: 'نادِ صاحب صلاحية القتل الحالي فقط: شيخ المافيا إن كان حياً، وإلا المافيا العادية، وإلا مافيا التسكيت. اسأله سراً عن اللاعب الذي اختاره، ولا تكشف الاختيار لبقية اللاعبين.',
    silenceScript: 'نادِ كل لاعب حي يحمل دور مافيا التسكيت بعد اختيار القتل. يختار كل واحد لاعباً حياً واحداً لا يستطيع الكلام في النهار التالي، ويمكن أن يكون الهدف من المافيا أو أن يكون اللاعب نفسه.',
    doctorScript: 'نادِ كل مسعف حيّ على حدة، واطلب منه اختيار لاعب واحد لحمايته هذه الليلة. يمكنه اختيار نفسه، وأي مسعف يحمي هدف القتل ينقذه.',
    detectiveScript: 'نادِ كل محقق حيّ على حدة. يختار كل واحد لاعباً حياً آخر غير نفسه، ثم اعرض له الدور سراً ولا تعلنه للمجموعة.',
    sniperScript: 'نادِ كل قنّاص حيّ على حدة. يمكنه اختيار لاعب حي أو تخطي الطلقة. إصابة المافيا تخرج الهدف وحده؛ وإصابة بريء تخرج القنّاص والهدف.',
    dayScript: 'أعلن انتهاء الليل، اقرأ نتيجة الليل واسم من تم تسكيته، ثم اطلب من الجميع فتح أعينهم وابدأوا النقاش.',
    voteScript: 'مرّر الهاتف لكل مواطن حي والقائد الجيد على حدة ليختار صوته سراً. لا تنظر إلى الهدف الذي اختاره ولا تسجّل اسمه؛ الأصوات الفردية مخفية ولا تظهر إلا النتيجة النهائية. المسكّت يستطيع التصويت بصمت.',
    voteResultScript: 'أعلن نتيجة التصويت النهاري: إذا كان هناك لاعب متصدر وحده، اذكر اسمه ودوره؛ وإذا تعادل أعلى عدد من الأصوات، أعلن أن أحداً لم يخرج.',
    moderatorReturnPrompt: 'انتهى التصويت. أعد الهاتف إلى الحكم الخارجي ليُراجع النتيجة.',
    resultScript: 'انتهت الجولة. أعلن الفريق الفائز، ثم راجع الأدوار وحالة كل لاعب والنقاط النهائية.',
    silencerFallback: 'إذا لم يبقَ شيخ المافيا ولا مافيا عادية، تتولى مافيا التسكيت اختيار القتل، ثم تختار هدفاً منفصلاً للتسكيت.',
    killTargetLabel: 'هدف القتل',
    silencedLabel: 'المسكّتون',
    protectedLabel: 'اختيارات الحماية',
    investigationLabel: 'التحقيقات',
    voteLogLabel: 'أصوات النهار',
    invalidRoles: 'توزيع الأدوار غير صالح لهذا العدد من اللاعبين. خفّضوا بعض الأدوار أو أضيفوا لاعبين.',
    noElimination: 'اختار المواطنون عدم إقصاء أحد هذا النهار.', goodLeaderPrompt: 'إذا أعلنت هويتك شفهياً أثناء النقاش، اختر «نعم» هنا قبل التصويت السري. وإلا اختر «لا».', goodLeaderReveal: 'نعم، أعلنت هويتي شفهياً · صوتي ×3', goodLeaderKeepSecret: 'لا، لم أعلن هويتي · صوتي ×1', bossRevengePrompt: 'لقد خرج شيخ المافيا. اختر لاعباً حياً لينتقم منه قبل انتهاء دوره.', goodBoyPrompt: 'لقد خرج الولد الطيب. اختر لاعباً حياً ليخرج معك، أو لا تأخذ أحداً.', goodBoyNobody: 'لا أحد، سأخرج وحدي', sniperSkip: 'تخطّي إطلاق النار',
  },
  en: {
    title: 'Game moderator',
    passTitle: 'Automatic moderator · Pass the phone',
    passBody: 'The app hands private roles and choices to players one at a time.',
    externalTitle: 'External moderator · Moderator screen',
    externalBody: 'One non-playing person runs the match, reads instructions, and sees roles, night actions, and player status. Individual daytime ballots remain hidden.',
    countTitle: 'Role distribution',
    bossFixed: 'Mafia Boss: 1 (fixed)',
    autoCitizens: 'Citizens: automatically fill all remaining player slots.',
    roles: { regularMafia: 'Regular Mafia', silencerMafia: 'Silencer Mafia', doctors: 'Doctors', detectives: 'Detectives', snipers: 'Snipers', goodLeaders: 'Good Leaders', goodBoys: 'Good Boy' },
    moderatorTitle: 'External moderator console',
    moderatorBody: 'You are the moderator. Read prompts and manage night actions. Hand the phone to each voter separately and look away while they cast a private ballot. This board never lists individual vote targets; it shows only the final outcome.',
    roleSetupScript: 'Before the first night, use the role list on your board to tell each player their role privately. Keep this moderator screen with you and do not show it to the players. Once everyone knows their role, announce the night.',
    alive: 'Alive',
    eliminated: 'Out',
    nightScript: 'Announce night and ask everyone to close their eyes, then follow the night-role order shown on the board.',
    killScript: 'Call only the current killer: the living Boss, otherwise a regular Mafia member, otherwise the Silencer Mafia. Ask for the target privately and do not reveal it to the group.',
    silenceScript: 'After the night kill is selected, call every living Silencer. Each chooses one living player who cannot speak the next day; the target may be a Mafia member or the Silencer themselves.',
    doctorScript: 'Call each living Doctor separately. Each chooses one player to protect tonight. They may protect themselves; any Doctor protecting the kill target saves that player.',
    detectiveScript: 'Call each living Detective separately. Each inspects one other living player, then sees that player’s role privately. Do not announce the result to the group.',
    sniperScript: 'Call each living Sniper separately. They may choose one living target or skip the shot. A Mafia hit removes only the target; an innocent hit removes both the Sniper and the target.',
    dayScript: 'Announce that night is over, read the night result and any silenced player, then ask everyone to open their eyes and begin discussion.',
    voteScript: 'Hand the phone to each living Citizen and the Good Leader one at a time to cast a private ballot. Do not look at or record their selected target; individual ballots stay hidden and only the final outcome is shown. Silenced players may vote silently.',
    voteResultScript: 'Announce the daytime vote result: name and reveal the role of a sole top-voted player, or announce that nobody is eliminated in a tie.',
    moderatorReturnPrompt: 'Voting is complete. Return the phone to the external moderator to review the result.',
    resultScript: 'The match is over. Announce the winning team, then review every role, player status, and final score.',
    silencerFallback: 'If no Boss or regular Mafia member remains, the Silencer Mafia chooses the night kill and then makes a separate silence choice.',
    killTargetLabel: 'Night kill target',
    silencedLabel: 'Silenced players',
    protectedLabel: 'Doctor protection choices',
    investigationLabel: 'Investigations',
    voteLogLabel: 'Day votes',
    invalidRoles: 'This role distribution does not fit the player count. Lower some role counts or add players.',
    noElimination: 'The Citizens chose not to eliminate anyone today.', goodLeaderPrompt: 'If you announced your identity aloud during discussion, select “Yes” here before your secret ballot. Otherwise, select “No”.', goodLeaderReveal: 'Yes, I announced it aloud · My vote ×3', goodLeaderKeepSecret: 'No, I did not announce it · My vote ×1', bossRevengePrompt: 'The Mafia Boss has been eliminated. Choose one living player for the revenge action.', goodBoyPrompt: 'Good Boy has been eliminated. Choose one living player to leave with you, or choose nobody.', goodBoyNobody: 'Nobody — I leave alone', sniperSkip: 'Skip the shot',
  },
  fr: {
    title: 'Mode arbitre',
    passTitle: 'Arbitre automatique · Faites passer le téléphone',
    passBody: 'L’application transmet les rôles et les choix secrets à chaque joueur à tour de rôle.',
    externalTitle: 'Arbitre externe · Console',
    externalBody: 'Une personne extérieure dirige la manche et voit les rôles, les actions nocturnes et l’état des joueurs. Les bulletins individuels du jour restent secrets.',
    countTitle: 'Répartition des rôles',
    bossFixed: 'Chef de la Mafia : 1 (fixe)',
    autoCitizens: 'Citoyens : remplissent automatiquement les places restantes.',
    roles: { regularMafia: 'Mafieux ordinaires', silencerMafia: 'Mafieux silencieux', doctors: 'Médecins', detectives: 'Détectives', snipers: 'Tireurs d’élite', goodLeaders: 'Bons chefs', goodBoys: 'Gentil garçon' },
    moderatorTitle: 'Console de l’arbitre externe',
    moderatorBody: 'Vous êtes l’arbitre : lisez les consignes et gérez les actions nocturnes. Passez le téléphone à chaque votant séparément et détournez le regard pendant son vote secret. Le tableau ne liste jamais les cibles individuelles, seulement le résultat final.',
    roleSetupScript: 'Avant la première nuit, utilisez la liste des rôles affichée sur votre console pour communiquer son rôle à chaque joueur en privé. Gardez cet écran avec vous et ne le montrez pas aux joueurs. Lorsque chacun connaît son rôle, annoncez la nuit.',
    alive: 'En jeu',
    eliminated: 'Éliminé',
    nightScript: 'Annoncez la nuit et demandez à tous de fermer les yeux, puis suivez l’ordre des rôles indiqué sur la console.',
    killScript: 'Appelez uniquement la personne qui choisit actuellement la victime : le Chef vivant, sinon un Mafieux ordinaire, sinon le Mafieux silencieux. Demandez la cible en privé.',
    silenceScript: 'Après le choix du meurtre, appelez chaque Mafieux silencieux vivant. Chacun choisit une personne vivante qui ne pourra pas parler le lendemain ; la cible peut être mafieuse ou être le Mafieux silencieux lui-même.',
    doctorScript: 'Appelez chaque Médecin vivant séparément. Chacun choisit une personne à protéger cette nuit et peut se protéger lui-même. Toute protection visant la victime du meurtre la sauve.',
    detectiveScript: 'Appelez chaque Détective vivant séparément. Chacun examine une autre personne vivante et découvre son rôle en privé. Ne révélez pas le résultat au groupe.',
    sniperScript: 'Appelez chaque Tireur vivant séparément. Il peut choisir une personne vivante ou ne pas tirer. Un membre de la Mafia touché est seul éliminé ; un innocent touché entraîne aussi l’élimination du Tireur.',
    dayScript: 'Annoncez la fin de la nuit, lisez son résultat et le nom de la personne réduite au silence, puis demandez à tous d’ouvrir les yeux.',
    voteScript: 'Passez le téléphone à chaque Citoyen vivant et au Bon chef, un par un, pour qu’ils votent en privé. Ne regardez pas et ne notez pas leur cible : les bulletins individuels restent cachés et seul le résultat final est affiché. Une personne réduite au silence peut voter sans parler.',
    voteResultScript: 'Annoncez le résultat du vote : révélez le nom et le rôle du seul joueur en tête, ou annoncez qu’une égalité n’élimine personne.',
    moderatorReturnPrompt: 'Le vote est terminé. Rendez le téléphone à l’arbitre externe pour qu’il examine le résultat.',
    resultScript: 'La partie est terminée. Annoncez l’équipe gagnante, puis vérifiez tous les rôles, l’état des joueurs et le score final.',
    silencerFallback: 'S’il ne reste ni Chef ni Mafieux ordinaire, le Mafieux silencieux choisit la victime, puis choisit séparément une personne à réduire au silence.',
    killTargetLabel: 'Cible du meurtre',
    silencedLabel: 'Joueurs réduits au silence',
    protectedLabel: 'Protections du Médecin',
    investigationLabel: 'Enquêtes',
    voteLogLabel: 'Votes du jour',
    invalidRoles: 'Cette répartition ne convient pas au nombre de joueurs. Réduisez certains rôles ou ajoutez des joueurs.',
    noElimination: 'Les citoyens ont choisi de n’éliminer personne aujourd’hui.', goodLeaderPrompt: 'Si tu as annoncé ton identité à voix haute pendant la discussion, choisis « Oui » ici avant ton vote secret. Sinon, choisis « Non ».', goodLeaderReveal: 'Oui, je l’ai annoncé à voix haute · Mon vote ×3', goodLeaderKeepSecret: 'Non, je ne l’ai pas annoncé · Mon vote ×1', bossRevengePrompt: 'Le Chef de la Mafia est éliminé. Choisis une personne vivante pour sa revanche.', goodBoyPrompt: 'Le Gentil garçon est éliminé. Choisis une personne vivante qui part avec toi, ou personne.', goodBoyNobody: 'Personne, je pars seul', sniperSkip: 'Ne pas tirer',
  },
  es: {
    title: 'Modo de moderación',
    passTitle: 'Moderador automático · Pasad el teléfono',
    passBody: 'La aplicación entrega los roles y las decisiones privadas a cada jugador por turnos.',
    externalTitle: 'Moderador externo · Panel del árbitro',
    externalBody: 'Una persona externa dirige la partida y ve los roles, las acciones nocturnas y el estado de los jugadores. Los votos individuales del día permanecen ocultos.',
    countTitle: 'Distribución de roles',
    bossFixed: 'Jefe de la Mafia: 1 (fijo)',
    autoCitizens: 'Ciudadanos: ocupan automáticamente los puestos restantes.',
    roles: { regularMafia: 'Mafia normal', silencerMafia: 'Mafia Silenciadora', doctors: 'Médicos', detectives: 'Detectives', snipers: 'Francotiradores', goodLeaders: 'Buenos líderes', goodBoys: 'Buen chico' },
    moderatorTitle: 'Panel del moderador externo',
    moderatorBody: 'Eres el moderador: lee las instrucciones y gestiona las acciones nocturnas. Pasa el teléfono a cada votante por separado y aparta la mirada mientras emite su voto secreto. El panel nunca muestra objetivos individuales, solo el resultado final.',
    roleSetupScript: 'Antes de la primera noche, usa la lista de roles del panel para comunicar en privado a cada jugador cuál es su rol. Mantén esta pantalla contigo y no la muestres al grupo. Cuando todos conozcan su rol, anuncia el comienzo de la noche.',
    alive: 'En juego',
    eliminated: 'Fuera',
    nightScript: 'Anuncia la noche y pide a todos que cierren los ojos; después sigue el orden de roles que muestra el panel.',
    killScript: 'Llama solo a quien elige el asesinato en esta ronda: primero el Jefe si sigue vivo, después la Mafia normal y, por último, la Mafia Silenciadora. Pide el objetivo en privado.',
    silenceScript: 'Después de elegir el asesinato, llama a cada integrante vivo de la Mafia Silenciadora. Cada uno elige a una persona viva que no podrá hablar mañana; puede ser alguien de la Mafia o el propio Silenciador.',
    doctorScript: 'Llama a cada Médico vivo por separado. Cada uno elige a una persona para proteger esta noche y puede protegerse a sí mismo. Si cualquier Médico protege al objetivo del asesinato, esa persona se salva.',
    detectiveScript: 'Llama a cada Detective vivo por separado. Cada uno investiga a otra persona viva y ve su rol en privado. No reveles el resultado al grupo.',
    sniperScript: 'Llama a cada Francotirador vivo por separado. Puede elegir un objetivo vivo o no disparar. Si acierta a alguien de la Mafia, solo cae el objetivo; si acierta a un inocente, también cae el Francotirador.',
    dayScript: 'Anuncia el final de la noche, lee el resultado y quién ha sido silenciado, y pide a todos que abran los ojos.',
    voteScript: 'Pasa el teléfono a cada Ciudadano vivo y al Buen líder, uno por uno, para que voten en privado. No mires ni registres su objetivo: los votos individuales permanecen ocultos y solo se muestra el resultado final. Los jugadores silenciados pueden votar sin hablar.',
    voteResultScript: 'Anuncia el resultado de la votación: revela el nombre y rol de quien tenga más votos en solitario, o explica que un empate no elimina a nadie.',
    moderatorReturnPrompt: 'La votación ha terminado. Devuelve el teléfono al moderador externo para que revise el resultado.',
    resultScript: 'La partida ha terminado. Anuncia el equipo ganador y revisa todos los roles, el estado de los jugadores y la puntuación final.',
    silencerFallback: 'Si ya no quedan Jefe ni miembros de la Mafia normal, la Mafia Silenciadora elige a quién eliminar y después elige por separado a quién silenciar.',
    killTargetLabel: 'Objetivo del asesinato',
    silencedLabel: 'Jugadores silenciados',
    protectedLabel: 'Protecciones del Médico',
    investigationLabel: 'Investigaciones',
    voteLogLabel: 'Votos del día',
    invalidRoles: 'Esta distribución no encaja con el número de jugadores. Reduce algunos roles o añade jugadores.',
    noElimination: 'Los ciudadanos han decidido no eliminar a nadie hoy.', goodLeaderPrompt: 'Si anunciaste tu identidad en voz alta durante el debate, selecciona «Sí» aquí antes de votar en secreto. Si no, selecciona «No».', goodLeaderReveal: 'Sí, lo anuncié en voz alta · Mi voto ×3', goodLeaderKeepSecret: 'No, no lo anuncié · Mi voto ×1', bossRevengePrompt: 'El Jefe de la Mafia ha sido eliminado. Elige a una persona viva para la venganza.', goodBoyPrompt: 'El Buen Chico ha sido eliminado. Elige a una persona viva que salga contigo, o a nadie.', goodBoyNobody: 'Nadie, salgo solo', sniperSkip: 'No disparar',
  },
};

export const mafiaSessionCopy: Record<Language, {
  silencedTodayPrefix:string; noKillTonight:string; silencedPrefix:string; moderatorSetupReview:string; moderatorOnly:string;
  mafiaEyebrow:string; onlyMafiaMember:string; mafiaTeam:(names:string)=>string; dayDiscussionPrompt:string;
  silencedVoteHandoff:string; silencedVoteHint:string; mafiaWon:string; townWon:string;
  decreaseRole:(role:string)=>string; increaseRole:(role:string)=>string;
}> = {
  ar:{silencedTodayPrefix:'ممنوعون من الكلام اليوم: ',noKillTonight:'لم يُقتل أحد هذه الليلة.',silencedPrefix:'تم تسكيت: ',moderatorSetupReview:'راجع قائمة اللاعبين وأدوارهم في لوحة الحكم، ثم ابدأ الليل بعد إبلاغ كل لاعب بدوره على انفراد.',moderatorOnly:'هذه الشاشة خاصة بالحكم فقط.',mafiaEyebrow:'مافيا · استراتيجية',onlyMafiaMember:'أنت عضو المافيا الوحيد.',mafiaTeam:(names)=>'فريق المافيا: '+names,dayDiscussionPrompt:'ناقشوا ما حدث، ثم مرّروا الهاتف للتصويت.',silencedVoteHandoff:'يمكنك التصويت، لكن لا تتكلم في هذا النهار.',silencedVoteHint:'صوّت من دون كلام.',mafiaWon:'سيطرت المافيا على المدينة.',townWon:'كشف المواطنون جميع أفراد المافيا.',decreaseRole:(role)=>'تقليل '+role,increaseRole:(role)=>'زيادة '+role},
  en:{silencedTodayPrefix:'Silenced today: ',noKillTonight:'No one was killed tonight.',silencedPrefix:'Silenced: ',moderatorSetupReview:'Review the player roster and roles on your console, then begin the night after telling each player their role privately.',moderatorOnly:'This screen is for the moderator only.',mafiaEyebrow:'MAFIA · STRATEGY',onlyMafiaMember:'You are the only Mafia member.',mafiaTeam:(names)=>'Your Mafia team: '+names,dayDiscussionPrompt:'Discuss what happened, then proceed to the vote.',silencedVoteHandoff:'You may vote, but do not speak during this day.',silencedVoteHint:'Cast your vote without speaking.',mafiaWon:'The Mafia has taken control.',townWon:'The Town uncovered every Mafia member.',decreaseRole:(role)=>'Decrease '+role,increaseRole:(role)=>'Increase '+role},
  fr:{silencedTodayPrefix:'Ne peuvent pas parler aujourd’hui : ',noKillTonight:'Personne n’a été éliminé cette nuit.',silencedPrefix:'Réduits au silence : ',moderatorSetupReview:'Vérifiez les joueurs et les rôles sur la console, puis commencez la nuit après avoir communiqué chaque rôle en privé.',moderatorOnly:'Cet écran est réservé à l’arbitre.',mafiaEyebrow:'MAFIA · STRATÉGIE',onlyMafiaMember:'Tu es le seul membre de la Mafia.',mafiaTeam:(names)=>'Ton équipe Mafia : '+names,dayDiscussionPrompt:'Discutez de la nuit, puis passez au vote.',silencedVoteHandoff:'Tu peux voter, mais ne parle pas aujourd’hui.',silencedVoteHint:'Vote sans parler.',mafiaWon:'La Mafia a pris le contrôle.',townWon:'La ville a découvert tous les membres de la Mafia.',decreaseRole:(role)=>'Diminuer '+role,increaseRole:(role)=>'Augmenter '+role},
  es:{silencedTodayPrefix:'No pueden hablar hoy: ',noKillTonight:'Nadie fue eliminado esta noche.',silencedPrefix:'Silenciados: ',moderatorSetupReview:'Revisa los jugadores y sus roles en el panel y empieza la noche después de comunicar cada rol en privado.',moderatorOnly:'Esta pantalla es solo para el moderador.',mafiaEyebrow:'MAFIA · ESTRATEGIA',onlyMafiaMember:'Eres el único miembro de la Mafia.',mafiaTeam:(names)=>'Tu equipo de Mafia: '+names,dayDiscussionPrompt:'Comentad lo ocurrido y continuad con la votación.',silencedVoteHandoff:'Puedes votar, pero no hables durante el día.',silencedVoteHint:'Vota sin hablar.',mafiaWon:'La Mafia ha tomado el control.',townWon:'La ciudad ha descubierto a todos los miembros de la Mafia.',decreaseRole:(role)=>'Reducir '+role,increaseRole:(role)=>'Aumentar '+role}
};
