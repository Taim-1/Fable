import { useEffect, useMemo, useState, type CSSProperties, type JSX } from 'react';
import { APP_VERSION } from '@/constants/app';
import { storageService } from '@/services/storage/storage-service';
import { useLocalization } from '@/hooks/use-localization';
import { useNavigation } from '@/hooks/use-navigation';
import { useTheme } from '@/hooks/use-theme';
import { getThemeStyle, THEME_IDS, THEMES, type ThemeId } from '@/theme/theme';
import type { LocaleLanguage } from '@/types/localization';
import { assignMafiaRoles, getMafiaWinner, resolveNight, tallyVotes } from '@/games/mafia/rules';
import { evaluateOutsiderGuess, resolveOutsideVote } from '@/games/outside-story/rules';
import { playUiSound } from '@/services/audio/audio-service';

type Tab = 'home' | 'themes' | 'settings' | 'more';
type GameId = 'mafia' | 'outside' | 'who' | 'word';
type Stage = 'setup' | 'handoff' | 'reveal' | 'night-handoff' | 'night-action' | 'word-handoff' | 'word-reveal' | 'round' | 'vote-handoff' | 'vote' | 'outsider-guess' | 'result';
interface Player { id: number; name: string }
interface NightActions { mafiaTargets: number[]; doctorSave: number | null; detectiveTarget: number | null }
interface Session { game: GameId; players: Player[]; stage: Stage; index: number; secret: string; outsider: number; votes: number[]; voteIndex: number; voteQueue: number[]; scores: number[]; teamScores: [number, number]; roles: ReturnType<typeof assignMafiaRoles>; alive: number[]; nightQueue: number[]; nightIndex: number; nightActions: NightActions; dayResult: string; resultMessage: string; winner: 'town' | 'mafia' | 'group' | 'outsider' | 'team-a' | 'team-b' | 'draw' | null; attempts: number; seconds: number; round: number }
interface Preferences { theme?: ThemeId; language?: LocaleLanguage; sound?: boolean }
const PREF_KEY = storageService.keyFor('settings', 'appearance');
const GAME_INFO: Record<GameId, { icon: string; image: string; color: string; min: number; max: number }> = {
  mafia: { icon: '♟', image: 'mafia', color: 'violet', min: 4, max: 20 },
  outside: { icon: '◈', image: 'outside', color: 'gold', min: 3, max: 20 },
  who: { icon: '?', image: 'who', color: 'blue', min: 2, max: 20 },
  word: { icon: 'Aa', image: 'word', color: 'green', min: 4, max: 20 },
};
const COPY = {
  en: {
    tagline: 'One phone. Four games. Endless stories.', subtitle: 'Bring everyone together. No internet needed.',
    games: 'Choose your game', home: 'Home', themes: 'Themes', settings: 'Settings', more: 'More', collection: 'THE COLLECTION', personalize: 'PERSONALIZE', yourExperience: 'YOUR EXPERIENCE', universe: 'THE FABLE UNIVERSE', votePrivate: 'Your vote is private. Pass the phone before choosing.', chooseOne: 'Choose one player. Your vote stays secret.', identityHint: 'Everyone can see this identity. Do not show it to {name}.',
    play: 'Let’s play', offline: '100% OFFLINE', players: 'Players', add: 'Add player', remove: 'Remove',
    start: 'Start game', back: 'Back', next: 'Continue', pass: 'Pass the phone to', ready: 'I’m ready',
    reveal: 'Tap to reveal', hide: 'Hide & pass', role: 'Your secret role', citizen: 'Citizen', mafia: 'Mafia', doctor: 'Doctor', detective: 'Detective',
    outsider: 'You are the Outsider', topic: 'Your secret topic', discuss: 'Discuss the clues',
    vote: 'Vote for the outsider', revealResult: 'Reveal result', correct: 'Correct', skip: 'Skip',
    nextTurn: 'Next turn', time: 'Time left', round: 'Round', score: 'Score', winner: 'The game is over',
    restart: 'Play again', menu: 'Main menu', language: 'Language', sound: 'Sound effects',
    soundDesc: 'Subtle interface sounds', noNotifications: 'No notifications', noNotificationsDesc: 'FABLE never asks for notification permission.',
    chooseTheme: 'Choose your atmosphere', themeDesc: 'Ten carefully tuned worlds. Your choice is saved on this device.',
    about: 'About FABLE', aboutDesc: 'A private, offline-first party game for friends sharing one device.',
    minPlayers: 'Minimum players', namePlaceholder: 'Player name', duplicate: 'Names must be unique.',
    addAtLeast: 'Add at least', startHint: 'Everyone plays on one shared phone. Pass it when asked.',
    outsiderCaught: 'The group found the outsider!', outsiderWon: 'The outsider escaped the vote.',
    correctGuess: 'That’s correct!', wordPrompt: 'Describe the word without saying it.',
    whoPrompt: 'Everyone except the player holding the phone can see the identity.', nightPhase:'Night phase', mafiaChoose:'The Mafia choose one target.', doctorChoose:'Choose one player to protect tonight.', detectiveChoose:'Choose one player to inspect.', sleep:'Go back to sleep', daybreak:'Daybreak', noOneOut:'Nobody was eliminated.', playerOut:'{name} was eliminated.', townVictory:'The town wins!', mafiaVictory:'The Mafia wins!', finalGuess:'One final guess', guessPrompt:'Enter your guess', sendGuess:'Submit guess', outsiderVictory:'The outsider guessed correctly and wins!', groupVictory:'The group wins!', guessWrong:'Not quite. Try again.', whoCorrect:'Correct identity!', wordPass:'Pass the phone to the clue-giver.', wordTap:'Tap to see the word privately.', wordHide:'Hide the word and start the turn.', teamA:'Team A', teamB:'Team B', describeWord:'Give clues without saying the word.', turnFinished:'The turn is over.',
    mafiaPrompt: 'Pass the phone to each player privately. Remember your role, then hide it.',
    outsidePrompt: 'One player will not know the topic. Give clues without saying it.',
    settingsTitle: 'Make FABLE yours', moreTitle: 'A little more about FABLE',
  },
  ar: {
    tagline: 'هاتف واحد. أربع ألعاب. حكايات لا تنتهي.', subtitle: 'اجمعوا الكل حول هاتف واحد، بلا إنترنت.',
    games: 'اختر لعبتك', home: 'الرئيسية', themes: 'الثيمات', settings: 'الإعدادات', more: 'المزيد', collection: 'الألعاب', personalize: 'التخصيص', yourExperience: 'تجربتك', universe: 'عالم FABLE', votePrivate: 'صوتك يبقى سرياً. مرّر الهاتف قبل الاختيار.', chooseOne: 'اختر لاعباً واحداً. تصويتك سري.', identityHint: 'يمكن للجميع رؤية الهوية، باستثناء اللاعب الذي يحمل الهاتف. لا تكشفها لـ {name}.',
    play: 'يلا نلعب', offline: 'يعمل دون إنترنت', players: 'اللاعبون', add: 'إضافة لاعب', remove: 'حذف',
    start: 'ابدأ اللعبة', back: 'رجوع', next: 'متابعة', pass: 'مرّر الهاتف إلى', ready: 'أنا جاهز',
    reveal: 'اضغط لكشف الدور', hide: 'إخفاء وتمرير', role: 'دورك السري', citizen: 'مواطن', mafia: 'مافيا', doctor: 'مسعف', detective: 'محقق',
    outsider: 'أنت برا السالفة', topic: 'موضوعك السري', discuss: 'ابدؤوا النقاش',
    vote: 'صوّتوا لكشف الغريب', revealResult: 'كشف النتيجة', correct: 'صحيح', skip: 'تخطي',
    nextTurn: 'الدور التالي', time: 'الوقت المتبقي', round: 'الجولة', score: 'النقاط', winner: 'انتهت اللعبة',
    restart: 'العبوا مجدداً', menu: 'القائمة الرئيسية', language: 'اللغة', sound: 'المؤثرات الصوتية',
    soundDesc: 'أصوات واجهة بسيطة', noNotifications: 'بلا إشعارات', noNotificationsDesc: 'FABLE لا يطلب صلاحية الإشعارات أبداً.',
    chooseTheme: 'اختر أجواء لعبتك', themeDesc: 'عشرة عوالم لونية، ويتم حفظ اختيارك على هذا الجهاز.',
    about: 'عن FABLE', aboutDesc: 'ألعاب جماعية خاصة تعمل دون إنترنت على هاتف واحد.',
    minPlayers: 'الحد الأدنى للاعبين', namePlaceholder: 'اسم اللاعب', duplicate: 'يجب أن تكون الأسماء مختلفة.',
    addAtLeast: 'أضف على الأقل', startHint: 'الهاتف بين أيديكم جميعاً. مرّروه عندما يُطلب منكم.',
    outsiderCaught: 'اكتشفتم اللاعب الذي لا يعرف الموضوع!', outsiderWon: 'نجح اللاعب الغريب في النجاة من التصويت.',
    correctGuess: 'إجابة صحيحة!', wordPrompt: 'اشرح الكلمة دون أن تنطقها.',
    whoPrompt: 'الجميع يرى الهوية ما عدا اللاعب الذي يحمل الهاتف.', nightPhase:'مرحلة الليل', mafiaChoose:'اختاروا لاعباً واحداً للتصويت عليه.', doctorChoose:'اختاروا لاعباً لحمايته هذه الليلة.', detectiveChoose:'اختاروا لاعباً للتحقق من دوره.', sleep:'العودة للنوم', daybreak:'طلع النهار', noOneOut:'لم يخرج أي لاعب.', playerOut:'تم استبعاد {name}.', townVictory:'فاز فريق المواطنين!', mafiaVictory:'فاز فريق المافيا!', finalGuess:'فرصة أخيرة للتخمين', guessPrompt:'اكتب تخمينك', sendGuess:'تأكيد التخمين', outsiderVictory:'عرف اللاعب الغريب الموضوع وفاز!', groupVictory:'فاز الفريق!', guessWrong:'مو صحيح، جرّب مرة ثانية.', whoCorrect:'إجابة صحيحة!', wordPass:'مرّر الهاتف للاعب الذي سيشرح الكلمة.', wordTap:'اضغط لرؤية الكلمة بسرية.', wordHide:'أخفِ الكلمة وابدأ الدور.', teamA:'الفريق A', teamB:'الفريق B', describeWord:'اشرحوا الكلمة دون نطقها.', turnFinished:'انتهى الدور.',
    mafiaPrompt: 'مرّر الهاتف لكل لاعب على انفراد. تذكّر دورك ثم أخفه.',
    outsidePrompt: 'لاعب واحد لن يعرف الموضوع. أعطوا تلميحات دون ذكره.',
    settingsTitle: 'اجعل FABLE على ذوقك', moreTitle: 'المزيد عن FABLE',
  },
  fr: {
    tagline: 'Un téléphone. Quatre jeux. Des histoires sans fin.', subtitle: 'Rassemblez tout le monde. Sans Internet.',
    games: 'Choisissez un jeu', home: 'Accueil', themes: 'Thèmes', settings: 'Réglages', more: 'Plus', collection: 'LES JEUX', personalize: 'PERSONNALISATION', yourExperience: 'VOTRE EXPÉRIENCE', universe: 'L’UNIVERS FABLE', votePrivate: 'Votre vote reste secret. Passez le téléphone avant de choisir.', chooseOne: 'Choisissez une personne. Votre vote est secret.', identityHint: 'Tout le monde voit cette identité. Ne la montrez pas à {name}.',
    play: 'Jouer', offline: '100 % HORS LIGNE', players: 'Joueurs', add: 'Ajouter', remove: 'Supprimer',
    start: 'Commencer', back: 'Retour', next: 'Continuer', pass: 'Passez le téléphone à', ready: 'Je suis prêt',
    reveal: 'Toucher pour révéler', hide: 'Masquer et passer', role: 'Votre rôle secret', citizen: 'Citoyen', mafia: 'Mafia', doctor: 'Médecin', detective: 'Détective',
    outsider: 'Vous êtes l’intrus', topic: 'Votre sujet secret', discuss: 'Discutez des indices',
    vote: 'Votez pour trouver l’intrus', revealResult: 'Voir le résultat', correct: 'Correct', skip: 'Passer',
    nextTurn: 'Tour suivant', time: 'Temps restant', round: 'Manche', score: 'Score', winner: 'Partie terminée',
    restart: 'Rejouer', menu: 'Menu principal', language: 'Langue', sound: 'Effets sonores',
    soundDesc: 'Sons discrets de l’interface', noNotifications: 'Sans notifications', noNotificationsDesc: 'Aucune autorisation de notification.',
    chooseTheme: 'Choisissez votre ambiance', themeDesc: 'Dix univers, enregistrés sur cet appareil.',
    about: 'À propos de FABLE', aboutDesc: 'Jeux entre amis, hors ligne, sur un seul appareil.',
    minPlayers: 'Joueurs minimum', namePlaceholder: 'Nom du joueur', duplicate: 'Les noms doivent être uniques.',
    addAtLeast: 'Ajoutez au moins', startHint: 'Un seul téléphone pour tous. Passez-le quand demandé.',
    outsiderCaught: 'Le groupe a trouvé l’intrus !', outsiderWon: 'L’intrus a échappé au vote.',
    correctGuess: 'Bonne réponse !', wordPrompt: 'Décrivez le mot sans le prononcer.',
    whoPrompt: 'Tout le monde voit l’identité sauf la personne qui tient le téléphone.', nightPhase:'Phase de nuit', mafiaChoose:'La Mafia choisit une cible.', doctorChoose:'Choisissez une personne à protéger.', detectiveChoose:'Choisissez une personne à examiner.', sleep:'Se rendormir', daybreak:'Le jour se lève', noOneOut:'Personne n’a été éliminé.', playerOut:'{name} a été éliminé.', townVictory:'Le village gagne !', mafiaVictory:'La Mafia gagne !', finalGuess:'Une dernière tentative', guessPrompt:'Saisissez votre réponse', sendGuess:'Valider', outsiderVictory:'L’intrus a deviné le sujet et gagne !', groupVictory:'Le groupe gagne !', guessWrong:'Pas encore. Réessayez.', whoCorrect:'Bonne réponse !', wordPass:'Passez le téléphone au joueur qui décrit.', wordTap:'Touchez pour voir le mot en privé.', wordHide:'Masquez le mot et commencez.', teamA:'Équipe A', teamB:'Équipe B', describeWord:'Faites deviner le mot sans le prononcer.', turnFinished:'Le tour est terminé.',
    mafiaPrompt: 'Passez le téléphone à chaque joueur en privé. Mémorisez votre rôle.',
    outsidePrompt: 'Un joueur ignore le sujet. Donnez des indices sans le nommer.',
    settingsTitle: 'Personnalisez FABLE', moreTitle: 'À propos de FABLE',
  },
  es: {
    tagline: 'Un teléfono. Cuatro juegos. Historias infinitas.', subtitle: 'Reúnan a todos. Sin Internet.',
    games: 'Elige tu juego', home: 'Inicio', themes: 'Temas', settings: 'Ajustes', more: 'Más', collection: 'LOS JUEGOS', personalize: 'PERSONALIZAR', yourExperience: 'TU EXPERIENCIA', universe: 'EL UNIVERSO FABLE', votePrivate: 'Tu voto permanece oculto. Pasa el teléfono antes de elegir.', chooseOne: 'Elige a una persona. Tu voto es privado.', identityHint: 'Todos pueden ver esta identidad. No se la muestres a {name}.',
    play: 'Jugar', offline: '100 % SIN CONEXIÓN', players: 'Jugadores', add: 'Añadir', remove: 'Quitar',
    start: 'Empezar', back: 'Volver', next: 'Continuar', pass: 'Pasa el teléfono a', ready: 'Estoy listo',
    reveal: 'Toca para revelar', hide: 'Ocultar y pasar', role: 'Tu papel secreto', citizen: 'Ciudadano', mafia: 'Mafia', doctor: 'Médico', detective: 'Detective',
    outsider: 'Eres el infiltrado', topic: 'Tu tema secreto', discuss: 'Comenten las pistas',
    vote: 'Voten para encontrar al infiltrado', revealResult: 'Ver resultado', correct: 'Correcto', skip: 'Saltar',
    nextTurn: 'Siguiente turno', time: 'Tiempo restante', round: 'Ronda', score: 'Puntos', winner: 'Fin del juego',
    restart: 'Jugar otra vez', menu: 'Menú principal', language: 'Idioma', sound: 'Efectos de sonido',
    soundDesc: 'Sonidos sutiles de interfaz', noNotifications: 'Sin notificaciones', noNotificationsDesc: 'FABLE no solicita permisos de notificación.',
    chooseTheme: 'Elige tu ambiente', themeDesc: 'Diez mundos visuales guardados en este dispositivo.',
    about: 'Acerca de FABLE', aboutDesc: 'Juegos sin conexión para compartir un solo dispositivo.',
    minPlayers: 'Mínimo de jugadores', namePlaceholder: 'Nombre del jugador', duplicate: 'Los nombres deben ser únicos.',
    addAtLeast: 'Añade al menos', startHint: 'Un solo teléfono para todos. Pásalo cuando se indique.',
    outsiderCaught: '¡El grupo encontró al infiltrado!', outsiderWon: 'El infiltrado sobrevivió a la votación.',
    correctGuess: '¡Correcto!', wordPrompt: 'Describe la palabra sin decirla.',
    whoPrompt: 'Todos ven la identidad excepto quien sostiene el teléfono.', nightPhase:'Fase de noche', mafiaChoose:'La Mafia elige a una persona.', doctorChoose:'Elige a quién proteger esta noche.', detectiveChoose:'Elige a alguien para investigar.', sleep:'Volver a dormir', daybreak:'Amanece', noOneOut:'Nadie fue eliminado.', playerOut:'{name} fue eliminado.', townVictory:'¡Gana el pueblo!', mafiaVictory:'¡Gana la Mafia!', finalGuess:'Un último intento', guessPrompt:'Escribe tu respuesta', sendGuess:'Enviar respuesta', outsiderVictory:'¡El infiltrado adivinó el tema y gana!', groupVictory:'¡Gana el grupo!', guessWrong:'No es correcto. Inténtalo otra vez.', whoCorrect:'¡Respuesta correcta!', wordPass:'Pasa el teléfono a quien dará las pistas.', wordTap:'Toca para ver la palabra en privado.', wordHide:'Oculta la palabra y comienza.', teamA:'Equipo A', teamB:'Equipo B', describeWord:'Da pistas sin decir la palabra.', turnFinished:'Terminó el turno.',
    mafiaPrompt: 'Pasa el teléfono en privado a cada jugador. Recuerda tu papel y escóndelo.',
    outsidePrompt: 'Una persona no conocerá el tema. Den pistas sin decirlo.',
    settingsTitle: 'Personaliza FABLE', moreTitle: 'Más sobre FABLE',
  },
} as const;
type CopyKey = keyof typeof COPY.en;
const WORDS: Record<LocaleLanguage, string[]> = {
  en: ['Castle','Astronaut','Pineapple','Volcano','Detective','Rainbow','Guitar','Penguin','Museum','Dragon'],
  ar: ['قلعة','رائد فضاء','أناناس','بركان','محقق','قوس قزح','غيتار','بطريق','متحف','تنين'],
  fr: ['Château','Astronaute','Ananas','Volcan','Détective','Arc-en-ciel','Guitare','Pingouin','Musée','Dragon'],
  es: ['Castillo','Astronauta','Piña','Volcán','Detective','Arcoíris','Guitarra','Pingüino','Museo','Dragón'],
};
const TOPICS: Record<LocaleLanguage, string[]> = {
  en: ['A trip to the beach','A school day','A birthday party','A football match','A restaurant'],
  ar: ['رحلة إلى البحر','يوم في المدرسة','حفلة عيد ميلاد','مباراة كرة قدم','مطعم'],
  fr: ['Une journée à la plage','Une journée d’école','Une fête d’anniversaire','Un match','Un restaurant'],
  es: ['Un día en la playa','Un día de escuela','Una fiesta de cumpleaños','Un partido','Un restaurante'],
};
const THEME_NAMES: Record<ThemeId, string> = {
  darkNeon:'Dark Neon', purpleGalaxy:'Purple Galaxy', midnight:'Midnight', royalGold:'Royal Gold',
  oceanBlue:'Ocean Blue', crimsonBlood:'Crimson Blood', emeraldForest:'Emerald Forest',
  cyberpunk:'Cyberpunk', sunset:'Sunset', iceCrystal:'Ice Crystal',
};

export function App(): JSX.Element {
  const { themeId, theme, initialized: themeReady, initialize: initTheme, setTheme } = useTheme();
  const { language, direction, initialized: localeReady, initialize: initLocale, setLanguage } = useLocalization();
  const { initialized: navReady, initialize: initNavigation } = useNavigation();
  const [tab, setTab] = useState<Tab>('home');
  const [game, setGame] = useState<GameId | null>(null);
  const [players, setPlayers] = useState<Player[]>([{id:1,name:'Alex'},{id:2,name:'Sam'},{id:3,name:'Jordan'},{id:4,name:'Taylor'}]);
  const [session, setSession] = useState<Session | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [nameError, setNameError] = useState('');
  const [sound, setSound] = useState(true);
  const [wordIndex, setWordIndex] = useState(0);
  const [nightSelection, setNightSelection] = useState<number | null>(null);
  const [guessInput, setGuessInput] = useState('');
  const [seconds, setSeconds] = useState(45);
  const c = COPY[language] as Record<CopyKey,string>;
  const gameNames: Record<GameId,string> = language==='ar'
    ? {mafia:'مافيا',outside:'برا السالفة',who:'مين أنا؟',word:'خمن الكلمة'}
    : language==='fr' ? {mafia:'Mafia',outside:'Hors sujet',who:'Qui suis-je ?',word:'Devine le mot'}
    : language==='es' ? {mafia:'Mafia',outside:'Fuera de tema',who:'¿Quién soy?',word:'Adivina la palabra'}
    : {mafia:'Mafia',outside:'Outside the Story',who:'Who Am I?',word:'Guess the Word'};
  const descriptions: Record<GameId,string> = language==='ar'
    ? {mafia:'خداع وتحالفات وأدوار سرية',outside:'مين بيعرف الموضوع ومين برا السالفة؟',who:'خمن هويتك من أسئلة أصحابك',word:'اشرح الكلمة وخلي فريقك يخمن'}
    : {mafia:'Secret roles, alliances and deduction',outside:'Who knows the topic — and who is outside?',who:'Guess your identity from clever questions',word:'Describe the word. Help your team guess.'};
  const minPlayers = game ? GAME_INFO[game].min : 4;
  const currentPlayer = session?.players[session.index];
  const themeOptions = useMemo(() => THEME_IDS.map(id => ({id, name:THEME_NAMES[id]})), []);

  useEffect(() => {
    let active = true;
    const hydrate = async (): Promise<void> => {
      const saved = await storageService.get<Preferences>(PREF_KEY);
      await Promise.all([initTheme(saved?.theme),initLocale(saved?.language),initNavigation()]);
      if (active && typeof saved?.sound === 'boolean') setSound(saved.sound);
    };
    void hydrate().catch(() => undefined);
    return () => { active = false; };
  }, [initLocale,initNavigation,initTheme]);
  useEffect(() => { document.documentElement.lang=language; document.documentElement.dir=direction; },[direction,language]);
  useEffect(() => {
    if (!session || session.stage!=='round' || session.game!=='word') return;
    if (seconds<=0) { setSession(s=>s ? {...s,stage:'result'} : s); return; }
    const timer=window.setTimeout(()=>setSeconds(v=>Math.max(0,v-1)),1000);
    return ()=>window.clearTimeout(timer);
  },[session,seconds]);
  const savePrefs = (patch: Partial<Preferences>): void => {
    void storageService.set(PREF_KEY,{theme:themeId,language,sound,...patch});
  };
  const changeLanguage = (value: LocaleLanguage): void => { void setLanguage(value); savePrefs({language:value}); };
  const changeTheme = (value: ThemeId): void => { void setTheme(value); savePrefs({theme:value}); };
  const openGame = (id: GameId): void => { setGame(id); setSession(null); setTab('home'); setNameError(''); };
  const updatePlayer = (id:number,name:string):void=>setPlayers(list=>list.map(p=>p.id===id?{...p,name}:p));
  const addPlayer = ():void=>setPlayers(list=>[...list,{id:Math.max(0,...list.map(p=>p.id))+1,name:''}]);
  const removePlayer = (id:number):void=>setPlayers(list=>list.length>GAME_INFO[game ?? 'mafia'].min?list.filter(p=>p.id!==id):list);
  const beginGame = ():void => {
    const clean=players.map(p=>({...p,name:p.name.trim()}));
    if(clean.length<minPlayers){setNameError(c.addAtLeast+' '+minPlayers+' '+c.players.toLowerCase());return;}
    if(clean.some(p=>!p.name)||new Set(clean.map(p=>p.name.toLocaleLowerCase())).size!==clean.length){setNameError(c.duplicate);return;}
    const outsider=Math.floor(Math.random()*clean.length);
    const roles=game==='mafia'?assignMafiaRoles(clean.map(p=>({id:String(p.id),name:p.name}))):[];
    const secret=game==='outside'?(TOPICS[language][Math.floor(Math.random()*TOPICS[language].length)] ?? ''):
      game==='who'?(WORDS[language][Math.floor(Math.random()*WORDS[language].length)] ?? ''):
      game==='word'?(WORDS[language][Math.floor(Math.random()*WORDS[language].length)] ?? ''):'';
    setSession({game:game??'mafia',players:clean,stage:'handoff',index:0,secret,outsider,votes:[],voteIndex:0,scores:clean.map(()=>0),roles,seconds:45,round:1});
    setSeconds(45);setRevealed(false);setNameError('');
  };
  const advance = ():void => {
    if(!session)return;
    if(session.stage==='handoff'){setRevealed(false);setSession({...session,stage:'reveal'});return;}
    if(session.stage==='reveal'){
      if(session.game==='word'){setSession({...session,stage:'round'});setSeconds(45);return;}
      if(session.index<session.players.length-1){setSession({...session,stage:'handoff',index:session.index+1});setRevealed(false);return;}
      setSession({...session,stage:session.game==='mafia'?'vote':'round',index:0});return;
    }
    if(session.stage==='round'){
      if(session.game==='outside'){setSession({...session,stage:'vote'});return;}
      if(session.game==='who'){setSession({...session,stage:'result'});return;}
      if(session.game==='word'){setSession({...session,stage:'result'});return;}
    }
    if(session.stage==='vote'){setSession({...session,stage:'result'});return;}
  };
  const castVote=(id:number):void=>{if(!session)return;const votes=[...session.votes,id];const nextIndex=session.voteIndex+1;setSession({...session,votes,voteIndex:nextIndex,stage:nextIndex>=session.players.length?'result':'vote-handoff'});};
  const restart=():void=>{setSession(null);setGame(null);setTab('home');setRevealed(false);};
  const scoreWord=(correct:boolean):void=>{
    if(!session)return;
    const scores=[...session.scores];
    if(correct)scores[session.index]=(scores[session.index]??0)+1;
    const nextIndex=(session.index+1)%session.players.length;
    setSession({...session,scores,index:nextIndex,secret:WORDS[language][(wordIndex+1)%WORDS[language].length] ?? '',round:session.round+(nextIndex===0?1:0)});
    setWordIndex(i=>(i+1)%WORDS[language].length);
    setSeconds(45);
  };
  const ready = themeReady&&localeReady&&navReady;
  if(!ready)return <main className="app-shell app-shell--boot" data-theme={theme.id} style={getThemeStyle(theme)}><img className="boot-logo" src="/brand/fable-mark.svg" alt="FABLE"/><strong>FABLE</strong><span className="boot-progress"><i/></span></main>;

  const backToHome=():void=>{setSession(null);setGame(null);setTab('home');};
  return (
    <main className="fable-app" data-theme={theme.id} style={getThemeStyle(theme)} dir={direction} onClick={event=>{if((event.target as HTMLElement).closest?.("button"))playUiSound(sound);}}>
      <div className="app-atmosphere" aria-hidden="true"><i/><i/><i/></div>
      <header className="mobile-header">
        <button className="brand-lockup" onClick={backToHome} aria-label="FABLE home">
          <img src="/brand/fable-mark.svg" alt="" /><span>FABLE</span>
        </button>
        <div className="header-actions">
          <span className="offline-pill"><i/>{c.offline}</span>
          <button className="icon-button" aria-label={c.settings} onClick={()=>{setTab('settings');setGame(null);setSession(null);}}>⚙</button>
        </div>
      </header>

      {session && game ? (
        <section className="game-screen">
          <button className="back-link" onClick={()=>setSession(null)}>← {c.back}</button>
          <div className="game-heading"><span className={'game-symbol '+GAME_INFO[game].color}>{GAME_INFO[game].icon}</span><p>{gameNames[game]}</p></div>
          {session.stage==='setup' ? null : session.stage==='handoff' ? (
            <div className="play-card glass-card">
              <span className="step-label">{String(session.index+1).padStart(2,'0')} / {session.players.length}</span>
              <h1>{c.pass}</h1><strong className="player-name">{currentPlayer?.name}</strong>
              <p>{c.startHint}</p><button className="primary-action" onClick={()=>setSession({...session,stage:'reveal'})}>{c.ready} <span>→</span></button>
            </div>
          ) : session.stage==='reveal' ? (
            <div className="play-card glass-card reveal-card">
              <p className="step-label">{currentPlayer?.name}</p>
              <h1>{c.reveal}</h1>
              <button className={'secret-card '+(revealed?'is-revealed':'')} onClick={()=>setRevealed(true)}>
                {revealed ? (game==='mafia' ? ({mafia:c.mafia,doctor:c.doctor,detective:c.detective,citizen:c.citizen}[session.roles.find(role=>role.playerId===String(currentPlayer?.id))?.role ?? 'citizen']) : game==='outside' ? (session.index===session.outsider?c.outsider:session.secret) : game==='who' ? (session.index===session.outsider?'???':session.secret) : session.secret) : '✦'}
              </button>
              <p>{game==='mafia'?c.mafiaPrompt:game==='outside'?c.outsidePrompt:game==='who'?(session.index===session.outsider?c.whoPrompt:c.identityHint.replace('{name}',session.players[session.outsider]?.name??'')):c.wordPrompt}</p>
              {revealed&&<button className="primary-action" onClick={()=>{setRevealed(false);advance();}}>{session.index===session.players.length-1?c.next:c.hide} <span>→</span></button>}
            </div>
          ) : session.stage==='round' ? (
            <div className="play-card glass-card">
              <span className="step-label">{c.round} {session.round}</span>
              {game==='outside' ? <><h1>{c.discuss}</h1><p>{c.outsidePrompt}</p><button className="primary-action" onClick={advance}>{c.vote} →</button></>
              : game==='who' ? <><h1>{session.players[session.outsider]?.name}</h1><p>{c.whoPrompt}</p><div className="round-actions"><button className="secondary-action" onClick={advance}>{c.skip}</button><button className="primary-action" onClick={advance}>{c.correct} ✓</button></div></>
              : <><div className="timer-ring"><strong>{seconds}</strong><small>{c.time}</small></div><p className="word-prompt">{session.secret}</p><p>{c.wordPrompt}</p><div className="round-actions"><button className="secondary-action" onClick={()=>scoreWord(false)}>{c.skip}</button><button className="primary-action" onClick={()=>scoreWord(true)}>{c.correct} ✓</button></div></>}
            </div>
          ) : session.stage==='vote-handoff' ? (
            <div className="play-card glass-card"><span className="step-label">{c.players} · {session.voteIndex+1}/{session.players.length}</span><h1>{c.pass}</h1><strong className="player-name">{session.players[session.voteIndex]?.name}</strong><p>Your vote stays hidden. Pass the phone before choosing.</p><button className="primary-action" onClick={()=>setSession({...session,stage:'vote'})}>{c.ready} →</button></div>
          ) : session.stage==='vote' ? (
            <div className="play-card glass-card"><span className="step-label">{session.players[session.voteIndex]?.name}</span><h1>{c.vote}</h1><p>Choose one player. Your vote is private.</p><div className="vote-list">{session.players.map(p=><button key={p.id} className="vote-option" disabled={p.id===session.players[session.voteIndex]?.id} onClick={()=>castVote(p.id)}>{p.name}<span>○</span></button>)}</div></div>
          ) : (
            <div className="play-card glass-card"><span className="result-star">✦</span><h1>{c.winner}</h1><p>{game==='outside'?(resolveOutsideVote(session.votes.map(String),session.players.map(p=>String(p.id)),String(session.players[session.outsider]?.id??'')).outsiderCaught?c.outsiderCaught:c.outsiderWon):game==='word'?c.score:game==='who'?c.correctGuess:c.menu}</p>
              {game==='word'&&<div className="score-list">{session.players.map((p,i)=><div key={p.id}><span>{p.name}</span><strong>{session.scores[i]??0}</strong></div>)}</div>}
              <button className="primary-action" onClick={restart}>{c.restart} <span>↻</span></button><button className="quiet-action" onClick={backToHome}>{c.menu}</button>
            </div>
          )}
        </section>
      ) : game ? (
        <section className="setup-screen">
          <button className="back-link" onClick={backToHome}>← {c.back}</button>
          <div className="game-heading"><span className={'game-symbol '+GAME_INFO[game].color}>{GAME_INFO[game].icon}</span><p>{gameNames[game]}</p></div>
          <h1>{c.players}</h1><p className="screen-description">{descriptions[game]}</p>
          <div className="player-editor glass-card">
            <div className="editor-head"><span>{c.players} · {players.length}</span><span>{c.minPlayers}: {GAME_INFO[game].min}</span></div>
            {players.map((p,i)=><div className="player-row" key={p.id}><span className="player-number">{String(i+1).padStart(2,'0')}</span><input value={p.name} placeholder={c.namePlaceholder} onChange={e=>updatePlayer(p.id,e.target.value)} aria-label={c.namePlaceholder+' '+(i+1)}/><button aria-label={c.remove} onClick={()=>removePlayer(p.id)} disabled={players.length<=GAME_INFO[game].min}>×</button></div>)}
            <button className="add-player" onClick={addPlayer} disabled={players.length>=GAME_INFO[game].max}>＋ {c.add}</button>
            {nameError&&<p className="error-text" role="alert">{nameError}</p>}
          </div>
          <p className="setup-hint">✦ {c.startHint}</p>
          <button className="primary-action full-width" onClick={beginGame}>{c.start} <span>→</span></button>
        </section>
      ) : tab==='home' ? (
        <section className="home-screen">
          <div className="home-hero">
            <div className="brand-emblem"><img src="/brand/fable-mark.svg" alt="FABLE"/></div>
            <h1>FABLE</h1><p>{c.tagline}</p><span>{c.subtitle}</span>
            <div className="hero-spark hero-spark-a">✦</div><div className="hero-spark hero-spark-b">✧</div>
          </div>
          <div className="section-title"><div><small>{c.collection}</small><h2>{c.games}</h2></div><span>04 / 04</span></div>
          <div className="game-grid">
            {(['mafia','outside','who','word'] as GameId[]).map(id=>(
              <button className={'game-tile game-tile--'+GAME_INFO[id].color} key={id} onClick={()=>openGame(id)}>
                <span className="tile-art"><img src={'/games/'+GAME_INFO[id].image+'-art.svg'} alt="" loading="lazy"/><b>✦</b></span><span className="tile-copy"><strong>{gameNames[id]}</strong><small>{descriptions[id]}</small></span><span className="tile-arrow">↗</span>
              </button>
            ))}
          </div>
          <div className="home-footer glass-card"><div><strong>10</strong><span>{c.themes}</span></div><i/><div><strong>4</strong><span>{c.language}</span></div><i/><div><strong>∞</strong><span>{c.offline}</span></div></div>
        </section>
      ) : tab==='themes' ? (
        <section className="settings-screen"><div className="page-heading"><small>{c.personalize}</small><h1>{c.chooseTheme}</h1><p>{c.themeDesc}</p></div><div className="theme-gallery">{themeOptions.map(o=><button key={o.id} className={'theme-choice '+(o.id===themeId?'active':'')} onClick={()=>changeTheme(o.id)} style={{'--swatch':THEMES[o.id].colors.primary,'--swatch2':THEMES[o.id].colors.secondary} as CSSProperties}><span/><strong>{o.name}</strong>{o.id===themeId&&<b>✓</b>}</button>)}</div></section>
      ) : tab==='settings' ? (
        <section className="settings-screen"><div className="page-heading"><small>{c.yourExperience}</small><h1>{c.settingsTitle}</h1><p>{c.subtitle}</p></div>
          <div className="settings-group glass-card"><div className="setting-row"><span className="setting-icon">◎</span><div><strong>{c.language}</strong><small>English · العربية · Français · Español</small></div><select value={language} onChange={e=>changeLanguage(e.target.value as LocaleLanguage)}><option value="en">English</option><option value="ar">العربية</option><option value="fr">Français</option><option value="es">Español</option></select></div>
          <div className="setting-row"><span className="setting-icon">♫</span><div><strong>{c.sound}</strong><small>{c.soundDesc}</small></div><button className={'switch '+(sound?'on':'')} onClick={()=>{setSound(v=>{savePrefs({sound:!v});return !v;});}} aria-pressed={sound}><i/></button></div>
          <div className="setting-row"><span className="setting-icon">◉</span><div><strong>{c.noNotifications}</strong><small>{c.noNotificationsDesc}</small></div><span className="setting-status">OFF</span></div>
          <div className="setting-row"><span className="setting-icon">✧</span><div><strong>{c.themes}</strong><small>{THEME_NAMES[themeId]}</small></div><button className="text-action" onClick={()=>setTab('themes')}>Change →</button></div></div>
        </section>
      ) : (
        <section className="settings-screen"><div className="page-heading"><small>{c.universe}</small><h1>{c.moreTitle}</h1><p>{c.aboutDesc}</p></div><div className="about-card glass-card"><img src="/brand/fable-mark.svg" alt=""/><strong>FABLE</strong><p>{c.tagline}</p><span>Version {APP_VERSION}</span><a href="https://github.com/Taim-1/NightVerse" target="_blank" rel="noreferrer">GitHub repository ↗</a><a href="https://github.com/Taim-1/NightVerse/releases" target="_blank" rel="noreferrer">Android releases ↗</a></div></section>
      )}

      {!game&&<nav className="bottom-nav" aria-label="Main navigation">{(['home','themes','settings','more'] as Tab[]).map(item=><button key={item} className={tab===item?'active':''} onClick={()=>setTab(item)}><span>{item==='home'?'⌂':item==='themes'?'◉':item==='settings'?'⚙':'•••'}</span><small>{c[item]}</small></button>)}</nav>}
    </main>
  );
}
