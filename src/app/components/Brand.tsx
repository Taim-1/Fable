import type { JSX } from 'react';
interface BrandProps { readonly compact?:boolean; readonly className?:string }
export function Brand({compact=false,className=''}:BrandProps):JSX.Element {
  return <div className={['brand-lockup',compact?'brand-lockup--compact':'',className].filter(Boolean).join(' ')} aria-label="FABLE">
    <img src="/brand/fable-mark.svg" alt="" draggable="false"/><span className="brand-wordmark">FABLE</span>
  </div>;
}
