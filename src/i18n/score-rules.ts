import type { Language } from '@/domain/types';

export const scoreRules: Record<Language, readonly string[]> = {
  ar: [
    'مافيا: ٣ نقاط لكل لاعب حي من الفريق الفائز.',
    'برا السالفة: ٢ لكل لاعب يصوّت على الدخيل عند كشفه؛ ٢ للدخيل إذا أفلت؛ و٣ إذا خمّن الكلمة بعد كشفه.',
    'مين أنا؟: ٣ نقاط للاعب إذا خمّن هويته بشكل صحيح.',
    'خمن الكلمة: نقطة لكل كلمة صحيحة.',
    'التمثيل الصامت: نقطة للإجابة الصحيحة، وتزداد مكافأة الاستمرارية حتى ٣ نقاط للدور.',
    'مين الأغلب؟: اللاعب الوحيد صاحب أعلى عدد أصوات يحصل على عدد أصواته نقاطاً؛ التعادل بلا نقاط.',
    'سلسلة الكلمات: نقطة لكل كلمة صحيحة وصالحة.',
    'ارسم وخمّن: نقطة للرسام إذا خمنت المجموعة الرسمة.',
  ],
  en: [
    'Mafia: 3 points for each surviving member of the winning team.',
    'Outside the Story: 2 for each correct vote when the outsider is caught; 2 for the outsider if they escape; 3 if they guess the word after being caught.',
    'Who Am I?: 3 points when the identity player guesses correctly.',
    'Guess the Word: 1 point per correct word.',
    'Charades: 1 point for a correct act, rising to 3 points for a continuing streak.',
    'Most Likely To: the sole top-voted player earns their vote count; ties earn no points.',
    'Word Chain: 1 point per valid word.',
    'Draw & Guess: 1 point for the artist when the group guesses correctly.',
  ],
  fr: [
    'Mafia : 3 points pour chaque membre encore en vie de l’équipe gagnante.',
    'Hors sujet : 2 points par vote correct si l’intrus est trouvé ; 2 pour l’intrus s’il s’échappe ; 3 s’il devine le mot après avoir été trouvé.',
    'Qui suis-je ? : 3 points si le joueur devine correctement son identité.',
    'Devine le mot : 1 point par mot correct.',
    'Mimes : 1 point par bonne réponse, jusqu’à 3 points grâce à une série continue.',
    'Qui est le plus susceptible ? : le seul joueur en tête reçoit son nombre de votes ; égalité = 0 point.',
    'Chaîne de mots : 1 point par mot valide.',
    'Dessine et devine : 1 point pour l’artiste si le groupe devine.',
  ],
  es: [
    'Mafia: 3 puntos para cada miembro vivo del equipo ganador.',
    'Fuera de tema: 2 por cada voto correcto si descubren al infiltrado; 2 para el infiltrado si escapa; 3 si adivina la palabra después de ser descubierto.',
    '¿Quién soy?: 3 puntos si el jugador adivina su identidad.',
    'Adivina la palabra: 1 punto por palabra correcta.',
    'Mímica: 1 punto por acierto, hasta 3 puntos al mantener una racha.',
    '¿Quién es más probable?: el único jugador con más votos recibe tantos puntos como votos; empate = 0.',
    'Cadena de palabras: 1 punto por palabra válida.',
    'Dibuja y adivina: 1 punto para quien dibuja si el grupo acierta.',
  ],
};
