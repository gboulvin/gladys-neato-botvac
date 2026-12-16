// -----------------------------------------------------------------------------
// The map of a cleaning as an image, for the dashboard widgets: the floor
// (free space, walls), the path the robot drove over it and its dock, cropped
// to the home and scaled into the widget frame (16:9, under 800 px wide).
//
// Vacuula turns the two maps a Gen3 robot uploads after (and during) a
// cleaning into JSON grids, aligned cell for cell, each run-length encoded as
// `rle: [[value, count], ...]` row after row:
//   - floormap.json: 0 unknown, 1 free, 2 wall;
//   - runmap.json: the raw pixels, 128 untouched background, 100 and 200 the
//     dock marker, any other value the path.
//
// No image library: the palette PNG is written by hand (zlib does the work).
// -----------------------------------------------------------------------------

import { deflateSync } from 'node:zlib';

// Cell kinds, in drawing priority: when cells are merged to scale the map
// down, the highest kind wins (a thin wall or path must not vanish).
const KIND = { OUTSIDE: 0, UNKNOWN: 1, FREE: 2, PATH: 3, WALL: 4, DOCK: 5 };

// Colors close to the cover and the Vacuula app: dark background, pale floor,
// green path, orange dock.
const PALETTE = [
  [11, 42, 74], // outside: transparent
  [27, 79, 135], // unknown
  [201, 214, 228], // free
  [46, 204, 113], // path
  [11, 42, 74], // wall
  [255, 122, 26], // dock
];

const FLOOR = { 0: KIND.UNKNOWN, 1: KIND.FREE, 2: KIND.WALL };
const RUN_BACKGROUND = 128;
const DOCK_MARKERS = new Set([100, 200]);

export const MAX_WIDTH = 800;
export const MAX_HEIGHT = 450;
// Empty cells kept around the home, in cells of the source grid.
const MARGIN = 4;

/** Expand a run-length encoded grid into one value per cell. */
export function decodeGrid(grid) {
  const width = Number(grid?.width);
  const height = Number(grid?.height);
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) {
    throw new Error('Invalid map grid');
  }
  const cells = new Uint8Array(width * height);
  let offset = 0;
  for (const [value, count] of grid.rle ?? []) {
    const end = Math.min(offset + Number(count), cells.length);
    cells.fill(Number(value) & 0xff, offset, end);
    offset = end;
  }
  return { width, height, cells };
}

/** Merge the floor and the path into one grid of cell kinds. */
export function mergeMaps(floor, path) {
  const base = floor ? decodeGrid(floor) : null;
  const run = path ? decodeGrid(path) : null;
  const ref = base ?? run;
  if (!ref) {
    throw new Error('No map to draw');
  }
  const { width, height } = ref;
  const kinds = new Uint8Array(width * height);
  for (let i = 0; i < kinds.length; i += 1) {
    let kind = base ? (FLOOR[base.cells[i]] ?? KIND.UNKNOWN) : KIND.OUTSIDE;
    if (run && run.width === width && run.height === height) {
      const value = run.cells[i];
      if (DOCK_MARKERS.has(value)) {
        kind = KIND.DOCK;
      } else if (value !== RUN_BACKGROUND && kind !== KIND.WALL) {
        kind = KIND.PATH;
      }
    }
    kinds[i] = kind;
  }
  return { width, height, kinds };
}

// The box holding everything but the unknown and outside cells.
function boundingBox({ width, height, kinds }) {
  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (kinds[y * width + x] >= KIND.FREE) {
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
    }
  }
  if (right < 0) {
    return { left: 0, top: 0, right: width - 1, bottom: height - 1 };
  }
  return {
    left: Math.max(0, left - MARGIN),
    top: Math.max(0, top - MARGIN),
    right: Math.min(width - 1, right + MARGIN),
    bottom: Math.min(height - 1, bottom + MARGIN),
  };
}

/**
 * Crop the grid to the home and resample it to fit MAX_WIDTH × MAX_HEIGHT:
 * scaled up by a whole factor when small, merged (highest kind wins) when big.
 */
export function rasterize(map) {
  const box = boundingBox(map);
  const srcW = box.right - box.left + 1;
  const srcH = box.bottom - box.top + 1;
  const scale = Math.min(MAX_WIDTH / srcW, MAX_HEIGHT / srcH);
  const width = Math.max(1, Math.floor(srcW * scale));
  const height = Math.max(1, Math.floor(srcH * scale));
  const pixels = new Uint8Array(width * height);
  for (let y = 0; y < height; y += 1) {
    const y0 = box.top + Math.floor(y / scale);
    const y1 = Math.max(y0 + 1, box.top + Math.floor((y + 1) / scale));
    for (let x = 0; x < width; x += 1) {
      const x0 = box.left + Math.floor(x / scale);
      const x1 = Math.max(x0 + 1, box.left + Math.floor((x + 1) / scale));
      let kind = KIND.OUTSIDE;
      for (let sy = y0; sy < y1 && sy <= box.bottom; sy += 1) {
        for (let sx = x0; sx < x1 && sx <= box.right; sx += 1) {
          kind = Math.max(kind, map.kinds[sy * map.width + sx]);
        }
      }
      pixels[y * width + x] = kind;
    }
  }
  markDocks(pixels, width, height);
  return { width, height, pixels };
}

// Radius of the dock marker, in pixels: a cell or two would be a speck.
const DOCK_RADIUS = 7;

// Draw a disc around the dock so it reads at dashboard size.
function markDocks(pixels, width, height) {
  const docks = [];
  pixels.forEach((kind, i) => kind === KIND.DOCK && docks.push(i));
  if (docks.length === 0) {
    return;
  }
  const cx = Math.round(docks.reduce((sum, i) => sum + (i % width), 0) / docks.length);
  const cy = Math.round(docks.reduce((sum, i) => sum + Math.floor(i / width), 0) / docks.length);
  for (let y = Math.max(0, cy - DOCK_RADIUS); y <= Math.min(height - 1, cy + DOCK_RADIUS); y += 1) {
    for (
      let x = Math.max(0, cx - DOCK_RADIUS);
      x <= Math.min(width - 1, cx + DOCK_RADIUS);
      x += 1
    ) {
      if ((x - cx) ** 2 + (y - cy) ** 2 <= DOCK_RADIUS ** 2) {
        pixels[y * width + x] = KIND.DOCK;
      }
    }
  }
}

// --- PNG writer (palette, 8 bits per pixel) ----------------------------------

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  return c >>> 0;
});

function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) {
    c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

/** Encode an indexed image as a PNG with the map palette. */
export function encodePng({ width, height, pixels }) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // bit depth
  header[9] = 3; // indexed color
  const rows = Buffer.alloc((width + 1) * height);
  for (let y = 0; y < height; y += 1) {
    rows[y * (width + 1)] = 0; // filter: none
    rows.set(pixels.subarray(y * width, (y + 1) * width), y * (width + 1) + 1);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('PLTE', Buffer.from(PALETTE.flat())),
    // The outside is transparent: the card's background shows through.
    chunk('tRNS', Buffer.from([0])),
    chunk('IDAT', deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** The PNG of a cleaning: `floor` and `path` are the Vacuula grids. */
export function renderRunMap({ floor, path }) {
  return encodePng(rasterize(mergeMaps(floor, path)));
}
