const app = document.querySelector('#app');
const params = new URLSearchParams(location.search);
const apiKey = window.GALLERY_CONFIG?.apiKey || '';
const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char]));

function parseDriveFolder(value) {
  const text = String(value || '').trim();
  const match = text.match(/\/folders\/([a-zA-Z0-9_-]+)/) || text.match(/^([a-zA-Z0-9_-]{10,})$/);
  if (!match) return null;
  let resourceKey = '';
  try { resourceKey = new URL(text).searchParams.get('resourcekey') || ''; } catch {}
  return { id: match[1], resourceKey };
}

function showStart(error = '') {
  app.innerHTML = `<section class="hero hero-home"><p class="eyebrow">Manu Romero</p><h1>Galerías para clientes</h1><p class="count">Introduce el enlace de una carpeta compartida de Google Drive para abrir la galería.</p></section><form class="start" id="open-form"><label for="drive-link">Enlace de la carpeta de Drive</label><input id="drive-link" type="url" required placeholder="https://drive.google.com/drive/folders/…"><button type="submit">Abrir galería</button><p class="form-error" id="form-error">${escapeHtml(error)}</p></form>`;
  document.querySelector('#open-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const folder = parseDriveFolder(document.querySelector('#drive-link').value);
    if (!folder) { document.querySelector('#form-error').textContent = 'Pega el enlace de una carpeta de Drive válido.'; return; }
    const query = new URLSearchParams({ folder: folder.id });
    if (folder.resourceKey) query.set('rk', folder.resourceKey);
    location.search = query.toString();
  });
}

async function driveJson(url, folder) {
  const headers = { 'X-Goog-Api-Key': apiKey };
  if (folder.resourceKey) headers['X-Goog-Drive-Resource-Keys'] = `${folder.id}/${folder.resourceKey}`;
  const response = await fetch(url, { headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error?.message || `Google Drive respondió ${response.status}.`);
  return data;
}

async function loadGallery(folder) {
  if (!apiKey || apiKey === 'PEGA_AQUI_TU_CLAVE_DE_API') throw new Error('Falta configurar la clave pública restringida de Google Drive en site/config.js.');
  const metadataUrl = new URL(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(folder.id)}`);
  metadataUrl.search = new URLSearchParams({ fields: 'id,name,mimeType', supportsAllDrives: 'true' }).toString();
  const metadata = await driveJson(metadataUrl, folder);
  if (metadata.mimeType !== 'application/vnd.google-apps.folder') throw new Error('El enlace no corresponde a una carpeta de Drive.');
  const photos = [];
  let pageToken = '';
  do {
    const query = new URLSearchParams({
      q: `'${folder.id}' in parents and trashed=false`,
      fields: 'nextPageToken,files(id,name,mimeType,resourceKey,thumbnailLink,imageMediaMetadata(width,height))',
      pageSize: '1000', supportsAllDrives: 'true', includeItemsFromAllDrives: 'true',
    });
    if (pageToken) query.set('pageToken', pageToken);
    if (folder.resourceKey) query.set('resourceKey', folder.resourceKey);
    const page = await driveJson(`https://www.googleapis.com/drive/v3/files?${query}`, folder);
    for (const file of page.files || []) {
      if (!file.mimeType?.startsWith('image/')) continue;
      photos.push({ id: file.id, name: file.name, resourceKey: file.resourceKey || '', thumbnailLink: file.thumbnailLink || '', width: file.imageMediaMetadata?.width || 4, height: file.imageMediaMetadata?.height || 3 });
    }
    pageToken = page.nextPageToken || '';
  } while (pageToken);
  photos.sort((a, b) => a.name.localeCompare(b.name, 'es', { numeric: true, sensitivity: 'base' }));
  const cover = photos.find((photo) => /^cover(?:\.[^.]+)?$/i.test(photo.name)) || null;
  const galleryPhotos = cover ? photos.filter((photo) => photo.id !== cover.id) : photos;
  return { name: metadata.name || 'Galería', photos: galleryPhotos, cover };
}

function imageUrl(id, width, resourceKey) {
  const url = new URL('https://drive.google.com/thumbnail');
  url.searchParams.set('id', id); url.searchParams.set('sz', `w${width}`);
  if (resourceKey) url.searchParams.set('resourcekey', resourceKey);
  return url.toString();
}

function loadDeferredImages(images = [...document.querySelectorAll('img[data-src]')]) {
  let next = 0;
  let active = 0;
  const maxActive = 6;
  const startFallback = (image) => {
    window.clearTimeout(image.loadTimer);
    if (image.dataset.fallback && !image.dataset.fallbackTried) {
      image.dataset.fallbackTried = 'true';
      image.loadTimer = window.setTimeout(() => finish(image, true), 12000);
      image.src = image.dataset.fallback;
      return;
    }
    finish(image, false);
  };
  const finish = (image, success) => {
    if (image.dataset.finished) return;
    image.dataset.finished = 'true';
    window.clearTimeout(image.loadTimer);
    image.onload = null;
    image.onerror = null;
    active -= 1;
    if (!success) image.classList.add('image-error');
    loadNext();
  };
  const loadNext = () => {
    while (active < maxActive && next < images.length) {
      const image = images[next++];
      active += 1;
      image.onload = () => finish(image, true);
      image.onerror = () => startFallback(image);
      image.loadTimer = window.setTimeout(() => startFallback(image), 12000);
      image.src = image.dataset.src;
      image.removeAttribute('data-src');
    }
  };
  loadNext();
}

function originalUrl(id, resourceKey) {
  const url = new URL('https://drive.google.com/uc');
  url.searchParams.set('export', 'download'); url.searchParams.set('id', id);
  if (resourceKey) url.searchParams.set('resourcekey', resourceKey);
  return url.toString();
}

function arrangeMosaic(photos) {
  const grid = document.querySelector('.grid');
  if (!grid) return [];
  const cards = [...grid.querySelectorAll('.tile')];
  const columnsCount = window.matchMedia('(max-width: 600px)').matches ? 2
    : window.matchMedia('(max-width: 900px)').matches ? 3 : 4;
  const styles = getComputedStyle(grid);
  const gap = parseFloat(styles.columnGap) || 12;
  const columnWidth = (grid.clientWidth - gap * (columnsCount - 1)) / columnsCount;
  const columns = Array.from({ length: columnsCount }, () => {
    const element = document.createElement('div');
    element.className = 'mosaic-column';
    return { element, cards: [], height: 0 };
  });
  cards.forEach((card, index) => {
    const photo = photos[index];
    const width = photo?.width || 4;
    const height = photo?.height || 3;
    const ratio = width / height;
    const column = columns.reduce((shortest, candidate) =>
      candidate.height < shortest.height ? candidate : shortest, columns[0]);
    card.style.aspectRatio = `${width} / ${height}`;
    column.element.append(card);
    column.cards.push(card);
    column.height += columnWidth / ratio + gap;
  });
  grid.replaceChildren(...columns.map(column => column.element));
  const images = [];
  const rows = Math.max(0, ...columns.map(column => column.cards.length));
  for (let row = 0; row < rows; row += 1) {
    for (const column of columns) {
      const image = column.cards[row]?.querySelector('img[data-src]');
      if (image) images.push(image);
    }
  }
  return images;
}

function renderGallery(gallery, folder) {
  const photos = gallery.photos;
  const cover = gallery.cover;
  document.title = `${gallery.name} | Manu Romero`;
  const siteTitle = document.querySelector('#gallery-title');
  if (siteTitle) siteTitle.textContent = gallery.name;
  if (!photos.length && !cover) { app.innerHTML = '<p class="state">Esta carpeta todavía no contiene fotografías compatibles.</p>'; return; }
  const favoriteStorageKey = `gallery-favorites-${folder.id}`;
  let favorites = new Set();
  try { favorites = new Set(JSON.parse(localStorage.getItem(favoriteStorageKey) || '[]')); } catch {}
  const photoIds = new Set(photos.map((photo) => photo.id));
  favorites = new Set([...favorites].filter((id) => photoIds.has(id)));
  const coverMarkup = cover
    ? `<section class="hero hero-gallery hero-with-cover"><img class="cover-image" src="${escapeHtml(imageUrl(cover.id, 2400, cover.resourceKey || folder.resourceKey))}" alt="${escapeHtml(gallery.name)}"><div class="cover-scrim"></div><div class="hero-content"><p class="eyebrow">Galería</p><h1>${escapeHtml(gallery.name)}</h1><p class="count">${photos.length} fotografías <span aria-hidden="true">·</span> <span id="favorite-count">${favorites.size} favoritas</span></p></div></section>`
    : `<section class="hero hero-gallery hero-no-cover"><div class="hero-content"><p class="eyebrow">Galería</p><h1>${escapeHtml(gallery.name)}</h1><p class="count">${photos.length} fotografías <span aria-hidden="true">·</span> <span id="favorite-count">${favorites.size} favoritas</span></p></div></section>`;
  const photosMarkup = photos.length
    ? `<section class="grid">${photos.map((photo, index) => {
        const isFavorite = favorites.has(photo.id);
        const cdnThumb = photo.thumbnailLink.replace(/=s\\d+$/, '=w640');
        const thumb = cdnThumb || imageUrl(photo.id, 640, photo.resourceKey || folder.resourceKey);
        const fallback = new URL(originalUrl(photo.id, photo.resourceKey || folder.resourceKey));
        fallback.searchParams.set('export', 'view');
        return `<article class="tile"><button class="photo-open" data-index="${index}" aria-label="Abrir fotografía ${index + 1}"><img width="${photo.width}" height="${photo.height}" decoding="async" data-src="${escapeHtml(thumb)}" data-fallback="${escapeHtml(fallback.toString())}" alt="${escapeHtml(photo.name)}"></button><button class="favorite-toggle${isFavorite ? ' is-favorite' : ''}" type="button" data-favorite-index="${index}" aria-label="${isFavorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}: ${escapeHtml(photo.name)}" aria-pressed="${isFavorite}"><span aria-hidden="true">${isFavorite ? '♥' : '♡'}</span></button></article>`;
      }).join('')}</section>`
    : '<p class="empty-photos">La portada está lista. Esta carpeta todavía no tiene más fotografías.</p>';
  app.innerHTML = `${coverMarkup}<div class="gallery-actions"><a class="folder-link" href="https://drive.google.com/drive/folders/${encodeURIComponent(folder.id)}${folder.resourceKey ? `?resourcekey=${encodeURIComponent(folder.resourceKey)}` : ''}" target="_blank" rel="noopener">Ver y descargar originales en Drive</a></div>${photosMarkup}<div class="viewer" id="viewer" hidden><div class="viewerbar"><span id="position"></span><button id="viewer-favorite" type="button"></button><button id="close">Cerrar</button></div><img id="large" alt=""><div class="controls"><button id="prev" aria-label="Anterior">←</button><a id="single" target="_blank" rel="noopener">Descargar original</a><button id="next" aria-label="Siguiente">→</button></div></div>`;
  const mosaicImages = arrangeMosaic(photos);
  let mosaicFrame = 0;
  window.addEventListener('resize', () => {
    window.cancelAnimationFrame(mosaicFrame);
    mosaicFrame = window.requestAnimationFrame(() => arrangeMosaic(photos));
  }, { passive: true });
  loadDeferredImages(mosaicImages);
  let current = 0;
  function updateFavorites() {
    document.querySelectorAll('.favorite-toggle').forEach((button) => {
      const index = Number(button.dataset.favoriteIndex);
      const isFavorite = favorites.has(photos[index].id);
      button.classList.toggle('is-favorite', isFavorite);
      button.setAttribute('aria-pressed', String(isFavorite));
      button.setAttribute('aria-label', `${isFavorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}: ${photos[index].name}`);
      button.innerHTML = `<span aria-hidden="true">${isFavorite ? '♥' : '♡'}</span>`;
    });
    const count = document.querySelector('#favorite-count');
    if (count) count.textContent = `${favorites.size} ${favorites.size === 1 ? 'favorita' : 'favoritas'}`;
    const viewerButton = document.querySelector('#viewer-favorite');
    if (viewerButton && photos.length) {
      const isFavorite = favorites.has(photos[current].id);
      viewerButton.setAttribute('aria-pressed', String(isFavorite));
      viewerButton.setAttribute('aria-label', isFavorite ? 'Quitar de favoritos' : 'Añadir a favoritos');
      viewerButton.textContent = isFavorite ? '♥' : '♡';
    }
  }
  function toggleFavorite(index) {
    const id = photos[index].id;
    if (favorites.has(id)) favorites.delete(id);
    else favorites.add(id);
    try { localStorage.setItem(favoriteStorageKey, JSON.stringify([...favorites])); } catch {}
    updateFavorites();
  }
  function open(index) {
    current = index;
    const photo = photos[index];
    document.querySelector('#large').src = imageUrl(photo.id, 2400, photo.resourceKey || folder.resourceKey);
    document.querySelector('#large').alt = photo.name;
    document.querySelector('#position').textContent = `${index + 1} / ${photos.length}`;
    document.querySelector('#single').href = originalUrl(photo.id, photo.resourceKey || folder.resourceKey);
    document.querySelector('#viewer').hidden = false;
    document.body.classList.add('viewer-open');
    updateFavorites();
  }
  document.querySelectorAll('.photo-open').forEach((button) => button.addEventListener('click', () => open(Number(button.dataset.index))));
  document.querySelectorAll('.favorite-toggle').forEach((button) => button.addEventListener('click', () => toggleFavorite(Number(button.dataset.favoriteIndex))));
  document.querySelector('#viewer-favorite').onclick = () => toggleFavorite(current);
  document.querySelector('#close').onclick = () => { document.querySelector('#viewer').hidden = true; document.body.classList.remove('viewer-open'); document.querySelector('#large').src = ''; };
  document.querySelector('#prev').onclick = () => open((current + photos.length - 1) % photos.length);
  document.querySelector('#next').onclick = () => open((current + 1) % photos.length);
  document.addEventListener('keydown', (event) => {
    if (document.querySelector('#viewer').hidden) return;
    if (event.key === 'Escape') document.querySelector('#close').click();
    if (event.key === 'ArrowLeft') document.querySelector('#prev').click();
    if (event.key === 'ArrowRight') document.querySelector('#next').click();
  });
  updateFavorites();
}

const folder = parseDriveFolder(params.get('folder') || '');
if (!folder) showStart();
else loadGallery({ ...folder, resourceKey: params.get('rk') || folder.resourceKey }).then((gallery) => renderGallery(gallery, { ...folder, resourceKey: params.get('rk') || folder.resourceKey })).catch((error) => showStart(error.message));
