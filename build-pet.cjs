// Run with Node.js and sharp available to build the GoFerris pet package.
const fs = require('node:fs/promises');
const path = require('node:path');
const sharp = require('sharp');

const CELL_WIDTH = 192;
const CELL_HEIGHT = 208;
const COLUMNS = 8;
const PALETTE = {
  shell: '#6ad7e5',
  shellShade: '#187e8b',
  stickerEdge: '#28636c',
  white: '#ffffff',
  ink: '#111719',
  muzzle: '#f6d2a2',
};

// The coordinates follow the proportions and colors of rust-golang.png.
const ART = `
  <path id="shell" d="M121 249 C112 229 117 211 132 203 L154 195
    Q162 191 153 179 L143 159 Q139 149 151 148 L177 150 Q185 151 189 144
    L197 132 L187 112 Q182 101 195 102 L220 109 L227 99 L226 77 Q225 66 237 69
    L257 79 L268 72 L274 48 Q277 37 287 42 L306 58 L318 55 L326 29
    Q330 19 339 27 L356 47 L369 47 L382 23 Q388 13 394 24 L408 48 L419 48
    L436 28 Q445 19 450 30 L460 56 L472 59 L489 43 Q498 36 502 50 L507 74
    L518 80 L538 70 Q550 65 551 78 L552 101 L560 108 L580 102 Q591 100 590 112
    L584 134 L592 147 L614 146 Q625 146 623 157 L612 179 L619 192 L642 197
    Q652 200 648 212 L644 235 Q654 245 644 259 C602 310 511 332 399 335
    C293 337 192 318 139 285 Q123 273 121 249Z"/>
  <path id="claw" d="M148 247 C129 241 111 229 96 214 C122 188 128 167 117 144
    C108 124 91 109 68 100 L78 175 C60 163 48 140 42 116
    C24 130 16 144 18 160 C20 183 41 203 75 219
    C91 240 111 256 136 266 Q147 264 148 247Z"/>
  <path id="far-leg" d="M132 265 Q153 265 165 284 L210 368
    Q215 378 206 375 L140 318 Q126 306 126 290Z"/>
  <path id="near-leg" d="M144 259 Q160 261 169 281 L128 296
    Q123 298 130 309 L199 398 Q202 406 195 402 L100 306
    Q89 294 98 283 L134 251Z"/>
  <path id="belly" d="M150 280 C196 305 286 326 386 325
    C485 325 573 308 616 280 Q625 279 620 285
    C576 315 497 335 390 337 C288 337 195 317 151 287 Q144 283 150 280Z"/>
`;

const DEFAULT_POSE = {
  x: 0,
  y: 0,
  tilt: 0,
  scaleX: 1,
  scaleY: 1,
  clawL: 0,
  clawR: 0,
  legL: 0,
  legR: 0,
  farStepL: 0,
  farStepR: 0,
  eyeL: 1,
  eyeR: 1,
  gazeX: -24,
  gazeY: 2,
  faceX: 0,
  eyeTilt: 0,
};

function sideways(direction) {
  return Array.from({ length: 8 }, (_, frame) => {
    const phase = frame * Math.PI / 4;
    const stride = Math.sin(phase);
    const crossStep = Math.cos(phase);
    const bounce = Math.abs(crossStep);
    return {
      x: direction * (7 + 5 * stride), y: -3 - 12 * bounce,
      tilt: direction * (4 + 2 * stride), scaleX: 0.98, scaleY: 0.97 + 0.04 * bounce,
      clawL: 6 + 7 * stride, clawR: 6 - 7 * stride,
      legL: 10 * stride - 2 * direction, legR: -10 * stride + 2 * direction,
      farStepL: 10 * crossStep, farStepR: -10 * crossStep,
      eyeL: 0.98, eyeR: 0.96, gazeX: 27 * direction, gazeY: 0, faceX: 25 * direction,
    };
  });
}

// Rows and frame counts match the Codex desktop sprite atlas contract.
const ROWS = [
  ['idle', [
    {}, { y: -3, scaleY: 1.012, clawL: 1, clawR: 1 },
    { y: -4, scaleY: 1.016, eyeL: 0.53, eyeR: 0.56 },
    { y: -3, scaleY: 1.009, eyeL: 0.10, eyeR: 0.10 },
    { y: -1, eyeL: 0.70, eyeR: 0.72 }, {},
  ]],
  ['running-right', sideways(1)],
  ['running-left', sideways(-1)],
  ['waving', [
    { clawL: 4, gazeX: 0 },
    { x: 5, y: -5, tilt: 2, clawL: 28, clawR: -4, gazeX: -13, gazeY: -3 },
    { x: 3, y: -8, tilt: 1, clawL: 43, clawR: -3, gazeX: -10, gazeY: -5 },
    { x: 2, y: -2, clawL: 8, gazeX: 0 },
  ]],
  ['jumping', [
    { y: 4, scaleX: 1.035, scaleY: 0.89, clawL: -8, clawR: -8, legL: 6, legR: 6 },
    { y: -36, scaleX: 0.97, scaleY: 1.09, clawL: 15, clawR: 15, legL: -8, legR: -8, gazeY: -7 },
    { y: -99, scaleX: 0.97, scaleY: 1.04, clawL: 25, clawR: 22, legL: -15, legR: -15, gazeY: -9 },
    { y: -43, scaleX: 0.99, scaleY: 1.01, clawL: 13, clawR: 11, legL: -5, legR: -5, gazeY: 6 },
    { y: 1, scaleX: 1.026, scaleY: 0.93, clawL: -5, clawR: -5, eyeL: 0.82, eyeR: 0.82 },
  ]],
  ['failed', [
    { y: -3, clawL: 6, clawR: 5, eyeL: 1.04, eyeR: 1.04, gazeX: 0 },
    { y: 3, scaleY: 0.97, clawL: -8, clawR: -7, eyeL: 0.68, eyeR: 0.72, gazeY: 8 },
    { y: 7, scaleY: 0.91, tilt: -3, clawL: -16, clawR: -15, eyeL: 0.34, eyeR: 0.38, gazeY: 15, eyeTilt: 12 },
    { y: 10, scaleY: 0.88, tilt: -4, clawL: -19, clawR: -19, eyeL: 0.26, eyeR: 0.30, gazeY: 18, eyeTilt: 14 },
    { y: 9, scaleY: 0.89, tilt: -4, clawL: -18, clawR: -18, eyeL: 0.34, eyeR: 0.37, gazeY: 17, eyeTilt: 14 },
    { y: 8, scaleY: 0.90, tilt: -3, clawL: -17, clawR: -17, eyeL: 0.14, eyeR: 0.14, gazeY: 14, eyeTilt: 13 },
    { y: 7, scaleY: 0.91, tilt: -3, clawL: -16, clawR: -16, eyeL: 0.42, eyeR: 0.44, gazeY: 12, eyeTilt: 12 },
    { y: 5, scaleY: 0.94, tilt: -2, clawL: -11, clawR: -11, eyeL: 0.64, eyeR: 0.67, gazeY: 8, eyeTilt: 7 },
  ]],
  ['waiting', [
    { y: -2, clawR: 10, gazeX: 0, gazeY: -2 },
    { y: -7, tilt: -2, clawR: 24, clawL: -3, gazeX: 0, gazeY: -7, eyeL: 1.02, eyeR: 1.03 },
    { y: -8, tilt: -3, clawR: 31, clawL: -3, gazeX: 0, gazeY: -9, eyeL: 1.05, eyeR: 1.05 },
    { y: -7, tilt: -3, clawR: 28, clawL: -2, gazeX: 0, gazeY: -7, eyeL: 0.48, eyeR: 0.52 },
    { y: -6, tilt: -2, clawR: 26, clawL: -2, gazeX: 0, gazeY: -5 },
    { y: -4, tilt: -1, clawR: 20, gazeX: 0, gazeY: -3 },
  ]],
  ['running', [
    { y: 0, clawL: 9, clawR: -5, gazeX: -17, gazeY: 14, eyeL: 0.86, eyeR: 0.92 },
    { y: 2, clawL: 2, clawR: 1, gazeX: -11, gazeY: 15, eyeL: 0.86, eyeR: 0.89 },
    { y: 0, clawL: -5, clawR: 9, gazeX: 11, gazeY: 14, eyeL: 0.91, eyeR: 0.86 },
    { y: 2, clawL: 1, clawR: 2, gazeX: 13, gazeY: 15, eyeL: 0.89, eyeR: 0.86 },
    { y: 0, clawL: 9, clawR: -4, gazeX: -11, gazeY: 15, eyeL: 0.86, eyeR: 0.89 },
    { y: 2, clawL: 0, clawR: 0, gazeX: -14, gazeY: 13, eyeL: 0.89, eyeR: 0.92 },
  ]],
  ['review', [
    { x: 2, tilt: 2, clawL: -4, clawR: -4, gazeX: -14, gazeY: 4, eyeL: 0.84, eyeR: 0.94 },
    { x: 4, tilt: 6, clawL: -6, clawR: -5, gazeX: -20, gazeY: 5, eyeL: 0.63, eyeR: 0.84 },
    { x: 6, tilt: 8, clawL: -7, clawR: -5, gazeX: -21, gazeY: 6, eyeL: 0.57, eyeR: 0.79 },
    { x: 5, tilt: 8, clawL: -7, clawR: -5, gazeX: 18, gazeY: 5, eyeL: 0.61, eyeR: 0.76 },
    { x: 3, tilt: 6, clawL: -6, clawR: -5, gazeX: 20, gazeY: 3, eyeL: 0.75, eyeR: 0.77 },
    { x: 2, tilt: 4, clawL: -5, clawR: -4, gazeX: 3, gazeY: 3, eyeL: 0.86, eyeR: 0.88 },
  ]],
];

function eye(cx, cy, rx, ry, angle, open, gazeX, gazeY) {
  const { white, ink } = PALETTE;
  if (open < 0.20) {
    return `<path d="M${-rx + 5} 2 Q0 19 ${rx - 5} 1" fill="none"
      stroke="${ink}" stroke-width="6" stroke-linecap="round"
      transform="translate(${cx} ${cy}) rotate(${angle})"/>`;
  }
  return `<g transform="translate(${cx} ${cy}) rotate(${angle}) scale(1 ${open})">
    <ellipse rx="${rx}" ry="${ry}" fill="${white}" stroke="${ink}" stroke-width="4.5"/>
    <ellipse cx="${gazeX}" cy="${gazeY + 2}" rx="16" ry="18" fill="${ink}"/>
    <ellipse cx="${gazeX + 7}" cy="${gazeY + 5}" rx="4.1" ry="4.8" fill="${white}"/>
  </g>`;
}

function face(pose) {
  const { white, ink, muzzle } = PALETTE;
  return `<g transform="translate(${pose.faceX} 0)">
    ${eye(315, 193, 54, 50, -7 - pose.eyeTilt, pose.eyeL, pose.gazeX, pose.gazeY)}
    ${eye(453, 189, 55, 50, -8 + pose.eyeTilt, pose.eyeR, pose.gazeX, pose.gazeY)}
    <g stroke="${ink}" stroke-width="5" stroke-linejoin="round">
      <path d="M360 268 C358 286 360 301 369 308 Q379 316 387 298
        L391 271 M387 269 C388 284 387 298 393 307 Q402 317 410 306
        Q415 299 410 271Z" fill="${white}"/>
      <path d="M368 241 C353 246 343 258 349 270 C355 283 367 281 378 277
        Q389 272 399 276 C410 280 425 285 432 272 C440 261 421 248 408 241Z"
        fill="${muzzle}"/>
    </g>
    <path d="M366 241 C366 231 377 224 391 224 C403 224 413 230 413 240
      C413 247 403 253 389 253 C377 253 366 249 366 241Z" fill="${ink}"/>
  </g>`;
}

function frameSvg(changes) {
  const pose = { ...DEFAULT_POSE, ...changes };
  const reflect = 'translate(768 0) scale(-1 1)';
  const contours = [
    ['far-leg', `rotate(${pose.legL - 3 + pose.farStepL} 145 268)`, PALETTE.shellShade],
    ['far-leg', `${reflect} rotate(${pose.legR - 3 + pose.farStepR} 145 268)`, PALETTE.shellShade],
    ['near-leg', `rotate(${pose.legL} 145 268)`, PALETTE.shell],
    ['near-leg', `${reflect} rotate(${pose.legR} 145 268)`, PALETTE.shell],
    ['claw', `rotate(${pose.clawL} 141 249)`, PALETTE.shell],
    ['claw', `${reflect} rotate(${pose.clawR} 141 249)`, PALETTE.shell],
    ['shell', '', PALETTE.shell],
  ];
  const outlines = contours.map(([id, transform]) =>
    `<use href="#${id}" transform="${transform}"/>`).join('');
  const fills = contours.map(([id, transform, fill]) =>
    `<use href="#${id}" transform="${transform}" fill="${fill}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CELL_WIDTH}" height="${CELL_HEIGHT}">
    <defs>${ART}</defs>
    <g transform="translate(96 161) scale(.211 .267) translate(${pose.x} ${pose.y})
      rotate(${pose.tilt} 0 -147) scale(${pose.scaleX} ${pose.scaleY}) translate(-384 -405)">
      <g fill="${PALETTE.stickerEdge}" stroke="${PALETTE.stickerEdge}"
        stroke-width="28" stroke-linecap="round" stroke-linejoin="round">${outlines}</g>
      <g fill="${PALETTE.white}" stroke="${PALETTE.white}"
        stroke-width="21" stroke-linecap="round" stroke-linejoin="round">${outlines}</g>
      ${fills}
      <use href="#belly" fill="${PALETTE.shellShade}"/>
      ${face(pose)}
    </g>
  </svg>`;
}

async function build() {
  const output = path.join(__dirname, 'go-ferris');
  await fs.mkdir(output, { recursive: true });
  const overlays = [];
  for (const [row, [, poses]] of ROWS.entries()) {
    const frames = await Promise.all(poses.map(pose =>
      sharp(Buffer.from(frameSvg(pose)), { density: 216 })
        .resize(CELL_WIDTH, CELL_HEIGHT).png().toBuffer()));
    for (const [column, input] of frames.entries()) {
      overlays.push({ input, left: column * CELL_WIDTH, top: row * CELL_HEIGHT });
    }
  }

  await sharp({ create: {
    width: CELL_WIDTH * COLUMNS,
    height: CELL_HEIGHT * ROWS.length,
    channels: 4,
    background: { r: 0, g: 0, b: 0, alpha: 0 },
  } }).composite(overlays).webp({ lossless: true, effort: 6 })
    .toFile(path.join(output, 'spritesheet.webp'));

  const manifest = {
    id: 'go-ferris',
    displayName: 'GoFerris',
    description: '一只青蓝色的螃蟹，长着 Go 吉祥物的大眼睛和门牙。',
    spritesheetPath: 'spritesheet.webp',
  };
  await fs.writeFile(path.join(output, 'pet.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`Built ${manifest.displayName}: ${overlays.length} frames in ${ROWS.length} states.`);
}

build().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
