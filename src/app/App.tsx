import { useEffect, useMemo, useState, type CSSProperties, type JSX } from 'react';
import { APP_VERSION } from '@/constants/app';
import { storageService } from '@/services/storage/storage-service';
import { useLocalization } from '@/hooks/use-localization';
import { useNavigation } from '@/hooks/use-navigation';
import { useTheme } from '@/hooks/use-theme';
import { useSettings } from '@/hooks/use-settings';
import { AmbientParticles } from '@/app/ambient-particles';
import { CinematicWorld } from '@/app/cinematic-world';
import { getThemeStyle, THEME_IDS, THEMES, type ThemeId } from '@/theme/theme';
import type { LocaleLanguage } from '@/types/localization';
import type { PerformanceMode } from '@/types/settings';
import { assignMafiaRoles, getInvestigationAlignment, getMafiaTargets, getMafiaWinner, resolveNight, tallyVotes } from '@/games/mafia/rules';
import { evaluateOutsiderGuess, resolveOutsideVote } from '@/games/outside-story/rules';
import { playGameCue, playUiSound, setAudioMix, startAmbientMusic, stopAmbientMusic, type GameCue } from '@/services/audio/audio-service';
import { AppIcon, type AppIconName } from '@/components/icons/app-icon';
import { pickRandom } from '@/utils/random';
import { chooseNextWord, getNextWordTurn } from '@/games/guess-the-word/rules';
import { IDENTITY_BANKS, TOPIC_BANKS, WORD_BANKS } from '@/games/content/content-banks';

type Tab = 'home' | 'themes' | 'settings' | 'more';
type GameId = 'mafia' | 'outside' | 'who' | 'word';
type Stage = 'setup' | 'handoff' | 'reveal' | 'clue-handoff' | 'clue-turn' | 'night-handoff' | 'night-action' | 'word-handoff' | 'word-reveal' | 'round' | 'vote-handoff' | 'vote' | 'outsider-guess-handoff' | 'outsider-guess' | 'result';
const GAME_CUE_BY_STAGE: Partial<Record<Stage, GameCue>> = {
  handoff: 'handoff',
  'clue-handoff': 'handoff',
  'word-handoff': 'handoff',
  reveal: 'reveal',
  'word-reveal': 'reveal',
  'night-handoff': 'night',
  'night-action': 'night',
  round: 'round',
  'vote-handoff': 'vote',
  vote: 'vote',
  'outsider-guess-handoff': 'reveal',
  'outsider-guess': 'reveal',
  result: 'result',
};
interface Player { id: number; name: string }
interface NightActions { mafiaTargets: number[]; doctorSave: number | null; detectiveTarget: number | null }
interface Session { game: GameId; players: Player[]; stage: Stage; index: number; secret: string; outsider: number; votes: number[]; voteIndex: number; voteQueue: number[]; scores: number[]; teamScores: [number, number]; roles: ReturnType<typeof assignMafiaRoles>; alive: number[]; nightQueue: number[]; nightIndex: number; nightActions: NightActions; dayResult: string; resultMessage: string; winner: 'town' | 'mafia' | 'group' | 'outsider' | 'team-a' | 'team-b' | 'draw' | null; attempts: number; seconds: number; round: number }
interface Preferences { theme?: ThemeId; language?: LocaleLanguage; sound?: boolean; music?: boolean; timerDurations?: Partial<Record<GameId, number>> }
interface SavedGame { session: Session; savedAt: number }
const PREF_KEY = storageService.keyFor('settings', 'appearance');
const ACTIVE_GAME_KEY = storageService.keyFor('offline_saves', 'active-game');
const VALID_GAMES = new Set<GameId>(['mafia', 'outside', 'who', 'word']);
const VALID_STAGES = new Set<Stage>(['setup', 'handoff', 'reveal', 'clue-handoff', 'clue-turn', 'night-handoff', 'night-action', 'word-handoff', 'word-reveal', 'round', 'vote-handoff', 'vote', 'outsider-guess-handoff', 'outsider-guess', 'result']);
const SAFE_RESTORE_STAGE: Readonly<Record<Stage, Stage>> = {
  setup: 'setup', handoff: 'handoff', reveal: 'handoff',
  'clue-handoff': 'clue-handoff', 'clue-turn': 'clue-handoff',
  'night-handoff': 'night-handoff', 'night-action': 'night-handoff',
  'word-handoff': 'word-handoff', 'word-reveal': 'word-handoff',
  round: 'round', 'vote-handoff': 'vote-handoff', vote: 'vote-handoff',
  'outsider-guess-handoff': 'outsider-guess-handoff', 'outsider-guess': 'outsider-guess-handoff',
  result: 'result',
};
function restoreSavedGame(value: unknown): SavedGame | null {
  if (typeof value !== 'object' || value === null) return null;
  const candidate = value as { session?: unknown; savedAt?: unknown };
  if (typeof candidate.savedAt !== 'number' || typeof candidate.session !== 'object' || candidate.session === null) return null;
  const s = candidate.session as Partial<Session>;
  if (
    !s.game || !VALID_GAMES.has(s.game) ||
    !s.stage || !VALID_STAGES.has(s.stage) ||
    !Array.isArray(s.players) || s.players.length < GAME_INFO[s.game].min ||
    !s.players.every(p => typeof p?.id === 'number' && typeof p?.name === 'string') ||
    !Number.isInteger(s.index) || (s.index ?? -1) < 0 || (s.index ?? 0) >= s.players.length ||
    typeof s.secret !== 'string' || typeof s.seconds !== 'number' || !Number.isFinite(s.seconds) ||
    !Array.isArray(s.votes) || !Array.isArray(s.voteQueue) || !Array.isArray(s.scores) ||
    !Array.isArray(s.teamScores) || s.teamScores.length !== 2 || !Array.isArray(s.roles) ||
    !Array.isArray(s.alive) || !Array.isArray(s.nightQueue) ||
    typeof s.nightActions !== 'object' || s.nightActions === null ||
    !Number.isInteger(s.outsider) || (s.outsider ?? -1) < 0 || (s.outsider ?? 0) >= s.players.length
  ) return null;
  const session = { ...(s as Session), stage: SAFE_RESTORE_STAGE[s.stage], seconds: Math.max(0, Math.min(180, Math.floor(s.seconds))) };
  return { session, savedAt: candidate.savedAt };
}
const DEFAULT_TIMER_SECONDS: Record<GameId, number> = { mafia: 60, outside: 60, who: 90, word: 45 };
const GAME_INFO: Record<GameId, { image: string; color: string; min: number; max: number }> = {
  mafia: { image: 'mafia', color: 'crimson', min: 4, max: 20 },
  outside: { image: 'outside', color: 'gold', min: 3, max: 20 },
  who: { image: 'who', color: 'violet', min: 2, max: 20 },
  word: { image: 'word', color: 'blue', min: 4, max: 20 },
};
const COPY = {
  en: {
    tagline: 'One phone. Four games. Endless stories.', subtitle: 'Bring everyone together. No internet needed.',
    games: 'Choose your game', home: 'Home', themes: 'Themes', settings: 'Settings', more: 'More', collection: 'THE COLLECTION', personalize: 'PERSONALIZE', yourExperience: 'YOUR EXPERIENCE', universe: 'THE FABLE UNIVERSE', votePrivate: 'Your vote is private. Pass the phone before choosing.', chooseOne: 'Choose one player. Your vote stays secret.', identityHint: 'Everyone can see this identity. Do not show it to {name}.',
    play: 'Let’s play', offline: '100% OFFLINE', players: 'Players', add: 'Add player', remove: 'Remove',
    start: 'Start game', back: 'Back', next: 'Continue', pass: 'Pass the phone to', ready: 'I’m ready',
    reveal: 'Tap to reveal', hide: 'Hide & pass', role: 'Your secret role', citizen: 'Citizen', mafia: 'Mafia', mafiaAllies: 'Your Mafia allies', doctor: 'Doctor', detective: 'Detective',
    outsider: 'You are the Outsider', topic: 'Your secret topic', discuss: 'Discuss the clues',
    vote: 'Vote for the outsider', revealResult: 'Reveal result', correct: 'Correct', skip: 'Skip',
    nextTurn: 'Next turn', time: 'Time left', round: 'Round', score: 'Score', winner: 'The game is over',
    restart: 'Play again', menu: 'Main menu', language: 'Language', sound: 'Sound effects',
    soundDesc: 'Subtle interface sounds', music: 'Music', musicDesc: 'Soft ambient music', roundDuration: 'Round timer', roundDurationDesc: 'Set how long each round lasts.', restoreTitle: 'Continue your last game?', restoreDesc: 'FABLE saved your game on this device. Pick up where you left off.', resumeSaved: 'Resume game', discardSaved: 'Discard save', noNotifications: 'No notifications', noNotificationsDesc: 'FABLE never asks for notification permission.',
    chooseTheme: 'Choose your atmosphere', themeDesc: 'Ten carefully tuned worlds. Your choice is saved on this device.',
    about: 'About FABLE', aboutDesc: 'A private, offline-first party game for friends sharing one device.',
    change: 'Change', version: 'Version', repository: 'GitHub repository', downloadApk: 'Download Android APK', releaseNotes: 'Release notes on GitHub', navigation: 'Main navigation', homeAccessibility: 'FABLE home', statusOff: 'OFF',
    minPlayers: 'Minimum players', namePlaceholder: 'Player name', duplicate: 'Names must be unique.', nameRequired: 'Every player needs a name.', nameTooLong: 'Names must be 24 characters or fewer.',
    addAtLeast: 'Add at least', startHint: 'Everyone plays on one shared phone. Pass it when asked.',
    outsiderCaught: 'The group found the outsider!', outsiderWon: 'The outsider escaped the vote.',
    correctGuess: 'That’s correct!', wordPrompt: 'Describe the word without saying it.',
    whoPrompt: 'Everyone except the player holding the phone can see the identity.', nightPhase:'Night phase', mafiaChoose:'The Mafia choose one target.', doctorChoose:'Choose one player to protect tonight.', detectiveChoose:'Choose one player to inspect.', sleep:'Go back to sleep', daybreak:'Daybreak', noOneOut:'Nobody was eliminated.', playerOut:'{name} was eliminated.', townVictory:'The town wins!', mafiaVictory:'The Mafia wins!', finalGuess:'One final guess', guessPrompt:'Enter your guess', sendGuess:'Submit guess', outsiderVictory:'The outsider guessed correctly and wins!', groupVictory:'The group wins!', guessWrong:'Not quite. Try again.', whoCorrect:'Correct identity!', wordPass:'Pass the phone to the clue-giver.', wordTap:'Tap to see the word privately.', wordHide:'Hide the word and start the turn.', teamA:'Team A', teamB:'Team B', describeWord:'Give clues without saying the word.', turnFinished:'The turn is over.',
    mafiaPrompt: 'Pass the phone to each player privately. Remember your role, then hide it.',
    outsidePrompt: 'One player will not know the topic. Give clues without saying it.', cluePrompt:'Give one short clue about the topic. Do not say the topic itself.',
    settingsTitle: 'Make FABLE yours', moreTitle: 'A little more about FABLE', masterVolume:'Master volume', musicLevel:'Music level', effectsLevel:'Sound effects level', ambientLevel:'Ambient level', muteAll:'Mute all audio', volumeDesc:'Set the balance that feels right.', performanceMode:'Performance profile', performanceDesc:'Choose the visual balance for your device.', automatic:'Automatic', ultra:'Ultra', high:'High', balanced:'Balanced', batterySaver:'Battery saver', reduceMotion:'Reduce motion', reduceMotionDesc:'Keep transitions subtle and comfortable.', highContrast:'High contrast', highContrastDesc:'Strengthen text and control boundaries.', largeUi:'Larger interface', largeUiDesc:'Increase touch targets and key text sizes.', reducedTransparency:'Reduce transparency', reducedTransparencyDesc:'Use more solid panels for clearer reading.', ambientParticles:'Ambient particles', ambientParticlesDesc:'A lightweight theme-matched star and dust layer.',
    leaveTitle: 'Leave this game?', leaveWarning: 'Your current round will be discarded. Are you sure you want to leave?', stay: 'Keep playing', leaveGame: 'Leave game', pause: 'Pause', resume: 'Resume', pausedTitle: 'Game paused', pausedDesc: 'The timer is stopped. Take your time.',
  },
  ar: {
    tagline: 'هاتف واحد. أربع ألعاب. حكايات لا تنتهي.', subtitle: 'اجمعوا الكل حول هاتف واحد، بلا إنترنت.',
    games: 'اختر لعبتك', home: 'الرئيسية', themes: 'الثيمات', settings: 'الإعدادات', more: 'المزيد', collection: 'الألعاب', personalize: 'التخصيص', yourExperience: 'تجربتك', universe: 'عالم FABLE', votePrivate: 'صوتك يبقى سرياً. مرّر الهاتف قبل الاختيار.', chooseOne: 'اختر لاعباً واحداً. تصويتك سري.', identityHint: 'يمكن للجميع رؤية الهوية، باستثناء اللاعب الذي يحمل الهاتف. لا تكشفها لـ {name}.',
    play: 'يلا نلعب', offline: 'يعمل دون إنترنت', players: 'اللاعبون', add: 'إضافة لاعب', remove: 'حذف',
    start: 'ابدأ اللعبة', back: 'رجوع', next: 'متابعة', pass: 'مرّر الهاتف إلى', ready: 'أنا جاهز',
    reveal: 'اضغط لكشف الدور', hide: 'إخفاء وتمرير', role: 'دورك السري', citizen: 'مواطن', mafia: 'مافيا', mafiaAllies: 'حلفاؤك في المافيا', doctor: 'مسعف', detective: 'محقق',
    outsider: 'أنت برا السالفة', topic: 'موضوعك السري', discuss: 'ابدؤوا النقاش',
    vote: 'صوّتوا لكشف الغريب', revealResult: 'كشف النتيجة', correct: 'صحيح', skip: 'تخطي',
    nextTurn: 'الدور التالي', time: 'الوقت المتبقي', round: 'الجولة', score: 'النقاط', winner: 'انتهت اللعبة',
    restart: 'العبوا مجدداً', menu: 'القائمة الرئيسية', language: 'اللغة', sound: 'المؤثرات الصوتية',
    soundDesc: 'أصوات واجهة بسيطة', music: 'الموسيقى', musicDesc: 'موسيقى هادئة لأجواء اللعب', roundDuration: 'مدة الجولة', roundDurationDesc: 'اختاروا وقت كل جولة حسب أسلوب لعبكم.', restoreTitle: 'نكمل آخر لعبة؟', restoreDesc: 'حفظ FABLE جلستك على هذا الجهاز. يمكنك المتابعة من نفس المكان.', resumeSaved: 'متابعة اللعبة', discardSaved: 'حذف الحفظ', noNotifications: 'بلا إشعارات', noNotificationsDesc: 'FABLE لا يطلب صلاحية الإشعارات أبداً.',
    chooseTheme: 'اختر أجواء لعبتك', themeDesc: 'عشرة عوالم لونية، ويتم حفظ اختيارك على هذا الجهاز.',
    about: 'عن FABLE', aboutDesc: 'ألعاب جماعية خاصة تعمل دون إنترنت على هاتف واحد.',
    change: 'تغيير', version: 'الإصدار', repository: 'مستودع GitHub', downloadApk: 'تنزيل APK للأندرويد', releaseNotes: 'ملاحظات الإصدار على GitHub', navigation: 'التنقل الرئيسي', homeAccessibility: 'FABLE، الرئيسية', statusOff: 'غير مفعّل',
    minPlayers: 'الحد الأدنى للاعبين', namePlaceholder: 'اسم اللاعب', duplicate: 'يجب أن تكون الأسماء مختلفة.', nameRequired: 'اكتب اسم كل لاعب.', nameTooLong: 'يجب ألا يتجاوز الاسم 24 حرفاً.',
    addAtLeast: 'أضف على الأقل', startHint: 'الهاتف بين أيديكم جميعاً. مرّروه عندما يُطلب منكم.',
    outsiderCaught: 'اكتشفتم اللاعب الذي لا يعرف الموضوع!', outsiderWon: 'نجح اللاعب الغريب في النجاة من التصويت.',
    correctGuess: 'إجابة صحيحة!', wordPrompt: 'اشرح الكلمة دون أن تنطقها.',
    whoPrompt: 'الجميع يرى الهوية ما عدا اللاعب الذي يحمل الهاتف.', nightPhase:'مرحلة الليل', mafiaChoose:'اختاروا لاعباً واحداً للتصويت عليه.', doctorChoose:'اختاروا لاعباً لحمايته هذه الليلة.', detectiveChoose:'اختاروا لاعباً للتحقق من دوره.', sleep:'العودة للنوم', daybreak:'طلع النهار', noOneOut:'لم يخرج أي لاعب.', playerOut:'تم استبعاد {name}.', townVictory:'فاز فريق المواطنين!', mafiaVictory:'فاز فريق المافيا!', finalGuess:'فرصة أخيرة للتخمين', guessPrompt:'اكتب تخمينك', sendGuess:'تأكيد التخمين', outsiderVictory:'عرف اللاعب الغريب الموضوع وفاز!', groupVictory:'فاز الفريق!', guessWrong:'مو صحيح، جرّب مرة ثانية.', whoCorrect:'إجابة صحيحة!', wordPass:'مرّر الهاتف للاعب الذي سيشرح الكلمة.', wordTap:'اضغط لرؤية الكلمة بسرية.', wordHide:'أخفِ الكلمة وابدأ الدور.', teamA:'الفريق A', teamB:'الفريق B', describeWord:'اشرحوا الكلمة دون نطقها.', turnFinished:'انتهى الدور.',
    mafiaPrompt: 'مرّر الهاتف لكل لاعب على انفراد. تذكّر دورك ثم أخفه.',
    outsidePrompt: 'لاعب واحد لن يعرف الموضوع. أعطوا تلميحات دون ذكره.', cluePrompt:'قل تلميحاً قصيراً عن الموضوع دون أن تذكره صراحةً.',
    settingsTitle: 'اجعل FABLE على ذوقك', moreTitle: 'المزيد عن FABLE', masterVolume:'مستوى الصوت الرئيسي', musicLevel:'مستوى الموسيقى', effectsLevel:'مستوى المؤثرات', ambientLevel:'مستوى الأجواء', muteAll:'كتم كل الأصوات', volumeDesc:'اضبط مستويات الصوت كما تحب.', performanceMode:'وضع الأداء', performanceDesc:'اختر التوازن البصري المناسب لجهازك.', automatic:'تلقائي', ultra:'فائق', high:'مرتفع', balanced:'متوازن', batterySaver:'توفير البطارية', reduceMotion:'تقليل الحركة', reduceMotionDesc:'اجعل الانتقالات هادئة ومريحة.', highContrast:'تباين أعلى', highContrastDesc:'وضّح النصوص وحدود الأزرار أكثر.', largeUi:'واجهة أكبر', largeUiDesc:'كبّر النصوص الأساسية ومناطق اللمس.', reducedTransparency:'تقليل الشفافية', reducedTransparencyDesc:'استخدم خلفيات أوضح وأسهل للقراءة.', ambientParticles:'الجسيمات المتحركة', ambientParticlesDesc:'نجوم وغبار خفيف يتغير حسب الثيم.',
    leaveTitle: 'الخروج من اللعبة؟', leaveWarning: 'سيتم فقدان الجولة الحالية. هل أنت متأكد من الخروج؟', stay: 'متابعة اللعب', leaveGame: 'الخروج من اللعبة', pause: 'إيقاف مؤقت', resume: 'متابعة اللعب', pausedTitle: 'اللعبة متوقفة مؤقتاً', pausedDesc: 'تم إيقاف المؤقت. خذوا وقتكم.',
  },
  fr: {
    tagline: 'Un téléphone. Quatre jeux. Des histoires sans fin.', subtitle: 'Rassemblez tout le monde. Sans Internet.',
    games: 'Choisissez un jeu', home: 'Accueil', themes: 'Thèmes', settings: 'Réglages', more: 'Plus', collection: 'LES JEUX', personalize: 'PERSONNALISATION', yourExperience: 'VOTRE EXPÉRIENCE', universe: 'L’UNIVERS FABLE', votePrivate: 'Votre vote reste secret. Passez le téléphone avant de choisir.', chooseOne: 'Choisissez une personne. Votre vote est secret.', identityHint: 'Tout le monde voit cette identité. Ne la montrez pas à {name}.',
    play: 'Jouer', offline: '100 % HORS LIGNE', players: 'Joueurs', add: 'Ajouter', remove: 'Supprimer',
    start: 'Commencer', back: 'Retour', next: 'Continuer', pass: 'Passez le téléphone à', ready: 'Je suis prêt',
    reveal: 'Toucher pour révéler', hide: 'Masquer et passer', role: 'Votre rôle secret', citizen: 'Citoyen', mafia: 'Mafia', mafiaAllies: 'Vos alliés de la Mafia', doctor: 'Médecin', detective: 'Détective',
    outsider: 'Vous êtes l’intrus', topic: 'Votre sujet secret', discuss: 'Discutez des indices',
    vote: 'Votez pour trouver l’intrus', revealResult: 'Voir le résultat', correct: 'Correct', skip: 'Passer',
    nextTurn: 'Tour suivant', time: 'Temps restant', round: 'Manche', score: 'Score', winner: 'Partie terminée',
    restart: 'Rejouer', menu: 'Menu principal', language: 'Langue', sound: 'Effets sonores',
    soundDesc: 'Sons discrets de l’interface', music: 'Musique', musicDesc: 'Ambiance musicale douce', roundDuration: 'Durée du tour', roundDurationDesc: 'Choisissez la durée de chaque tour.', restoreTitle: 'Reprendre votre dernière partie ?', restoreDesc: 'FABLE a enregistré votre partie sur cet appareil.', resumeSaved: 'Reprendre', discardSaved: 'Supprimer la sauvegarde', noNotifications: 'Sans notifications', noNotificationsDesc: 'Aucune autorisation de notification.',
    chooseTheme: 'Choisissez votre ambiance', themeDesc: 'Dix univers, enregistrés sur cet appareil.',
    about: 'À propos de FABLE', aboutDesc: 'Jeux entre amis, hors ligne, sur un seul appareil.',
    change: 'Modifier', version: 'Version', repository: 'Dépôt GitHub', downloadApk: 'Télécharger l’APK Android', releaseNotes: 'Notes de version sur GitHub', navigation: 'Navigation principale', homeAccessibility: 'Accueil FABLE', statusOff: 'DÉSACTIVÉ',
    minPlayers: 'Joueurs minimum', namePlaceholder: 'Nom du joueur', duplicate: 'Les noms doivent être uniques.', nameRequired: 'Chaque joueur doit avoir un nom.', nameTooLong: 'Le nom doit contenir au maximum 24 caractères.',
    addAtLeast: 'Ajoutez au moins', startHint: 'Un seul téléphone pour tous. Passez-le quand demandé.',
    outsiderCaught: 'Le groupe a trouvé l’intrus !', outsiderWon: 'L’intrus a échappé au vote.',
    correctGuess: 'Bonne réponse !', wordPrompt: 'Décrivez le mot sans le prononcer.',
    whoPrompt: 'Tout le monde voit l’identité sauf la personne qui tient le téléphone.', nightPhase:'Phase de nuit', mafiaChoose:'La Mafia choisit une cible.', doctorChoose:'Choisissez une personne à protéger.', detectiveChoose:'Choisissez une personne à examiner.', sleep:'Se rendormir', daybreak:'Le jour se lève', noOneOut:'Personne n’a été éliminé.', playerOut:'{name} a été éliminé.', townVictory:'Le village gagne !', mafiaVictory:'La Mafia gagne !', finalGuess:'Une dernière tentative', guessPrompt:'Saisissez votre réponse', sendGuess:'Valider', outsiderVictory:'L’intrus a deviné le sujet et gagne !', groupVictory:'Le groupe gagne !', guessWrong:'Pas encore. Réessayez.', whoCorrect:'Bonne réponse !', wordPass:'Passez le téléphone au joueur qui décrit.', wordTap:'Touchez pour voir le mot en privé.', wordHide:'Masquez le mot et commencez.', teamA:'Équipe A', teamB:'Équipe B', describeWord:'Faites deviner le mot sans le prononcer.', turnFinished:'Le tour est terminé.',
    mafiaPrompt: 'Passez le téléphone à chaque joueur en privé. Mémorisez votre rôle.',
    outsidePrompt: 'Un joueur ignore le sujet. Donnez des indices sans le nommer.', cluePrompt:'Donnez un indice court sur le sujet sans le nommer.',
    settingsTitle: 'Personnalisez FABLE', moreTitle: 'À propos de FABLE', masterVolume:'Volume principal', musicLevel:'Volume de la musique', effectsLevel:'Volume des effets', ambientLevel:'Volume d’ambiance', muteAll:'Couper tous les sons', volumeDesc:'Réglez les niveaux sonores.', performanceMode:'Profil de performance', performanceDesc:'Choisissez le rendu adapté à votre appareil.', automatic:'Automatique', ultra:'Ultra', high:'Élevé', balanced:'Équilibré', batterySaver:'Économie de batterie', reduceMotion:'Réduire les animations', reduceMotionDesc:'Des transitions plus discrètes.', highContrast:'Contraste élevé', highContrastDesc:'Renforcer le texte et les contours.', largeUi:'Interface agrandie', largeUiDesc:'Agrandir les zones tactiles et les textes clés.', reducedTransparency:'Réduire la transparence', reducedTransparencyDesc:'Utiliser des panneaux plus opaques.', ambientParticles:'Particules ambiantes', ambientParticlesDesc:'Une couche légère d’étoiles et de poussière.',
    leaveTitle: 'Quitter cette partie ?', leaveWarning: 'La manche en cours sera perdue. Voulez-vous vraiment quitter ?', stay: 'Continuer à jouer', leaveGame: 'Quitter la partie', pause: 'Pause', resume: 'Reprendre', pausedTitle: 'Partie en pause', pausedDesc: 'Le chronomètre est arrêté. Prenez votre temps.',
  },
  es: {
    tagline: 'Un teléfono. Cuatro juegos. Historias infinitas.', subtitle: 'Reúnan a todos. Sin Internet.',
    games: 'Elige tu juego', home: 'Inicio', themes: 'Temas', settings: 'Ajustes', more: 'Más', collection: 'LOS JUEGOS', personalize: 'PERSONALIZAR', yourExperience: 'TU EXPERIENCIA', universe: 'EL UNIVERSO FABLE', votePrivate: 'Tu voto permanece oculto. Pasa el teléfono antes de elegir.', chooseOne: 'Elige a una persona. Tu voto es privado.', identityHint: 'Todos pueden ver esta identidad. No se la muestres a {name}.',
    play: 'Jugar', offline: '100 % SIN CONEXIÓN', players: 'Jugadores', add: 'Añadir', remove: 'Quitar',
    start: 'Empezar', back: 'Volver', next: 'Continuar', pass: 'Pasa el teléfono a', ready: 'Estoy listo',
    reveal: 'Toca para revelar', hide: 'Ocultar y pasar', role: 'Tu papel secreto', citizen: 'Ciudadano', mafia: 'Mafia', mafiaAllies: 'Tus aliados de la Mafia', doctor: 'Médico', detective: 'Detective',
    outsider: 'Eres el infiltrado', topic: 'Tu tema secreto', discuss: 'Comenten las pistas',
    vote: 'Voten para encontrar al infiltrado', revealResult: 'Ver resultado', correct: 'Correcto', skip: 'Saltar',
    nextTurn: 'Siguiente turno', time: 'Tiempo restante', round: 'Ronda', score: 'Puntos', winner: 'Fin del juego',
    restart: 'Jugar otra vez', menu: 'Menú principal', language: 'Idioma', sound: 'Efectos de sonido',
    soundDesc: 'Sonidos sutiles de interfaz', music: 'Música', musicDesc: 'Música ambiental suave', roundDuration: 'Duración del turno', roundDurationDesc: 'Elige cuánto dura cada turno.', restoreTitle: '¿Continuar la última partida?', restoreDesc: 'FABLE guardó tu partida en este dispositivo.', resumeSaved: 'Reanudar partida', discardSaved: 'Borrar guardado', noNotifications: 'Sin notificaciones', noNotificationsDesc: 'FABLE no solicita permisos de notificación.',
    chooseTheme: 'Elige tu ambiente', themeDesc: 'Diez mundos visuales guardados en este dispositivo.',
    about: 'Acerca de FABLE', aboutDesc: 'Juegos sin conexión para compartir un solo dispositivo.',
    change: 'Cambiar', version: 'Versión', repository: 'Repositorio de GitHub', downloadApk: 'Descargar APK para Android', releaseNotes: 'Notas de la versión en GitHub', navigation: 'Navegación principal', homeAccessibility: 'Inicio de FABLE', statusOff: 'DESACTIVADO',
    minPlayers: 'Mínimo de jugadores', namePlaceholder: 'Nombre del jugador', duplicate: 'Los nombres deben ser únicos.', nameRequired: 'Cada jugador debe tener un nombre.', nameTooLong: 'El nombre debe tener 24 caracteres o menos.',
    addAtLeast: 'Añade al menos', startHint: 'Un solo teléfono para todos. Pásalo cuando se indique.',
    outsiderCaught: '¡El grupo encontró al infiltrado!', outsiderWon: 'El infiltrado sobrevivió a la votación.',
    correctGuess: '¡Correcto!', wordPrompt: 'Describe la palabra sin decirla.',
    whoPrompt: 'Todos ven la identidad excepto quien sostiene el teléfono.', nightPhase:'Fase de noche', mafiaChoose:'La Mafia elige a una persona.', doctorChoose:'Elige a quién proteger esta noche.', detectiveChoose:'Elige a alguien para investigar.', sleep:'Volver a dormir', daybreak:'Amanece', noOneOut:'Nadie fue eliminado.', playerOut:'{name} fue eliminado.', townVictory:'¡Gana el pueblo!', mafiaVictory:'¡Gana la Mafia!', finalGuess:'Un último intento', guessPrompt:'Escribe tu respuesta', sendGuess:'Enviar respuesta', outsiderVictory:'¡El infiltrado adivinó el tema y gana!', groupVictory:'¡Gana el grupo!', guessWrong:'No es correcto. Inténtalo otra vez.', whoCorrect:'¡Respuesta correcta!', wordPass:'Pasa el teléfono a quien dará las pistas.', wordTap:'Toca para ver la palabra en privado.', wordHide:'Oculta la palabra y comienza.', teamA:'Equipo A', teamB:'Equipo B', describeWord:'Da pistas sin decir la palabra.', turnFinished:'Terminó el turno.',
    mafiaPrompt: 'Pasa el teléfono en privado a cada jugador. Recuerda tu papel y escóndelo.',
    outsidePrompt: 'Una persona no conocerá el tema. Den pistas sin decirlo.', cluePrompt:'Da una pista breve sobre el tema sin nombrarlo.',
    settingsTitle: 'Personaliza FABLE', moreTitle: 'Más sobre FABLE', masterVolume:'Volumen principal', musicLevel:'Volumen de música', effectsLevel:'Volumen de efectos', ambientLevel:'Volumen ambiental', muteAll:'Silenciar todo', volumeDesc:'Ajusta los niveles de sonido.', performanceMode:'Perfil de rendimiento', performanceDesc:'Elige el equilibrio visual para tu dispositivo.', automatic:'Automático', ultra:'Ultra', high:'Alto', balanced:'Equilibrado', batterySaver:'Ahorro de batería', reduceMotion:'Reducir movimiento', reduceMotionDesc:'Usar transiciones más suaves.', highContrast:'Alto contraste', highContrastDesc:'Resaltar textos y bordes de controles.', largeUi:'Interfaz más grande', largeUiDesc:'Ampliar los botones y textos principales.', reducedTransparency:'Reducir transparencia', reducedTransparencyDesc:'Usar paneles más sólidos y legibles.', ambientParticles:'Partículas ambientales', ambientParticlesDesc:'Una capa ligera de estrellas y polvo.',
    leaveTitle: '¿Salir de esta partida?', leaveWarning: 'Perderás la ronda actual. ¿Seguro que quieres salir?', stay: 'Seguir jugando', leaveGame: 'Salir del juego', pause: 'Pausa', resume: 'Reanudar', pausedTitle: 'Partida en pausa', pausedDesc: 'El temporizador está detenido. Tómate tu tiempo.',
  },
} as const;
type CopyKey = keyof typeof COPY.en;
const THEME_NAMES: Readonly<Record<LocaleLanguage, Record<ThemeId, string>>> = {
  en: { darkNeon:'Dark Neon', purpleGalaxy:'Purple Galaxy', midnight:'Midnight', royalGold:'Royal Gold', oceanBlue:'Ocean Blue', crimsonBlood:'Crimson Blood', emeraldForest:'Emerald Forest', cyberpunk:'Cyberpunk', sunset:'Sunset', iceCrystal:'Ice Crystal' },
  ar: { darkNeon:'النيون الداكن', purpleGalaxy:'المجرة البنفسجية', midnight:'منتصف الليل', royalGold:'الذهب الملكي', oceanBlue:'أزرق المحيط', crimsonBlood:'دم قرمزي', emeraldForest:'غابة الزمرد', cyberpunk:'سايبربانك', sunset:'الغروب', iceCrystal:'بلّور الجليد' },
  fr: { darkNeon:'Néon sombre', purpleGalaxy:'Galaxie violette', midnight:'Minuit', royalGold:'Or royal', oceanBlue:'Bleu océan', crimsonBlood:'Sang cramoisi', emeraldForest:'Forêt émeraude', cyberpunk:'Cyberpunk', sunset:'Coucher de soleil', iceCrystal:'Cristal de glace' },
  es: { darkNeon:'Neón oscuro', purpleGalaxy:'Galaxia púrpura', midnight:'Medianoche', royalGold:'Oro real', oceanBlue:'Azul océano', crimsonBlood:'Sangre carmesí', emeraldForest:'Bosque esmeralda', cyberpunk:'Cyberpunk', sunset:'Atardecer', iceCrystal:'Cristal de hielo' },
};

export function App(): JSX.Element {
  const { themeId, theme, initialized: themeReady, initialize: initTheme, setTheme } = useTheme();
  const { language, direction, initialized: localeReady, initialize: initLocale, setLanguage } = useLocalization();
  const { initialized: navReady, initialize: initNavigation } = useNavigation();
  const { settings: engineSettings, initialized: settingsReady, initialize: initSettings, setVolume, setMasterMuted, updateAccessibility, setPerformanceMode } = useSettings();
  const [tab, setTab] = useState<Tab>('home');
  const [game, setGame] = useState<GameId | null>(null);
  const [players, setPlayers] = useState<Player[]>([{id:1,name:'Alex'},{id:2,name:'Sam'},{id:3,name:'Jordan'},{id:4,name:'Taylor'}]);
  const [session, setSession] = useState<Session | null>(null);
  const [recovery, setRecovery] = useState<SavedGame | null>(null);
  const [recoveryReady, setRecoveryReady] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [nameError, setNameError] = useState('');
  const [sound, setSound] = useState(true);
  const [music, setMusic] = useState(false);
  const [timerDurations, setTimerDurations] = useState<Record<GameId, number>>(DEFAULT_TIMER_SECONDS);
  const [nightSelection, setNightSelection] = useState<number | null>(null);
  const [guessInput, setGuessInput] = useState('');
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [paused, setPaused] = useState(false);
  const [seconds, setSeconds] = useState(45);
  const c = COPY[language] as Record<CopyKey,string>;
  const gameNames: Record<GameId,string> = language==='ar'
    ? {mafia:'مافيا',outside:'برا السالفة',who:'مين أنا؟',word:'خمن الكلمة'}
    : language==='fr' ? {mafia:'Mafia',outside:'Hors sujet',who:'Qui suis-je ?',word:'Devine le mot'}
    : language==='es' ? {mafia:'Mafia',outside:'Fuera de tema',who:'¿Quién soy?',word:'Adivina la palabra'}
    : {mafia:'Mafia',outside:'Outside the Story',who:'Who Am I?',word:'Guess the Word'};
  const descriptions: Record<GameId,string> = language==='ar'
    ? {mafia:'خداع وتحالفات وأدوار سرية',outside:'مين بيعرف الموضوع ومين برا السالفة؟',who:'خمن هويتك من أسئلة أصحابك',word:'اشرح الكلمة وخلي فريقك يخمن'}
    : language==='fr' ? {mafia:'Rôles secrets et déduction',outside:'Qui connaît le sujet et qui est intrus ?',who:'Devinez votre identité',word:'Faites deviner le mot à votre équipe'}
    : language==='es' ? {mafia:'Roles secretos y deducción',outside:'Quién conoce el tema y quién es el infiltrado',who:'Adivina tu identidad',word:'Ayuda a tu equipo a adivinar la palabra'}
    : {mafia:'Secret roles, alliances and deduction',outside:'Who knows the topic — and who is outside?',who:'Guess your identity from clever questions',word:'Describe the word. Help your team guess.'};
  const minPlayers = game ? GAME_INFO[game].min : 4;
  const currentPlayer = session?.players[session.index];
  const currentNightPlayer = session && session.nightQueue.length > 0 ? session.players.find(player => player.id === session.nightQueue[session.nightIndex]) : undefined;
  const currentVotePlayer = session && session.voteQueue.length > 0 ? session.players.find(player => player.id === session.voteQueue[session.voteIndex]) : undefined;
  const currentNightRole = session && currentNightPlayer ? session.roles.find(role => role.playerId === String(currentNightPlayer.id))?.role ?? 'citizen' : 'citizen';
  const currentNightRoleLabel = ({ mafia: c.mafia, doctor: c.doctor, detective: c.detective, citizen: c.citizen })[currentNightRole];
  const currentMafiaTargets = session && currentNightRole === 'mafia'
    ? new Set(getMafiaTargets(session.alive.map(String), session.roles))
    : null;
  const currentMafiaRole = session?.game === 'mafia' && currentPlayer
    ? session.roles.find(role => role.playerId === String(currentPlayer.id))?.role ?? 'citizen'
    : null;
  const currentMafiaAllies = session && currentPlayer && currentMafiaRole === 'mafia'
    ? session.players.filter(player => player.id !== currentPlayer.id && session.roles.some(role => role.playerId === String(player.id) && role.role === 'mafia'))
    : [];
  const themeOptions = useMemo(() => THEME_IDS.map(id => ({id, name:THEME_NAMES[language][id]})), [language]);

  useEffect(() => {
    let active = true;
    const hydrate = async (): Promise<void> => {
      const [saved, savedGame] = await Promise.all([
        storageService.get<Preferences>(PREF_KEY),
        storageService.get<unknown>(ACTIVE_GAME_KEY),
      ]);
      await Promise.all([initTheme(saved?.theme), initLocale(saved?.language), initNavigation(), initSettings()]);
      if (active && typeof saved?.sound === 'boolean') setSound(saved.sound);
      if (active && typeof saved?.music === 'boolean') setMusic(saved.music);
      if (active && saved?.timerDurations && typeof saved.timerDurations === 'object') {
        const restoredDurations = { ...DEFAULT_TIMER_SECONDS };
        for (const id of Object.keys(DEFAULT_TIMER_SECONDS) as GameId[]) {
          const duration = saved.timerDurations[id];
          if (typeof duration === 'number' && duration >= 30 && duration <= 180 && duration % 15 === 0) {
            restoredDurations[id] = duration;
          }
        }
        setTimerDurations(restoredDurations);
      }
      if (active) {
        const validSave = restoreSavedGame(savedGame);
        if (validSave && validSave.session.stage !== 'result') setRecovery(validSave);
        else if (savedGame !== null) void storageService.remove(ACTIVE_GAME_KEY);
        setRecoveryReady(true);
      }
    };
    void hydrate().catch(() => undefined);
    return () => { active = false; };
  }, [initLocale, initNavigation, initSettings, initTheme]);

  useEffect(() => {
    if (!recoveryReady || recovery) return;
    if (!session || session.stage === 'result') {
      void storageService.remove(ACTIVE_GAME_KEY);
      return;
    }
    void storageService.set<SavedGame>(ACTIVE_GAME_KEY, {
      session: { ...session, seconds },
      savedAt: Date.now(),
    });
  }, [recovery, recoveryReady, session, seconds]);

  const recoveryDialogOpen = recovery !== null && session === null;
  const activeDialogOpen = confirmLeave || (paused && session?.stage === 'round') || recoveryDialogOpen;

  useEffect(() => {
    if (!activeDialogOpen) return;
    const dialog = document.querySelector<HTMLElement>('[role="dialog"]');
    if (!dialog) return;

    const previouslyFocused = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    const getFocusable = (): HTMLElement[] =>
      Array.from(dialog.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )).filter(element => element.getAttribute('aria-hidden') !== 'true');

    getFocusable()[0]?.focus();

    const handleDialogKeys = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        if (confirmLeave) {
          event.preventDefault();
          setConfirmLeave(false);
          return;
        }
        if (paused) {
          event.preventDefault();
          setPaused(false);
          return;
        }
      }

      if (event.key !== 'Tab') return;
      const focusable = getFocusable();
      if (focusable.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', handleDialogKeys);
    return () => {
      window.removeEventListener('keydown', handleDialogKeys);
      if (previouslyFocused?.isConnected) previouslyFocused.focus();
    };
  }, [activeDialogOpen, confirmLeave, paused]);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = direction;
  }, [direction, language]);

  useEffect(() => {
    if (!music) {
      stopAmbientMusic();
      return;
    }
    const unlockMusic = (): void => startAmbientMusic(themeId);
    document.addEventListener('pointerdown', unlockMusic, { once: true });
    return () => document.removeEventListener('pointerdown', unlockMusic);
  }, [music, themeId]);

  useEffect(() => {
    const soundSettings = engineSettings.sound;
    setAudioMix({
      master: soundSettings.masterMuted ? 0 : soundSettings.masterVolume,
      music: music ? soundSettings.musicVolume : 0,
      sfx: sound ? soundSettings.sfxVolume : 0,
      ambient: soundSettings.ambientVolume,
    });
  }, [engineSettings.sound, music, sound]);

  useEffect(() => () => stopAmbientMusic(), []);

  useEffect(() => {
    if (!session) return;
    const cue = GAME_CUE_BY_STAGE[session.stage];
    if (cue) playGameCue(cue, sound);
  }, [session, sound]);


  useEffect(() => {
    const pauseWhenHidden = (): void => {
      if (document.hidden && session?.stage === 'round') setPaused(true);
    };
    document.addEventListener('visibilitychange', pauseWhenHidden);
    return () => document.removeEventListener('visibilitychange', pauseWhenHidden);
  }, [session?.stage]);

  useEffect(() => {
    if (!session || session.stage !== 'round' || paused || confirmLeave) return;
    if (seconds <= 0) {
      if (session.game === 'mafia' || session.game === 'outside') {
        const voteQueue = session.game === 'mafia' ? session.alive : session.players.map(player => player.id);
        setSession({ ...session, stage: 'vote-handoff', voteQueue, voteIndex: 0, votes: [] });
      } else if (session.game === 'who') {
        setSession({ ...session, stage: 'result', resultMessage: session.secret, winner: 'draw' });
      } else {
        const nextTurn = getNextWordTurn(session.players.length, session.index, session.round);
        if (nextTurn.finished) {
          const winner = session.teamScores[0] === session.teamScores[1]
            ? 'draw'
            : session.teamScores[0] > session.teamScores[1] ? 'team-a' : 'team-b';
          setSession({ ...session, stage: 'result', winner, resultMessage: c.turnFinished });
        } else {
          setSession({
            ...session,
            stage: 'word-handoff',
            index: nextTurn.index,
            round: nextTurn.round,
            seconds: timerDurations.word,
          });
          setSeconds(timerDurations.word);
        }
      }
      return;
    }
    const timer = window.setTimeout(() => setSeconds(value => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [session, seconds, c.turnFinished, paused, confirmLeave, timerDurations]);

  const savePrefs = (patch: Partial<Preferences>): void => {
    void storageService.set(PREF_KEY, { theme: themeId, language, sound, music, timerDurations, ...patch });
  };
  const updateGameTimer = (value: number): void => {
    if (!game || value < 30 || value > 180 || value % 15 !== 0) return;
    const next = { ...timerDurations, [game]: value };
    setTimerDurations(next);
    savePrefs({ timerDurations: next });
  };
  const changeLanguage = (value: LocaleLanguage): void => { void setLanguage(value); savePrefs({ language: value }); };
  const changeTheme = (value: ThemeId): void => { void setTheme(value); if (music) startAmbientMusic(value); savePrefs({ theme: value }); };
  const openGame = (id: GameId): void => { setGame(id); setSession(null); setTab('home'); setNameError(''); setGuessInput(''); };
  const updatePlayer = (id: number, name: string): void => setPlayers(list => list.map(player => player.id === id ? { ...player, name } : player));
  const addPlayer = (): void => setPlayers(list => [...list, { id: Math.max(0, ...list.map(player => player.id)) + 1, name: '' }]);
  const removePlayer = (id: number): void => setPlayers(list => list.length > GAME_INFO[game ?? 'mafia'].min ? list.filter(player => player.id !== id) : list);

  const beginGame = (): void => {
    const clean = players.map(player => ({ ...player, name: player.name.trim() }));
    if (clean.length < minPlayers) {
      setNameError(c.addAtLeast + ' ' + minPlayers + ' ' + c.players.toLowerCase());
      return;
    }
    if (clean.some(player => !player.name)) {
      setNameError(c.nameRequired);
      return;
    }
    if (clean.some(player => player.name.length > 24)) {
      setNameError(c.nameTooLong);
      return;
    }
    if (new Set(clean.map(player => player.name.toLocaleLowerCase())).size !== clean.length) {
      setNameError(c.duplicate);
      return;
    }
    const selectedGame = game ?? 'mafia';
    const outsider = Math.floor(Math.random() * clean.length);
    const roles = selectedGame === 'mafia'
      ? assignMafiaRoles(clean.map(player => ({ id: String(player.id), name: player.name })))
      : [];
    const secret = selectedGame === 'outside'
      ? pickRandom(TOPIC_BANKS[language])
      : selectedGame === 'who'
        ? pickRandom(IDENTITY_BANKS[language])
        : selectedGame === 'word'
          ? pickRandom(WORD_BANKS[language])
          : '';
    const initialStage: Stage = selectedGame === 'word' ? 'word-handoff' : 'handoff';
    const playerIds = clean.map(player => player.id);
    const nextSession: Session = {
      game: selectedGame,
      players: clean,
      stage: initialStage,
      index: 0,
      secret,
      outsider,
      votes: [],
      voteIndex: 0,
      voteQueue: playerIds,
      scores: clean.map(() => 0),
      teamScores: [0, 0],
      roles,
      alive: playerIds,
      nightQueue: playerIds,
      nightIndex: 0,
      nightActions: { mafiaTargets: [], doctorSave: null, detectiveTarget: null },
      dayResult: '',
      resultMessage: '',
      winner: null,
      attempts: 0,
      seconds: timerDurations[selectedGame],
      round: 1,
    };
    playGameCue('start', sound);
    setSession(nextSession);
    setPaused(false);
    setSeconds(nextSession.seconds);
    setRevealed(false);
    setNightSelection(null);
    setGuessInput('');
    setNameError('');
  };

  const startVoting = (current: Session): void => {
    const voteQueue = current.game === 'mafia' ? current.alive : current.players.map(player => player.id);
    setSession({ ...current, stage: 'vote-handoff', voteQueue, voteIndex: 0, votes: [] });
  };

  const advance = (): void => {
    if (!session) return;
    if (session.stage === 'handoff') {
      setRevealed(false);
      setSession({ ...session, stage: 'reveal' });
      return;
    }
    if (session.stage === 'reveal') {
      if (session.index < session.players.length - 1) {
        setSession({ ...session, stage: 'handoff', index: session.index + 1 });
        setRevealed(false);
        return;
      }
      if (session.game === 'mafia') {
        setSession({ ...session, stage: 'night-handoff', nightQueue: session.alive, nightIndex: 0 });
        setSeconds(timerDurations.mafia);
      } else if (session.game === 'outside') {
        setSession({ ...session, stage: 'clue-handoff', index: 0 });
        setSeconds(0);
      } else {
        setSession({ ...session, stage: 'round', index: 0 });
        setSeconds(timerDurations[session.game]);
      }
      return;
    }
    if (session.stage === 'round' && session.game === 'outside') startVoting(session);
  };

  const recordNightAction = (): void => {
    if (!session || !currentNightPlayer) return;
    const assignment = session.roles.find(role => role.playerId === String(currentNightPlayer.id));
    const role = assignment?.role ?? 'citizen';
    const actions: NightActions = { ...session.nightActions };
    if ((role === 'mafia' || role === 'doctor' || role === 'detective') && nightSelection === null) return;
    if (role === 'mafia' && nightSelection !== null) actions.mafiaTargets = [...actions.mafiaTargets, nightSelection];
    if (role === 'doctor') actions.doctorSave = nightSelection;
    if (role === 'detective') actions.detectiveTarget = nightSelection;

    const nextNightIndex = session.nightIndex + 1;
    setNightSelection(null);
    setRevealed(false);
    if (nextNightIndex < session.nightQueue.length) {
      setSession({ ...session, nightActions: actions, nightIndex: nextNightIndex, stage: 'night-handoff' });
      return;
    }

    const aliveIds = session.alive.map(String);
    const mafiaVote = tallyVotes(actions.mafiaTargets.map(String), aliveIds);
    const eliminated = resolveNight(mafiaVote.winnerId, actions.doctorSave === null ? null : String(actions.doctorSave), aliveIds);
    const aliveAfter = session.alive.filter(id => String(id) !== eliminated);
    const winner = getMafiaWinner(aliveAfter.map(String), session.roles);
    const eliminatedPlayer = session.players.find(player => String(player.id) === eliminated);
    const dayResult = eliminatedPlayer
      ? c.playerOut.replace('{name}', eliminatedPlayer.name)
      : c.noOneOut;
    setSession({
      ...session,
      alive: aliveAfter,
      stage: winner ? 'result' : 'round',
      nightActions: { mafiaTargets: [], doctorSave: null, detectiveTarget: null },
      nightIndex: 0,
      nightQueue: aliveAfter,
      dayResult,
      resultMessage: winner === 'town' ? c.townVictory : winner === 'mafia' ? c.mafiaVictory : '',
      winner,
      voteQueue: aliveAfter,
      voteIndex: 0,
      votes: [],
    });
    setSeconds(timerDurations.mafia);
  };

  const castVote = (targetId: number): void => {
    if (!session) return;
    const votes = [...session.votes, targetId];
    const nextIndex = session.voteIndex + 1;
    if (nextIndex < session.voteQueue.length) {
      setSession({ ...session, votes, voteIndex: nextIndex, stage: 'vote-handoff' });
      return;
    }

    if (session.game === 'outside') {
      const result = resolveOutsideVote(
        votes.map(String),
        session.players.map(player => String(player.id)),
        String(session.players[session.outsider]?.id ?? ''),
      );
      setSession({
        ...session,
        votes,
        voteIndex: nextIndex,
        stage: result.outsiderCaught ? 'outsider-guess-handoff' : 'result',
        winner: result.outsiderCaught ? null : 'outsider',
        resultMessage: result.outsiderCaught ? c.outsiderCaught : c.outsiderWon,
      });
      setGuessInput('');
      return;
    }

    const result = tallyVotes(votes.map(String), session.alive.map(String));
    const eliminatedId = result.winnerId;
    const aliveAfter = eliminatedId === null
      ? session.alive
      : session.alive.filter(id => String(id) !== eliminatedId);
    const eliminatedPlayer = eliminatedId === null
      ? undefined
      : session.players.find(player => String(player.id) === eliminatedId);
    const winner = getMafiaWinner(aliveAfter.map(String), session.roles);
    const dayResult = eliminatedPlayer
      ? c.playerOut.replace('{name}', eliminatedPlayer.name)
      : c.noOneOut;
    if (winner) {
      setSession({
        ...session,
        votes,
        alive: aliveAfter,
        stage: 'result',
        winner,
        resultMessage: winner === 'town' ? c.townVictory : c.mafiaVictory,
        dayResult,
      });
      return;
    }
    setSession({
      ...session,
      votes: [],
      voteIndex: 0,
      voteQueue: aliveAfter,
      alive: aliveAfter,
      stage: 'night-handoff',
      nightQueue: aliveAfter,
      nightIndex: 0,
      nightActions: { mafiaTargets: [], doctorSave: null, detectiveTarget: null },
      dayResult,
      round: session.round + 1,
    });
    setSeconds(timerDurations.mafia);
  };

  const submitOutsiderGuess = (): void => {
    if (!session) return;
    const correct = evaluateOutsiderGuess(session.secret, guessInput);
    setSession({
      ...session,
      stage: 'result',
      winner: correct ? 'outsider' : 'group',
      resultMessage: correct ? c.outsiderVictory : c.groupVictory,
    });
  };

  const submitWhoGuess = (): void => {
    if (!session || guessInput.trim().length === 0) return;
    const correct = evaluateOutsiderGuess(session.secret, guessInput);
    if (correct) {
      setSession({ ...session, stage: 'result', winner: 'group', resultMessage: c.whoCorrect });
      return;
    }
    const attempts = session.attempts + 1;
    setGuessInput('');
    setSession({
      ...session,
      attempts,
      stage: attempts >= 3 ? 'result' : 'round',
      winner: attempts >= 3 ? 'draw' : null,
      resultMessage: attempts >= 3 ? session.secret : c.guessWrong,
    });
  };

  const scoreWord = (correct: boolean): void => {
    if (!session) return;
    const teamScores: [number, number] = [...session.teamScores];
    if (correct) teamScores[session.index % 2] = (teamScores[session.index % 2] ?? 0) + 1;

    const nextWord = chooseNextWord(WORD_BANKS[language], session.secret);
    const nextTurn = getNextWordTurn(session.players.length, session.index, session.round);
    if (nextTurn.finished) {
      const winner = teamScores[0] === teamScores[1]
        ? 'draw'
        : teamScores[0] > teamScores[1] ? 'team-a' : 'team-b';
      setSession({
        ...session,
        teamScores,
        secret: nextWord,
        stage: 'result',
        winner,
        resultMessage: c.turnFinished,
      });
      setSeconds(0);
      setRevealed(false);
      return;
    }

    setSession({
      ...session,
      teamScores,
      secret: nextWord,
      stage: 'word-handoff',
      index: nextTurn.index,
      round: nextTurn.round,
      seconds: timerDurations.word,
    });
    setSeconds(timerDurations.word);
    setRevealed(false);
  };

  const restart = (): void => {
    setPaused(false);
    setSession(null);
    setGame(null);
    setTab('home');
    setRevealed(false);
    setGuessInput('');
    setNightSelection(null);
  };

  const ready = themeReady&&localeReady&&navReady&&settingsReady;
  if(!ready)return <main className="app-shell app-shell--boot" data-theme={theme.id} style={getThemeStyle(theme)}><img className="boot-logo" src="/brand/fable-mark.svg" alt="FABLE"/><strong>FABLE</strong><span className="boot-progress"><i/></span></main>;

  const backToHome=():void=>{setPaused(false);setSession(null);setGame(null);setTab('home');};
  return (
    <main className="fable-app" data-theme={theme.id} data-reduce-motion={engineSettings.accessibility.reduceMotion} data-high-contrast={engineSettings.accessibility.highContrast} data-large-ui={engineSettings.accessibility.largeUi} data-reduced-transparency={engineSettings.accessibility.reducedTransparency} data-performance-mode={engineSettings.performanceMode} style={getThemeStyle(theme)} dir={direction} onClick={event=>{if((event.target as HTMLElement).closest?.("button"))playUiSound(sound);}}>
      <div className="app-atmosphere" aria-hidden="true"><i/><i/><i/></div>
      <header className={`mobile-header${!game && tab === 'home' ? ' mobile-header--home' : ''}`}>
        <button className="brand-lockup" onClick={backToHome} aria-label={c.homeAccessibility}>
          <img src="/brand/fable-mark.svg" alt="" /><span>FABLE</span>
        </button>
        <div className="header-actions">
          <span className="offline-pill"><i/>{c.offline}</span>
          <button className="icon-button" aria-label={c.settings} onClick={()=>{if(session){setConfirmLeave(true);return;}setTab('settings');setGame(null);}}><AppIcon name="settings" size={19}/></button>
        </div>
      </header>

      {session && game ? (
        <section className={`game-screen game-screen--${GAME_INFO[game].color}`}>
          <button className="back-link" onClick={()=>setConfirmLeave(true)}><AppIcon name="arrow-left"/> {c.back}</button>
          <div className={'game-heading game-heading--'+GAME_INFO[game].color}>
            <span
              aria-hidden="true"
              className={'game-heading-art game-heading-art--'+GAME_INFO[game].color}
            />
            <div className="game-heading-copy">
              <small>{c.universe}</small>
              <p>{gameNames[game]}</p>
            </div>
            <span className="game-heading-status"><i/> {c.offline}</span>
          </div>
          <CinematicWorld
            themeId={themeId}
            variant={game}
            primary={theme.colors.primary}
            secondary={theme.colors.secondary}
            accent={theme.colors.accent}
            performanceMode={engineSettings.performanceMode}
            reduceMotion={engineSettings.accessibility.reduceMotion}
            disabled={false}
            compact
          />
          {session.stage === 'handoff' ? (
            <div className="play-card glass-card">
              <span className="step-label">{String(session.index+1).padStart(2,'0')} / {session.players.length}</span>
              <h1>{c.pass}</h1><strong className="player-name">{currentPlayer?.name}</strong><p>{c.startHint}</p>
              <button className="primary-action" onClick={() => setSession({...session,stage:'reveal'})}>{c.ready} <AppIcon name="arrow-right"/></button>
            </div>
          ) : session.stage === 'reveal' ? (
            <div className="play-card glass-card reveal-card">
              <p className="step-label">{currentPlayer?.name}</p><h1>{c.reveal}</h1>
              <button className={'secret-card '+(revealed?'is-revealed':'')} onClick={()=>setRevealed(true)}>
                {revealed ? (game==='mafia'
                  ? ({mafia:c.mafia,doctor:c.doctor,detective:c.detective,citizen:c.citizen}[session.roles.find(role=>role.playerId===String(currentPlayer?.id))?.role??'citizen'])
                  : game==='outside' ? (session.index===session.outsider?c.outsider:session.secret)
                  : game==='who' ? (session.index===session.outsider?'???':session.secret) : <AppIcon name="sparkle" size={34}/>) : <AppIcon name="sparkle" size={34}/>}
              </button>
              {revealed && currentMafiaRole === 'mafia' && currentMafiaAllies.length > 0 && (
                <div className="mafia-allies" aria-live="polite">
                  <strong>{c.mafiaAllies}</strong>
                  <span>{currentMafiaAllies.map(player => player.name).join(' · ')}</span>
                </div>
              )}
              <p>{game==='mafia'?c.mafiaPrompt:game==='outside'?c.outsidePrompt:game==='who'?(session.index===session.outsider?c.whoPrompt:c.identityHint.replace('{name}',session.players[session.outsider]?.name??'')):c.wordPrompt}</p>
              {revealed&&<button className="primary-action" onClick={()=>{setRevealed(false);advance();}}>{session.index===session.players.length-1?c.next:c.hide} <AppIcon name="arrow-right"/></button>}
            </div>
          ) : session.stage === 'clue-handoff' ? (
            <div className="play-card glass-card">
              <span className="step-label">{c.discuss} · {session.index + 1}/{session.players.length}</span>
              <h1>{c.pass}</h1>
              <strong className="player-name">{currentPlayer?.name}</strong>
              <p>{c.outsidePrompt}</p>
              <button className="primary-action" onClick={() => setSession({ ...session, stage: 'clue-turn' })}>
                {c.ready} <AppIcon name="arrow-right"/>
              </button>
            </div>
          ) : session.stage === 'clue-turn' ? (
            <div className="play-card glass-card">
              <span className="step-label">{c.discuss} · {session.index + 1}/{session.players.length}</span>
              <p className="player-name">{currentPlayer?.name}</p>
              <h1>{c.cluePrompt}</h1>
              <p>{c.outsidePrompt}</p>
              <button className="primary-action" onClick={() => {
                if (session.index < session.players.length - 1) {
                  setSession({ ...session, stage: 'clue-handoff', index: session.index + 1 });
                  return;
                }
                setSession({ ...session, stage: 'round', index: 0, seconds: timerDurations.outside });
                setSeconds(timerDurations.outside);
              }}>
                {session.index === session.players.length - 1 ? c.discuss : c.nextTurn}
                <AppIcon name="arrow-right"/>
              </button>
            </div>
          ) : session.stage === 'night-handoff' ? (
            <div className="play-card glass-card">
              <span className="step-label">{c.nightPhase} · {session.nightIndex+1}/{session.nightQueue.length}</span>
              <h1>{c.pass}</h1><strong className="player-name">{currentNightPlayer?.name}</strong>
              <p>{c.mafiaPrompt}</p>{session.dayResult&&<p className="round-note">{session.dayResult}</p>}
              <button className="primary-action" disabled={!currentNightPlayer} onClick={()=>{setNightSelection(null);setSession({...session,stage:'night-action'});}}>{c.ready} <AppIcon name="arrow-right"/></button>
            </div>
          ) : session.stage === 'night-action' ? (
            <div className="play-card glass-card">
              <span className="step-label">{c.nightPhase} · {currentNightPlayer?.name}</span>
              <h1>{currentNightRoleLabel}</h1>
              <p>{currentNightRole==='mafia'?c.mafiaChoose:currentNightRole==='doctor'?c.doctorChoose:currentNightRole==='detective'?c.detectiveChoose:c.sleep}</p>
              {currentNightRole==='mafia'||currentNightRole==='doctor'||currentNightRole==='detective' ? (
                <div className="vote-list">{session.players.filter(p=>session.alive.includes(p.id)&&(currentNightRole==='doctor'||p.id!==currentNightPlayer?.id)&&(currentNightRole!=='mafia'||currentMafiaTargets?.has(String(p.id))===true)).map(p=>(
                  <button key={p.id} className={'vote-option'+(nightSelection===p.id?' selected':'')} onClick={()=>setNightSelection(p.id)}>{p.name}<span><AppIcon name={nightSelection===p.id?'check':'circle'} size={15}/></span></button>
                ))}</div>
              ) : <p>{c.sleep}</p>}
              {currentNightRole==='detective'&&nightSelection!==null&&<p className="investigation-result">{getInvestigationAlignment(session.roles.find(role=>role.playerId===String(nightSelection))?.role??'citizen') === 'mafia' ? c.mafia : c.citizen}</p>}
              <button className="primary-action" disabled={(currentNightRole==='mafia'||currentNightRole==='doctor'||currentNightRole==='detective')&&nightSelection===null} onClick={recordNightAction}>{currentNightRole==='citizen'?c.sleep:c.next} <AppIcon name="arrow-right"/></button>
            </div>
          ) : session.stage === 'word-handoff' ? (
            <div className="play-card glass-card">
              <span className="step-label">{c.round} {session.round} · {session.index%2===0?c.teamA:c.teamB}</span>
              <h1>{c.pass}</h1><strong className="player-name">{currentPlayer?.name}</strong><p>{c.wordPass}</p>
              <button className="primary-action" onClick={()=>{setRevealed(false);setSession({...session,stage:'word-reveal'});}}>{c.ready} <AppIcon name="arrow-right"/></button>
            </div>
          ) : session.stage === 'word-reveal' ? (
            <div className="play-card glass-card">
              <span className="step-label">{currentPlayer?.name} · {session.index%2===0?c.teamA:c.teamB}</span><h1>{c.wordTap}</h1>
              <button className={'secret-card '+(revealed?'is-revealed':'')} onClick={()=>setRevealed(true)}>{revealed?session.secret:<AppIcon name="sparkle" size={34}/>}</button>
              {revealed&&<button className="primary-action" onClick={()=>{setRevealed(false);setSession({...session,stage:'round'});}}>{c.wordHide} <AppIcon name="arrow-right"/></button>}
            </div>
          ) : session.stage === 'round' ? (
            <div className="play-card glass-card">
              <div className="round-topline"><span className="step-label">{c.round} {session.round}</span><button type="button" className="pause-action" onClick={()=>setPaused(true)}>{c.pause}</button></div>
              {game==='outside' ? <>
                <h1>{c.discuss}</h1><div className="timer-ring"><strong>{seconds}</strong><small>{c.time}</small></div>
                <p>{c.outsidePrompt}</p><button className="primary-action" onClick={()=>startVoting(session)}>{c.vote} <AppIcon name="arrow-right"/></button>
              </> : game==='mafia' ? <>
                <h1>{c.daybreak}</h1><p className="round-note">{session.dayResult}</p>
                <div className="timer-ring"><strong>{seconds}</strong><small>{c.time}</small></div>
                <p>{c.startHint}</p><button className="primary-action" onClick={()=>startVoting(session)}>{c.vote} <AppIcon name="arrow-right"/></button>
              </> : game==='who' ? <>
                <h1>{session.players[session.outsider]?.name}</h1><p>{c.whoPrompt}</p>{session.resultMessage===c.guessWrong&&<p className="error-text" role="status">{c.guessWrong}</p>}
                <input className="guess-input" value={guessInput} onChange={event=>setGuessInput(event.target.value)} placeholder={c.guessPrompt} aria-label={c.guessPrompt}/>
                <button className="primary-action full-width" disabled={!guessInput.trim()} onClick={submitWhoGuess}>{c.sendGuess} <AppIcon name="arrow-right"/></button>
                <button className="quiet-action" onClick={()=>setSession({...session,stage:'result',winner:'draw',resultMessage:session.secret})}>{c.skip}</button>
              </> : <>
                <p className="team-indicator">{session.index%2===0?c.teamA:c.teamB} · {currentPlayer?.name}</p>
                <div className="timer-ring"><strong>{seconds}</strong><small>{c.time}</small></div><p>{c.describeWord}</p>
                <div className="round-actions"><button className="secondary-action" onClick={()=>scoreWord(false)}>{c.skip}</button><button className="primary-action" onClick={()=>scoreWord(true)}>{c.correct} <AppIcon name="check"/></button></div>
                <p className="team-scoreline">{c.teamA} {session.teamScores[0]} — {session.teamScores[1]} {c.teamB}</p>
              </>}
            </div>
          ) : session.stage === 'vote-handoff' ? (
            <div className="play-card glass-card"><span className="step-label">{c.players} · {session.voteIndex+1}/{session.voteQueue.length}</span>
              <h1>{c.pass}</h1><strong className="player-name">{currentVotePlayer?.name}</strong><p>{c.votePrivate}</p>
              <button className="primary-action" onClick={()=>setSession({...session,stage:'vote'})}>{c.ready} <AppIcon name="arrow-right"/></button>
            </div>
          ) : session.stage === 'vote' ? (
            <div className="play-card glass-card"><span className="step-label">{currentVotePlayer?.name}</span><h1>{c.vote}</h1><p>{c.chooseOne}</p>
              <div className="vote-list">{session.players.filter(p=>session.game!=='mafia'||session.alive.includes(p.id)).map(p=>(
                <button key={p.id} className="vote-option" disabled={p.id===currentVotePlayer?.id} onClick={()=>castVote(p.id)}>{p.name}<span><AppIcon name="circle" size={15}/></span></button>
              ))}</div>
            </div>
          ) : session.stage === 'outsider-guess-handoff' ? (
            <div className="play-card glass-card"><span className="step-label">{c.finalGuess}</span><h1>{c.pass}</h1><strong className="player-name">{session.players[session.outsider]?.name}</strong><p>{c.finalGuess}</p><button className="primary-action" onClick={()=>setSession({...session,stage:'outsider-guess'})}>{c.ready} <AppIcon name="arrow-right"/></button></div>
          ) : session.stage === 'outsider-guess' ? (
            <div className="play-card glass-card"><span className="step-label">{c.finalGuess}</span><h1>{c.outsider}</h1><p>{c.guessPrompt}</p>
              <input className="guess-input" value={guessInput} onChange={event=>setGuessInput(event.target.value)} placeholder={c.guessPrompt} aria-label={c.guessPrompt}/>
              <button className="primary-action full-width" disabled={!guessInput.trim()} onClick={submitOutsiderGuess}>{c.sendGuess} <AppIcon name="arrow-right"/></button>
            </div>
          ) : (
            <div className="play-card glass-card"><span className="result-star"><AppIcon name="sparkle" size={32}/></span><h1>{c.winner}</h1>
              <p >{session.resultMessage||(session.game==='outside'?c.outsiderWon:session.game==='word'?(session.winner==='team-a'?c.teamA:session.winner==='team-b'?c.teamB:c.turnFinished):session.game==='who'?c.correctGuess:c.menu)}</p>
              {session.game==='word'&&<div className="score-list"><div><span>{c.teamA}</span><strong>{session.teamScores[0]}</strong></div><div><span>{c.teamB}</span><strong>{session.teamScores[1]}</strong></div></div>}
              {session.game==='mafia'&&<div className="score-list">{session.players.map(player=>{
                const role=session.roles.find(entry=>entry.playerId===String(player.id))?.role??'citizen';
                const label=({mafia:c.mafia,doctor:c.doctor,detective:c.detective,citizen:c.citizen})[role];
                return <div key={player.id}><span>{player.name}</span><strong>{label}</strong></div>;
              })}</div>}
              {session.game==='who'&&session.resultMessage!==c.whoCorrect&&<p>{session.secret}</p>}
              <button className="primary-action" onClick={restart}>{c.restart} <AppIcon name="refresh"/></button><button className="quiet-action" onClick={backToHome}>{c.menu}</button>
            </div>
          )}
        </section>
      ) : game ? (
        <section className="setup-screen">
          <button className="back-link" onClick={backToHome}><AppIcon name="arrow-left"/> {c.back}</button>
          <div className={'game-heading game-heading--'+GAME_INFO[game].color}>
            <span
              aria-hidden="true"
              className={'game-heading-art game-heading-art--'+GAME_INFO[game].color}
            />
            <div className="game-heading-copy">
              <small>{c.universe}</small>
              <p>{gameNames[game]}</p>
            </div>
            <span className="game-heading-status"><i/> {c.offline}</span>
          </div>
          <CinematicWorld
            themeId={themeId}
            variant={game}
            primary={theme.colors.primary}
            secondary={theme.colors.secondary}
            accent={theme.colors.accent}
            performanceMode={engineSettings.performanceMode}
            reduceMotion={engineSettings.accessibility.reduceMotion}
            disabled={false}
            compact
          />
          <h1>{c.players}</h1><p className="screen-description">{descriptions[game]}</p>
          <div className="player-editor glass-card">
            <div className="editor-head"><span>{c.players} · {players.length}</span><span>{c.minPlayers}: {GAME_INFO[game].min}</span></div>
            {players.map((p,i)=><div className="player-row" key={p.id}><span className="player-number">{String(i+1).padStart(2,'0')}</span><input value={p.name} placeholder={c.namePlaceholder} maxLength={24} onChange={e=>updatePlayer(p.id,e.target.value)} aria-label={c.namePlaceholder+' '+(i+1)}/><button aria-label={c.remove} onClick={()=>removePlayer(p.id)} disabled={players.length<=GAME_INFO[game].min}><AppIcon name="close"/></button></div>)}
            <button className="add-player" onClick={addPlayer} disabled={players.length>=GAME_INFO[game].max}><AppIcon name="plus" size={15}/> {c.add}</button>
            {nameError&&<p className="error-text" role="alert">{nameError}</p>}
          </div>
          <div className="round-duration-card glass-card">
            <div className="round-duration-head">
              <span className="round-duration-icon" aria-hidden="true">◷</span>
              <div><strong>{c.roundDuration}</strong><small>{c.roundDurationDesc}</small></div>
              <output>{timerDurations[game]}s</output>
            </div>
            <input
              className="round-duration-slider"
              type="range"
              min={30}
              max={180}
              step={15}
              value={timerDurations[game]}
              onChange={event=>updateGameTimer(Number(event.currentTarget.value))}
              aria-label={c.roundDuration}
            />
            <div className="round-duration-scale"><span>30s</span><span>3 min</span></div>
          </div>
          <p className="setup-hint"><AppIcon name="sparkle" size={13}/> {c.startHint}</p>
          <button className="primary-action full-width" onClick={beginGame}>{c.start} <AppIcon name="arrow-right"/></button>
        </section>
      ) : tab==='home' ? (
        <section className="home-screen">
          <div className="home-hero">
            <div className="home-scene" aria-hidden="true"/>
            <CinematicWorld
              themeId={themeId}
              variant="hub"
              primary={theme.colors.primary}
              secondary={theme.colors.secondary}
              accent={theme.colors.accent}
              performanceMode={engineSettings.performanceMode}
              reduceMotion={engineSettings.accessibility.reduceMotion}
              disabled={false}
            />
            <AmbientParticles
              palette={{ primary: theme.colors.primary, secondary: theme.colors.secondary, accent: theme.colors.accent }}
              performanceMode={engineSettings.performanceMode}
              reduceMotion={engineSettings.accessibility.reduceMotion}
              disabled={engineSettings.accessibility.disableParticles}
            />
            <div className="home-brand">
              <img src="/brand/fable-mark.svg" alt="" fetchPriority="high"/>
              <h1>FABLE</h1>
              <span className="home-brand-caption">THE ART OF PLAY</span>
            </div>
            <p className="home-tagline">{c.tagline}</p>
            <span className="home-offline"><i/> {c.offline}</span>
            <span className="hero-glint hero-glint--one" aria-hidden="true">✦</span>
            <span className="hero-glint hero-glint--two" aria-hidden="true">✧</span>
          </div>
          <div className="section-title">
            <div><small>{c.collection}</small><h2>{c.games}</h2></div>
            <span className="collection-count">04 <i/> 04</span>
          </div>
          <div className="game-grid">
            {(['mafia','outside','who','word'] as GameId[]).map(id=>(
              <button className={'game-tile game-tile--'+GAME_INFO[id].color} key={id} onClick={()=>openGame(id)} aria-label={gameNames[id]+'. '+descriptions[id]}>
                <span className="tile-art" aria-hidden="true">
                  <span className="tile-art-image" aria-hidden="true"/>
                  <b>✦</b>
                </span>
                <span className="tile-copy">
                  <small className="tile-kicker">FABLE EXPERIENCE</small>
                  <strong>{gameNames[id]}</strong>
                  <small>{descriptions[id]}</small>
                </span>
                <span className="tile-arrow"><AppIcon name="arrow-right" size={16}/></span>
              </button>
            ))}
          </div>
          <div className="home-footer" aria-label="FABLE features">
            <div><strong>04</strong><span>{c.games}</span></div><i/>
            <div><strong>10</strong><span>{c.themes}</span></div><i/>
            <div><strong>04</strong><span>{c.language}</span></div><i/>
            <div><strong>100%</strong><span>{c.offline}</span></div>
          </div>
        </section>
      ) : tab==='themes' ? (
        <section className="settings-screen"><div className="page-heading"><small>{c.personalize}</small><h1>{c.chooseTheme}</h1><p>{c.themeDesc}</p></div><div className="theme-gallery">{themeOptions.map(o=><button key={o.id} className={'theme-choice '+(o.id===themeId?'active':'')} onClick={()=>changeTheme(o.id)} style={{'--swatch':THEMES[o.id].colors.primary,'--swatch2':THEMES[o.id].colors.secondary,'--theme-position':(THEME_IDS.indexOf(o.id)*100/(THEME_IDS.length-1))+'%'} as CSSProperties}><span/><strong>{o.name}</strong>{o.id===themeId&&<b><AppIcon name="check" size={13}/></b>}</button>)}</div></section>
      ) : tab==='settings' ? (
        <section className="settings-screen"><div className="page-heading"><small>{c.yourExperience}</small><h1>{c.settingsTitle}</h1><p>{c.subtitle}</p></div>
          <div className="settings-group glass-card"><div className="setting-row"><span className="setting-icon"><AppIcon name="globe"/></span><div><strong>{c.language}</strong><small>English · العربية · Français · Español</small></div><select data-testid="language-select" aria-label={c.language} value={language} onChange={e=>changeLanguage(e.target.value as LocaleLanguage)}><option value="en">English</option><option value="ar">العربية</option><option value="fr">Français</option><option value="es">Español</option></select></div>
          <div className="setting-row"><span className="setting-icon"><AppIcon name="volume"/></span><div><strong>{c.sound}</strong><small>{c.soundDesc}</small></div><button type="button" role="switch" aria-label={c.sound} className={'switch '+(sound?'on':'')} onClick={()=>{const next=!sound;setSound(next);savePrefs({sound:next});}} aria-checked={sound}><i/></button></div>
          <div className="setting-row"><span className="setting-icon music-setting-icon" aria-hidden="true">♫</span><div><strong>{c.music}</strong><small>{c.musicDesc}</small></div><button type="button" role="switch" aria-label={c.music} className={'switch '+(music?'on':'')} onClick={()=>{const next=!music;setMusic(next);if(next)startAmbientMusic(themeId);else stopAmbientMusic();savePrefs({music:next});}} aria-checked={music}><i/></button></div>
          <div className="setting-row setting-row--volume">
            <span className="setting-icon"><AppIcon name="volume"/></span>
            <div className="setting-volume-control">
              <div className="setting-volume-heading"><strong>{c.masterVolume}</strong><output>{Math.round((engineSettings.sound.masterMuted ? engineSettings.sound.previousMasterVolume : engineSettings.sound.masterVolume)*100)}%</output></div>
              <input className="setting-range-slider" type="range" min={0} max={1} step={0.05} value={engineSettings.sound.masterMuted ? engineSettings.sound.previousMasterVolume : engineSettings.sound.masterVolume} onChange={event=>void setVolume('master',Number(event.currentTarget.value))} aria-label={c.masterVolume}/>
              <button type="button" role="switch" aria-label={c.muteAll} aria-checked={engineSettings.sound.masterMuted} className={'switch '+(engineSettings.sound.masterMuted?'on':'')} onClick={()=>void setMasterMuted(!engineSettings.sound.masterMuted)}><i/></button>
            </div>
          </div>
          <div className="setting-row setting-row--volume">
            <span className="setting-icon music-setting-icon" aria-hidden="true">♫</span>
            <div className="setting-volume-control">
              <div className="setting-volume-heading"><strong>{c.musicLevel}</strong><output>{Math.round(engineSettings.sound.musicVolume*100)}%</output></div>
              <input className="setting-range-slider" type="range" min={0} max={1} step={0.05} value={engineSettings.sound.musicVolume} onChange={event=>void setVolume('music',Number(event.currentTarget.value))} aria-label={c.musicLevel}/>
            </div>
          </div>
          <div className="setting-row setting-row--volume">
            <span className="setting-icon"><AppIcon name="volume"/></span>
            <div className="setting-volume-control">
              <div className="setting-volume-heading"><strong>{c.effectsLevel}</strong><output>{Math.round(engineSettings.sound.sfxVolume*100)}%</output></div>
              <input className="setting-range-slider" type="range" min={0} max={1} step={0.05} value={engineSettings.sound.sfxVolume} onChange={event=>void setVolume('sfx',Number(event.currentTarget.value))} aria-label={c.effectsLevel}/>
            </div>
          </div>
          <div className="setting-row setting-row--volume">
            <span className="setting-icon"><AppIcon name="sparkle"/></span>
            <div className="setting-volume-control">
              <div className="setting-volume-heading"><strong>{c.ambientLevel}</strong><output>{Math.round(engineSettings.sound.ambientVolume*100)}%</output></div>
              <input className="setting-range-slider" type="range" min={0} max={1} step={0.05} value={engineSettings.sound.ambientVolume} onChange={event=>void setVolume('ambient',Number(event.currentTarget.value))} aria-label={c.ambientLevel}/>
            </div>
          </div>
          <div className="setting-row"><span className="setting-icon"><AppIcon name="shield"/></span><div><strong>{c.reduceMotion}</strong><small>{c.reduceMotionDesc}</small></div><button type="button" role="switch" aria-label={c.reduceMotion} aria-checked={engineSettings.accessibility.reduceMotion} className={'switch '+(engineSettings.accessibility.reduceMotion?'on':'')} onClick={()=>void updateAccessibility({reduceMotion:!engineSettings.accessibility.reduceMotion})}><i/></button></div>
          <div className="setting-row"><span className="setting-icon"><AppIcon name="shield"/></span><div><strong>{c.highContrast}</strong><small>{c.highContrastDesc}</small></div><button type="button" role="switch" aria-label={c.highContrast} aria-checked={engineSettings.accessibility.highContrast} className={'switch '+(engineSettings.accessibility.highContrast?'on':'')} onClick={()=>void updateAccessibility({highContrast:!engineSettings.accessibility.highContrast})}><i/></button></div>
          <div className="setting-row"><span className="setting-icon"><AppIcon name="plus"/></span><div><strong>{c.largeUi}</strong><small>{c.largeUiDesc}</small></div><button type="button" role="switch" aria-label={c.largeUi} aria-checked={engineSettings.accessibility.largeUi} className={'switch '+(engineSettings.accessibility.largeUi?'on':'')} onClick={()=>void updateAccessibility({largeUi:!engineSettings.accessibility.largeUi})}><i/></button></div>
          <div className="setting-row"><span className="setting-icon"><AppIcon name="palette"/></span><div><strong>{c.reducedTransparency}</strong><small>{c.reducedTransparencyDesc}</small></div><button type="button" role="switch" aria-label={c.reducedTransparency} aria-checked={engineSettings.accessibility.reducedTransparency} className={'switch '+(engineSettings.accessibility.reducedTransparency?'on':'')} onClick={()=>void updateAccessibility({reducedTransparency:!engineSettings.accessibility.reducedTransparency})}><i/></button></div>
          <div className="setting-row">
            <span className="setting-icon"><AppIcon name="sparkle"/></span>
            <div><strong>{c.performanceMode}</strong><small>{c.performanceDesc}</small></div>
            <select value={engineSettings.performanceMode} onChange={event=>void setPerformanceMode(event.currentTarget.value as PerformanceMode)} aria-label={c.performanceMode}>
              <option value="automatic">{c.automatic}</option>
              <option value="ultra">{c.ultra}</option>
              <option value="high">{c.high}</option>
              <option value="balanced">{c.balanced}</option>
              <option value="battery-saver">{c.batterySaver}</option>
            </select>
          </div>
          <div className="setting-row"><span className="setting-icon"><AppIcon name="sparkle"/></span><div><strong>{c.ambientParticles}</strong><small>{c.ambientParticlesDesc}</small></div><button type="button" role="switch" aria-label={c.ambientParticles} aria-checked={!engineSettings.accessibility.disableParticles} className={'switch '+(!engineSettings.accessibility.disableParticles?'on':'')} onClick={()=>void updateAccessibility({disableParticles:!engineSettings.accessibility.disableParticles})}><i/></button></div>
          <div className="setting-row"><span className="setting-icon"><AppIcon name="shield"/></span><div><strong>{c.noNotifications}</strong><small>{c.noNotificationsDesc}</small></div><span className="setting-status">{c.statusOff}</span></div>
          <div className="setting-row"><span className="setting-icon"><AppIcon name="palette"/></span><div><strong>{c.themes}</strong><small>{THEME_NAMES[language][themeId]}</small></div><button className="text-action" onClick={()=>setTab('themes')}>{c.change} <AppIcon name="arrow-right"/></button></div></div>
        </section>
      ) : (
        <section className="settings-screen"><div className="page-heading"><small>{c.universe}</small><h1>{c.moreTitle}</h1><p>{c.aboutDesc}</p></div><div className="about-card glass-card"><img src="/brand/fable-mark.svg" alt=""/><strong>FABLE</strong><p>{c.tagline}</p><span>{c.version} {APP_VERSION}</span><a href="https://github.com/Taim-1/Fable" target="_blank" rel="noreferrer">{c.repository} <AppIcon name="arrow-right" size={13}/></a><a href="https://github.com/Taim-1/Fable/releases/download/fable-preview/FABLE.apk" target="_blank" rel="noreferrer">{c.downloadApk} <AppIcon name="download" size={13}/></a><a href="https://github.com/Taim-1/Fable/releases/tag/fable-preview" target="_blank" rel="noreferrer">{c.releaseNotes} <AppIcon name="arrow-right" size={13}/></a></div></section>
      )}

      {!game&&<nav className="bottom-nav" aria-label={c.navigation}>{(['home','themes','settings','more'] as Tab[]).map(item=><button key={item} className={tab===item?'active':''} onClick={()=>setTab(item)}><AppIcon name={({home:'home',themes:'palette',settings:'settings',more:'more'} as Record<Tab,AppIconName>)[item]}/><small>{c[item]}</small></button>)}</nav>}
      {recovery && !session && (
        <div className="dialog-backdrop">
          <section className="recovery-dialog glass-card" role="dialog" aria-modal="true" aria-labelledby="recovery-dialog-title" aria-describedby="recovery-dialog-description">
            <span className="dialog-mark"><AppIcon name="refresh" size={22}/></span>
            <h2 id="recovery-dialog-title">{c.restoreTitle}</h2>
            <p id="recovery-dialog-description">{c.restoreDesc}</p>
            <div className="dialog-actions">
              <button className="secondary-action" onClick={()=>{setRecovery(null);void storageService.remove(ACTIVE_GAME_KEY);}}>{c.discardSaved}</button>
              <button className="primary-action" onClick={()=>{
                const restored = recovery.session;
                setPlayers(restored.players);
                setGame(restored.game);
                setSession(restored);
                setSeconds(restored.seconds);
                setPaused(restored.stage === 'round');
                setRevealed(false);
                setNightSelection(null);
                setGuessInput('');
                setRecovery(null);
              }}>{c.resumeSaved}</button>
            </div>
          </section>
        </div>
      )}
      {paused && session && session.stage === 'round' && (
        <div className="pause-backdrop">
          <section className="pause-dialog glass-card" role="dialog" aria-modal="true" aria-labelledby="pause-dialog-title" aria-describedby="pause-dialog-description">
            <span className="pause-mark" aria-hidden="true">Ⅱ</span>
            <h2 id="pause-dialog-title">{c.pausedTitle}</h2>
            <p id="pause-dialog-description">{c.pausedDesc}</p>
            <div className="dialog-actions">
              <button className="primary-action" onClick={()=>setPaused(false)}>{c.resume}</button>
              <button className="secondary-action" onClick={()=>{setPaused(false);setConfirmLeave(true);}}>{c.leaveGame}</button>
            </div>
          </section>
        </div>
      )}
      {confirmLeave && session && (
        <div className="dialog-backdrop" onClick={event=>{if(event.target===event.currentTarget)setConfirmLeave(false);}}>
          <section className="leave-dialog glass-card" role="dialog" aria-modal="true" aria-labelledby="leave-dialog-title" aria-describedby="leave-dialog-description">
            <span className="dialog-mark"><AppIcon name="shield" size={23}/></span>
            <h2 id="leave-dialog-title">{c.leaveTitle}</h2>
            <p id="leave-dialog-description">{c.leaveWarning}</p>
            <div className="dialog-actions">
              <button className="secondary-action" onClick={()=>setConfirmLeave(false)}>{c.stay}</button>
              <button className="primary-action" onClick={()=>{setConfirmLeave(false);setPaused(false);setSession(null);setRevealed(false);setGuessInput('');setNightSelection(null);}}>{c.leaveGame}</button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
