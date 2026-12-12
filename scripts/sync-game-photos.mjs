import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

const PHOTOS = Object.freeze([
  {
    file: 'mafia.jpg',
    photoId: 'photo-1608135516706-9abbd8f272be',
    author: 'Taylor Friehl',
    page: 'https://unsplash.com/photos/white-fedora-hat-on-brown-wooden-table-If65fnaArJ0',
    alt: 'A white fedora resting on a wooden table in a dim room.',
    width: 1200,
    height: 1500,
  },
  {
    file: 'outside.jpg',
    photoId: 'photo-1790874772637-7e5558978cce',
    author: 'Enfocus Collective',
    page: 'https://unsplash.com/photos/person-walking-toward-mountain-lake-mq8yqvy6rtM',
    alt: 'A traveller looking across a mountain lake.',
    width: 1200,
    height: 1500,
  },
  {
    file: 'who.jpg',
    photoId: 'photo-1669264626541-149174eefe34',
    author: 'Manish Patel',
    page: 'https://unsplash.com/photos/a-silhouette-of-a-person-standing-in-a-dark-room-EhWapeRklYM',
    alt: 'A person seen as a silhouette in a dramatic beam of light.',
    width: 1200,
    height: 1500,
  },
  {
    file: 'word.jpg',
    photoId: 'photo-1729565833871-1dd048527140',
    author: 'Amanda Lawrence',
    page: 'https://unsplash.com/photos/a-notebook-with-a-pen-and-some-crayons-on-a-table-8FIvrakVCps',
    alt: 'A notebook, pen, and drawing materials on a desk.',
    width: 1200,
    height: 1500,
  },
  {
    file: 'charades.jpg',
    photoId: 'photo-1771760564125-f5430486dc1a',
    author: 'JIWON KANG',
    page: 'https://unsplash.com/photos/two-theatrical-masks-hang-near-a-horse-puppet-VrCf2Kv2ixE',
    alt: 'Theatrical masks and stage objects.',
    width: 1200,
    height: 1500,
  },
  {
    file: 'most-likely.jpg',
    photoId: 'photo-1676385816437-51db716d18b2',
    author: '2H Media',
    page: 'https://unsplash.com/photos/a-man-sitting-at-a-table-playing-a-board-game-7gagNAbWocg',
    alt: 'Friends playing a tabletop game together.',
    width: 1200,
    height: 1500,
  },
  {
    file: 'word-chain.jpg',
    photoId: 'photo-1597742200001-778e51937acc',
    author: 'Markus Winkler',
    page: 'https://unsplash.com/photos/a-wooden-table-topped-with-scrabble-tiles-spelling-the-word-queen-tqyb0ZJ2UK8',
    alt: 'Wooden letter tiles scattered across a table.',
    width: 1200,
    height: 1500,
  },
  {
    file: 'draw.jpg',
    photoId: 'photo-1758521232879-db3fe1cba509',
    author: 'Vitaly Gariev',
    page: 'https://unsplash.com/photos/young-woman-drawing-at-a-desk-with-art-supplies-f_vDqj1fZsU',
    alt: 'An artist drawing at a desk with art supplies.',
    width: 1200,
    height: 1500,
  },
  {
    file: 'nightverse-world.jpg',
    photoId: 'photo-1762637582207-9b5d35ea7f4f',
    author: 'Stefan Szankowski',
    page: 'https://unsplash.com/photos/castle-illuminated-at-night-with-water-reflection-Eu9pDPPPeJk',
    alt: 'An illuminated castle reflected in dark water at night.',
    width: 2200,
    height: 900,
    directory: 'public/brand',
  },
]);

function imageUrl(photo) {
  const params = new URLSearchParams({
    fit: 'crop',
    crop: 'entropy',
    w: String(photo.width),
    h: String(photo.height),
    q: '84',
    fm: 'jpg',
  });
  return 'https://images.unsplash.com/' + photo.photoId + '?' + params.toString();
}

async function download(photo) {
  const directory = photo.directory ?? 'public/games/photos';
  const destination = join(ROOT, directory, photo.file);
  await mkdir(dirname(destination), { recursive: true });

  const response = await fetch(imageUrl(photo), {
    headers: {
      'User-Agent': 'FABLE-Offline-Game-Photography/1.0',
      Accept: 'image/jpeg',
    },
    signal: AbortSignal.timeout(45_000),
  });
  if (!response.ok) {
    throw new Error(photo.file + ': photo download returned HTTP ' + response.status);
  }

  const mediaType = (response.headers.get('content-type') ?? '').split(';')[0].trim();
  if (mediaType !== 'image/jpeg' && mediaType !== 'image/jpg') {
    throw new Error(photo.file + ': expected JPEG, received ' + (mediaType || 'unknown content type'));
  }

  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length < 20_000 || bytes.length > 4_000_000
    || bytes[0] !== 0xff || bytes[1] !== 0xd8
    || bytes[bytes.length - 2] !== 0xff || bytes[bytes.length - 1] !== 0xd9) {
    throw new Error(photo.file + ': invalid or implausible JPEG file (' + bytes.length + ' bytes)');
  }

  await writeFile(destination, bytes);
  return { file: directory + '/' + photo.file, bytes: bytes.length };
}

export async function syncGamePhotos() {
  const results = [];
  for (const photo of PHOTOS) {
    results.push(await download(photo));
    console.log('Verified ' + photo.file + ' (' + results.at(-1).bytes.toLocaleString('en-US') + ' bytes)');
  }

  const credits = {
    generatedAt: new Date().toISOString(),
    license: 'Unsplash License',
    note: 'Photographs are bundled locally in FABLE. They are not loaded from a remote host at runtime.',
    photos: PHOTOS.map(({ file, author, page, alt }) => ({ file, author, page, alt })),
  };
  const creditsPath = join(ROOT, 'public/games/photos/credits.json');
  await writeFile(creditsPath, JSON.stringify(credits, null, 2) + '\n', 'utf8');

  console.log('Bundled and verified ' + results.length + ' real photographic images.');
  return results;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  syncGamePhotos().catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
