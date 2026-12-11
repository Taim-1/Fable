import { useMemo, useRef, useState } from 'react';
import type { GameDefinition, Language, Player } from '@/domain/types';
import type { PlayerTournamentScore } from '@/core/tournament';
import {
  assignMafiaRoles,
  defaultMafiaRoleCounts,
  determineMafiaWinner,
  getLivingRoleIds,
  getNightKillerId,
  getAvailableSniperIds,
  getMafiaEliminationAbility,
  resolveBossRevengeTarget,
  resolveGoodBoyChoice,
  getTownVoteWeight,
  NO_ELIMINATION_TARGET,
  isMafiaRole,
  resolveMafiaActionTarget,
  resolveSilencerTarget,
  resolveNight,
  resolveSniperShot,
  resolveTownVote,
  validateMafiaRoleCounts,
  type MafiaRole,
  type MafiaRoleCounts,
  type MafiaEliminationAbility,
} from '@/games/mafia/rules';
import { messages } from '@/i18n/messages';
import { GameArt } from '@/app/components/GameArt';
import { GameRulesPanel } from '@/app/components/GameRulesPanel';
import { RoundCompletionActions } from '@/app/session/RoundCompletionActions';

type Phase =
  | 'intro' | 'role-handoff' | 'role-card' | 'moderator-setup' | 'night-intro'
  | 'mafia-handoff' | 'mafia-action'
  | 'silencer-handoff' | 'silencer-action'
  | 'doctor-handoff' | 'doctor-action'
  | 'detective-handoff' | 'detective-action' | 'detective-result'
  | 'sniper-handoff' | 'sniper-action' | 'leader-handoff' | 'leader-reveal'
  | 'boss-revenge-handoff' | 'boss-revenge-action' | 'good-boy-handoff' | 'good-boy-action'
  | 'day-report' | 'day-discussion' | 'vote-handoff' | 'vote' | 'vote-result' | 'result';
type ModeratorMode = 'pass' | 'external';
type RoleCountKey = keyof MafiaRoleCounts;

interface Props {
  readonly game: GameDefinition;
  readonly players: readonly Player[];
  readonly language: Language;
  readonly onExit: () => void;
  readonly onAward: (playerName: string, points: number, gameId: GameDefinition['id']) => void;
  readonly tournament: readonly PlayerTournamentScore[];
  readonly onResetTournament: () => boolean;
}

const roleText: Record<Language, Record<MafiaRole, string>> = {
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

const roleInstructions: Record<Language, Record<MafiaRole, string>> = {
  ar: {
    'mafia-boss': 'أنت صاحب قرار القتل الوحيد ما دمت حياً، وتملك انتقاماً أخيراً إذا خرجت من اللعبة: تختار لاعباً حياً ليخرج معك. اختر لاعباً من خارج المافيا كل ليلة.',
    'silencer-mafia': 'بعد اختيار القتل، اختر لاعباً حياً واحداً ليُمنع من الكلام في النهار التالي. يمكنك اختيار أي لاعب حي، بما في ذلك عضو من المافيا أو نفسك. وإذا تولت مافيا التسكيت صلاحية القتل، يبقى اختيار القتل منفصلاً عن اختيار التسكيت.',
    mafia: 'لا تختار القتل ما دام شيخ المافيا حياً. إذا خرج الشيخ من اللعبة، يختار التطبيق عضواً من المافيا العادية بالتناوب ليتولى القتل في تلك الليلة. وإذا خرجت المافيا العادية كلها، تنتقل الصلاحية إلى مافيا التسكيت.',
    citizen: 'راقبوا الأحداث واستخدموا النقاش والتصويت لكشف أفراد المافيا.',
    doctor: 'اختر لاعباً حياً لحمايته من القتل الليلي، ويمكنك حماية نفسك.',
    detective: 'افحص لاعباً حياً آخر لتعرف دوره سراً.',
    sniper: 'يمكنك اختيار لاعب حي واحد لإطلاق طلقة عليه ليلاً أو الامتناع. إذا أصبت مافيا يخرج الهدف وحده؛ وإذا أصبت بريئاً تخرج أنت والهدف.',
    'good-leader': 'إذا حصلت على أصوات في تصويت النهار، يمكنك كشف هويتك. عند كشفها يصبح صوتك بثلاثة أصوات.',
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
    'good-leader': 'If you receive votes during the daytime ballot, you may reveal your identity. Once revealed, your vote counts as three votes.',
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
    'good-leader': 'Si tu reçois des voix pendant le vote du jour, tu peux révéler ton identité. Une fois révélée, ta voix compte triple.',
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
    'good-leader': 'Si recibes votos durante la votación diurna, puedes revelar tu identidad. Al revelarla, tu voto cuenta como tres.',
    'good-boy': 'Si te eliminan, elige a una persona viva para que salga contigo, o no elijas a nadie.',
  },
};

const modeCopy: Record<Language, {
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
    externalBody: 'شخص واحد يدير الجولة ويقرأ التعليمات، ويظهر له توزيع الأدوار وحالة الجميع وكل أحداث الليل والنهار.',
    countTitle: 'توزيع الأدوار',
    bossFixed: 'شيخ المافيا: 1 (ثابت)',
    autoCitizens: 'المواطنون: يُحسب عددهم تلقائياً من اللاعبين المتبقين.',
    roles: { regularMafia: 'مافيا عادية', silencerMafia: 'مافيا التسكيت', doctors: 'المسعفون', detectives: 'المحققون', snipers: 'القنّاصون', goodLeaders: 'القادة الجيدون', goodBoys: 'الولد الطيب' },
    moderatorTitle: 'لوحة الحكم الخارجي',
    moderatorBody: 'أنت الحكم: اقرأ التعليمات بصوت واضح، اطلب من اللاعبين إغماض أعينهم ليلاً، وسجّل اختيارات الأدوار وأصوات النهار. هذه اللوحة تعرض كل الأدوار والحالة الحالية.',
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
    voteScript: 'مرّ على المواطنين الأحياء والقائد الجيد فقط، وسجّل صوتاً واحداً لكل منهم. يستطيع اللاعب المسكّت التصويت بصمت ولا يتكلم.',
    voteResultScript: 'أعلن نتيجة التصويت النهاري: إذا كان هناك لاعب متصدر وحده، اذكر اسمه ودوره؛ وإذا تعادل أعلى عدد من الأصوات، أعلن أن أحداً لم يخرج.',
    resultScript: 'انتهت الجولة. أعلن الفريق الفائز، ثم راجع الأدوار وحالة كل لاعب والنقاط النهائية.',
    silencerFallback: 'إذا لم يبقَ شيخ المافيا ولا مافيا عادية، تتولى مافيا التسكيت اختيار القتل، ثم تختار هدفاً منفصلاً للتسكيت.',
    killTargetLabel: 'هدف القتل',
    silencedLabel: 'المسكّتون',
    protectedLabel: 'اختيارات الحماية',
    investigationLabel: 'التحقيقات',
    voteLogLabel: 'أصوات النهار',
    invalidRoles: 'توزيع الأدوار غير صالح لهذا العدد من اللاعبين. خفّضوا بعض الأدوار أو أضيفوا لاعبين.',
    noElimination: 'اختار المواطنون عدم إقصاء أحد هذا النهار.', goodLeaderPrompt: 'لقد حصلت على أصوات. هل تريد كشف هويتك؟', goodLeaderReveal: 'اكشف هويتك واجعل صوتك بثلاثة أصوات', goodLeaderKeepSecret: 'أبقِ هويتك سرية', bossRevengePrompt: 'لقد خرج شيخ المافيا. اختر لاعباً حياً لينتقم منه قبل انتهاء دوره.', goodBoyPrompt: 'لقد خرج الولد الطيب. اختر لاعباً حياً ليخرج معك، أو لا تأخذ أحداً.', goodBoyNobody: 'لا أحد، سأخرج وحدي', sniperSkip: 'تخطّي إطلاق النار',
  },
  en: {
    title: 'Game moderator',
    passTitle: 'Automatic moderator · Pass the phone',
    passBody: 'The app hands private roles and choices to players one at a time.',
    externalTitle: 'External moderator · Moderator screen',
    externalBody: 'One non-playing person runs the match, reads each instruction, and sees every role, player status, and night/day action.',
    countTitle: 'Role distribution',
    bossFixed: 'Mafia Boss: 1 (fixed)',
    autoCitizens: 'Citizens: automatically fill all remaining player slots.',
    roles: { regularMafia: 'Regular Mafia', silencerMafia: 'Silencer Mafia', doctors: 'Doctors', detectives: 'Detectives', snipers: 'Snipers', goodLeaders: 'Good Leaders', goodBoys: 'Good Boy' },
    moderatorTitle: 'External moderator console',
    moderatorBody: 'You are the moderator. Read prompts aloud, ask everyone to close their eyes at night, and record role actions and daytime votes. This board shows every role and the current game state.',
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
    voteScript: 'Collect one vote from each living Citizen and the Good Leader only. A silenced voter may vote silently but must not speak.',
    voteResultScript: 'Announce the daytime vote result: name and reveal the role of a sole top-voted player, or announce that nobody is eliminated in a tie.',
    resultScript: 'The match is over. Announce the winning team, then review every role, player status, and final score.',
    silencerFallback: 'If no Boss or regular Mafia member remains, the Silencer Mafia chooses the night kill and then makes a separate silence choice.',
    killTargetLabel: 'Night kill target',
    silencedLabel: 'Silenced players',
    protectedLabel: 'Doctor protection choices',
    investigationLabel: 'Investigations',
    voteLogLabel: 'Day votes',
    invalidRoles: 'This role distribution does not fit the player count. Lower some role counts or add players.',
    noElimination: 'The Citizens chose not to eliminate anyone today.', goodLeaderPrompt: 'You received votes. Would you like to reveal your identity?', goodLeaderReveal: 'Reveal your identity; your vote counts as three', goodLeaderKeepSecret: 'Keep your identity secret', bossRevengePrompt: 'The Mafia Boss has been eliminated. Choose one living player for the revenge action.', goodBoyPrompt: 'Good Boy has been eliminated. Choose one living player to leave with you, or choose nobody.', goodBoyNobody: 'Nobody — I leave alone', sniperSkip: 'Skip the shot',
  },
  fr: {
    title: 'Mode arbitre',
    passTitle: 'Arbitre automatique · Faites passer le téléphone',
    passBody: 'L’application transmet les rôles et les choix secrets à chaque joueur à tour de rôle.',
    externalTitle: 'Arbitre externe · Console',
    externalBody: 'Une personne extérieure à la partie dirige la manche, lit les consignes et voit tous les rôles, états et actions.',
    countTitle: 'Répartition des rôles',
    bossFixed: 'Chef de la Mafia : 1 (fixe)',
    autoCitizens: 'Citoyens : remplissent automatiquement les places restantes.',
    roles: { regularMafia: 'Mafieux ordinaires', silencerMafia: 'Mafieux silencieux', doctors: 'Médecins', detectives: 'Détectives', snipers: 'Tireurs d’élite', goodLeaders: 'Bons chefs', goodBoys: 'Gentil garçon' },
    moderatorTitle: 'Console de l’arbitre externe',
    moderatorBody: 'Vous êtes l’arbitre. Lisez les consignes à voix haute, demandez à chacun de fermer les yeux la nuit et enregistrez les actions et les votes. Ce tableau affiche tous les rôles et l’état de la partie.',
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
    voteScript: 'Recueillez un vote de chaque Citoyen vivant et du Bon chef uniquement. Une personne réduite au silence peut voter sans parler.',
    voteResultScript: 'Annoncez le résultat du vote : révélez le nom et le rôle du seul joueur en tête, ou annoncez qu’une égalité n’élimine personne.',
    resultScript: 'La partie est terminée. Annoncez l’équipe gagnante, puis vérifiez tous les rôles, l’état des joueurs et le score final.',
    silencerFallback: 'S’il ne reste ni Chef ni Mafieux ordinaire, le Mafieux silencieux choisit la victime, puis choisit séparément une personne à réduire au silence.',
    killTargetLabel: 'Cible du meurtre',
    silencedLabel: 'Joueurs réduits au silence',
    protectedLabel: 'Protections du Médecin',
    investigationLabel: 'Enquêtes',
    voteLogLabel: 'Votes du jour',
    invalidRoles: 'Cette répartition ne convient pas au nombre de joueurs. Réduisez certains rôles ou ajoutez des joueurs.',
    noElimination: 'Les citoyens ont choisi de n’éliminer personne aujourd’hui.', goodLeaderPrompt: 'Tu as reçu des voix. Veux-tu révéler ton identité ?', goodLeaderReveal: 'Révéler ton identité ; ton vote comptera triple', goodLeaderKeepSecret: 'Garder ton identité secrète', bossRevengePrompt: 'Le Chef de la Mafia est éliminé. Choisis une personne vivante pour sa revanche.', goodBoyPrompt: 'Le Gentil garçon est éliminé. Choisis une personne vivante qui part avec toi, ou personne.', goodBoyNobody: 'Personne, je pars seul', sniperSkip: 'Ne pas tirer',
  },
  es: {
    title: 'Modo de moderación',
    passTitle: 'Moderador automático · Pasad el teléfono',
    passBody: 'La aplicación entrega los roles y las decisiones privadas a cada jugador por turnos.',
    externalTitle: 'Moderador externo · Panel del árbitro',
    externalBody: 'Una persona que no juega dirige la partida, lee las instrucciones y ve todos los roles, estados y acciones.',
    countTitle: 'Distribución de roles',
    bossFixed: 'Jefe de la Mafia: 1 (fijo)',
    autoCitizens: 'Ciudadanos: ocupan automáticamente los puestos restantes.',
    roles: { regularMafia: 'Mafia normal', silencerMafia: 'Mafia Silenciadora', doctors: 'Médicos', detectives: 'Detectives', snipers: 'Francotiradores', goodLeaders: 'Buenos líderes', goodBoys: 'Buen chico' },
    moderatorTitle: 'Panel del moderador externo',
    moderatorBody: 'Eres el moderador. Lee las instrucciones en voz alta, pide a todos que cierren los ojos por la noche y registra las acciones y los votos. Este panel muestra todos los roles y el estado actual.',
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
    voteScript: 'Recoge un voto de cada Ciudadano vivo y del Buen líder únicamente. Quien esté silenciado puede votar sin hablar.',
    voteResultScript: 'Anuncia el resultado de la votación: revela el nombre y rol de quien tenga más votos en solitario, o explica que un empate no elimina a nadie.',
    resultScript: 'La partida ha terminado. Anuncia el equipo ganador y revisa todos los roles, el estado de los jugadores y la puntuación final.',
    silencerFallback: 'Si ya no quedan Jefe ni miembros de la Mafia normal, la Mafia Silenciadora elige a quién eliminar y después elige por separado a quién silenciar.',
    killTargetLabel: 'Objetivo del asesinato',
    silencedLabel: 'Jugadores silenciados',
    protectedLabel: 'Protecciones del Médico',
    investigationLabel: 'Investigaciones',
    voteLogLabel: 'Votos del día',
    invalidRoles: 'Esta distribución no encaja con el número de jugadores. Reduce algunos roles o añade jugadores.',
    noElimination: 'Los ciudadanos han decidido no eliminar a nadie hoy.', goodLeaderPrompt: 'Has recibido votos. ¿Quieres revelar tu identidad?', goodLeaderReveal: 'Revelar tu identidad; tu voto contará como tres', goodLeaderKeepSecret: 'Mantener tu identidad en secreto', bossRevengePrompt: 'El Jefe de la Mafia ha sido eliminado. Elige a una persona viva para la venganza.', goodBoyPrompt: 'El Buen Chico ha sido eliminado. Elige a una persona viva que salga contigo, o a nadie.', goodBoyNobody: 'Nadie, salgo solo', sniperSkip: 'No disparar',
  },
};

function moderatorPrompt(language: Language, phase: Phase, fallback: string): string {
  const copy = modeCopy[language];
  if (phase === 'moderator-setup') return copy.roleSetupScript;
  if (phase === 'night-intro') return copy.nightScript;
  if (phase === 'mafia-handoff' || phase === 'mafia-action') return copy.killScript;
  if (phase === 'silencer-handoff' || phase === 'silencer-action') return copy.silenceScript;
  if (phase === 'doctor-handoff' || phase === 'doctor-action') return copy.doctorScript;
  if (phase === 'detective-handoff' || phase === 'detective-action' || phase === 'detective-result') return copy.detectiveScript;
  if (phase === 'sniper-handoff' || phase === 'sniper-action') return copy.sniperScript;
  if (phase === 'day-report' || phase === 'day-discussion') return copy.dayScript;
  if (phase === 'vote-handoff' || phase === 'vote') return copy.voteScript;
  if (phase === 'vote-result') return copy.voteResultScript;
  if (phase === 'boss-revenge-handoff' || phase === 'boss-revenge-action') return copy.bossRevengePrompt;
  if (phase === 'good-boy-handoff' || phase === 'good-boy-action') return copy.goodBoyPrompt;
  if (phase === 'leader-handoff' || phase === 'leader-reveal') return copy.goodLeaderPrompt;
  if (phase === 'result') return copy.resultScript;
  return fallback;
}

export function MafiaSession({ game, players, language, onExit, onAward, tournament, onResetTournament }: Props): JSX.Element {
  const copy = messages[language];
  const setupCopy = modeCopy[language];
  const [matchNumber, setMatchNumber] = useState(0);
  const [roleCounts, setRoleCounts] = useState<MafiaRoleCounts>(() => defaultMafiaRoleCounts(players.length));
  const [moderatorMode, setModeratorMode] = useState<ModeratorMode>('pass');
  const roles = useMemo(() => assignMafiaRoles(players, Math.random, roleCounts), [players, matchNumber, roleCounts]);
  const [phase, setPhase] = useState<Phase>('intro');
  const [roleIndex, setRoleIndex] = useState(0);
  const [alive, setAlive] = useState<readonly string[]>(players.map(player => player.id));
  const [mafiaTarget, setMafiaTarget] = useState('');
  const [silencerTarget, setSilencerTarget] = useState('');
  const [silencedTargets, setSilencedTargets] = useState<readonly string[]>([]);
  const [silencerIndex, setSilencerIndex] = useState(0);
  const [doctorTargets, setDoctorTargets] = useState<readonly string[]>([]);
  const [doctorIndex, setDoctorIndex] = useState(0);
  const [detectiveTarget, setDetectiveTarget] = useState('');
  const [detectiveIndex, setDetectiveIndex] = useState(0);
  const [investigationLog, setInvestigationLog] = useState<readonly { detectiveId: string; targetId: string }[]>([]);
  const [sniperTarget, setSniperTarget] = useState('');
  const [sniperShots, setSniperShots] = useState<readonly { sniperId: string; targetId: string }[]>([]);
  const [sniperUsedIds, setSniperUsedIds] = useState<readonly string[]>([]);
  const [snipersForNight, setSnipersForNight] = useState<readonly string[]>([]);
  const [sniperIndex, setSniperIndex] = useState(0);
  const [revealedGoodLeaderIds, setRevealedGoodLeaderIds] = useState<readonly string[]>([]);
  const [leaderPromptIds, setLeaderPromptIds] = useState<readonly string[]>([]);
  const [leaderPromptIndex, setLeaderPromptIndex] = useState(0);
  const [pendingLeaderVote, setPendingLeaderVote] = useState<{ voterIds: readonly string[]; targetIds: readonly string[] } | null>(null);
  const [pendingEliminations, setPendingEliminations] = useState<readonly { playerId: string; ability: MafiaEliminationAbility }[]>([]);
  const [eliminationTarget, setEliminationTarget] = useState('');
  const [eliminationMessage, setEliminationMessage] = useState('');
  const [eliminationContinuation, setEliminationContinuation] = useState<'day-report' | 'vote-result'>('day-report');
  const [dayResult, setDayResult] = useState('');
  const [winner, setWinner] = useState<'mafia' | 'town' | null>(null);
  const [voterIndex, setVoterIndex] = useState(0);
  const [voteTarget, setVoteTarget] = useState('');
  const [votes, setVotes] = useState<readonly string[]>([]);
  const [voteVoters, setVoteVoters] = useState<readonly string[]>([]);
  const [round, setRound] = useState(1);
  const tournamentAwarded = useRef(false);
  const actionClaims = useRef(new Set<string>());
  const claimAction = (action: string, index = 0): boolean => {
    const key = `${matchNumber}:${round}:${action}:${index}`;
    if (actionClaims.current.has(key)) return false;
    actionClaims.current.add(key);
    return true;
  };
  const lastVoteSubmittedBy = useRef<string | null>(null);

  const roleFor = (id: string): MafiaRole => roles.find(item => item.playerId === id)?.role ?? 'citizen';
  const mafiaAssignments = roles.filter(item => isMafiaRole(item.role));
  const livingMafiaIds = mafiaAssignments.filter(item => alive.includes(item.playerId)).map(item => item.playerId);
  const nightKillerId = getNightKillerId(roles, alive, round);
  const livingSilencers = getLivingRoleIds(roles, alive, 'silencer-mafia');
  const doctors = getLivingRoleIds(roles, alive, 'doctor');
  const detectives = getLivingRoleIds(roles, alive, 'detective');
  const currentSilencerId = livingSilencers[silencerIndex] ?? null;
  const currentDoctorId = doctors[doctorIndex] ?? null;
  const currentDetectiveId = detectives[detectiveIndex] ?? null;
  const currentSniperId = snipersForNight[sniperIndex] ?? null;
  const eligibleVoterIds = alive.filter(id => roleFor(id) === 'citizen' || roleFor(id) === 'good-leader');
  const currentRole = roleFor(players[roleIndex]?.id ?? '');
  const currentVoter = players.find(player => player.id === eligibleVoterIds[voterIndex]);
  const currentElimination = pendingEliminations[0] ?? null;
  const activePlayers = players.filter(player => alive.includes(player.id));
  const silencedPlayers = activePlayers.filter(player => silencedTargets.includes(player.id));
  const citizenCount = players.length - 1 - roleCounts.regularMafia - roleCounts.silencerMafia - roleCounts.doctors - roleCounts.detectives - roleCounts.snipers - roleCounts.goodLeaders - roleCounts.goodBoys;
  const roleConfigurationValid = (() => {
    try {
      validateMafiaRoleCounts(players.length, roleCounts);
      return true;
    } catch {
      return false;
    }
  })();

  const roleCountCanChange = (key: RoleCountKey, delta: number): boolean => {
    const next = { ...roleCounts, [key]: roleCounts[key] + delta };
    try {
      validateMafiaRoleCounts(players.length, next);
      return true;
    } catch {
      return false;
    }
  };

  const changeRoleCount = (key: RoleCountKey, delta: number) => {
    const next = { ...roleCounts, [key]: roleCounts[key] + delta };
    try {
      validateMafiaRoleCounts(players.length, next);
      setRoleCounts(next);
    } catch {
      return;
    }
  };

  const phaseForAction = (handoff: Phase, action: Phase): Phase => moderatorMode === 'pass' ? handoff : action;
  const actionPlayerName = (id: string | null) => players.find(player => player.id === id)?.name ?? '';
  const voteTargetName = (id: string) => id === NO_ELIMINATION_TARGET ? setupCopy.noElimination : actionPlayerName(id);
  const currentSilenceNotice = silencedPlayers.length
    ? ({
        ar: 'ممنوعون من الكلام اليوم: ',
        en: 'Silenced today: ',
        fr: 'Ne peuvent pas parler aujourd’hui : ',
        es: 'No pueden hablar hoy: ',
      }[language]) + silencedPlayers.map(player => player.name).join(language === 'ar' ? '، ' : ', ')
    : '';

  const awardMafiaWinner = (side: 'mafia' | 'town', survivors: readonly string[]) => {
    if (tournamentAwarded.current) return;
    tournamentAwarded.current = true;
    players
      .filter(player => survivors.includes(player.id) && (side === 'mafia' ? isMafiaRole(roleFor(player.id)) : !isMafiaRole(roleFor(player.id))))
      .forEach(player => onAward(player.name, 3, 'mafia'));
  };

  const finishAfterEliminationAbilities = (
    survivors: readonly string[],
    message: string,
    continuation: 'day-report' | 'vote-result',
  ) => {
    setAlive(survivors);
    setDayResult(message);
    const outcome = determineMafiaWinner(roles, survivors);
    if (outcome) {
      setWinner(outcome);
      awardMafiaWinner(outcome, survivors);
      setPhase('result');
    } else {
      setPhase(continuation);
    }
  };

  const beginEliminationResolution = (
    survivors: readonly string[],
    eliminatedIds: readonly string[],
    message: string,
    continuation: 'day-report' | 'vote-result',
  ) => {
    setAlive(survivors);
    setEliminationMessage(message);
    setEliminationContinuation(continuation);
    setEliminationTarget('');
    const queue = eliminatedIds.flatMap(playerId => {
      const ability = getMafiaEliminationAbility(roleFor(playerId));
      return ability ? [{ playerId, ability }] : [];
    });
    setPendingEliminations(queue);
    if (queue.length) {
      const first = queue[0]!;
      const handoff: Phase = first.ability === 'boss-revenge' ? 'boss-revenge-handoff' : 'good-boy-handoff';
      const action: Phase = first.ability === 'boss-revenge' ? 'boss-revenge-action' : 'good-boy-action';
      setPhase(phaseForAction(handoff, action));
    } else {
      finishAfterEliminationAbilities(survivors, message, continuation);
    }
  };

  const resolvePendingElimination = (targetId: string | null) => {
    const current = pendingEliminations[0];
    if (!current) return;
    const ownerIndex = players.findIndex(player => player.id === current.playerId);
    if (ownerIndex < 0 || !claimAction('elimination-' + current.ability, ownerIndex)) return;

    const resolvedTarget = current.ability === 'boss-revenge'
      ? resolveBossRevengeTarget(current.playerId, targetId ?? '', alive, livingMafiaIds)
      : resolveGoodBoyChoice(current.playerId, targetId, alive);
    const survivors = resolvedTarget ? alive.filter(id => id !== resolvedTarget) : alive;
    const nextMessage = resolvedTarget
      ? [eliminationMessage, actionPlayerName(resolvedTarget) + ' · ' + copy.eliminated + ' · ' + roleText[language][roleFor(resolvedTarget)]].filter(Boolean).join(' · ')
      : eliminationMessage;
    const remaining = [...pendingEliminations.slice(1)];
    if (resolvedTarget) {
      const chainedAbility = getMafiaEliminationAbility(roleFor(resolvedTarget));
      if (chainedAbility) remaining.push({ playerId: resolvedTarget, ability: chainedAbility });
    }

    setAlive(survivors);
    setEliminationMessage(nextMessage);
    setEliminationTarget('');
    setPendingEliminations(remaining);
    if (remaining.length) {
      const next = remaining[0]!;
      const handoff: Phase = next.ability === 'boss-revenge' ? 'boss-revenge-handoff' : 'good-boy-handoff';
      const action: Phase = next.ability === 'boss-revenge' ? 'boss-revenge-action' : 'good-boy-action';
      setPhase(phaseForAction(handoff, action));
      return;
    }
    setPendingEliminations([]);
    finishAfterEliminationAbilities(survivors, nextMessage, eliminationContinuation);
  };

  const resetMatch = () => {
    actionClaims.current.clear();
    tournamentAwarded.current = false;
    setMatchNumber(value => value + 1);
    setPhase('intro');
    setRoleIndex(0);
    setAlive(players.map(player => player.id));
    setMafiaTarget('');
    setSilencerTarget('');
    setSilencedTargets([]);
    setSilencerIndex(0);
    setDoctorTargets([]);
    setDoctorIndex(0);
    setDetectiveTarget('');
    setDetectiveIndex(0);
    setInvestigationLog([]);
    setSniperTarget('');
    setSniperShots([]);
    setSniperUsedIds([]);
    setSnipersForNight([]);
    setSniperIndex(0);
    setRevealedGoodLeaderIds([]);
    setLeaderPromptIds([]);
    setLeaderPromptIndex(0);
    setPendingLeaderVote(null);
    setPendingEliminations([]);
    setEliminationTarget('');
    setEliminationMessage('');
    setEliminationContinuation('day-report');
    setDayResult('');
    setWinner(null);
    setVoterIndex(0);
    setVoteTarget('');
    setVotes([]);
    setVoteVoters([]);
    setRound(1);
  };

  const startRoles = () => {
    setRoleIndex(0);
    setPhase(moderatorMode === 'pass' ? 'role-handoff' : 'moderator-setup');
  };

  const revealRole = () => setPhase('role-card');

  const nextRole = () => {
    if (roleIndex < players.length - 1) {
      setRoleIndex(index => index + 1);
      setPhase('role-handoff');
    } else {
      setPhase('night-intro');
    }
  };

  const finishNight = (
    killTarget: string | null = mafiaTarget || null,
    silencedForDay: readonly string[] = silencedTargets,
    shots: readonly { sniperId: string; targetId: string }[] = sniperShots,
  ) => {
    const outcome = resolveNight(killTarget, doctorTargets, alive);
    const eliminated = new Set<string>(outcome.eliminatedPlayerId ? [outcome.eliminatedPlayerId] : []);
    for (const shot of shots) {
      for (const id of resolveSniperShot(shot.sniperId, shot.targetId, roles, alive, doctorTargets)) eliminated.add(id);
    }
    const nextAlive = alive.filter(id => !eliminated.has(id));
    const removedPlayers = alive.filter(id => eliminated.has(id));
    const killedText = removedPlayers.length
      ? removedPlayers.map(id => `${actionPlayerName(id)} · ${copy.eliminated} · ${roleText[language][roleFor(id)]}`).join(' | ')
      : killTarget && outcome.saved
        ? copy.saved
        : ({
            ar: 'لم يُقتل أحد هذه الليلة.',
            en: 'No one was killed tonight.',
            fr: 'Personne n’a été tué cette nuit.',
            es: 'Nadie fue eliminado esta noche.',
          }[language]);
    const activeSilenced = silencedForDay.filter(id => nextAlive.includes(id));
    const silenceText = activeSilenced.length
      ? ({
          ar: 'تم تسكيت: ',
          en: 'Silenced: ',
          fr: 'Réduits au silence : ',
          es: 'Silenciados: ',
        }[language]) + activeSilenced.map(actionPlayerName).join(language === 'ar' ? '، ' : ', ')
      : '';
    beginEliminationResolution(nextAlive, removedPlayers, [killedText, silenceText].filter(Boolean).join(' · '), 'day-report');
  };

  const startDetectives = (silencedForDay: readonly string[] = silencedTargets) => {
    setDetectiveIndex(0);
    setDetectiveTarget('');
    if (detectives.length) setPhase(phaseForAction('detective-handoff', 'detective-action'));
    else startSnipers(silencedForDay);
  };

  const startDoctors = (silencedForDay: readonly string[] = silencedTargets) => {
    setDoctorIndex(0);
    setDoctorTargets([]);
    if (doctors.length) setPhase(phaseForAction('doctor-handoff', 'doctor-action'));
    else startDetectives(silencedForDay);
  };

  const startSilencers = (silencedForDay: readonly string[] = silencedTargets) => {
    setSilencerIndex(0);
    setSilencerTarget('');
    if (livingSilencers.length) setPhase(phaseForAction('silencer-handoff', 'silencer-action'));
    else startDoctors(silencedForDay);
  };

  const chooseMafiaTarget = () => {
    if (!mafiaTarget || !nightKillerId || !claimAction('mafia-kill')) return;
    resolveMafiaActionTarget(mafiaTarget, alive, livingMafiaIds);
    setSilencedTargets([]);
    startSilencers([]);
  };

  const chooseSilencerTarget = () => {
    if (!silencerTarget || !currentSilencerId || !claimAction('silencer', silencerIndex)) return;
    const target = resolveSilencerTarget(silencerTarget, silencedTargets, alive, livingMafiaIds);
    const nextTargets = [...silencedTargets, target];
    setSilencedTargets(nextTargets);
    setSilencerTarget('');
    if (silencerIndex < livingSilencers.length - 1) {
      setSilencerIndex(index => index + 1);
      setPhase(phaseForAction('silencer-handoff', 'silencer-action'));
    } else {
      startDoctors(nextTargets);
    }
  };

  const submitDoctorTarget = () => {
    if (!doctorTargets[doctorIndex] || !currentDoctorId || !claimAction('doctor', doctorIndex)) return;
    if (doctorIndex < doctors.length - 1) {
      setDoctorIndex(index => index + 1);
      setPhase(phaseForAction('doctor-handoff', 'doctor-action'));
    } else {
      startDetectives();
    }
  };

  const chooseDetectiveTarget = () => {
    if (!detectiveTarget || !currentDetectiveId) return;
    setPhase('detective-result');
  };

  const closeInvestigation = () => {
    if (!claimAction('detective', detectiveIndex)) return;
    if (currentDetectiveId && detectiveTarget) setInvestigationLog(current => [...current, { detectiveId: currentDetectiveId, targetId: detectiveTarget }]);
    if (detectiveIndex < detectives.length - 1) {
      setDetectiveIndex(index => index + 1);
      setDetectiveTarget('');
      setPhase(phaseForAction('detective-handoff', 'detective-action'));
    } else {
      setDetectiveTarget('');
      startSnipers();
    }
  };

  const beginNight = () => {
    setMafiaTarget('');
    setSilencerTarget('');
    setSilencedTargets([]);
    setSilencerIndex(0);
    setDoctorTargets([]);
    setDoctorIndex(0);
    setDetectiveTarget('');
    setDetectiveIndex(0);
    setInvestigationLog([]);
    setSniperTarget('');
    setSniperShots([]);
    setSniperIndex(0);
    setVotes([]);
    setVoteVoters([]);
    if (nightKillerId) setPhase(phaseForAction('mafia-handoff', 'mafia-action'));
    else startSilencers([]);
  };

  const startSnipers = (silencedForDay: readonly string[] = silencedTargets) => {
    const available = getAvailableSniperIds(roles, alive, sniperUsedIds);
    setSnipersForNight(available);
    setSniperIndex(0);
    setSniperTarget('');
    if (available.length) setPhase(phaseForAction('sniper-handoff', 'sniper-action'));
    else finishNight(mafiaTarget || null, silencedForDay, sniperShots);
  };

  const submitSniperShot = () => {
    if (!currentSniperId || !sniperTarget || sniperUsedIds.includes(currentSniperId) || !claimAction('sniper', sniperIndex)) return;
    const next = [...sniperShots, { sniperId: currentSniperId, targetId: sniperTarget }];
    setSniperShots(next);
    setSniperUsedIds(current => current.includes(currentSniperId) ? current : [...current, currentSniperId]);
    setSniperTarget('');
    if (sniperIndex < snipersForNight.length - 1) {
      setSniperIndex(index => index + 1);
      setPhase(phaseForAction('sniper-handoff', 'sniper-action'));
    } else finishNight(mafiaTarget || null, silencedTargets, next);
  };

  const skipSniperShot = () => {
    if (!currentSniperId || !claimAction('sniper', sniperIndex)) return;
    // Skipping a shot leaves this Sniper's one bullet unused for a later night.
    if (sniperIndex < snipersForNight.length - 1) {
      setSniperIndex(index => index + 1);
      setPhase(phaseForAction('sniper-handoff', 'sniper-action'));
    } else finishNight(mafiaTarget || null, silencedTargets, sniperShots);
  };

  const finishDayVote = (
    voters: readonly string[],
    targets: readonly string[],
    revealedIds: readonly string[],
  ) => {
    const weights = voters.map(id => getTownVoteWeight(roleFor(id), revealedIds.includes(id)));
    const result = resolveTownVote(voters, targets, alive, eligibleVoterIds, weights);
    const removed = result.winner;
    const nextAlive = removed ? alive.filter(id => id !== removed) : alive;
    const text = result.noElimination
      ? setupCopy.noElimination
      : removed
        ? `${actionPlayerName(removed)} · ${copy.eliminated} · ${roleText[language][roleFor(removed)]}`
        : copy.tie;
    beginEliminationResolution(nextAlive, removed ? [removed] : [], text, 'vote-result');
  };

  const startVote = () => {
    lastVoteSubmittedBy.current = null;
    setVotes([]);
    setVoteVoters([]);
    setVoterIndex(0);
    setVoteTarget('');
    setLeaderPromptIds([]);
    setLeaderPromptIndex(0);
    setPendingLeaderVote(null);
    if (eligibleVoterIds.length) setPhase(phaseForAction('vote-handoff', 'vote'));
    else {
      setDayResult(setupCopy.noElimination);
      setPhase('vote-result');
    }
  };

  const castVote = () => {
    const voterId = eligibleVoterIds[voterIndex];
    if (!voteTarget || !voterId || lastVoteSubmittedBy.current === voterId) return;
    lastVoteSubmittedBy.current = voterId;
    const nextTargets = [...votes, voteTarget];
    const nextVoters = [...voteVoters, voterId];
    setVotes(nextTargets);
    setVoteVoters(nextVoters);
    setVoteTarget('');
    if (voterIndex < eligibleVoterIds.length - 1) {
      setVoterIndex(index => index + 1);
      setPhase(phaseForAction('vote-handoff', 'vote'));
      return;
    }

    const promptedLeaders = roles
      .filter(item => item.role === 'good-leader'
        && alive.includes(item.playerId)
        && nextTargets.includes(item.playerId)
        && !revealedGoodLeaderIds.includes(item.playerId))
      .map(item => item.playerId);
    if (promptedLeaders.length) {
      setLeaderPromptIds(promptedLeaders);
      setLeaderPromptIndex(0);
      setPendingLeaderVote({ voterIds: nextVoters, targetIds: nextTargets });
      setPhase(phaseForAction('leader-handoff', 'leader-reveal'));
    } else finishDayVote(nextVoters, nextTargets, revealedGoodLeaderIds);
  };

  const completeGoodLeaderPrompt = (reveal: boolean) => {
    if (!claimAction('leader-prompt', leaderPromptIndex)) return;
    const leaderId = leaderPromptIds[leaderPromptIndex];
    const nextRevealed = reveal && leaderId
      ? [...new Set([...revealedGoodLeaderIds, leaderId])]
      : revealedGoodLeaderIds;
    if (reveal) setRevealedGoodLeaderIds(nextRevealed);
    if (leaderPromptIndex < leaderPromptIds.length - 1) {
      setLeaderPromptIndex(index => index + 1);
      setPhase(phaseForAction('leader-handoff', 'leader-reveal'));
      return;
    }
    const ballot = pendingLeaderVote;
    setPendingLeaderVote(null);
    setLeaderPromptIds([]);
    if (ballot) finishDayVote(ballot.voterIds, ballot.targetIds, nextRevealed);
  };

  const nightTargetList = () => activePlayers.filter(player => !isMafiaRole(roleFor(player.id)));
  const stageLabel = phase === 'moderator-setup' ? setupCopy.title : phase === 'result' ? copy.result : phase === 'night-intro' || phase.startsWith('mafia') || phase.startsWith('silencer') || phase.startsWith('doctor') || phase.startsWith('detective') || phase.startsWith('sniper')
    ? copy.night
    : phase.startsWith('vote') || phase === 'day-discussion'
      ? copy.vote
      : copy.day;

  return (
    <section className="session-screen mafia-session">
      <header className="session-topbar">
        <button className="back-button" onClick={onExit}><span>‹</span>{copy.backGames}</button>
        <div className="session-brand"><img className="session-brand-mark" src="/brand/fable-mark.svg" alt=""/><img className="session-brand-wordmark" src="/brand/fable-wordmark.svg" alt="FABLE"/></div>
        <span className="session-cycle">{String(round).padStart(2, '0')}</span>
      </header>
      <div className="session-title-row"><GameArt gameId={game.id}/><div><span className="eyebrow">{language==='ar'?'مافيا · استراتيجية':language==='fr'?'MAFIA · STRATÉGIE':language==='es'?'MAFIA · ESTRATEGIA':'MAFIA · STRATEGY'}</span><h1>{game.name[language]}</h1></div></div>

      {moderatorMode === 'external' && phase !== 'intro' && <aside className="moderator-console">
        <div className="moderator-console-heading"><span className="eyebrow">{setupCopy.moderatorTitle}</span><span className="moderator-console-stage">{stageLabel} · {round}</span></div>
        <p>{setupCopy.moderatorBody}</p>
        <div className="moderator-console-script">{moderatorPrompt(language, phase, setupCopy.moderatorBody)}</div>
        <div className="moderator-console-stats"><span>{setupCopy.alive}: {activePlayers.length}</span><span>{copy.mafia}: {livingMafiaIds.length}</span><span>{copy.out}: {players.length - activePlayers.length}</span></div>
        <div className="moderator-action-log">
          {mafiaTarget && <div><strong>{setupCopy.killTargetLabel}</strong><span>{actionPlayerName(mafiaTarget)}</span></div>}
          {silencedTargets.length > 0 && <div><strong>{setupCopy.silencedLabel}</strong><span>{silencedTargets.map(actionPlayerName).join(language === 'ar' ? '، ' : ', ')}</span></div>}
          {doctorTargets.length > 0 && <div><strong>{setupCopy.protectedLabel}</strong><span>{doctorTargets.map(actionPlayerName).join(language === 'ar' ? '، ' : ', ')}</span></div>}
          {(investigationLog.length > 0 || (detectiveTarget && currentDetectiveId)) && <div><strong>{setupCopy.investigationLabel}</strong><span>{[...investigationLog, ...(detectiveTarget && currentDetectiveId ? [{ detectiveId: currentDetectiveId, targetId: detectiveTarget }] : [])].map(item => actionPlayerName(item.detectiveId) + ' → ' + actionPlayerName(item.targetId) + ' (' + roleText[language][roleFor(item.targetId)] + ')').join(' · ')}</span></div>}
          {sniperShots.length > 0 && <div><strong>{roleText[language].sniper}</strong><span>{sniperShots.map(shot => actionPlayerName(shot.sniperId) + ' → ' + actionPlayerName(shot.targetId)).join(' · ')}</span></div>}
          {revealedGoodLeaderIds.length > 0 && <div><strong>{roleText[language]['good-leader']}</strong><span>{revealedGoodLeaderIds.map(actionPlayerName).join(language === 'ar' ? '، ' : ', ')}</span></div>}
          {votes.length > 0 && <div><strong>{setupCopy.voteLogLabel}</strong><span>{votes.map((targetId, index) => (players.find(player => player.id === voteVoters[index])?.name ?? '') + ' → ' + voteTargetName(targetId)).join(' · ')}</span></div>}
        </div>
        <div className="moderator-roster">{players.map(player => <div className={!alive.includes(player.id) ? 'moderator-player is-out' : 'moderator-player'} key={player.id}>
          <span><strong>{player.name}</strong><small>{roleText[language][roleFor(player.id)]}</small></span>
          <em>{alive.includes(player.id) ? setupCopy.alive : setupCopy.eliminated}</em>
        </div>)}</div>
      </aside>}

      {phase === 'moderator-setup' && <div className="session-card moderator-setup-card">
        <span className="session-emblem">♜</span>
        <span className="eyebrow">{setupCopy.moderatorTitle}</span>
        <h2>{setupCopy.title}</h2>
        <p>{({ ar: 'راجع قائمة اللاعبين وأدوارهم في لوحة الحكم، ثم ابدأ الليل بعد إبلاغ كل لاعب بدوره على انفراد.', en: 'Review the player roster and roles on your console, then begin the night after telling each player their role privately.', fr: 'Vérifiez les rôles sur la console, puis commencez la nuit après avoir communiqué chaque rôle en privé.', es: 'Revisa los roles en el panel y empieza la noche después de comunicar cada rol en privado.' })[language]}</p>
        <div className="session-note">{({ ar: 'هذه الشاشة خاصة بالحكم فقط.', en: 'This screen is for the moderator only.', fr: 'Cet écran est réservé à l’arbitre.', es: 'Esta pantalla es solo para el moderador.' })[language]}</div>
        <button className="primary-button" onClick={() => setPhase('night-intro')}>{copy.continue} <span>↗</span></button>
      </div>}

      {phase === 'intro' && <div className="session-card session-intro">
        <span className="session-emblem">✦</span><span className="eyebrow">{copy.players} · {players.length}</span><h2>{game.name[language]}</h2><p>{game.description[language]}</p>
        <div className="session-note">{copy.private}</div>
        <section className="mafia-mode-picker">
          <h3>{setupCopy.title}</h3>
          <button type="button" className={moderatorMode === 'pass' ? 'mafia-mode-card selected' : 'mafia-mode-card'} aria-pressed={moderatorMode === 'pass'} onClick={() => setModeratorMode('pass')}>
            <span className="mafia-mode-icon">↻</span><span><strong>{setupCopy.passTitle}</strong><small>{setupCopy.passBody}</small></span><i>{moderatorMode === 'pass' ? '✓' : ''}</i>
          </button>
          <button type="button" className={moderatorMode === 'external' ? 'mafia-mode-card selected' : 'mafia-mode-card'} aria-pressed={moderatorMode === 'external'} onClick={() => setModeratorMode('external')}>
            <span className="mafia-mode-icon">♜</span><span><strong>{setupCopy.externalTitle}</strong><small>{setupCopy.externalBody}</small></span><i>{moderatorMode === 'external' ? '✓' : ''}</i>
          </button>
        </section>
        <section className="mafia-count-panel">
          <div className="mafia-count-heading"><h3>{setupCopy.countTitle}</h3><span>{players.length} {copy.players}</span></div>
          <div className="mafia-count-row fixed"><span>{roleText[language]['mafia-boss']}</span><strong>1</strong></div>
          {([
            ['regularMafia', 'mafia'],
            ['silencerMafia', 'silencer-mafia'],
            ['doctors', 'doctor'],
            ['detectives', 'detective'],
            ['snipers', 'sniper'],
            ['goodLeaders', 'good-leader'],
            ['goodBoys', 'good-boy'],
          ] as const).map(([key]) => <div className="mafia-count-row" key={key}>
            <span>{setupCopy.roles[key]}</span>
            <div className="mafia-count-control">
              <button type="button" onClick={() => changeRoleCount(key, -1)} disabled={roleCounts[key] === 0} aria-label={language === 'ar' ? `تقليل ${setupCopy.roles[key]}` : `Decrease ${setupCopy.roles[key]}`}>−</button>
              <strong>{roleCounts[key]}</strong>
              <button type="button" onClick={() => changeRoleCount(key, 1)} disabled={!roleCountCanChange(key, 1)} aria-label={language === 'ar' ? `زيادة ${setupCopy.roles[key]}` : `Increase ${setupCopy.roles[key]}`}>＋</button>
            </div>
          </div>)}
          <div className="mafia-count-row citizens"><span>{roleText[language].citizen}</span><strong>{citizenCount}</strong></div>
          <p>{setupCopy.bossFixed}. {setupCopy.autoCitizens}</p>
          {!roleConfigurationValid && <p className="validation-message">{setupCopy.invalidRoles}</p>}
        </section>
        <GameRulesPanel gameId="mafia" language={language}/>
        <button className="primary-button" disabled={!roleConfigurationValid} onClick={startRoles}>{copy.start} <span>↗</span></button>
      </div>}

      {phase === 'role-handoff' && <div className="session-card handoff-card"><span className="step-label">{roleIndex + 1}/{players.length}</span><p>{copy.pass}</p><strong className="handoff-player">{players[roleIndex]?.name}</strong><small>{copy.private}</small><button className="primary-button" onClick={revealRole}>{copy.reveal} <span>↗</span></button></div>}

      {phase === 'role-card' && <div className="session-card private-card">
        <span className="eyebrow">{copy.players} · {roleIndex + 1}</span><h2>{players[roleIndex]?.name}</h2>
        <div className={`role-badge ${isMafiaRole(currentRole) ? 'role-mafia' : ''} role-${currentRole}`}>{roleText[language][currentRole]}</div>
        {isMafiaRole(currentRole) && <p>{(() => {
          const teammates = mafiaAssignments.filter(item => item.playerId !== players[roleIndex]?.id).map(item => actionPlayerName(item.playerId)).join(language === 'ar' ? '، ' : ' · ');
          if (!teammates) return ({ ar: 'أنت عضو المافيا الوحيد.', en: 'You are the only Mafia member.', fr: 'Tu es le seul membre de la Mafia.', es: 'Eres el único miembro de la Mafia.' })[language];
          return ({ ar: 'فريق المافيا: ' + teammates, en: 'Your Mafia team: ' + teammates, fr: 'Ton équipe Mafia : ' + teammates, es: 'Tu equipo de Mafia: ' + teammates })[language];
        })()}</p>}
        <p>{roleInstructions[language][currentRole]}</p><p>{copy.private}</p>
        <button className="primary-button" onClick={nextRole}>{roleIndex === players.length - 1 ? copy.continue : copy.next} <span>↗</span></button>
      </div>}

      {phase === 'night-intro' && <div className="session-card">
        <span className="eyebrow">{copy.night} · {round}</span><h2>{copy.night}</h2>
        <p>{setupCopy.nightScript}</p>
        {nightKillerId && roleFor(nightKillerId) === 'silencer-mafia' && <div className="session-note silence-notice">{setupCopy.silencerFallback}</div>}
        <button className="primary-button" onClick={beginNight}>{copy.continue} <span>↗</span></button>
      </div>}

      {phase === 'mafia-handoff' && <div className="session-card handoff-card">
        <span className="eyebrow">{copy.night} · {roleText[language][roleFor(nightKillerId ?? '')]}</span><p>{copy.pass}</p><strong className="handoff-player">{actionPlayerName(nightKillerId)}</strong><small>{copy.private}</small>
        <button className="primary-button" onClick={() => setPhase('mafia-action')}>{copy.continue}</button>
      </div>}

      {phase === 'mafia-action' && <div className="session-card">
        <span className="eyebrow">{roleText[language][roleFor(nightKillerId ?? '')]}</span><h2>{actionPlayerName(nightKillerId)}</h2>
        <p>{roleInstructions[language][roleFor(nightKillerId ?? '')]}</p>
        <div className="choice-list">{nightTargetList().map(player => <button key={player.id} className={mafiaTarget === player.id ? 'choice selected' : 'choice'} onClick={() => setMafiaTarget(player.id)}><span>{player.name}</span><i>{mafiaTarget === player.id ? '✓' : ''}</i></button>)}</div>
        <button className="primary-button" disabled={!mafiaTarget} onClick={chooseMafiaTarget}>{copy.submit}</button>
      </div>}

      {phase === 'silencer-handoff' && <div className="session-card handoff-card">
        <span className="eyebrow">{roleText[language]['silencer-mafia']}</span><p>{copy.pass}</p><strong className="handoff-player">{actionPlayerName(currentSilencerId)}</strong><small>{copy.private}</small>
        <button className="primary-button" onClick={() => setPhase('silencer-action')}>{copy.continue}</button>
      </div>}

      {phase === 'silencer-action' && <div className="session-card">
        <span className="eyebrow">{roleText[language]['silencer-mafia']} · {silencerIndex + 1}/{livingSilencers.length}</span><h2>{actionPlayerName(currentSilencerId)}</h2>
        <p>{roleInstructions[language]['silencer-mafia']}</p>
        <div className="choice-list">{activePlayers.filter(player => !silencedTargets.includes(player.id)).map(player => <button key={player.id} className={silencerTarget === player.id ? 'choice selected' : 'choice'} onClick={() => setSilencerTarget(player.id)}><span>{player.name}</span><i>{silencerTarget === player.id ? '✓' : ''}</i></button>)}</div>
        <button className="primary-button" disabled={!silencerTarget} onClick={chooseSilencerTarget}>{copy.submit}</button>
      </div>}

      {phase === 'doctor-handoff' && <div className="session-card handoff-card">
        <span className="eyebrow">{copy.doctor} · {doctorIndex + 1}/{doctors.length}</span><p>{copy.pass}</p><strong className="handoff-player">{actionPlayerName(currentDoctorId)}</strong><small>{copy.private}</small>
        <button className="primary-button" onClick={() => setPhase('doctor-action')}>{copy.continue}</button>
      </div>}

      {phase === 'doctor-action' && <div className="session-card">
        <span className="eyebrow">{copy.doctor} · {doctorIndex + 1}/{doctors.length}</span><h2>{actionPlayerName(currentDoctorId)}</h2>
        <p>{roleInstructions[language].doctor}</p>
        <div className="choice-list">{activePlayers.map(player => <button key={player.id} className={doctorTargets[doctorIndex] === player.id ? 'choice selected' : 'choice'} onClick={() => setDoctorTargets(current => [...current.slice(0, doctorIndex), player.id])}><span>{player.name}</span><i>{doctorTargets[doctorIndex] === player.id ? '✓' : ''}</i></button>)}</div>
        <button className="primary-button" disabled={!doctorTargets[doctorIndex]} onClick={submitDoctorTarget}>{copy.continue}</button>
      </div>}

      {phase === 'detective-handoff' && <div className="session-card handoff-card">
        <span className="eyebrow">{copy.detective} · {detectiveIndex + 1}/{detectives.length}</span><p>{copy.pass}</p><strong className="handoff-player">{actionPlayerName(currentDetectiveId)}</strong><small>{copy.private}</small>
        <button className="primary-button" onClick={() => setPhase('detective-action')}>{copy.continue}</button>
      </div>}

      {phase === 'detective-action' && <div className="session-card">
        <span className="eyebrow">{copy.detective} · {detectiveIndex + 1}/{detectives.length}</span><h2>{actionPlayerName(currentDetectiveId)}</h2>
        <p>{roleInstructions[language].detective}</p>
        <div className="choice-list">{activePlayers.filter(player => player.id !== currentDetectiveId).map(player => <button key={player.id} className={detectiveTarget === player.id ? 'choice selected' : 'choice'} onClick={() => setDetectiveTarget(player.id)}><span>{player.name}</span><i>{detectiveTarget === player.id ? '✓' : ''}</i></button>)}</div>
        <button className="primary-button" disabled={!detectiveTarget} onClick={chooseDetectiveTarget}>{copy.investigated}</button>
      </div>}

      {phase === 'detective-result' && detectiveTarget && <div className="session-card">
        <span className="eyebrow">{copy.detective} · {detectiveIndex + 1}/{detectives.length}</span><h2>{actionPlayerName(detectiveTarget)}</h2>
        <div className="private-content">{roleText[language][roleFor(detectiveTarget)]}</div><p>{copy.private}</p>
        <button className="primary-button" onClick={closeInvestigation}>{copy.continue}</button>
      </div>}

      {phase === 'day-report' && <div className="session-card">
        <span className="eyebrow">{copy.day} · {round}</span><h2>{dayResult}</h2><p>{copy.day}</p>
        {currentSilenceNotice && <div className="session-note silence-notice">{currentSilenceNotice}</div>}
        <div className="alive-strip">{activePlayers.map(player => <span key={player.id}>{player.name}</span>)}</div>
        <button className="primary-button" onClick={() => setPhase('day-discussion')}>{copy.continue}</button>
      </div>}

      {phase === 'day-discussion' && <div className="session-card">
        <span className="eyebrow">{copy.day} · {round}</span><h2>{copy.vote}</h2>
        <p>{({ ar: 'ناقشوا ما حدث، ثم مرّروا الهاتف للتصويت.', en: 'Discuss what happened, then proceed to the vote.', fr: 'Discutez de la nuit, puis passez au vote.', es: 'Comentad lo ocurrido y continuad con la votación.' })[language]}</p>
        {currentSilenceNotice && <div className="session-note silence-notice">{currentSilenceNotice}</div>}
        <button className="primary-button" onClick={startVote}>{copy.vote} <span>↗</span></button>
      </div>}

      {phase === 'boss-revenge-handoff' && <div className="session-card handoff-card">
        <span className="eyebrow">{roleText[language]['mafia-boss']} · {copy.result}</span>
        <p>{copy.pass}</p>
        <strong className="handoff-player">{actionPlayerName(currentElimination?.playerId ?? null)}</strong>
        <small>{copy.private}</small>
        <button className="primary-button" onClick={() => setPhase('boss-revenge-action')}>{copy.continue}</button>
      </div>}

      {phase === 'boss-revenge-action' && <div className="session-card">
        <span className="eyebrow">{roleText[language]['mafia-boss']}</span>
        <h2>{actionPlayerName(currentElimination?.playerId ?? null)}</h2>
        <p>{setupCopy.bossRevengePrompt}</p>
        <div className="choice-list">
          {activePlayers.filter(player => !isMafiaRole(roleFor(player.id))).map(player => (
            <button key={player.id} type="button" className={eliminationTarget === player.id ? 'choice selected' : 'choice'} onClick={() => setEliminationTarget(player.id)}>
              <span>{player.name}</span><i>{eliminationTarget === player.id ? '✓' : ''}</i>
            </button>
          ))}
        </div>
        <button type="button" className="primary-button" disabled={!eliminationTarget} onClick={() => resolvePendingElimination(eliminationTarget)}>{copy.submit}</button>
      </div>}

      {phase === 'good-boy-handoff' && <div className="session-card handoff-card">
        <span className="eyebrow">{roleText[language]['good-boy']} · {copy.result}</span>
        <p>{copy.pass}</p>
        <strong className="handoff-player">{actionPlayerName(currentElimination?.playerId ?? null)}</strong>
        <small>{copy.private}</small>
        <button className="primary-button" onClick={() => setPhase('good-boy-action')}>{copy.continue}</button>
      </div>}

      {phase === 'good-boy-action' && <div className="session-card">
        <span className="eyebrow">{roleText[language]['good-boy']}</span>
        <h2>{actionPlayerName(currentElimination?.playerId ?? null)}</h2>
        <p>{setupCopy.goodBoyPrompt}</p>
        <div className="choice-list">
          {activePlayers.map(player => (
            <button key={player.id} type="button" className={eliminationTarget === player.id ? 'choice selected' : 'choice'} onClick={() => setEliminationTarget(player.id)}>
              <span>{player.name}</span><i>{eliminationTarget === player.id ? '✓' : ''}</i>
            </button>
          ))}
        </div>
        <button type="button" className={eliminationTarget === '' ? 'choice selected' : 'choice'} onClick={() => setEliminationTarget('')}>{setupCopy.goodBoyNobody}</button>
        <button type="button" className="primary-button" onClick={() => resolvePendingElimination(eliminationTarget || null)}>{copy.submit}</button>
      </div>}

      {phase === 'sniper-handoff' && <div className="session-card handoff-card">
        <span className="eyebrow">{roleText[language].sniper} · {sniperIndex + 1}/{snipersForNight.length}</span><p>{copy.pass}</p><strong className="handoff-player">{actionPlayerName(currentSniperId)}</strong><small>{copy.private}</small>
        <button className="primary-button" onClick={() => setPhase('sniper-action')}>{copy.continue}</button>
      </div>}

      {phase === 'sniper-action' && <div className="session-card">
        <span className="eyebrow">{roleText[language].sniper} · {sniperIndex + 1}/{snipersForNight.length}</span><h2>{actionPlayerName(currentSniperId)}</h2>
        <p>{roleInstructions[language].sniper}</p>
        <div className="choice-list">{activePlayers.filter(player => player.id !== currentSniperId).map(player => <button key={player.id} className={sniperTarget === player.id ? 'choice selected' : 'choice'} onClick={() => setSniperTarget(player.id)}><span>{player.name}</span><i>{sniperTarget === player.id ? '✓' : ''}</i></button>)}</div>
        <button className="primary-button" disabled={!sniperTarget} onClick={submitSniperShot}>{copy.submit}</button>
        <button type="button" className="text-button" onClick={skipSniperShot}>{setupCopy.sniperSkip}</button>
      </div>}

      {phase === 'leader-handoff' && <div className="session-card handoff-card">
        <span className="eyebrow">{roleText[language]['good-leader']}</span><p>{copy.pass}</p><strong className="handoff-player">{actionPlayerName(leaderPromptIds[leaderPromptIndex])}</strong><small>{copy.private}</small>
        <button className="primary-button" onClick={() => setPhase('leader-reveal')}>{copy.continue}</button>
      </div>}

      {phase === 'leader-reveal' && <div className="session-card">
        <span className="eyebrow">{roleText[language]['good-leader']}</span><h2>{actionPlayerName(leaderPromptIds[leaderPromptIndex])}</h2>
        <p>{setupCopy.goodLeaderPrompt}</p>
        <button className="primary-button" onClick={() => completeGoodLeaderPrompt(true)}>{setupCopy.goodLeaderReveal}</button>
        <button type="button" className="text-button" onClick={() => completeGoodLeaderPrompt(false)}>{setupCopy.goodLeaderKeepSecret}</button>
      </div>}

      {phase === 'vote-handoff' && <div className="session-card handoff-card">
        <span className="eyebrow">{copy.vote} · {voterIndex + 1}/{eligibleVoterIds.length}</span><p>{copy.pass}</p><strong className="handoff-player">{currentVoter?.name}</strong><small>{copy.private}</small>
        {currentVoter && silencedTargets.includes(currentVoter.id) && <div className="session-note silence-notice">{({ ar: 'يمكنك التصويت، لكن لا تتكلم في هذا النهار.', en: 'You may vote, but do not speak during this day.', fr: 'Tu peux voter, mais ne parle pas aujourd’hui.', es: 'Puedes votar, pero no hables durante el día.' })[language]}</div>}
        <button className="primary-button" onClick={() => setPhase('vote')}>{copy.continue}</button>
      </div>}

      {phase === 'vote' && <div className="session-card">
        <span className="eyebrow">{copy.vote} · {voterIndex + 1}/{eligibleVoterIds.length}</span><h2>{currentVoter?.name}</h2>
        {currentVoter && silencedTargets.includes(currentVoter.id) && <div className="session-note silence-notice">{({ ar: 'صوّت من دون كلام.', en: 'Cast your vote without speaking.', fr: 'Vote sans parler.', es: 'Vota sin hablar.' })[language]}</div>}
        <div className="choice-list">{activePlayers.filter(player => player.id !== currentVoter?.id).map(player => <button key={player.id} className={voteTarget === player.id ? 'choice selected' : 'choice'} onClick={() => setVoteTarget(player.id)}><span>{player.name}</span><i>{voteTarget === player.id ? '✓' : ''}</i></button>)}</div>
        <button type="button" className={voteTarget === NO_ELIMINATION_TARGET ? 'choice selected' : 'choice'} onClick={() => setVoteTarget(NO_ELIMINATION_TARGET)}>{setupCopy.noElimination}</button>
        <button className="primary-button" disabled={!voteTarget} onClick={castVote}>{copy.submit}</button>
      </div>}

      {phase === 'vote-result' && <div className="session-card">
        <span className="eyebrow">{copy.vote} · {round}</span><h2>{dayResult}</h2><p>{copy.day}</p>
        <div className="alive-strip">{activePlayers.map(player => <span key={player.id}>{player.name}</span>)}</div>
        <button className="primary-button" onClick={() => { setRound(value => value + 1); setPhase('night-intro'); }}>{copy.night} <span>↗</span></button>
      </div>}

      {phase === 'result' && <div className="session-card result-card">
        <span className="result-spark">✦</span><span className="eyebrow">{copy.result}</span><h2>{winner === 'mafia' ? copy.mafia : copy.citizen}</h2>
        <p>{winner === 'mafia' ? (language === 'ar' ? 'سيطرت المافيا على المدينة.' : 'The Mafia has taken control.') : (language === 'ar' ? 'كشف المواطنون جميع أفراد المافيا.' : 'The town uncovered every Mafia member.')}</p>
        <div className="result-list">{players.map(player => <div key={player.id}><span>{player.name}</span><strong>{roleText[language][roleFor(player.id)]}</strong></div>)}</div>
        {tournament.length > 0 && <div className="result-list tournament-result-list">{tournament.slice(0, 5).map((entry, index) => <div key={entry.playerName}><span>{index + 1}. {entry.playerName}</span><strong>{entry.total}</strong></div>)}</div>}
        <RoundCompletionActions language={language} onRepeatGame={resetMatch} onChangeGame={onExit} onRestartNight={() => { if (onResetTournament()) onExit(); }}/>
      </div>}

      <footer className="session-footer"><span>{copy.players}: {activePlayers.length}/{players.length}</span><span>{copy.round} {round}</span></footer>
    </section>
  );
}
