import type { GameDefinition, GameId, Localized } from '@/domain/types';

const t = (ar: string, en: string, fr: string, es: string): Localized => ({ ar, en, fr, es });

export const GAMES: readonly GameDefinition[] = [
  { id:'mafia', minPlayers:4, maxPlayers:20, accent:'#FF8F72', icon:'mafia',
    name:t('مافيا','Mafia','Mafia','Mafia'),
    tagline:t('لا تثق بأحد. لكل شخص سر.','Trust no one. Everyone has a secret.','Ne faites confiance à personne. Chacun a un secret.','No confíes en nadie. Todos guardan un secreto.'),
    description:t('اكشفوا المافيا قبل أن تسيطر على المدينة.','Find the Mafia before they take over the town.','Trouvez la Mafia avant qu’elle ne prenne la ville.','Descubrid a la Mafia antes de que controle la ciudad.') },
  { id:'outside', minPlayers:3, maxPlayers:20, accent:'#70DCCB', icon:'outside',
    name:t('برا السالفة','Outside the Story','Hors sujet','Fuera de tema'),
    tagline:t('اسألوا. خمّنوا. اكشفوا الدخيل.','Ask. Guess. Discover the outsider.','Questionnez. Devinez. Trouvez l’intrus.','Pregunta. Adivina. Descubre al infiltrado.'),
    description:t('تلميحات ذكية وتصويت لكشف اللاعب الغريب.','Clever clues and a vote to find the outsider.','Des indices malins et un vote pour trouver l’intrus.','Pistas ingeniosas y una votación para hallar al infiltrado.') },
  { id:'who', minPlayers:2, maxPlayers:20, accent:'#8BB9FF', icon:'who',
    name:t('مين أنا؟','Who Am I?','Qui suis-je ?','¿Quién soy?'),
    tagline:t('فكّر بسرعة. خمّن صح. كن الأفضل.','Think fast. Guess right. Be the best.','Réfléchis vite. Devine juste. Sois le meilleur.','Piensa rápido. Acierta. Sé el mejor.'),
    description:t('استنتج هويتك من إجابات المجموعة.','Discover your identity from the group’s answers.','Découvre ton identité grâce aux réponses du groupe.','Descubre tu identidad con las respuestas del grupo.') },
  { id:'word', minPlayers:4, maxPlayers:20, accent:'#FFD27A', icon:'word',
    name:t('خمن الكلمة','Guess the Word','Devine le mot','Adivina la palabra'),
    tagline:t('اعثروا على الكلمة. اهزموا الوقت. اجمعوا النقاط.','Find the word. Beat the clock. Score together.','Trouvez le mot. Battez le chrono. Marquez ensemble.','Encuentra la palabra. Gana al reloj. Sumad puntos.'),
    description:t('اشرحوا الكلمات لفريقكم دون نطقها.','Describe words to your team without saying them.','Fais deviner les mots sans les prononcer.','Describe palabras a tu equipo sin decirlas.') },
  { id:'charades', minPlayers:3, maxPlayers:18, accent:'#FF9AAF', icon:'charades',
    name:t('التمثيل الصامت','Charades','Mimes','Mímica'),
    tagline:t('مثّلها بلا كلام. دعهم يخمّنون.','Act it out. No words. Make them guess.','Mimez sans parler. Faites deviner.','Actúa sin hablar. Deja que adivinen.'),
    description:t('تحديات تمثيل متنوعة مع وقت ونقاط.','Fresh acting prompts with a timer and scoring.','Des défis de mime, un chrono et des points.','Retos de actuación, tiempo y puntuación.') },
  { id:'most-likely', minPlayers:3, maxPlayers:18, accent:'#D6EE82', icon:'most-likely',
    name:t('مين الأغلب؟','Most Likely To','Qui est le plus susceptible ?','¿Quién es más probable?'),
    tagline:t('اقرؤوا العبارة. صوّتوا. اكشفوا من تنطبق عليه.','Read the prompt. Vote. Reveal who fits.','Lisez la phrase. Votez. Révélez qui correspond.','Lee la frase. Vota. Descubre a quién describe.'),
    description:t('تظهر عبارة ويصوّت الجميع للشخص الأكثر انطباقاً عليها.','Read a prompt and vote for the person it fits best.','Lisez une phrase et votez pour la personne concernée.','Leed una frase y votad por quien mejor encaje.') },
  { id:'word-chain', minPlayers:2, maxPlayers:18, accent:'#8ABAF5', icon:'word-chain',
    name:t('سلسلة الكلمات','Word Chain','Chaîne de mots','Cadena de palabras'),
    tagline:t('كل كلمة تقود إلى التالية. لا توقفوا السلسلة.','One word leads to another. Keep it going.','Un mot en entraîne un autre. Continuez la chaîne.','Una palabra lleva a otra. Sigue la cadena.'),
    description:t('تابعوا سلسلة الكلمات دون تكرار وبأسرع وقت.','Keep the word chain going without repeats.','Continuez la chaîne sans répétitions.','Continuad la cadena sin repetir palabras.') },
  { id:'draw', minPlayers:3, maxPlayers:18, accent:'#FFB16E', icon:'draw',
    name:t('ارسم وخمّن','Draw & Guess','Dessine et devine','Dibuja y adivina'),
    tagline:t('ارسمها. خمّنوها. أطلقوا العنان للخيال.','Draw it. Guess it. Create together.','Dessinez. Devinez. Créez ensemble.','Dibújalo. Adivina. Cread juntos.'),
    description:t('لوحة رسم تعمل باللمس وتحديات جديدة.','A touch drawing board and fresh prompts.','Une toile tactile et des défis inédits.','Un lienzo táctil y retos nuevos.') },
];

export const GAME_BY_ID = Object.fromEntries(GAMES.map(game => [game.id, game])) as Record<GameId, GameDefinition>;
