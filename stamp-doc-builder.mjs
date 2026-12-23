const paletteLimit = 8;
const logoTypes = ['svg', 'png', 'jpg', 'jpeg', 'webp'];
const fontTypes = ['otf', 'ttf', 'woff', 'woff2'];
const getExtension = file => file.name.split('.').at(-1).toLowerCase();
const get = (form, name) => form.elements.namedItem(name);
const value = (form, name) => get(form, name).value.trim();

function checkedFile(file, extensions, size, label) {
  if (!file) return null;
  if ((extensions && !extensions.includes(getExtension(file))) || file.size > size * 1024 * 1024 || !file.size) {
    throw new Error(label + ' has an unsupported file type or exceeds ' + size + ' MB.');
  }
  return file;
}

async function loadImage(source) {
  const image = new Image();
  const url = source instanceof Blob ? URL.createObjectURL(source) : source;
  try {
    image.src = url;
    await image.decode();
    if (!image.naturalWidth || !image.naturalHeight) throw new Error('Empty image');
    return image;
  } finally {
    if (source instanceof Blob) URL.revokeObjectURL(url);
  }
}

function createCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

async function logoArtwork(file) {
  const mime = { svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' };
  let image;
  try {
    image = await loadImage(new Blob([file], { type: mime[getExtension(file)] }));
  } catch {
    throw new Error('The logo could not be read. Use a self-contained SVG, PNG, JPEG or WebP.');
  }
  const scale = 1600 / Math.max(image.naturalWidth, image.naturalHeight);
  const canvas = createCanvas(image.naturalWidth * scale, image.naturalHeight * scale);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  let left = canvas.width;
  let right = -1;
  let top = canvas.height;
  let bottom = -1;
  let transparent = false;
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      if (data[(y * canvas.width + x) * 4 + 3] < 4) {
        transparent = true;
        continue;
      }
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
  }
  if (right < 0) throw new Error('The supplied logo is completely transparent.');
  const cropped = createCanvas(right - left + 1, bottom - top + 1);
  cropped.getContext('2d').drawImage(canvas, -left, -top);
  return { canvas: cropped, hasTransparency: transparent };
}

function recolor(artwork, hex) {
  const canvas = createCanvas(artwork.width, artwork.height);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(artwork, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

async function clientFont(file, family) {
  if (!file) return null;
  try {
    return await new FontFace(family, await file.arrayBuffer()).load();
  } catch {
    throw new Error('Could not load ' + file.name + '. Try a different font file.');
  }
}

async function capture(form, mark, studioLockup) {
  const file = checkedFile(get(form, 'logo').files[0], logoTypes, 12, 'The primary logo');
  if (!file) throw new Error('Add the client’s primary logo.');
  const displayFile = checkedFile(get(form, 'displayFile').files[0], fontTypes, 12, 'The display font');
  const bodyFile = checkedFile(get(form, 'bodyFile').files[0], fontTypes, 12, 'The body font');
  const fonts = [displayFile, bodyFile].filter(Boolean);
  const assets = [...get(form, 'assets').files];
  if (assets.length > 12 || assets.reduce((total, asset) => total + asset.size, 0) > 40 * 1024 * 1024) {
    throw new Error('Add up to 12 supplementary assets with a combined size of 40 MB.');
  }
  const name = value(form, 'client');
  if (!name) throw new Error('Enter the client or brand name.');
  const colors = [...form.querySelectorAll('.palette-row')].map((row, i) => ({
    name: row.querySelector('input[type=text]').value.trim() || 'Colour ' + (i + 1),
    hex: row.querySelector('input[type=color]').value
  }));
  const bodyName = value(form, 'bodyName');
  const displayName = value(form, 'displayName');
  const project = {
    name, mark, studioLockup, assets, colors, fonts, bodyName, displayName, file,
    version: value(form, 'version'), overview: value(form, 'overview'),
    positioning: value(form, 'positioning'), voice: value(form, 'voice'), usage: value(form, 'usage'),
    logoNotes: value(form, 'logoNotes'), sample: value(form, 'sample'),
    clear: Number(value(form, 'clear')), minSize: Number(value(form, 'minSize')),
    includeFonts: get(form, 'license').checked, variants: []
  };
  const [artwork, displayFace, bodyFace] = await Promise.all([
    logoArtwork(file), clientFont(displayFile, 'Client Display'), clientFont(bodyFile, 'Client Body')
  ]);
  project.logo = artwork.canvas;
  for (const [role, face] of [['clientDisplay', displayFace], ['clientBody', bodyFace]]) {
    if (face) project[role] = face.family;
  }
  const variants = [
    { name: 'black', hex: '#000000' }, { name: 'white', hex: '#ffffff' },
    ...colors.map((color, i) => ({ name: (i + 1) + '-' + safeName(color.name), hex: color.hex }))
  ];
  if (artwork.hasTransparency) {
    project.variants = variants.map(({ name, hex }) => ({ name, canvas: recolor(project.logo, hex) }));
  } else {
    // Opaque artwork retains its backing. Keep it usable without inventing a cutout.
    project.variants = variants.slice(0, 2).map(({ name }) => ({ name, canvas: project.logo }));
    project.opaque = true;
  }
  return { project, faces: [displayFace, bodyFace].filter(Boolean) };
}

async function exportKit(project, pdf, stem) {
  const files = [{ name: stem + '-brand-guidelines.pdf', bytes: await asBytes(pdf) }];
  files.push({ name: 'Logos/original-' + safeName(project.file.name), bytes: await asBytes(project.file) });
  for (const variant of project.opaque ? [] : project.variants) {
    files.push({ name: 'Logos/' + variant.name + '.png', bytes: await asBytes(await imageBlob(variant.canvas)) });
  }
  if (project.includeFonts) {
    for (const [i, font] of project.fonts.entries()) {
      files.push({ name: 'Fonts/' + (i + 1) + '-' + safeName(font.name), bytes: await asBytes(font) });
    }
  }
  for (const [i, asset] of project.assets.entries()) {
    files.push({ name: 'Assets/' + (i + 1) + '-' + safeName(asset.name), bytes: await asBytes(asset) });
  }
  const rows = ['Foreground,Background,Ratio,Text grade'];
  const colors = matrixColors(project);
  for (const foreground of colors) for (const background of colors) {
    const ratio = contrast(foreground.hex, background.hex);
    rows.push([foreground.hex, background.hex, ratio.toFixed(2), grade(ratio)].join(','));
  }
  files.push({ name: 'Colour/contrast.csv', bytes: encode(rows.join('\n') + '\n') });
  files.push({ name: 'Colour/palette.json', bytes: encode(JSON.stringify({ colors: project.colors }, null, 2)) });
  files.push({ name: 'README.txt', bytes: encode([
    project.name + ' — Brand guidelines / FARQ STUDIO',
    'PDF: A4 landscape, RGB, approximately 288 dpi. Text is flattened into the artwork.',
    project.opaque ? 'Logo: use the source file. Upload transparent artwork to create one-colour PNGs.' :
      'Logos: preserve the supplied original. Transparent PNGs include black, white and palette variants.',
    'Type: ' + (project.displayName || 'Inter Tight') + ' (display), ' + (project.bodyName || 'Inter Tight') + ' (body).',
    project.includeFonts && project.fonts.length ? 'Fonts: use the supplied files under their applicable licences.' :
      'Fonts: see the guidelines for family names and acquire the applicable licences separately.',
    'Colours: RGB palette and WCAG 2.2 text contrast ratios. Verify output profiles with your printer.'
  ].join('\n')) });
  return zip(files);
}

export async function mount(root) {
  root.innerHTML = `
    <h1 tabindex="-1">Brand documents</h1>
    <p class="lead">Build a client’s guidelines and download the PDF or full asset kit.</p>
    <div class="layout">
      <form id="project">
        <fieldset><legend>Client & strategy</legend>
          <div class="pair"><label>Client or brand name<input name="client" required maxlength="65"></label>
          <label>Version or date<input name="version" maxlength="38" placeholder="v1.0 · December 2026"></label></div>
          <label>Brand overview<textarea name="overview" maxlength="320"></textarea></label>
          <label>Audience and positioning<textarea name="positioning" maxlength="320"></textarea></label>
          <label>Voice and messaging<textarea name="voice" maxlength="320"></textarea></label>
          <label>Usage and applications<textarea name="usage" maxlength="320"></textarea></label>
        </fieldset>
        <fieldset><legend>Logo</legend>
          <label>Primary logo<input type="file" name="logo" accept=".svg,.png,.jpg,.jpeg,.webp" required></label>
          <p class="note">Use transparent SVG or PNG artwork to generate one-colour logo versions.</p>
          <div class="pair"><label>Clear space (% of width)<input name="clear" type="number" min="5" max="100" value="25" required></label>
          <label>Minimum digital size (px)<input name="minSize" type="number" min="8" max="999" value="32" required></label></div>
          <label>Logo usage notes<textarea name="logoNotes" maxlength="230"></textarea></label>
        </fieldset>
        <fieldset><legend>Colour palette</legend>
          <div id="palette"></div>
          <button type="button" id="add-colour">Add colour</button>
        </fieldset>
        <fieldset><legend>Typography</legend>
          <div class="pair"><label>Display family<input name="displayName" maxlength="48"></label>
          <label>Display font file<input type="file" name="displayFile" accept=".ttf,.otf,.woff,.woff2"></label></div>
          <div class="pair"><label>Body family<input name="bodyName" maxlength="48"></label>
          <label>Body font file<input type="file" name="bodyFile" accept=".ttf,.otf,.woff,.woff2"></label></div>
          <p class="note">Upload the font files to render the client’s type specimens.</p>
          <label>Specimen text<input name="sample" maxlength="64"></label>
          <label class="tick"><input name="license" type="checkbox"> I have permission to include the uploaded fonts in the ZIP.</label>
        </fieldset>
        <fieldset><legend>Supplementary assets</legend>
          <label>Alternate artwork, templates or licences<input type="file" name="assets" multiple></label>
          <p class="note">These files go into the ZIP. Your files and project details stay in this tab.</p>
        </fieldset>
        <div class="form-actions"><button class="primary" id="generate">Generate preview</button></div>
      </form>
      <section class="preview" aria-labelledby="preview-title">
        <div class="previewhead"><h2 id="preview-title">Preview</h2>
          <div class="pagers"><button id="previous" type="button" aria-label="Previous page" disabled>←</button>
          <output id="page-count" aria-live="polite">— / —</output>
          <button id="next" type="button" aria-label="Next page" disabled>→</button></div></div>
        <div class="screen"><p id="placeholder">Add the client’s name and logo to preview the guidelines.</p><canvas hidden></canvas></div>
        <div class="actions"><button type="button" id="pdf" disabled>Download PDF</button>
          <button type="button" id="kit" disabled>Download asset ZIP</button></div>
        <p class="note" id="message" role="status"></p>
      </section>
    </div>`;
  const byId = id => root.querySelector('#' + id);
  const form = byId('project');
  const paletteRows = byId('palette');
  const add = byId('add-colour');
  const previous = byId('previous');
  const next = byId('next');
  const pdfButton = byId('pdf');
  const kitButton = byId('kit');
  const generate = byId('generate');
  const message = byId('message');
  const preview = root.querySelector('canvas');
  let page = 0;
  let pages = [];
  let project;
  let faces = [];
  let draft = 0;
  let busy = false;
  let id = 0;

  function actions() {
    generate.disabled = busy;
    previous.disabled = busy || !project || page === 0;
    next.disabled = busy || !project || page >= pages.length - 1;
    pdfButton.disabled = kitButton.disabled = busy || !project;
  }

  function invalidate() {
    draft++;
    if (project) message.textContent = 'Details changed. Generate a fresh preview before downloading.';
    project = null;
    pages = [];
    page = 0;
    preview.hidden = true;
    byId('placeholder').hidden = false;
    byId('page-count').textContent = '— / —';
    actions();
  }

  function addColor(name = '', hex = '#171418') {
    if (paletteRows.children.length >= paletteLimit) return;
    const key = ++id;
    const row = document.createElement('div');
    row.className = 'palette-row';
    row.innerHTML = `<label>Colour name<input type="text" maxlength="32"></label>
      <label>Hex<input type="color" aria-label="Choose colour ${key}"></label>
      <button type="button" aria-label="Remove colour ${key}">Remove</button>`;
    row.querySelector('input[type=text]').value = name;
    row.querySelector('input[type=color]').value = hex;
    row.querySelector('button').addEventListener('click', () => {
      row.remove();
      updatePalette();
      invalidate();
    });
    paletteRows.append(row);
    updatePalette();
  }

  function updatePalette() {
    add.disabled = paletteRows.children.length >= paletteLimit;
    [...paletteRows.querySelectorAll('button')].forEach(button => {
      button.disabled = paletteRows.children.length < 2;
    });
  }

  function showPage() {
    paint(preview, project, pages, page, 1);
    preview.setAttribute('aria-label', pages[page][0]);
    preview.hidden = false;
    byId('placeholder').hidden = true;
    byId('page-count').textContent = (page + 1) + ' / ' + pages.length;
    actions();
  }

  function running(text) {
    busy = true;
    message.textContent = text;
    actions();
  }

  addColor('Primary', '#31343b');
  addColor('Accent', '#af4139');
  add.addEventListener('click', () => { addColor(); invalidate(); });
  form.addEventListener('input', invalidate);
  form.addEventListener('change', invalidate);
  previous.addEventListener('click', () => { page--; showPage(); });
  next.addEventListener('click', () => { page++; showPage(); });

  const studioResources = async () => {
    const [mark, studioLockup] = await Promise.all([
      loadImage('./farq.svg'),
      loadImage('./farq-lockup.svg'),
      ...[display, body].map(family => document.fonts.load('24px "' + family + '"', 'FARQ'))
    ]);
    return { mark, studioLockup };
  };

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const revision = draft;
    running('Preparing preview…');
    try {
      const { mark, studioLockup } = await studioResources();
      const result = await capture(form, mark, studioLockup);
      if (revision !== draft) {
        message.textContent = 'Details changed. Generate a fresh preview.';
        return;
      }
      faces.forEach(face => document.fonts.delete(face));
      faces = result.faces;
      faces.forEach(face => document.fonts.add(face));
      project = result.project;
      pages = buildPages(project);
      page = 0;
      showPage();
      message.textContent = project.opaque ? 'Opaque artwork detected. The kit will include the source logo; add a transparent version to create recolours.' : '';
      if (matchMedia('(max-width: 830px)').matches) byId('preview-title').scrollIntoView({ block: 'start' });
    } catch (error) {
      message.textContent = error.message || 'Could not generate the preview.';
    } finally {
      busy = false;
      actions();
    }
  });

  async function save(fullKit) {
    const model = project;
    const layouts = pages;
    if (!model || busy) return;
    running(fullKit ? 'Preparing asset ZIP…' : 'Preparing PDF…');
    try {
      const canvas = createCanvas(W * 3, H * 3);
      const images = [];
      for (let index = 0; index < layouts.length; index++) {
        paint(canvas, model, layouts, index, 3);
        images.push(await asBytes(await imageBlob(canvas, 'image/jpeg')));
      }
      const pdf = makePdf(images, canvas.width, canvas.height);
      const stem = safeName(model.name);
      const output = fullKit ? await exportKit(model, pdf, stem) : pdf;
      download(output, stem + (fullKit ? '-brand-kit.zip' : '-brand-guidelines.pdf'));
      message.textContent = fullKit ? 'Asset ZIP downloaded.' : 'PDF downloaded.';
    } catch (error) {
      message.textContent = error.message || 'Download failed. Please try again.';
    } finally {
      busy = false;
      actions();
    }
  }
  pdfButton.addEventListener('click', () => save(false));
  kitButton.addEventListener('click', () => save(true));
}
