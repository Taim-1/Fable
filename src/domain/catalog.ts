import type { GameDefinition, GameId, Localized } from '@/domain/types';

const t = (ar: string, en: string, fr: string, es: string): Localized => ({ ar, en, fr, es });

export const GAMES: readonly GameDefinition[] = [
  { id:'mafia', minPlayers:4, maxPlayers:18, accent:'#C9A56A', icon:'mafia',
    name:t('مافيا','Mafia','Mafia','Mafia'),
    tagline:t('أدوار سرية وذكاء وتحالفات','Secret roles, strategy and alliances','Rôles secrets, stratégie et alliances','Roles secretos, estrategia y alianzas'),
    description:t('اكشفوا المافيا قبل أن تسيطر على المدينة.','Find the Mafia before they take over the town.','Trouvez la Mafia avant qu’elle ne prenne la ville.','Descubrid a la Mafia antes de que controle la ciudad.') },
  { id:'outside', minPlayers:3, maxPlayers:18, accent:'#D6AE70', icon:'outside',
    name:t('برا السالفة','Outside the Story','Hors sujet','Fuera de tema'),
    tagline:t('شخص واحد لا يعرف الموضوع','One player does not know the topic','Une personne ignore le sujet','Una persona desconoce el tema'),
    description:t('تلميحات ذكية وتصويت لكشف اللاعب الغريب.','Clever clues and a vote to find the outsider.','Des indices malins et un vote pour trouver l’intrus.','Pistas ingeniosas y una votación para hallar al infiltrado.') },
  { id:'who', minPlayers:2, maxPlayers:18, accent:'#B9BCC2', icon:'who',
    name:t('مين أنا؟','Who Am I?','Qui suis-je ?','¿Quién soy?'),
    tagline:t('هوية مخفية وأسئلة نعم أو لا','A hidden identity and yes-or-no questions','Une identité cachée et des questions','Una identidad oculta y preguntas'),
    description:t('استنتج هويتك من إجابات المجموعة.','Discover your identity from the group’s answers.','Découvre ton identité grâce aux réponses du groupe.','Descubre tu identidad con las respuestas del grupo.') },
  { id:'word', minPlayers:4, maxPlayers:18, accent:'#C9A56A', icon:'word',
    name:t('خمن الكلمة','Guess the Word','Devine le mot','Adivina la palabra'),
    tagline:t('فريقان وشرح سريع وتحديات','Two teams, quick clues and a timer','Deux équipes, des indices et un chrono','Dos equipos, pistas rápidas y tiempo'),
    description:t('اشرحوا الكلمات لفريقكم دون نطقها.','Describe words to your team without saying them.','Fais deviner les mots sans les prononcer.','Describe palabras a tu equipo sin decirlas.') },
  { id:'charades', minPlayers:3, maxPlayers:18, accent:'#B9BCC2', icon:'charades',
    name:t('التمثيل الصامت','Charades','Mimes','Mímica'),
    tagline:t('مثّل الفكرة دون كلام','Act the idea without speaking','Mime l’idée sans parler','Representa la idea sin hablar'),
    description:t('تحديات تمثيل متنوعة مع وقت ونقاط.','Fresh acting prompts with a timer and scoring.','Des défis de mime, un chrono et des points.','Retos de actuación, tiempo y puntuación.') },
  { id:'most-likely', minPlayers:3, maxPlayers:18, accent:'#C9A56A', icon:'most-likely',
    name:t('مين الأغلب؟','Most Likely To','Qui est le plus susceptible ?','¿Quién es más probable?'),
    tagline:t('تصويت يكشف اختيارات المجموعة','Vote and reveal the group’s choices','Vote et découvre les choix du groupe','Votad y descubrid las elecciones del grupo'),
    description:t('تظهر عبارة ويصوّت الجميع للشخص الأكثر انطباقاً عليها.','Read a prompt and vote for the person it fits best.','Lisez une phrase et votez pour la personne concernée.','Leed una frase y votad por quien mejor encaje.') },
  { id:'word-chain', minPlayers:2, maxPlayers:18, accent:'#B9BCC2', icon:'word-chain',
    name:t('سلسلة الكلمات','Word Chain','Chaîne de mots','Cadena de palabras'),
    tagline:t('كل كلمة تبدأ بآخر حرف','Every word starts with the last letter','Chaque mot commence par la dernière lettre','Cada palabra empieza por la última letra'),
    description:t('تابعوا سلسلة الكلمات دون تكرار وبأسرع وقت.','Keep the word chain going without repeats.','Continuez la chaîne sans répétitions.','Continuad la cadena sin repetir palabras.') },
  { id:'draw', minPlayers:3, maxPlayers:18, accent:'#C9A56A', icon:'draw',
    name:t('ارسم وخمّن','Draw & Guess','Dessine et devine','Dibuja y adivina'),
    tagline:t('ارسمها ودعهم يخمّنون','Sketch it and let the group guess','Dessine et laisse le groupe deviner','Dibújalo y deja que el grupo adivine'),
    description:t('لوحة رسم تعمل باللمس وتحديات جديدة.','A touch drawing board and fresh prompts.','Une toile tactile et des défis inédits.','Un lienzo táctil y retos nuevos.') },
];

export const GAME_BY_ID = Object.fromEntries(GAMES.map(game => [game.id, game])) as Record<GameId, GameDefinition>;
