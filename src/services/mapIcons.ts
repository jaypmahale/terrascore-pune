import type maplibregl from 'maplibre-gl';

function createIconCanvas(size: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return { canvas, ctx };
}

function drawBadgeBase(
  ctx: CanvasRenderingContext2D,
  size: number,
  bg: string,
  circle = false
) {
  const pad = 3;
  const w = size - pad * 2;
  ctx.save();
  ctx.beginPath();
  if (circle) {
    ctx.arc(size / 2, size / 2, w / 2, 0, Math.PI * 2);
  } else {
    const r = Math.round(size * 0.2);
    ctx.roundRect(pad, pad, w, w, r);
  }
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = '#FAFAF7';
  ctx.stroke();
  ctx.restore();
}

function makeHouseIcon(bg: string): ImageData {
  const size = 38;
  const { ctx } = createIconCanvas(size);
  drawBadgeBase(ctx, size, bg, true);

  // Crisp white house silhouette
  ctx.fillStyle = '#FAFAF7';
  ctx.beginPath();
  ctx.moveTo(size / 2, 10);
  ctx.lineTo(size - 9, 18.5);
  ctx.lineTo(size - 12, 18.5);
  ctx.lineTo(size - 12, 27);
  ctx.lineTo(22, 27);
  ctx.lineTo(22, 21.5);
  ctx.lineTo(16, 21.5);
  ctx.lineTo(16, 27);
  ctx.lineTo(12, 27);
  ctx.lineTo(12, 18.5);
  ctx.lineTo(9, 18.5);
  ctx.closePath();
  ctx.fill();

  return ctx.getImageData(0, 0, size, size);
}

function makeMetroIcon(bg: string): ImageData {
  const size = 44;
  const { ctx } = createIconCanvas(size);
  drawBadgeBase(ctx, size, bg, false);

  ctx.strokeStyle = '#FAFAF7';
  ctx.fillStyle = '#FAFAF7';
  ctx.lineWidth = 2.4;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Train body
  ctx.beginPath();
  ctx.roundRect(14, 11, 16, 17, 3);
  ctx.stroke();

  // Windshield divider
  ctx.beginPath();
  ctx.moveTo(14, 19);
  ctx.lineTo(30, 19);
  ctx.stroke();

  // Headlights
  ctx.beginPath();
  ctx.arc(18, 24, 1.6, 0, Math.PI * 2);
  ctx.arc(26, 24, 1.6, 0, Math.PI * 2);
  ctx.fill();

  // Track rails
  ctx.beginPath();
  ctx.moveTo(17, 28);
  ctx.lineTo(14, 33);
  ctx.moveTo(27, 28);
  ctx.lineTo(30, 33);
  ctx.stroke();

  return ctx.getImageData(0, 0, size, size);
}

function makeHospitalIcon(bg: string): ImageData {
  const size = 44;
  const { ctx } = createIconCanvas(size);
  drawBadgeBase(ctx, size, bg, false);

  ctx.fillStyle = '#FAFAF7';
  // Vertical bar of cross
  ctx.fillRect(19, 12, 6, 20);
  // Horizontal bar of cross
  ctx.fillRect(12, 19, 20, 6);

  return ctx.getImageData(0, 0, size, size);
}

function makeSchoolIcon(bg: string): ImageData {
  const size = 44;
  const { ctx } = createIconCanvas(size);
  drawBadgeBase(ctx, size, bg, false);

  ctx.fillStyle = '#FAFAF7';
  ctx.strokeStyle = '#FAFAF7';
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Graduation cap mortarboard diamond
  ctx.beginPath();
  ctx.moveTo(22, 11);
  ctx.lineTo(33, 17.5);
  ctx.lineTo(22, 24);
  ctx.lineTo(11, 17.5);
  ctx.closePath();
  ctx.fill();

  // Cap base bowl
  ctx.beginPath();
  ctx.moveTo(15, 21);
  ctx.lineTo(15, 27.5);
  ctx.quadraticCurveTo(22, 31.5, 29, 27.5);
  ctx.lineTo(29, 21);
  ctx.stroke();

  // Tassel
  ctx.beginPath();
  ctx.moveTo(32, 18);
  ctx.lineTo(32, 27);
  ctx.stroke();

  return ctx.getImageData(0, 0, size, size);
}

function makeHubIcon(bg: string): ImageData {
  const size = 44;
  const { ctx } = createIconCanvas(size);
  drawBadgeBase(ctx, size, bg, false);

  ctx.strokeStyle = '#FAFAF7';
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Tall office tower + side wing
  ctx.strokeRect(13, 12, 11, 20);
  ctx.strokeRect(24, 19, 7, 13);

  // Windows
  ctx.fillStyle = '#FAFAF7';
  ctx.fillRect(16, 16, 2, 2.5);
  ctx.fillRect(20, 16, 2, 2.5);
  ctx.fillRect(16, 21, 2, 2.5);
  ctx.fillRect(20, 21, 2, 2.5);
  ctx.fillRect(26.5, 23, 2, 2.5);

  return ctx.getImageData(0, 0, size, size);
}

export function registerTerrascoreMapIcons(map: maplibregl.Map): void {
  const sprites: Record<string, ImageData> = {
    'icon-property-safe': makeHouseIcon('#356B50'),
    'icon-property-over': makeHouseIcon('#B69B61'),
    'icon-property-crisis': makeHouseIcon('#B66E64'),
    'icon-metro': makeMetroIcon('#356B50'),
    'icon-upcoming-metro': makeMetroIcon('#B69B61'),
    'icon-hospital': makeHospitalIcon('#B66E64'),
    'icon-school': makeSchoolIcon('#5B6AD0'),
    'icon-it-hub': makeHubIcon('#202923'),
  };

  for (const [id, imgData] of Object.entries(sprites)) {
    if (!map.hasImage(id)) {
      map.addImage(id, imgData, { pixelRatio: 2 });
    }
  }
}
