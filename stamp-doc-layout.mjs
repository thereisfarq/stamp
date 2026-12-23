const W = 1123;
const H = 794;
const margin = 64;
const red = '#9c2227';
const ink = '#171418';
const paper = '#ffffff';
const body = 'Inter Tight';
const display = 'Bebas Neue';
const muted = '#565256';
const fontScale = 0.85;

function luminance(hex) {
  const [r, g, b] = hex.slice(1).match(/../g).map(channel => {
    const value = parseInt(channel, 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(foreground, background) {
  const a = luminance(foreground);
  const b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

function grade(ratio) {
  if (ratio >= 7) return 'AAA text';
  if (ratio >= 4.5) return 'AA text';
  if (ratio >= 3) return 'AA large';
  return 'Below AA';
}

function rectangle(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function rule(ctx, x, y, end, color = '#c9c6c9') {
  rectangle(ctx, x, y, end - x, 1, color);
}

function type(ctx, value, x, y, options = {}) {
  const { size = 19, family = body, color = ink, align = 'left', weight = 400, width, direction = 'ltr' } = options;
  ctx.font = weight + ' ' + (size * fontScale) + 'px "' + family + '"';
  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  ctx.textAlign = align;
  ctx.direction = direction;
  if (width) ctx.fillText(value, x, y, width);
  else ctx.fillText(value, x, y);
}

function lines(ctx, value, x, y, width, size = 22, maxLines = 16) {
  function wrap(text, pointSize) {
    type(ctx, '', x, y, { size: pointSize });
    const output = [];
    for (const paragraph of text.split('\n')) {
      let line = '';
      for (const word of paragraph.split(/\s+/u)) {
        const next = line ? line + ' ' + word : word;
        if (line && ctx.measureText(next).width > width) {
          output.push(line);
          line = word;
        } else line = next;
      }
      output.push(line);
    }
    return output;
  }
  let output = wrap(value, size);
  if (output.length > maxLines) output = wrap(value.replace(/\s+/gu, ' '), size);
  while (output.length > maxLines && size > 11) output = wrap(value.replace(/\s+/gu, ' '), --size);
  output.forEach((line, index) => type(ctx, line, x, y + size * 1.39 * index, { size, width }));
}

function fit(ctx, image, x, y, width, height) {
  const scale = Math.min(width / image.width, height / image.height);
  const w = image.width * scale;
  const h = image.height * scale;
  ctx.drawImage(image, x + (width - w) / 2, y + (height - h) / 2, w, h);
}

function credit(ctx, y, opacity = 0.8) {
  ctx.save();
  ctx.globalAlpha = opacity;
  type(ctx, 'फ़र्क़ स्टूडियो', W / 2 - 160, y, { size: 25, family: 'Rajdhani', color: paper, align: 'center' });
  type(ctx, 'فرق اسٹوڈیو', W / 2 + 160, y, {
    size: 22, family: 'Noto Nastaliq Urdu', color: paper, align: 'center', direction: 'rtl'
  });
  ctx.restore();
  type(ctx, 'FARQ STUDIO', W / 2, y, { size: 29, color: paper, align: 'center', weight: 750 });
}

function standard(ctx, project, title, page) {
  rectangle(ctx, 0, 0, W, H, paper);
  type(ctx, project.name, margin, 44, { size: 17, weight: 700, width: 550 });
  type(ctx, project.version || 'Brand guidelines', W - margin, 44, { size: 15, align: 'right', color: muted, width: 270 });
  rule(ctx, margin, 65, W - margin, ink);
  type(ctx, title, margin, 120, { family: display, size: 66, width: W - 2 * margin });
  rule(ctx, margin, 728, W - margin, ink);
  type(ctx, 'FARQ STUDIO / BRAND GUIDELINES', margin, 755, { size: 12, weight: 700 });
  type(ctx, String(page).padStart(2, '0'), W - margin, 755, { align: 'right', size: 15 });
}

function cover(ctx, project, closing) {
  rectangle(ctx, 0, 0, W, H, red);
  const heading = closing ? 'PROJECT BY FARQ STUDIO' : 'FARQ × ' + project.name.toLocaleUpperCase();
  const positions = closing
    ? { mark: 76, markHeight: 251, title: 385, subtitle: 469, credit: 708 }
    : { mark: 154, markHeight: 226, title: 425, subtitle: 491, credit: 621 };
  fit(ctx, project.mark, W / 2 - 100, positions.mark, 200, positions.markHeight);
  type(ctx, heading, W / 2, positions.title, {
    size: closing ? 65 : 100, family: display, color: paper, align: 'center', width: 970
  });
  type(ctx, closing ? project.name : 'BRAND GUIDELINES', W / 2, positions.subtitle, {
    size: 22, color: paper, align: 'center', width: 800
  });
  if (closing) rule(ctx, margin, 656, W - margin, '#d39194');
  credit(ctx, positions.credit);
}

function overview(ctx, project) {
  const sections = [
    ['Brand overview', project.overview],
    ['Audience and positioning', project.positioning],
    ['Voice and messaging', project.voice],
    ['Usage and applications', project.usage]
  ];
  sections.forEach(([title, value], i) => {
    const column = i % 2;
    const x = margin + column * 515;
    const y = 192 + Math.floor(i / 2) * 259;
    rule(ctx, x, y, x + 476, ink);
    type(ctx, title, x, y + 29, { size: 24, weight: 730 });
    lines(ctx, value || '—', x, y + 69, 470, 19, 7);
  });
}

function logoSystem(ctx, project) {
  const panels = [
    ['Primary artwork', project.logo, '#f4f3f1'],
    [project.opaque ? 'Light background' : 'Black artwork', project.variants[0].canvas, '#f4f3f1'],
    [project.opaque ? 'Dark background' : 'White artwork', project.variants[1].canvas, ink]
  ];
  panels.forEach(([title, logo, bg], i) => {
    const x = margin + i * 337;
    rectangle(ctx, x, 210, 320, 291, bg);
    fit(ctx, logo, x + 32, 238, 256, 220);
    type(ctx, title, x, 527, { size: 19, weight: 700 });
  });
  rule(ctx, margin, 580, W - margin);
  lines(ctx, project.logoNotes || 'Use approved artwork, keep the original proportions, and choose the version that reads clearly on its background.', margin, 613, 985, 20, 3);
}

function grid(ctx, project) {
  const x = margin;
  const y = 205;
  const w = 582;
  const h = 443;
  rectangle(ctx, x, y, w, h, '#f4f3f1');
  for (let col = 0; col <= 12; col++) rectangle(ctx, x + col * w / 12, y, 1, h, '#d4d1d3');
  for (let row = 0; row <= 9; row++) rule(ctx, x, y + row * h / 9, x + w, '#d4d1d3');
  const image = project.logo;
  const clear = project.clear / 100;
  const scale = Math.min((w - 54) / (image.width * (1 + 2 * clear)), (h - 54) / (image.height + 2 * clear * image.width));
  const logoW = image.width * scale;
  const logoH = image.height * scale;
  const padding = clear * logoW;
  ctx.save();
  ctx.strokeStyle = '#4b464b';
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(x + (w - logoW) / 2 - padding, y + (h - logoH) / 2 - padding, logoW + 2 * padding, logoH + 2 * padding);
  ctx.restore();
  fit(ctx, image, x + (w - logoW) / 2, y + (h - logoH) / 2, logoW, logoH);
  type(ctx, 'CLEAR SPACE', 690, 223, { size: 17, weight: 750 });
  type(ctx, project.clear + '% of mark width', 690, 268, { size: 33, weight: 750, width: 365 });
  lines(ctx, 'Dashed boundary marks the exclusion zone. Keep type and other graphics outside it.', 690, 320, 355, 20);
  type(ctx, 'Artwork bounds', 690, 432, { size: 18, weight: 750 });
  type(ctx, (image.width / image.height).toFixed(2) + ':1 aspect ratio', 690, 465, { size: 24 });
  lines(ctx, 'The grid shows placement and alignment around the supplied logo.', 690, 528, 355, 20);
}

function legibility(ctx, project) {
  const sizes = [16, 24, 32, 48, 64, 96];
  sizes.forEach((size, i) => {
    const x = margin + i * 167;
    rectangle(ctx, x, 224, 151, 145, '#f4f3f1');
    fit(ctx, project.variants[0].canvas, x + (151 - size) / 2, 224 + (145 - size) / 2, size, size);
    rectangle(ctx, x, 384, 151, 145, ink);
    fit(ctx, project.variants[1].canvas, x + (151 - size) / 2, 384 + (145 - size) / 2, size, size);
    type(ctx, size + ' px', x + 75, 563, { align: 'center', size: 21, weight: 720 });
  });
  if (project.opaque) type(ctx, 'Source artwork is shown on both backgrounds.', margin, 600, { size: 17, color: muted });
  type(ctx, 'Recommended starting minimum: ' + project.minSize + ' px', margin, 630, { size: 23, weight: 740 });
  lines(ctx, 'Inspect the samples at 100% zoom and in the final medium. Check whether fine strokes, gaps and counters remain visible.', margin, 668, 980, 17, 2);
}

function palette(ctx, project) {
  project.colors.forEach(({ name, hex }, i) => {
    const x = margin + (i % 4) * 251;
    const y = 195 + Math.floor(i / 4) * 242;
    rectangle(ctx, x, y, 235, 140, hex);
    ctx.strokeStyle = '#d1ced1';
    ctx.strokeRect(x, y, 235, 140);
    type(ctx, name, x, y + 164, { size: 22, weight: 730, width: 229 });
    type(ctx, hex.toUpperCase(), x, y + 193, { size: 18, color: muted });
  });
}

function matrixColors(project) {
  const values = [
    ...project.colors, { name: 'Black', hex: '#000000' }, { name: 'White', hex: '#ffffff' }
  ];
  return values.filter((color, index) => values.findIndex(other => other.hex === color.hex) === index);
}

function matrix(ctx, project) {
  const colors = matrixColors(project);
  const cellW = (W - 2 * margin - 118) / colors.length;
  const cellH = 396 / colors.length;
  const originX = margin + 118;
  type(ctx, 'Text ↓ / Background →', margin, 181, { size: 17, weight: 740 });
  colors.forEach((foreground, i) => {
    const y = 249 + i * cellH;
    type(ctx, foreground.hex.toUpperCase(), margin, y + cellH / 2, { size: 15 });
    type(ctx, foreground.hex.toUpperCase(), originX + (i + 0.5) * cellW, 220, { size: 14, align: 'center' });
    colors.forEach((background, j) => {
      const x = originX + j * cellW;
      const ratio = contrast(foreground.hex, background.hex);
      rectangle(ctx, x, y, cellW - 3, cellH - 2, background.hex);
      ctx.strokeStyle = '#cbc7cb';
      ctx.strokeRect(x, y, cellW - 3, cellH - 2);
      type(ctx, 'Aa', x + cellW * .23, y + cellH / 2, { color: foreground.hex, size: 17, align: 'center', weight: 750 });
      const label = contrast('#000000', background.hex) > contrast('#ffffff', background.hex) ? '#000000' : '#ffffff';
      type(ctx, ratio.toFixed(2), x + cellW * .66, y + cellH / 2 - 7, { color: label, size: 14, align: 'center', weight: 750 });
      type(ctx, grade(ratio), x + cellW * .66, y + cellH / 2 + 9, { color: label, size: 11, align: 'center' });
    });
  });
  lines(ctx, 'WCAG 2.2 AA: 4.5:1 for normal text and 3:1 for large text. AAA: 7:1 for normal text and 4.5:1 for large text.', margin, 675, 990, 17, 2);
}

function typography(ctx, project) {
  const families = [
    ['Display', project.displayName ? project.displayName + (project.clientDisplay ? '' : ' · Inter Tight preview') : (project.clientDisplay ? 'Uploaded font' : 'Inter Tight'), project.clientDisplay || body, 58],
    ['Body', project.bodyName ? project.bodyName + (project.clientBody ? '' : ' · Inter Tight preview') : (project.clientBody ? 'Uploaded font' : 'Inter Tight'), project.clientBody || body, 34]
  ];
  families.forEach(([role, name, family, size], i) => {
    const y = 195 + i * 240;
    rule(ctx, margin, y, W - margin, ink);
    type(ctx, role + ' / ' + name, margin, y + 26, { size: 21, weight: 730, width: 960 });
    type(ctx, project.sample || 'Aa Bb Gg Rr 0123456789', margin, y + 94, { size, family, width: 993 });
    type(ctx, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ  abcdefghijklmnopqrstuvwxyz  0123456789', margin, y + 151, {
      size: 21, family, width: 993
    });
    [12, 16, 21].forEach((specimenSize, index) => {
      const x = margin + 337 * index;
      type(ctx, (specimenSize * fontScale).toFixed(1) + ' pt', x, y + 194, { size: 13, weight: 700 });
      type(ctx, 'Look for 0 O 1 l I  rn m', x + 57, y + 194, {
        size: specimenSize / (841.89 / W), family, width: 250
      });
    });
  });
  lines(ctx, 'Readability check: compare character shapes, spacing and clarity at the intended reading size.', margin, 696, 995, 17, 1);
}

function buildPages(project) {
  return [
    ['Cover', ctx => cover(ctx, project, false)],
    ['Brand overview', ctx => overview(ctx, project)],
    ['Logo system', ctx => logoSystem(ctx, project)],
    ['Grid & clear space', ctx => grid(ctx, project)],
    ['Logo legibility', ctx => legibility(ctx, project)],
    ['Colour palette', ctx => palette(ctx, project)],
    ['Colour contrast', ctx => matrix(ctx, project)],
    ['Type & readability', ctx => typography(ctx, project)],
    ['Colophon', ctx => cover(ctx, project, true)]
  ];
}

function paint(canvas, project, pages, index, scale) {
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.scale(scale, scale);
  if (index > 0 && index < pages.length - 1) standard(ctx, project, pages[index][0], index + 1);
  pages[index][1](ctx);
}
