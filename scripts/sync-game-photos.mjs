import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const MAX_PHOTO_BYTES = 48 * 1024 * 1024;
const MIN_PHOTO_BYTES = 20 * 1024;

const PHOTOS = Object.freeze([
  {
    file: 'mafia.jpg',
    photoId: 'photo-1608135516706-9abbd8f272be',
    author: 'Taylor Friehl',
    page: 'https://unsplash.com/photos/white-fedora-hat-on-brown-wooden-table-If65fnaArJ0',
    alt: 'A white fedora resting on a wooden table in a dim room.',
    directory: 'public/games/photos',
  },
  {
    file: 'outside.jpg',
    photoId: 'photo-1790874772637-7e5558978cce',
    author: 'Enfocus Collective',
    page: 'https://unsplash.com/photos/person-walking-toward-mountain-lake-mq8yqvy6rtM',
    alt: 'A traveller looking across a mountain lake.',
    directory: 'public/games/photos',
  },
  {
    file: 'who.jpg',
    photoId: 'photo-1669264626541-149174eefe34',
    author: 'Manish Patel',
    page: 'https://unsplash.com/photos/a-silhouette-of-a-person-standing-in-a-dark-room-EhWapeRklYM',
    alt: 'A person seen as a silhouette in a dramatic beam of light.',
    directory: 'public/games/photos',
  },
  {
    file: 'word.jpg',
    photoId: 'photo-1729565833871-1dd048527140',
    author: 'Amanda Lawrence',
    page: 'https://unsplash.com/photos/a-notebook-with-a-pen-and-some-crayons-on-a-table-8FIvrakVCps',
    alt: 'A notebook, pen, and drawing materials on a desk.',
    directory: 'public/games/photos',
  },
  {
    file: 'charades.jpg',
    photoId: 'photo-1771760564125-f5430486dc1a',
    author: 'JIWON KANG',
    page: 'https://unsplash.com/photos/two-theatrical-masks-hang-near-a-horse-puppet-VrCf2Kv2ixE',
    alt: 'Theatrical masks and stage objects.',
    directory: 'public/games/photos',
  },
  {
    file: 'most-likely.jpg',
    photoId: 'photo-1676385816437-51db716d18b2',
    author: '2H Media',
    page: 'https://unsplash.com/photos/a-man-sitting-at-a-table-playing-a-board-game-7gagNAbWocg',
    alt: 'Friends playing a tabletop game together.',
    directory: 'public/games/photos',
  },
  {
    file: 'word-chain.jpg',
    photoId: 'photo-1597742200001-778e51937acc',
    author: 'Markus Winkler',
    page: 'https://unsplash.com/photos/a-wooden-table-topped-with-scrabble-tiles-spelling-the-word-queen-tqyb0ZJ2UK8',
    alt: 'Wooden letter tiles scattered across a table.',
    directory: 'public/games/photos',
  },
  {
    file: 'draw.jpg',
    photoId: 'photo-1758521232879-db3fe1cba509',
    author: 'Vitaly Gariev',
    page: 'https://unsplash.com/photos/young-woman-drawing-at-a-desk-with-art-supplies-f_vDqj1fZsU',
    alt: 'An artist drawing at a desk with art supplies.',
    directory: 'public/games/photos',
  },
  {
    file: 'nightverse-world.jpg',
    photoId: 'photo-1762637582207-9b5d35ea7f4f',
    author: 'Stefan Szankowski',
    page: 'https://unsplash.com/photos/castle-illuminated-at-night-with-water-reflection-Eu9pDPPPeJk',
    alt: 'An illuminated castle reflected in dark water at night.',
    directory: 'public/brand',
  },
]);

function originalPhotoUrl(photo) {
  // No width, height, crop, quality, or format transformation is applied.
  // This requests the original source image rather than a resized card thumbnail.
  return 'https://images.unsplash.com/' + photo.photoId;
}

function readJpegDimensions(bytes) {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    throw new Error('Downloaded file is not a JPEG image.');
  }

  const sofMarkers = new Set([
    0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7,
    0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf,
  ]);

  let offset = 2;
  while (offset + 4 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset += 1;
      continue;
    }

    while (offset < bytes.length && bytes[offset] === 0xff) offset += 1;
    const marker = bytes[offset];
    offset += 1;

    // Standalone markers do not carry a length field.
    if (marker === 0xd8 || marker === 0xd9 || marker === 0x01
      || (marker >= 0xd0 && marker <= 0xd7)) continue;

    if (offset + 2 > bytes.length) break;
    const segmentLength = bytes.readUInt16BE(offset);
    if (segmentLength < 2 || offset + segmentLength > bytes.length) break;

    if (sofMarkers.has(marker)) {
      const height = bytes.readUInt16BE(offset + 3);
      const width = bytes.readUInt16BE(offset + 5);
      if (width > 0 && height > 0) return { width, height };
      break;
    }

    offset += segmentLength;
  }

  throw new Error('JPEG dimensions could not be read from the original image.');
}

async function downloadOriginal(photo) {
  const destination = join(ROOT, photo.directory, photo.file);
  await mkdir(dirname(destination), { recursive: true });

  const response = await fetch(originalPhotoUrl(photo), {
    headers: {
      'User-Agent': 'FABLE-Offline-Game-Photography/1.0',
      Accept: 'image/jpeg',
    },
    signal: AbortSignal.timeout(60_000),
  });

  if (!response.ok) {
    throw new Error(photo.file + ': original image download returned HTTP ' + response.status);
  }

  const mediaType = (response.headers.get('content-type') ?? '').split(';')[0].trim();
  if (mediaType !== 'image/jpeg' && mediaType !== 'image/jpg') {
    throw new Error(photo.file + ': expected original JPEG, received ' + (mediaType || 'unknown content type'));
  }

  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length < MIN_PHOTO_BYTES || bytes.length > MAX_PHOTO_BYTES
    || bytes[bytes.length - 2] !== 0xff || bytes[bytes.length - 1] !== 0xd9) {
    throw new Error(photo.file + ': invalid or implausible original JPEG (' + bytes.length + ' bytes)');
  }

  const dimensions = readJpegDimensions(bytes);
  await writeFile(destination, bytes);

  return {
    file: photo.directory + '/' + photo.file,
    bytes: bytes.length,
    width: dimensions.width,
    height: dimensions.height,
    source: photo.page,
    author: photo.author,
  };
}

export async function syncGamePhotos() {
  const results = [];
  for (const photo of PHOTOS) {
    const result = await downloadOriginal(photo);
    results.push(result);
    console.log(
      'Downloaded original ' + photo.file + ': ' +
      result.width + '×' + result.height + ', ' +
      result.bytes.toLocaleString('en-US') + ' bytes',
    );
  }

  const credits = {
    generatedAt: new Date().toISOString(),
    license: 'Unsplash License',
    downloadPolicy: 'Original source JPEG bytes; no resizing, cropping, or quality reduction.',
    note: 'Photographs are bundled locally in FABLE and do not load from remote image hosts at runtime.',
    photos: PHOTOS.map(photo => ({
      file: photo.directory + '/' + photo.file,
      author: photo.author,
      page: photo.page,
      alt: photo.alt,
      originalImageUrl: originalPhotoUrl(photo),
      dimensions: results.find(item => item.file === photo.directory + '/' + photo.file)
        ? {
            width: results.find(item => item.file === photo.directory + '/' + photo.file).width,
            height: results.find(item => item.file === photo.directory + '/' + photo.file).height,
          }
        : null,
    })),
  };

  await writeFile(
    join(ROOT, 'public/games/photos/credits.json'),
    JSON.stringify(credits, null, 2) + '\n',
    'utf8',
  );

  const totalBytes = results.reduce((sum, item) => sum + item.bytes, 0);
  console.log(
    'Bundled ' + results.length + ' original photographs; total ' +
    totalBytes.toLocaleString('en-US') + ' bytes.',
  );
  return results;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  syncGamePhotos().catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
