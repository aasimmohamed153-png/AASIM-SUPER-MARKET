import * as THREE from 'three';

function createCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to initialize 2D canvas context');
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  if (repeatX > 1 || repeatY > 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

export function createFacadeSignTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(1024, 256);

  const drawBase = (logoImg?: HTMLImageElement) => {
    // Deep emerald background with subtle metallic gradient
    const grad = ctx.createLinearGradient(0, 0, 1024, 256);
    grad.addColorStop(0, '#04271D');
    grad.addColorStop(0.5, '#063729');
    grad.addColorStop(1, '#04271D');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 256);

    // Fine champagne gold inner border
    ctx.strokeStyle = '#C6A25E';
    ctx.lineWidth = 5;
    ctx.strokeRect(18, 18, 988, 220);

    // Official ASM logo badge on the left
    ctx.fillStyle = '#0B4F3B';
    ctx.beginPath();
    ctx.roundRect(42, 58, 140, 140, 22);
    ctx.fill();
    ctx.strokeStyle = '#C6A25E';
    ctx.lineWidth = 3;
    ctx.stroke();

    if (logoImg) {
      const boxW = 114;
      const aspect = logoImg.height / Math.max(1, logoImg.width);
      const drawW = boxW;
      const drawH = boxW * aspect;
      ctx.drawImage(logoImg, 42 + (140 - drawW) / 2, 58 + (140 - drawH) / 2, drawW, drawH);
    } else {
      ctx.fillStyle = '#FAF8F3';
      ctx.font = '700 44px "Outfit", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('ASM', 112, 128);
    }

    // Main English wordmark
    ctx.fillStyle = '#FAF8F3';
    ctx.font = '700 64px "Outfit", "Inter", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('AASIM SUPER MARKET', 206, 108);

    // Champagne gold accent divider + Tamil subtitle
    ctx.fillStyle = '#C6A25E';
    ctx.fillRect(206, 150, 760, 3);

    ctx.fillStyle = '#E6CFA0';
    ctx.font = '600 30px "Noto Sans Tamil", "Inter", sans-serif';
    ctx.fillText('ஆசிம் சூப்பர் மார்க்கெட்  ·  KADAYANALLUR', 208, 188);
  };

  drawBase();
  const tex = finalizeTexture(canvas, anisotropy);

  if (typeof Image !== 'undefined') {
    const img = new Image();
    img.onload = () => {
      drawBase(img);
      tex.needsUpdate = true;
    };
    img.src = '/asm-logo-mark.png';
  }

  return tex;
}

export function createAisleSignTexture(
  title: string,
  subtitleTa: string,
  anisotropy: number
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 160);

  ctx.fillStyle = '#063729';
  ctx.fillRect(0, 0, 512, 160);

  ctx.strokeStyle = '#C6A25E';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 492, 140);

  ctx.fillStyle = '#FAF8F3';
  ctx.font = '700 40px "Outfit", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title.toUpperCase(), 256, 64);

  ctx.fillStyle = '#C6A25E';
  ctx.font = '600 24px "Noto Sans Tamil", sans-serif';
  ctx.fillText(subtitleTa, 256, 114);

  return finalizeTexture(canvas, anisotropy);
}

export function createFloorTileTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);

  // Glossy bright ivory-white ceramic tile inspired by real store flooring
  ctx.fillStyle = '#F6F7F5';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle marble vein strokes
  ctx.strokeStyle = 'rgba(182, 190, 188, 0.28)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    const startX = (i * 97) % 512;
    ctx.moveTo(startX, 0);
    ctx.bezierCurveTo(startX + 40, 160, startX - 60, 340, (startX + 70) % 512, 512);
    ctx.stroke();
  }

  // Soft 2x2 tile grout lines
  ctx.strokeStyle = '#D9DEDB';
  ctx.lineWidth = 4;
  ctx.strokeRect(0, 0, 256, 256);
  ctx.strokeRect(256, 0, 256, 256);
  ctx.strokeRect(0, 256, 256, 256);
  ctx.strokeRect(256, 256, 256, 256);

  return finalizeTexture(canvas, anisotropy, 6, 8);
}

export function createPavingTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);
  ctx.fillStyle = '#D8D3C7';
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = '#BEB8AA';
  ctx.lineWidth = 3;
  for (let y = 0; y <= 512; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
    const offset = (y / 64) % 2 === 0 ? 0 : 64;
    for (let x = offset; x <= 512; x += 128) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 64);
      ctx.stroke();
    }
  }

  // Subtle tonal stone speckle
  for (let i = 0; i < 420; i++) {
    const x = (i * 73) % 512;
    const y = (i * 139) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(90,84,72,0.08)';
    ctx.fillRect(x, y, 4, 4);
  }

  return finalizeTexture(canvas, anisotropy, 8, 4);
}

export function createDoorBadgeTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);

  const drawBadge = (logoImg?: HTMLImageElement) => {
    ctx.clearRect(0, 0, 256, 256);

    ctx.fillStyle = 'rgba(6, 55, 41, 0.9)';
    ctx.beginPath();
    ctx.roundRect(24, 24, 208, 208, 36);
    ctx.fill();

    ctx.strokeStyle = '#C6A25E';
    ctx.lineWidth = 6;
    ctx.stroke();

    if (logoImg) {
      const boxW = 152;
      const aspect = logoImg.height / Math.max(1, logoImg.width);
      const drawW = boxW;
      const drawH = boxW * aspect;
      ctx.drawImage(logoImg, (256 - drawW) / 2, 54 + (108 - drawH) / 2, drawW, drawH);
    } else {
      ctx.fillStyle = '#FAF8F3';
      ctx.font = '700 62px "Outfit", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('ASM', 128, 108);
    }

    ctx.fillStyle = '#C6A25E';
    ctx.font = '600 22px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('OPEN DAILY', 128, 184);
  };

  drawBadge();
  const tex = finalizeTexture(canvas, anisotropy);

  if (typeof Image !== 'undefined') {
    const img = new Image();
    img.onload = () => {
      drawBadge(img);
      tex.needsUpdate = true;
    };
    img.src = '/asm-logo-mark.png';
  }

  return tex;
}
