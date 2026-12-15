import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const MIN_BYTES = 20 * 1024;
const MAX_ORIGINAL_BYTES = 48 * 1024 * 1024;
const MAX_DISPLAY_BYTES = 1 * 1024 * 1024;
const DISPLAY_WIDTH = 1600;
const DISPLAY_QUALITY = 88;
const RESPONSIVE_WIDTH = 640;
const RESPONSIVE_QUALITY = 82;
const MIN_RESPONSIVE_BYTES = 4 * 1024;

const PHOTOS = Object.freeze([
  { file:'mafia.jpg', display:'mafia.webp', id:'photo-1608135516706-9abbd8f272be', author:'Taylor Friehl', page:'https://unsplash.com/photos/white-fedora-hat-on-brown-wooden-table-If65fnaArJ0', alt:'A white fedora resting on a wooden table in a dim room.', originalDir:'assets/photo-originals/games', displayDir:'public/games/photos', legacyDir:'public/games/photos' },
  { file:'outside.jpg', display:'outside.webp', id:'photo-1790874772637-7e5558978cce', author:'Enfocus Collective', page:'https://unsplash.com/photos/person-walking-toward-mountain-lake-mq8yqvy6rtM', alt:'A traveller looking across a mountain lake.', originalDir:'assets/photo-originals/games', displayDir:'public/games/photos', legacyDir:'public/games/photos' },
  { file:'who.jpg', display:'who.webp', id:'photo-1669264626541-149174eefe34', author:'Manish Patel', page:'https://unsplash.com/photos/a-silhouette-of-a-person-standing-in-a-dark-room-EhWapeRklYM', alt:'A person seen as a silhouette in a dramatic beam of light.', originalDir:'assets/photo-originals/games', displayDir:'public/games/photos', legacyDir:'public/games/photos' },
  { file:'word.jpg', display:'word.webp', id:'photo-1729565833871-1dd048527140', author:'Amanda Lawrence', page:'https://unsplash.com/photos/a-notebook-with-a-pen-and-some-crayons-on-a-table-8FIvrakVCps', alt:'A notebook, pen, and drawing materials on a desk.', originalDir:'assets/photo-originals/games', displayDir:'public/games/photos', legacyDir:'public/games/photos' },
  { file:'charades.jpg', display:'charades.webp', id:'photo-1771760564125-f5430486dc1a', author:'JIWON KANG', page:'https://unsplash.com/photos/two-theatrical-masks-hang-near-a-horse-puppet-VrCf2Kv2ixE', alt:'Theatrical masks and stage objects.', originalDir:'assets/photo-originals/games', displayDir:'public/games/photos', legacyDir:'public/games/photos' },
  { file:'most-likely.jpg', display:'most-likely.webp', id:'photo-1676385816437-51db716d18b2', author:'2H Media', page:'https://unsplash.com/photos/a-man-sitting-at-a-table-playing-a-board-game-7gagNAbWocg', alt:'Friends playing a tabletop game together.', originalDir:'assets/photo-originals/games', displayDir:'public/games/photos', legacyDir:'public/games/photos' },
  { file:'word-chain.jpg', display:'word-chain.webp', id:'photo-1597742200001-778e51937acc', author:'Markus Winkler', page:'https://unsplash.com/photos/a-wooden-table-topped-with-scrabble-tiles-spelling-the-word-queen-tqyb0ZJ2UK8', alt:'Wooden letter tiles scattered across a table.', originalDir:'assets/photo-originals/games', displayDir:'public/games/photos', legacyDir:'public/games/photos' },
  { file:'draw.jpg', display:'draw.webp', id:'photo-1758521232879-db3fe1cba509', author:'Vitaly Gariev', page:'https://unsplash.com/photos/young-woman-drawing-at-a-desk-with-art-supplies-f_vDqj1fZsU', alt:'An artist drawing at a desk with art supplies.', originalDir:'assets/photo-originals/games', displayDir:'public/games/photos', legacyDir:'public/games/photos' },
  { file:'nightverse-world.jpg', display:'nightverse-world.webp', id:'photo-1762637582207-9b5d35ea7f4f', author:'Stefan Szankowski', page:'https://unsplash.com/photos/castle-illuminated-at-night-with-water-reflection-Eu9pDPPPeJk', alt:'An illuminated castle reflected in dark water at night.', originalDir:'assets/photo-originals/brand', displayDir:'public/brand', legacyDir:'public/brand' },
]);

const originalUrl = photo => 'https://images.unsplash.com/' + photo.id;
function displayUrl(photo) {
  const url = new URL(originalUrl(photo));
  url.searchParams.set('fit','max');
  url.searchParams.set('w',String(DISPLAY_WIDTH));
  url.searchParams.set('q',String(DISPLAY_QUALITY));
  url.searchParams.set('fm','webp');
  return url.toString();
}
function responsiveDisplayUrl(photo) {
  const url = new URL(originalUrl(photo));
  url.searchParams.set('fit','max');
  url.searchParams.set('w',String(RESPONSIVE_WIDTH));
  url.searchParams.set('q',String(RESPONSIVE_QUALITY));
  url.searchParams.set('fm','webp');
  return url.toString();
}
async function getBytes(url, accept) {
  const response = await fetch(url,{
    headers:{'User-Agent':'FABLE-Photo-Archive/2.0',Accept:accept},
    signal:AbortSignal.timeout(60000),
  });
  if(!response.ok) throw new Error('Image download failed: HTTP '+response.status+' · '+url);
  return {type:(response.headers.get('content-type')??'').split(';')[0].trim(),bytes:Buffer.from(await response.arrayBuffer())};
}
function jpegSize(bytes) {
  if(bytes[0]!==0xff||bytes[1]!==0xd8||bytes.length<4) throw new Error('Original source is not a JPEG.');
  const sof=new Set([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf]);
  let at=2;
  while(at+4<bytes.length){
    if(bytes[at]!==0xff){at++;continue;}
    while(bytes[at]===0xff)at++;
    const marker=bytes[at++];
    if(marker===0xd8||marker===0xd9||marker===0x01||(marker>=0xd0&&marker<=0xd7))continue;
    const length=bytes.readUInt16BE(at);
    if(length<2||at+length>bytes.length)break;
    if(sof.has(marker))return {width:bytes.readUInt16BE(at+5),height:bytes.readUInt16BE(at+3)};
    at+=length;
  }
  throw new Error('Cannot read original JPEG dimensions.');
}
async function downloadOriginal(photo) {
  const path=join(ROOT,photo.originalDir,photo.file);
  await mkdir(dirname(path),{recursive:true});
  const {type,bytes}=await getBytes(originalUrl(photo),'image/jpeg');
  if(type!=='image/jpeg'&&type!=='image/jpg')throw new Error(photo.file+': expected original JPEG, received '+type);
  if(bytes.length<MIN_BYTES||bytes.length>MAX_ORIGINAL_BYTES||bytes.at(-2)!==0xff||bytes.at(-1)!==0xd9)throw new Error(photo.file+': invalid original JPEG bytes');
  const dimensions=jpegSize(bytes);
  await writeFile(path,bytes);
  const oldPublic=join(ROOT,photo.legacyDir,photo.file);
  await unlink(oldPublic).catch(error=>{if(error?.code!=='ENOENT')throw error;});
  return {file:photo.originalDir+'/'+photo.file,bytes:bytes.length,...dimensions};
}
async function downloadDisplay(photo) {
  const path=join(ROOT,photo.displayDir,photo.display);
  await mkdir(dirname(path),{recursive:true});
  const {type,bytes}=await getBytes(displayUrl(photo),'image/webp');
  if(type!=='image/webp'||bytes.subarray(0,4).toString('ascii')!=='RIFF'||bytes.subarray(8,12).toString('ascii')!=='WEBP')throw new Error(photo.display+': invalid WebP display copy');
  if(bytes.length<MIN_BYTES||bytes.length>MAX_DISPLAY_BYTES)throw new Error(photo.display+': unexpected WebP size '+bytes.length);
  await writeFile(path,bytes);
  return {file:photo.displayDir+'/'+photo.display,bytes:bytes.length,url:displayUrl(photo)};
}
async function downloadResponsiveDisplay(photo) {
  const fileName=photo.display.replace(/\.webp$/u,'-'+RESPONSIVE_WIDTH+'.webp');
  const path=join(ROOT,photo.displayDir,fileName);
  await mkdir(dirname(path),{recursive:true});
  const url=responsiveDisplayUrl(photo);
  const {type,bytes}=await getBytes(url,'image/webp');
  if(type!=='image/webp'||bytes.subarray(0,4).toString('ascii')!=='RIFF'||bytes.subarray(8,12).toString('ascii')!=='WEBP')throw new Error(fileName+': invalid responsive WebP display copy');
  if(bytes.length<MIN_RESPONSIVE_BYTES||bytes.length>MAX_DISPLAY_BYTES)throw new Error(fileName+': unexpected WebP size '+bytes.length);
  await writeFile(path,bytes);
  return {file:photo.displayDir+'/'+fileName,bytes:bytes.length,url};
}
export async function syncGamePhotos() {
  const results=[];
  for(const photo of PHOTOS){
    const original=await downloadOriginal(photo);
    const display=await downloadDisplay(photo);
    const responsiveDisplay=await downloadResponsiveDisplay(photo);
    results.push({photo,original,display,responsiveDisplay});
    console.log(photo.file+': original '+original.width+'×'+original.height+' ('+original.bytes+' bytes), app copies '+display.bytes+' + '+responsiveDisplay.bytes+' bytes');
  }
  const credits={
    generatedAt:new Date().toISOString(),
    license:'Unsplash License',
    downloadPolicy:'Untouched full-resolution JPEG masters are archived in assets/photo-originals. FABLE bundles local 1600px WebP display copies (quality 88) and 640px responsive copies (quality 82), both fit=max without cropping, to reduce mobile decoding and memory use.',
    note:'Only local WebP display files are packaged in the APK. Original JPEG masters remain archived in the repository. No photo is loaded from a remote server during app use.',
    photos:results.map(({photo,original,display,responsiveDisplay})=>({
      originalFile:original.file,appFile:display.file,author:photo.author,page:photo.page,alt:photo.alt,
      originalImageUrl:originalUrl(photo),displayImageUrl:display.url,
      originalDimensions:{width:original.width,height:original.height},
      originalBytes:original.bytes,displayBytes:display.bytes,
      responsiveDisplayFile:responsiveDisplay.file,responsiveDisplayBytes:responsiveDisplay.bytes,
      displayVariant:{format:'WebP',maxWidth:DISPLAY_WIDTH,quality:DISPLAY_QUALITY,fit:'max',cropped:false},
      responsiveDisplayVariant:{format:'WebP',maxWidth:RESPONSIVE_WIDTH,quality:RESPONSIVE_QUALITY,fit:'max',cropped:false},
    })),
  };
  const creditsPath=join(ROOT,'public/games/photos/credits.json');
  await mkdir(dirname(creditsPath),{recursive:true});
  await writeFile(creditsPath,JSON.stringify(credits,null,2)+'\n','utf8');
  console.log('Archived '+results.reduce((n,x)=>n+x.original.bytes,0)+' source bytes; bundled '+results.reduce((n,x)=>n+x.display.bytes+x.responsiveDisplay.bytes,0)+' WebP bytes across both responsive sizes.');
  return results;
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
  syncGamePhotos().catch(error=>{console.error(error);process.exitCode=1;});
}
