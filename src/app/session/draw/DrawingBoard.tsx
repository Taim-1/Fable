import { useRef, useState, type PointerEvent } from 'react';
import type { Language } from '@/domain/types';
import { appendDrawingHistory } from '@/games/draw/rules';

export function DrawingBoard({onSnapshot,language}:{readonly onSnapshot:(image:string)=>void;readonly language:Language}):JSX.Element {
 const ref=useRef<HTMLCanvasElement|null>(null);
 const drawing=useRef(false);
 const previous=useRef<{x:number;y:number}|null>(null);
 const history=useRef<ImageData[]>([]);
 const future=useRef<ImageData[]>([]);
 const [color,setColor]=useState('#F2DCC1');
 const [brushSize,setBrushSize]=useState(7);
 const [tool,setTool]=useState<'brush'|'eraser'>('brush');
 const [canUndo,setCanUndo]=useState(false);
 const [canRedo,setCanRedo]=useState(false);
 const palette=['#F2DCC1','#FFFFFF','#D6B66F','#D99A9A','#87B9B0','#8FA9D7'];
 const labels={
  ar:{canvas:'لوحة الرسم',palette:'ألوان الرسم',brush:'قلم',eraser:'ممحاة',undo:'تراجع',redo:'إعادة',clear:'مسح',size:'حجم القلم',shade:'اللون'},
  en:{canvas:'Drawing board',palette:'Drawing colors',brush:'Brush',eraser:'Eraser',undo:'Undo',redo:'Redo',clear:'Clear',size:'Brush size',shade:'Color'},
  fr:{canvas:'Tableau de dessin',palette:'Couleurs du dessin',brush:'Pinceau',eraser:'Gomme',undo:'Annuler',redo:'Rétablir',clear:'Effacer',size:'Taille du pinceau',shade:'Couleur'},
  es:{canvas:'Lienzo de dibujo',palette:'Colores de dibujo',brush:'Pincel',eraser:'Borrador',undo:'Deshacer',redo:'Rehacer',clear:'Limpiar',size:'Tamaño del pincel',shade:'Color'},
 }[language];
 const publish=()=>{if(ref.current)onSnapshot(ref.current.toDataURL('image/png'));};
 const getPoint=(event:PointerEvent<HTMLCanvasElement>)=>{
  const rect=event.currentTarget.getBoundingClientRect();
  if(rect.width<=0||rect.height<=0)return null;
  const x=(event.clientX-rect.left)*event.currentTarget.width/rect.width;
  const y=(event.clientY-rect.top)*event.currentTarget.height/rect.height;
  return {x:Math.max(0,Math.min(event.currentTarget.width,x)),y:Math.max(0,Math.min(event.currentTarget.height,y))};
 };
 const remember=(ctx:CanvasRenderingContext2D)=>{
  appendDrawingHistory(history.current,ctx.getImageData(0,0,ctx.canvas.width,ctx.canvas.height));
  future.current=[];
  setCanUndo(history.current.length>0);
  setCanRedo(false);
 };
 const begin=(event:PointerEvent<HTMLCanvasElement>)=>{
  const canvas=event.currentTarget;
  const ctx=canvas.getContext('2d');
  const point=getPoint(event);
  if(!ctx||!point)return;
  event.preventDefault();
  canvas.setPointerCapture(event.pointerId);
  remember(ctx);
  drawing.current=true;
  previous.current=point;
  const width=tool==='eraser'?Math.max(16,brushSize*2.5):brushSize;
  ctx.save();
  ctx.globalCompositeOperation=tool==='eraser'?'destination-out':'source-over';
  ctx.fillStyle=color;
  ctx.beginPath();
  ctx.arc(point.x,point.y,width/2,0,Math.PI*2);
  ctx.fill();
  ctx.restore();
 };
 const move=(event:PointerEvent<HTMLCanvasElement>)=>{
  if(!drawing.current)return;
  const canvas=event.currentTarget;
  const ctx=canvas.getContext('2d');
  const point=getPoint(event);
  const from=previous.current;
  if(!ctx||!point||!from)return;
  const width=tool==='eraser'?Math.max(16,brushSize*2.5):brushSize;
  ctx.save();
  ctx.globalCompositeOperation=tool==='eraser'?'destination-out':'source-over';
  ctx.strokeStyle=color;
  ctx.lineWidth=width;
  ctx.lineCap='round';
  ctx.lineJoin='round';
  ctx.beginPath();
  ctx.moveTo(from.x,from.y);
  ctx.lineTo(point.x,point.y);
  ctx.stroke();
  ctx.restore();
  previous.current=point;
 };
 const stop=()=>{
  drawing.current=false;
  previous.current=null;
  publish();
 };
 const undo=()=>{
  const canvas=ref.current;
  const ctx=canvas?.getContext('2d');
  const previousState=history.current.pop();
  if(!canvas||!ctx||!previousState)return;
  future.current.push(ctx.getImageData(0,0,canvas.width,canvas.height));
  ctx.putImageData(previousState,0,0);
  setCanUndo(history.current.length>0);
  setCanRedo(future.current.length>0);
  publish();
 };
 const redo=()=>{
  const canvas=ref.current;
  const ctx=canvas?.getContext('2d');
  const nextState=future.current.pop();
  if(!canvas||!ctx||!nextState)return;
  appendDrawingHistory(history.current,ctx.getImageData(0,0,canvas.width,canvas.height));
  ctx.putImageData(nextState,0,0);
  setCanUndo(history.current.length>0);
  setCanRedo(future.current.length>0);
  publish();
 };
 const clear=()=>{
  const canvas=ref.current;
  const ctx=canvas?.getContext('2d');
  if(!canvas||!ctx)return;
  remember(ctx);
  ctx.clearRect(0,0,canvas.width,canvas.height);
  publish();
 };
 return <div className="drawing-area">
  <div className="drawing-tools">
   <div className="drawing-toolbar" role="group" aria-label={labels.palette}>
    <span className="drawing-toolbar-label">{labels.shade}</span>
    {palette.map(shade=><button type="button" key={shade} className={'drawing-color'+(color===shade?' selected':'')} style={{backgroundColor:shade}} aria-label={labels.shade+' '+(palette.indexOf(shade)+1)} aria-pressed={color===shade} onClick={()=>{setColor(shade);setTool('brush');}}/>)}
   </div>
   <div className="drawing-toolbar" role="group" aria-label={labels.size}>
    <span className="drawing-toolbar-label">{labels.size}</span>
    {[3,7,12].map(size=><button type="button" key={size} className={'drawing-tool-button drawing-size-button'+(brushSize===size?' selected':'')} aria-pressed={brushSize===size} onClick={()=>setBrushSize(size)}><i style={{width:size+3,height:size+3}}/></button>)}
   </div>
   <div className="drawing-toolbar drawing-actions" role="group">
    <button type="button" className={'drawing-tool-button'+(tool==='brush'?' selected':'')} aria-pressed={tool==='brush'} onClick={()=>setTool('brush')}>{labels.brush}</button>
    <button type="button" className={'drawing-tool-button'+(tool==='eraser'?' selected':'')} aria-pressed={tool==='eraser'} onClick={()=>setTool('eraser')}>{labels.eraser}</button>
    <button type="button" className="drawing-tool-button" disabled={!canUndo} onClick={undo}>{labels.undo}</button>
    <button type="button" className="drawing-tool-button" disabled={!canRedo} onClick={redo}>{labels.redo}</button>
    <button type="button" className="text-button" onClick={clear}>{labels.clear}</button>
   </div>
  </div>
  <canvas ref={ref} width={840} height={500} onPointerDown={begin} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} className="drawing-board" aria-label={labels.canvas}/>
 </div>;
}
