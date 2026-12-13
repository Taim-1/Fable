import type { ContentCard, ContentItem, Language, Localized } from '@/domain/types';

const t=(ar:string,en:string,fr:string,es:string):Localized=>({ar,en,fr,es});
const chainSeeds:Record<Language,readonly string[]>={
 ar:['قمر','وردة','مفتاح','بحر','كتاب','تفاحة','مدرسة','نجمة','باب','نهر','حديقة','سيارة','مطر','شمس','قلم','موسيقى','كرة','بيت','قط','كلب','خبز','حليب','زهرة','حذاء','قطار','قارب','نافذة','برتقال','طاولة','مرآة','كرسي','جبل','ماء','طائر','ساعة','هاتف','قهوة','طريق','ليمون','بيضة','كوب','سمكة','مصباح','يد','معطف','صندوق','سفينة','زيتون'],
 en:['Moon','Rose','Key','Sea','Book','Apple','School','Star','Door','River','Garden','Car','Rain','Sun','Pen','Music','Ball','House','Cat','Dog','Bread','Milk','Flower','Shoe','Train','Boat','Window','Orange','Table','Mirror','Chair','Mountain','Water','Bird','Clock','Phone','Coffee','Road','Lemon','Egg','Cup','Fish','Lamp','Hand','Coat','Box','Ship','Olive'],
 fr:['Lune','Rose','Clé','Mer','Livre','Pomme','École','Étoile','Porte','Rivière','Jardin','Voiture','Pluie','Soleil','Stylo','Musique','Balle','Maison','Chat','Chien','Pain','Lait','Fleur','Chaussure','Train','Bateau','Fenêtre','Orange','Table','Miroir','Chaise','Montagne','Eau','Oiseau','Horloge','Téléphone','Café','Route','Citron','Œuf','Tasse','Poisson','Lampe','Main','Manteau','Boîte','Navire','Olive'],
 es:['Luna','Rosa','Llave','Mar','Libro','Manzana','Escuela','Estrella','Puerta','Río','Jardín','Coche','Lluvia','Sol','Bolígrafo','Música','Pelota','Casa','Gato','Perro','Pan','Leche','Flor','Zapato','Tren','Barco','Ventana','Naranja','Mesa','Espejo','Silla','Montaña','Agua','Pájaro','Reloj','Teléfono','Café','Camino','Limón','Huevo','Taza','Pez','Lámpara','Mano','Abrigo','Caja','Velero','Aceituna'],
};
export const WORD_CHAIN_CONTENT:readonly ContentItem<ContentCard>[]=chainSeeds.ar.map((_,index)=>({
 id:'chain-seed-'+index,familyId:'chain-seed-'+index,
 value:{
  title:{ar:chainSeeds.ar[index]!,en:chainSeeds.en[index]!,fr:chainSeeds.fr[index]!,es:chainSeeds.es[index]!},
  prompt:t('ابدأوا بهذه الكلمة، ثم اكتبوا كلمة تبدأ بآخر حرف من الكلمة السابقة.','Start with this word. Each next word must begin with the previous word’s last letter.','Commencez par ce mot. Chaque mot suivant doit commencer par la dernière lettre du précédent.','Empezad con esta palabra. Cada palabra debe comenzar con la última letra de la anterior.'),
 },
}));
