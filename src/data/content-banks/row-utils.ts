import type { ContentCard, ContentItem, Language, Localized } from '@/domain/types';

const t=(ar:string,en:string,fr:string,es:string):Localized=>({ar,en,fr,es});
function fromRows(rows:readonly (readonly string[])[], kind:'word'|'identity'|'charade'|'draw', language:Language):readonly ContentItem<ContentCard>[] {
  return rows.map(([id,ar,en,fr,es,...extra])=>{
    const title=t(ar??'',en??'',fr??'',es??'');
    const prompt=kind==='word'
      ? t(extra[0]??'',extra[1]??'',extra[2]??'',extra[3]??'')
      : kind==='identity'
        ? t('اسأل أسئلة نعم أو لا لتكتشف هويتك.','Ask yes-or-no questions to discover your identity.','Pose des questions oui/non pour découvrir ton identité.','Haz preguntas de sí o no para descubrir tu identidad.')
        : kind==='charade'
          ? t('مثّل المطلوب دون كلام أو أصوات.','Act it out without words or sounds.','Mime sans paroles ni sons.','Represéntalo sin palabras ni sonidos.')
          : t('ارسم الفكرة دون كتابة حروف أو كلمات.','Draw the idea without writing letters or words.','Dessine sans écrire de lettres ou de mots.','Dibuja sin escribir letras ni palabras.');
    void language;
    return {id:id??'',familyId:id??'',value:{title,prompt}};
  });
}

export function localizedRows(rows:readonly (readonly string[])[],kind:'word'|'identity'|'charade'|'draw',language:Language):readonly ContentItem<ContentCard>[] {
  return fromRows(rows,kind,language);
}
