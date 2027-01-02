import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const RAW_DIR = path.resolve('assets_raw', 'buildings');
const OUT_DIR = path.resolve('public', 'assets', 'buildings');
const RAW_HEROES_DIR = path.resolve('assets_raw', 'heroes');
const RAW_HEROES_WALK_DIR = path.resolve('assets_raw', 'heroes_walk');
const OUT_HEROES_DIR = path.resolve('public', 'assets', 'heroes');

// 1x1 buildings -> 128px, 3x3 (command_center) -> 384px, all 2x2 buildings -> 256px
const SIZE_1X1_IDS = new Set([
  'energy_wall',
  'emp_mine',
  'cryo_trap',
  'radar_array',
]);

function getTargetSize(id) {
  if (id === 'command_center' || id.startsWith('command_center_')) return 384;
  if (SIZE_1X1_IDS.has(id) || id.startsWith('energy_wall_')) return 128;
  return 256;
}

function colorDist(r1, g1, b1, r2, g2, b2) {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Removes solid/near-solid exterior background (e.g. white or dark matte) via border flood-fill
 * with soft 1px edge feathering, and strips tiny semi-transparent stray edge noise.
 */
function cleanExteriorBackground(data, width, height, clearEnclosedBlackHoles = true) {
  const total = width * height;
  const getIdx = (x, y) => (y * width + x) * 4;

  // Sample 4 corners to detect opaque solid exterior background
  const corners = [
    [0, 0],
    [width - 1, 0],
    [0, height - 1],
    [width - 1, height - 1],
  ];
  const opaqueCorners = corners
    .map(([x, y]) => {
      const i = getIdx(x, y);
      return { r: data[i], g: data[i + 1], b: data[i + 2], a: data[i + 3] };
    })
    .filter((c) => c.a > 200);

  if (opaqueCorners.length >= 2) {
    // Average corner color as background reference
    const bgR = Math.round(opaqueCorners.reduce((s, c) => s + c.r, 0) / opaqueCorners.length);
    const bgG = Math.round(opaqueCorners.reduce((s, c) => s + c.g, 0) / opaqueCorners.length);
    const bgB = Math.round(opaqueCorners.reduce((s, c) => s + c.b, 0) / opaqueCorners.length);

    // Check if corners are reasonably consistent (single-tone backdrop)
    const maxCornerSpread = Math.max(
      ...opaqueCorners.map((c) => colorDist(c.r, c.g, c.b, bgR, bgG, bgB))
    );

    if (maxCornerSpread <= 55) {
      const isBlackBg = bgR <= 10 && bgG <= 10 && bgB <= 10;
      const floodThreshold = isBlackBg ? 16 : 44;
      const visited = new Uint8Array(total);
      const removed = new Uint8Array(total);
      const queue = new Int32Array(total);
      let head = 0;
      let tail = 0;

      const trySeed = (x, y) => {
        const p = y * width + x;
        if (visited[p]) return;
        const i = p * 4;
        if (data[i + 3] < 24 || colorDist(data[i], data[i + 1], data[i + 2], bgR, bgG, bgB) <= floodThreshold) {
          visited[p] = 1;
          queue[tail++] = p;
        }
      };

      for (let x = 0; x < width; x++) {
        trySeed(x, 0);
        trySeed(x, height - 1);
      }
      for (let y = 0; y < height; y++) {
        trySeed(0, y);
        trySeed(width - 1, y);
      }

      while (head < tail) {
        const p = queue[head++];
        removed[p] = 1;
        data[p * 4 + 3] = 0;
        const x = p % width;
        const y = (p - x) / width;

        const neighbors = [
          x > 0 ? p - 1 : -1,
          x < width - 1 ? p + 1 : -1,
          y > 0 ? p - width : -1,
          y < height - 1 ? p + width : -1,
        ];
        for (const np of neighbors) {
          if (np < 0 || visited[np]) continue;
          const ni = np * 4;
          const a = data[ni + 3];
          if (a < 24 || colorDist(data[ni], data[ni + 1], data[ni + 2], bgR, bgG, bgB) <= floodThreshold) {
            visited[np] = 1;
            queue[tail++] = np;
          }
        }
      }

      // If the backdrop was pure black (e.g. dark JPG matte), also clear enclosed pure-black holes
      // such as gaps inside crane trusses (strictly r,g,b <= 10 so dark outlines/metal remain intact)
      if (clearEnclosedBlackHoles && bgR <= 10 && bgG <= 10 && bgB <= 10) {
        for (let p = 0; p < total; p++) {
          if (removed[p]) continue;
          const i = p * 4;
          if (data[i] <= 10 && data[i + 1] <= 10 && data[i + 2] <= 10) {
            removed[p] = 1;
            data[i + 3] = 0;
          }
        }

        // Convert dark additive-glow-on-black fringes adjacent to removed background into clean
        // semi-transparent colored glow (prevents dark blotches behind glowing orbs/beams)
        const glowVisited = new Uint8Array(total);
        const glowQueue = new Int32Array(total);
        let gHead = 0;
        let gTail = 0;

        const isDarkGlowOnBlack = (i) => {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const mx = Math.max(r, g, b);
          const mn = Math.min(r, g, b);
          // Warm/colored dark halo on black: very dark minimum channel, strong chroma, low-mid brightness
          return mn <= 16 && mx <= 95 && (mx - mn) >= 14;
        };

        for (let y = 1; y < height - 1; y++) {
          for (let x = 1; x < width - 1; x++) {
            const p = y * width + x;
            if (removed[p]) continue;
            if (removed[p - 1] || removed[p + 1] || removed[p - width] || removed[p + width]) {
              if (isDarkGlowOnBlack(p * 4)) {
                glowVisited[p] = 1;
                glowQueue[gTail++] = p;
              }
            }
          }
        }

        while (gHead < gTail) {
          const p = glowQueue[gHead++];
          const i = p * 4;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const mx = Math.max(r, g, b);
          // Unmultiply from black into clean translucent glow
          const alphaFrac = Math.max(0, Math.min(1, (mx - 12) / 83));
          const newAlpha = Math.round(alphaFrac * 185);
          if (newAlpha < 14) {
            data[i + 3] = 0;
            removed[p] = 1;
          } else {
            const boost = mx > 0 ? Math.min(3.2, 220 / mx) : 1;
            data[i] = Math.min(255, Math.round(r * boost));
            data[i + 1] = Math.min(255, Math.round(g * boost));
            data[i + 2] = Math.min(255, Math.round(b * boost));
            data[i + 3] = newAlpha;
          }

          const x = p % width;
          const y = (p - x) / width;
          const neighbors = [
            x > 0 ? p - 1 : -1,
            x < width - 1 ? p + 1 : -1,
            y > 0 ? p - width : -1,
            y < height - 1 ? p + width : -1,
          ];
          for (const np of neighbors) {
            if (np < 0 || removed[np] || glowVisited[np]) continue;
            if (isDarkGlowOnBlack(np * 4)) {
              glowVisited[np] = 1;
              glowQueue[gTail++] = np;
            }
          }
        }
      }

      // Soft 1px edge feathering on pixels directly adjacent to removed background
      for (let y = 1; y < height - 1; y++) {
        for (let x = 1; x < width - 1; x++) {
          const p = y * width + x;
          if (removed[p]) continue;
          if (removed[p - 1] || removed[p + 1] || removed[p - width] || removed[p + width]) {
            const i = p * 4;
            const d = colorDist(data[i], data[i + 1], data[i + 2], bgR, bgG, bgB);
            if (d <= 72) {
              const factor = Math.max(0, Math.min(1, (d - 32) / 40));
              data[i + 3] = Math.round(data[i + 3] * factor);
            }
          }
        }
      }
    }
  }

  // Strip faint stray alpha artifacts (< 18) and isolated 1px speckles in transparent exterior
  for (let p = 0; p < total; p++) {
    const i = p * 4;
    if (data[i + 3] < 18) {
      data[i + 3] = 0;
    }
  }

  // Remove isolated border-disconnected small dust clusters (e.g. stray webp/keying artifacts)
  const visitedObj = new Uint8Array(total);
  const compQueue = new Int32Array(total);
  const minKeepPixels = Math.max(48, Math.floor(total * 0.0015));

  for (let p = 0; p < total; p++) {
    if (visitedObj[p] || data[p * 4 + 3] === 0) continue;
    let head = 0;
    let tail = 0;
    visitedObj[p] = 1;
    compQueue[tail++] = p;

    while (head < tail) {
      const cur = compQueue[head++];
      const x = cur % width;
      const y = (cur - x) / width;
      const neighbors = [
        x > 0 ? cur - 1 : -1,
        x < width - 1 ? cur + 1 : -1,
        y > 0 ? cur - width : -1,
        y < height - 1 ? cur + width : -1,
      ];
      for (const np of neighbors) {
        if (np < 0 || visitedObj[np] || data[np * 4 + 3] === 0) continue;
        visitedObj[np] = 1;
        compQueue[tail++] = np;
      }
    }

    if (tail < minKeepPixels) {
      for (let k = 0; k < tail; k++) {
        data[compQueue[k] * 4 + 3] = 0;
      }
    }
  }
}

async function processSpriteInDirs(
  fileName,
  rawDir,
  outDir,
  forcedSize = null,
  relLabel = 'buildings',
  clearEnclosedBlackHoles = true
) {
  const ext = path.extname(fileName).toLowerCase();
  if (ext !== '.png' && ext !== '.webp' && ext !== '.jpg' && ext !== '.jpeg') return;
  const id = path.basename(fileName, ext);
  const targetSize = forcedSize ?? getTargetSize(id);
  const innerSize = Math.round(targetSize * 0.92); // ~4% margin on each side
  const inPath = path.join(rawDir, fileName);
  const outPath = path.join(outDir, `${id}.webp`);

  const { data, info } = await sharp(inPath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  cleanExteriorBackground(data, info.width, info.height, clearEnclosedBlackHoles);

  // Trim transparent margins, resize with lanczos3, and for buildings boost brightness/saturation/contrast
  // at build time so buildings match the vivid, crisp look of Hero sprites (0 runtime FPS cost!)
  let pipeline = sharp(data, {
    raw: { width: info.width, height: info.height, channels: 4 },
  })
    .trim({ threshold: 10 })
    .resize(innerSize, innerSize, {
      fit: 'contain',
      kernel: sharp.kernel.lanczos3,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    });

  if (relLabel === 'buildings') {
    pipeline = pipeline
      .modulate({ brightness: 1.16, saturation: 1.28 })
      .linear(1.12, -10)
      .sharpen({ sigma: 0.65 });
  }

  const trimmedBuf = await pipeline.png().toBuffer();

  await sharp({
    create: {
      width: targetSize,
      height: targetSize,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([{ input: trimmedBuf, gravity: 'center' }])
    .webp({ quality: 85, alphaQuality: 90, effort: 5 })
    .toFile(outPath);

  const stat = await fs.stat(outPath);
  console.log(`✓ ${id}: ${targetSize}x${targetSize} -> public/assets/${relLabel}/${id}.webp (${(stat.size / 1024).toFixed(1)} KB)`);
}

/**
 * Smart 6-frame walk-sheet builder:
 * 1) Cleans solid exterior background (flood-fill + 1px feathering)
 * 2) Detects the 6 separate non-empty frame segments via horizontal alpha projection
 * 3) Trims each frame, computes a shared maxW/maxH across all 6 frames (zero scale jitter!)
 * 4) Scales proportionally into 160x160 cells aligned bottom-center (6px bottom margin)
 * 5) Composites into a crisp 960x160 WebP sprite sheet (`hero_{kind}_walk.webp`)
 */
async function processHeroWalkSheet(inPath, heroKind) {
  const FRAME_COUNT = 6;
  const CELL = 160;
  const PAD_X = 6;
  const PAD_TOP = 6;
  const PAD_BOTTOM = 6;
  const maxInnerW = CELL - PAD_X * 2;
  const maxInnerH = CELL - PAD_TOP - PAD_BOTTOM;

  const { data, info } = await sharp(inPath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const W = info.width;
  const H = info.height;
  cleanExteriorBackground(data, W, H, false);

  // Extract 2D connected components on opaque pixels so overlapping X extents
  // (e.g. Valkyrie's wingtip above previous frame's rifle, or Nova's drone above previous gun)
  // NEVER bleed across frames!
  const totalPx = W * H;
  const compId = new Int32Array(totalPx).fill(-1);
  const queue = new Int32Array(totalPx);
  const comps = [];

  for (let p = 0; p < totalPx; p++) {
    if (compId[p] !== -1 || data[p * 4 + 3] <= 20) continue;
    const cid = comps.length;
    let head = 0;
    let tail = 0;
    compId[p] = cid;
    queue[tail++] = p;
    let sumX = 0;
    let sumY = 0;
    let minX = W;
    let maxX = 0;
    let minY = H;
    let maxY = 0;

    while (head < tail) {
      const cur = queue[head++];
      const x = cur % W;
      const y = (cur - x) / W;
      sumX += x;
      sumY += y;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;

      const neighbors = [
        x > 0 ? cur - 1 : -1,
        x < W - 1 ? cur + 1 : -1,
        y > 0 ? cur - W : -1,
        y < H - 1 ? cur + W : -1,
      ];
      for (const np of neighbors) {
        if (np < 0 || compId[np] !== -1 || data[np * 4 + 3] <= 20) continue;
        compId[np] = cid;
        queue[tail++] = np;
      }
    }

    if (tail >= 24) {
      comps.push({
        cid,
        count: tail,
        cx: sumX / tail,
        cy: sumY / tail,
        minX,
        maxX,
        minY,
        maxY,
      });
    }
  }

  // The 6 largest components are the 6 hero bodies, sorted left-to-right!
  const bodies = [...comps]
    .sort((a, b) => b.count - a.count)
    .slice(0, FRAME_COUNT)
    .sort((a, b) => a.cx - b.cx);

  if (bodies.length !== FRAME_COUNT) {
    throw new Error(`Expected ${FRAME_COUNT} hero body components in ${inPath}, found ${bodies.length}`);
  }

  // Assign every remaining satellite component (e.g. Nova's floating drone in top-left of each body)
  // to its owning body frame
  const bodyCidToFrame = new Map();
  bodies.forEach((b, idx) => bodyCidToFrame.set(b.cid, idx));

  const compToFrame = new Int32Array(comps.length).fill(-1);
  for (const c of comps) {
    if (bodyCidToFrame.has(c.cid)) {
      compToFrame[c.cid] = bodyCidToFrame.get(c.cid);
    } else {
      // For Nova's drone (floats to the upper-left of her head), prefer the closest body to its right
      let bestFrame = 0;
      let bestScore = Infinity;
      for (let f = 0; f < FRAME_COUNT; f++) {
        const b = bodies[f];
        const dx = b.cx - c.cx;
        // Strongly prefer body to the right if drone is in upper half
        const score = heroKind === 'nova' && c.cy < b.cy
          ? dx >= -10 ? Math.abs(dx - 45) : Math.abs(dx) + 200
          : Math.abs(c.cx - b.cx);
        if (score < bestScore) {
          bestScore = score;
          bestFrame = f;
        }
      }
      compToFrame[c.cid] = bestFrame;
    }
  }

  // Compute tight bounding box per frame using only pixels belonging to that frame
  const boxes = Array.from({ length: FRAME_COUNT }, () => ({
    minX: W,
    maxX: 0,
    minY: H,
    maxY: 0,
  }));
  for (let p = 0; p < totalPx; p++) {
    const cid = compId[p];
    if (cid < 0) continue;
    const f = compToFrame[cid];
    if (f < 0) continue;
    const x = p % W;
    const y = (p - x) / W;
    const b = boxes[f];
    if (x < b.minX) b.minX = x;
    if (x > b.maxX) b.maxX = x;
    if (y < b.minY) b.minY = y;
    if (y > b.maxY) b.maxY = y;
  }

  const frameRects = boxes.map((b) => ({
    x: b.minX,
    y: b.minY,
    w: Math.max(1, b.maxX - b.minX + 1),
    h: Math.max(1, b.maxY - b.minY + 1),
  }));

  // Shared uniform scale factor across all 6 frames so hero size never flickers!
  const maxW = Math.max(...frameRects.map((b) => b.w));
  const maxH = Math.max(...frameRects.map((b) => b.h));
  const scale = Math.min(maxInnerW / maxW, maxInnerH / maxH);

  // Extract each frame cleanly from its own 2D component mask, scale, and align bottom-center!
  const composites = [];
  for (let f = 0; f < FRAME_COUNT; f++) {
    const r = frameRects[f];
    const frameRaw = Buffer.alloc(r.w * r.h * 4);
    for (let y = 0; y < r.h; y++) {
      const srcY = r.y + y;
      for (let x = 0; x < r.w; x++) {
        const srcX = r.x + x;
        const p = srcY * W + srcX;
        const cid = compId[p];
        if (cid >= 0 && compToFrame[cid] === f) {
          const si = p * 4;
          const di = (y * r.w + x) * 4;
          frameRaw[di] = data[si];
          frameRaw[di + 1] = data[si + 1];
          frameRaw[di + 2] = data[si + 2];
          frameRaw[di + 3] = data[si + 3];
        }
      }
    }

    const scaledW = Math.max(1, Math.round(r.w * scale));
    const scaledH = Math.max(1, Math.round(r.h * scale));
    const frameBuf = await sharp(frameRaw, { raw: { width: r.w, height: r.h, channels: 4 } })
      .resize(scaledW, scaledH, {
        fit: 'fill',
        kernel: sharp.kernel.lanczos3,
      })
      .png()
      .toBuffer();

    const left = f * CELL + Math.round((CELL - scaledW) / 2);
    const top = Math.max(0, CELL - PAD_BOTTOM - scaledH);
    composites.push({ input: frameBuf, left, top });
  }

  const outName = `hero_${heroKind}_walk.webp`;
  const outPath = path.join(OUT_HEROES_DIR, outName);
  await sharp({
    create: {
      width: CELL * FRAME_COUNT,
      height: CELL,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite(composites)
    .webp({ quality: 85, alphaQuality: 90, effort: 5 })
    .toFile(outPath);

  const stat = await fs.stat(outPath);
  console.log(
    `✓ ${outName}: ${CELL * FRAME_COUNT}x${CELL} (6x ${CELL}x${CELL}, bottom-center) -> public/assets/heroes/${outName} (${(stat.size / 1024).toFixed(1)} KB)`
  );
}

async function main() {
  await fs.mkdir(RAW_DIR, { recursive: true });
  await fs.mkdir(OUT_DIR, { recursive: true });
  await fs.mkdir(RAW_HEROES_DIR, { recursive: true });
  await fs.mkdir(RAW_HEROES_WALK_DIR, { recursive: true });
  await fs.mkdir(OUT_HEROES_DIR, { recursive: true });

  const entries = await fs.readdir(RAW_DIR);
  const files = entries.filter((f) => /\.(png|webp|jpe?g)$/i.test(f));

  if (files.length === 0) {
    console.log(`No .png/.webp files found in ${RAW_DIR}`);
  } else {
    for (const file of files) {
      await processSpriteInDirs(file, RAW_DIR, OUT_DIR, null, 'buildings');
    }
  }

  const heroEntries = await fs.readdir(RAW_HEROES_DIR);
  const heroFiles = heroEntries.filter((f) => /\.(png|webp|jpe?g)$/i.test(f));
  for (const file of heroFiles) {
    const walkMatch = file.match(/^(?:hero_)?(titan|valkyrie|nova)_walk\.(png|webp|jpe?g)$/i);
    if (walkMatch) {
      await processHeroWalkSheet(path.join(RAW_HEROES_DIR, file), walkMatch[1].toLowerCase());
    } else {
      await processSpriteInDirs(file, RAW_HEROES_DIR, OUT_HEROES_DIR, 256, 'heroes', false);
    }
  }

  const walkEntries = await fs.readdir(RAW_HEROES_WALK_DIR);
  for (const file of walkEntries) {
    const walkMatch = file.match(/^(?:hero_)?(titan|valkyrie|nova)_walk\.(png|webp|jpe?g)$/i);
    if (walkMatch) {
      await processHeroWalkSheet(path.join(RAW_HEROES_WALK_DIR, file), walkMatch[1].toLowerCase());
    }
  }
}

main().catch((err) => {
  console.error('[sprites:build] Error:', err);
  process.exit(1);
});
