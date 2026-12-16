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

const PROJECTS_KEY = 'manu-gallery-active-projects';
const DEFAULT_COVER_SETTINGS = { focusX: 50, focusY: 43, mobileFocusX: 50, mobileFocusY: 43, textPosition: 'bottom-left', titleScale: 100, infoScale: 100, titleSpacing: 0, titleColor: '#ffffff', infoColor: '#ffffff', overlay: 48, font: 'playfair' };
const TEXT_FONTS = new Set(['playfair','cormorant','sans']);
const TEXT_POSITIONS = new Set(['top-left','top-center','top-right','center-left','center-center','center-right','bottom-left','bottom-center','bottom-right']);
function coverSettings(value = {}) {
  const numeric = (input, fallback, min, max) => {
    if (input === null || input === undefined || input === '') return fallback;
    const number = Number(input);
    return Number.isFinite(number) ? Math.min(max, Math.max(min, Math.round(number))) : fallback;
  };
  return {
    focusX: numeric(value.focusX, 50, 0, 100),
    focusY: numeric(value.focusY, 43, 0, 100),
    mobileFocusX: numeric(value.mobileFocusX, numeric(value.focusX, 50, 0, 100), 0, 100),
    mobileFocusY: numeric(value.mobileFocusY, numeric(value.focusY, 43, 0, 100), 0, 100),
    textPosition: TEXT_POSITIONS.has(value.textPosition) ? value.textPosition : 'bottom-left',
    titleScale: numeric(value.titleScale ?? value.textScale, 100, 20, 140),
    infoScale: numeric(value.infoScale, 100, 20, 140),
    titleSpacing: numeric(value.titleSpacing, 0, -2, 8),
    titleColor: /^#[0-9a-f]{6}$/i.test(value.titleColor || '') ? value.titleColor : '#ffffff',
    infoColor: /^#[0-9a-f]{6}$/i.test(value.infoColor || '') ? value.infoColor : '#ffffff',
    overlay: numeric(value.overlay, 48, 0, 80),
    font: TEXT_FONTS.has(value.font) ? value.font : 'playfair'
  };
}
function settingsFromUrl(query) {
  return coverSettings({ focusX: query.get('cx'), focusY: query.get('cy'), mobileFocusX: query.get('mx'), mobileFocusY: query.get('my'), textPosition: query.get('tp'), titleScale: query.get('tt') ?? query.get('ts'), infoScale: query.get('ti'), titleSpacing: query.get('tl'), titleColor: query.get('tc'), infoColor: query.get('ic'), overlay: query.get('ov'), font: query.get('tf') });
}

function activeProjects() {
  try {
    const projects = JSON.parse(localStorage.getItem(PROJECTS_KEY) || '[]');
    return Array.isArray(projects) ? projects.filter(project => project?.id && project?.name) : [];
  } catch {
    return [];
  }
}

function projectLink(project) {
  const link = new URL(location.pathname, location.origin);
  link.searchParams.set('folder', project.id);
  if (project.resourceKey) link.searchParams.set('rk', project.resourceKey);
  const settings = coverSettings(project.coverSettings);
  link.searchParams.set('cx', String(settings.focusX));
  link.searchParams.set('cy', String(settings.focusY));
  link.searchParams.set('mx', String(settings.mobileFocusX));
  link.searchParams.set('my', String(settings.mobileFocusY));
  if (project.coverId) link.searchParams.set('cover', project.coverId);
  link.searchParams.set('tp', settings.textPosition);
  link.searchParams.set('tt', String(settings.titleScale));
  link.searchParams.set('ti', String(settings.infoScale));
  link.searchParams.set('tl', String(settings.titleSpacing));
  link.searchParams.set('tc', settings.titleColor);
  link.searchParams.set('ic', settings.infoColor);
  link.searchParams.set('ov', String(settings.overlay));
  link.searchParams.set('tf', settings.font);
  link.searchParams.set('ts', String(settings.titleScale));
  return link.toString();
}

function saveProject(project) {
  const projects = activeProjects().filter(item => item.id !== project.id);
  projects.unshift(project);
  localStorage.setItem(PROJECTS_KEY, JSON.stringify(projects));
}

function renderActiveProjects() {
  const list = document.querySelector('#project-grid');
  if (!list) return;
  const projects = activeProjects();
  list.innerHTML = projects.length ? projects.map(project => {
    const cover = project.coverId ? imageUrl(project.coverId, 1000, project.coverResourceKey || project.resourceKey) : '';
    const settings = coverSettings(project.coverSettings);
    const candidates = Array.isArray(project.coverOptions) && project.coverOptions.length ? project.coverOptions : (project.coverId ? [{ id: project.coverId, name: 'Portada', resourceKey: project.coverResourceKey || project.resourceKey }] : []);
    const coverChoiceOptions = candidates.map(option => `<option value="${escapeHtml(option.id)}" ${option.id === project.coverId ? 'selected' : ''}>${escapeHtml(option.name)}</option>`).join('');
    const coverPreviewSrc = cover ? imageUrl(project.coverId, 1200, project.coverResourceKey || project.resourceKey) : '';
    return `<article class="project-card">
      <a class="project-preview" href="${escapeHtml(projectLink(project))}" target="_blank" rel="noopener">
        ${cover ? `<img src="${escapeHtml(cover)}" alt="" loading="lazy" decoding="async" style="object-position:${settings.focusX}% ${settings.focusY}%">` : '<span class="project-no-cover">Manu Romero</span>'}
        <span class="project-preview-label">Abrir galería <span aria-hidden="true">↗</span></span>
      </a>
      <div class="project-details"><h3>${escapeHtml(project.name)}</h3><div class="project-buttons">
        <button type="button" class="project-adjust" data-adjust-project="${escapeHtml(project.id)}" aria-expanded="false">Ajustar portada</button>
        <button type="button" class="project-copy" data-copy-project="${escapeHtml(project.id)}">Copiar enlace</button>
        <button type="button" class="project-remove" data-remove-project="${escapeHtml(project.id)}" aria-label="Quitar ${escapeHtml(project.name)} de proyectos activos" title="Quitar de proyectos activos">×</button>
      </div></div>
      <section class="cover-editor" data-editor-for="${escapeHtml(project.id)}" hidden>
        <h4>Ajustar diseño de portada</h4>

        <label class="cover-select cover-choice"><span>Fotografía de portada</span><select data-cover-choice>${coverChoiceOptions}</select></label>
        <div class="cover-editor-previews">
          <div class="cover-preview-option"><span>Ordenador · panorámica</span><div class="cover-editor-preview cover-preview-desktop" data-device="desktop" data-text-x="${settings.textPosition.split('-')[1]}" data-text-y="${settings.textPosition.split('-')[0]}" data-font="${settings.font}" style="--cover-focus-x:${settings.focusX}%;--cover-focus-y:${settings.focusY}%;--cover-title-scale:${settings.titleScale / 100};--cover-info-scale:${settings.infoScale / 100};--cover-title-spacing:${settings.titleSpacing}px;--cover-title-color:${settings.titleColor};--cover-info-color:${settings.infoColor};--cover-overlay:${settings.overlay / 100}">
            ${coverPreviewSrc ? `<img data-cover-preview src="${escapeHtml(coverPreviewSrc)}" alt="" loading="lazy" decoding="async">` : ''}<div class="cover-editor-scrim"></div><div class="editor-preview-text"><strong>${escapeHtml(project.name)}</strong><small>106 fotografías · 0 favoritas</small></div>
          </div></div>
          <div class="cover-preview-option"><span>Móvil · vertical</span><div class="cover-editor-preview cover-preview-mobile" data-device="mobile" data-text-x="${settings.textPosition.split('-')[1]}" data-text-y="${settings.textPosition.split('-')[0]}" data-font="${settings.font}" style="--cover-focus-x:${settings.mobileFocusX}%;--cover-focus-y:${settings.mobileFocusY}%;--cover-title-scale:${settings.titleScale / 100};--cover-info-scale:${settings.infoScale / 100};--cover-title-spacing:${settings.titleSpacing}px;--cover-title-color:${settings.titleColor};--cover-info-color:${settings.infoColor};--cover-overlay:${settings.overlay / 100}">
            ${coverPreviewSrc ? `<img data-cover-preview src="${escapeHtml(coverPreviewSrc)}" alt="" loading="lazy" decoding="async">` : ''}<div class="cover-editor-scrim"></div><div class="editor-preview-text"><strong>${escapeHtml(project.name)}</strong><small>106 fotografías · 0 favoritas</small></div>
          </div></div>
        </div>
        <fieldset class="editor-group"><legend>Encuadre · ordenador</legend>
          <label class="cover-range"><span>Horizontal <output data-output="focusX">${settings.focusX}%</output></span><input type="range" min="0" max="100" value="${settings.focusX}" data-setting="focusX"></label>
          <label class="cover-range"><span>Vertical <output data-output="focusY">${settings.focusY}%</output></span><input type="range" min="0" max="100" value="${settings.focusY}" data-setting="focusY"></label>
        </fieldset>
        <fieldset class="editor-group"><legend>Encuadre · móvil</legend>
          <label class="cover-range"><span>Horizontal <output data-output="mobileFocusX">${settings.mobileFocusX}%</output></span><input type="range" min="0" max="100" value="${settings.mobileFocusX}" data-setting="mobileFocusX"></label>
          <label class="cover-range"><span>Vertical <output data-output="mobileFocusY">${settings.mobileFocusY}%</output></span><input type="range" min="0" max="100" value="${settings.mobileFocusY}" data-setting="mobileFocusY"></label>
        </fieldset>
        <fieldset class="editor-group"><legend>Tipografía y disposición</legend>
          <label class="cover-select"><span>Estilo</span><select data-setting="font"><option value="playfair" ${settings.font==='playfair'?'selected':''}>Editorial</option><option value="cormorant" ${settings.font==='cormorant'?'selected':''}>Clásica</option><option value="sans" ${settings.font==='sans'?'selected':''}>Minimalista</option></select></label>
          <label class="cover-select"><span>Posición del texto</span><select data-setting="textPosition">
            ${[['top-left','Arriba · izquierda'],['top-center','Arriba · centro'],['top-right','Arriba · derecha'],['center-left','Centro · izquierda'],['center-center','Centro'],['center-right','Centro · derecha'],['bottom-left','Abajo · izquierda'],['bottom-center','Abajo · centro'],['bottom-right','Abajo · derecha']].map(([value,label])=>`<option value="${value}" ${settings.textPosition===value?'selected':''}>${label}</option>`).join('')}
          </select></label>
          <label class="cover-range"><span>Tamaño del título <output data-output="titleScale">${settings.titleScale}%</output></span><input type="range" min="20" max="140" step="2" value="${settings.titleScale}" data-setting="titleScale"></label>
          <label class="cover-range"><span>Tamaño de los detalles <output data-output="infoScale">${settings.infoScale}%</output></span><input type="range" min="20" max="140" step="2" value="${settings.infoScale}" data-setting="infoScale"></label>
          <label class="cover-range"><span>Espaciado del título <output data-output="titleSpacing">${settings.titleSpacing}px</output></span><input type="range" min="-2" max="8" step="1" value="${settings.titleSpacing}" data-setting="titleSpacing"></label>
        </fieldset>
        <fieldset class="editor-group"><legend>Color y ambiente</legend>
          <label class="cover-color"><span>Color del título</span><input type="color" value="${settings.titleColor}" data-setting="titleColor"></label>
          <label class="cover-color"><span>Color de los detalles</span><input type="color" value="${settings.infoColor}" data-setting="infoColor"></label>
          <label class="cover-range"><span>Oscurecimiento de la foto <output data-output="overlay">${settings.overlay}%</output></span><input type="range" min="0" max="80" step="2" value="${settings.overlay}" data-setting="overlay"></label>
        </fieldset>
        <div class="cover-editor-actions"><button type="button" class="editor-save" data-save-settings="${escapeHtml(project.id)}">Guardar ajustes</button><button type="button" class="editor-copy" data-copy-settings="${escapeHtml(project.id)}">Copiar enlace actualizado</button></div>
        <p class="editor-status" role="status" aria-live="polite"></p>
      </section>
    </article>`;
  }).join('') : '<p class="projects-empty">Aquí aparecerán las galerías que generes en este navegador.</p>';

  list.querySelectorAll('[data-adjust-project]').forEach(button => button.addEventListener('click', async () => {
    const project = projects.find(item => item.id === button.dataset.adjustProject);
    const panel = [...list.querySelectorAll('.cover-editor')].find(item => item.dataset.editorFor === button.dataset.adjustProject);
    if (!project || !panel) return;
    if (!Array.isArray(project.coverOptions) || !project.coverOptions.length) {
      button.disabled = true;
      button.textContent = 'Cargando fotos…';
      try {
        const root = { id: project.id, resourceKey: project.resourceKey || '' };
        const rootEntries = await listFolderContents(root);
        const files = rootEntries.filter(file => file.mimeType?.startsWith('image/')).map(file => photoFromDriveFile(file, root));
        const childFolders = rootEntries.filter(file => file.mimeType === 'application/vnd.google-apps.folder')
          .sort((a,b) => a.name.localeCompare(b.name, 'es', { numeric:true, sensitivity:'base' }));
        for (const child of childFolders) {
          const childFolder = { id: child.id, resourceKey: child.resourceKey || '' };
          const contents = await listFolderContents(childFolder);
          files.push(...contents.filter(file => file.mimeType?.startsWith('image/')).map(file => photoFromDriveFile(file, childFolder)));
        }
        project.coverOptions = files.map(photo => ({ id: photo.id, name: photo.name, resourceKey: photo.resourceKey || '', width: photo.width, height: photo.height }));
        saveProject(project);
        renderActiveProjects();
        const refreshedButton = list.querySelector(`[data-adjust-project="${project.id}"]`);
        const refreshedPanel = [...list.querySelectorAll('.cover-editor')].find(item => item.dataset.editorFor === project.id);
        if (refreshedButton && refreshedPanel) {
          refreshedPanel.hidden = false;
          refreshedButton.setAttribute('aria-expanded', 'true');
        }
      } catch (problem) {
        button.disabled = false;
        button.textContent = 'Ajustar portada';
        const status = document.querySelector('#form-error');
        if (status) status.textContent = problem.message || 'No se pudieron cargar las fotos de esta carpeta.';
      }
      return;
    }
    panel.hidden = !panel.hidden;
    button.setAttribute('aria-expanded', String(!panel.hidden));
  }));
  list.querySelectorAll('.cover-editor').forEach(panel => {
    const project = projects.find(item => item.id === panel.dataset.editorFor);
    if (!project) return;
    const candidates = Array.isArray(project.coverOptions) ? project.coverOptions : [];
    const previews = [...panel.querySelectorAll('.cover-editor-preview')];
    const syncPreview = () => {
      const current = coverSettings(Object.fromEntries([...panel.querySelectorAll('[data-setting]')].map(control => [control.dataset.setting, control.value])));
      previews.forEach(item => {
        const focusX = item.dataset.device === 'mobile' ? current.mobileFocusX : current.focusX;
        const focusY = item.dataset.device === 'mobile' ? current.mobileFocusY : current.focusY;
        item.style.setProperty('--cover-focus-x', `${focusX}%`);
        item.style.setProperty('--cover-focus-y', `${focusY}%`);
        item.style.setProperty('--cover-title-scale', String(current.titleScale / 100));
        item.style.setProperty('--cover-info-scale', String(current.infoScale / 100));
        item.style.setProperty('--cover-title-spacing', `${current.titleSpacing}px`);
        item.style.setProperty('--cover-title-color', current.titleColor);
        item.style.setProperty('--cover-info-color', current.infoColor);
        item.style.setProperty('--cover-overlay', String(current.overlay / 100));
        item.dataset.font = current.font;
        item.dataset.textX = current.textPosition.split('-')[1];
        item.dataset.textY = current.textPosition.split('-')[0];
        item.querySelector('img')?.style.setProperty('object-position', `${focusX}% ${focusY}%`);
      });
      for (const key of ['focusX','focusY','mobileFocusX','mobileFocusY','titleScale','infoScale','titleSpacing','overlay']) panel.querySelector(`[data-output="${key}"]`).textContent = `${current[key]}%`;
      return current;
    };
    const coverChoice = panel.querySelector('[data-cover-choice]');
    coverChoice?.addEventListener('change', () => {
      const chosen = candidates.find(option => option.id === coverChoice.value);
      if (!chosen) return;
      project.coverId = chosen.id;
      project.coverResourceKey = chosen.resourceKey || project.resourceKey || '';
      const source = imageUrl(chosen.id, 1200, project.coverResourceKey);
      previews.forEach(item => {
        let image = item.querySelector('img[data-cover-preview]');
        if (!image) {
          image = document.createElement('img');
          image.dataset.coverPreview = '';
          image.alt = '';
          image.loading = 'lazy';
          image.decoding = 'async';
          item.prepend(image);
        }
        image.src = source;
      });
      const card = panel.closest('.project-card');
      const cardImage = card.querySelector('.project-preview img');
      if (cardImage) cardImage.src = imageUrl(chosen.id, 1000, project.coverResourceKey);
      card.querySelector('.project-preview').href = projectLink(project);
      panel.querySelector('.editor-status').textContent = 'Nueva imagen previsualizada. Guarda los ajustes para conservarla.';
    });
    panel.querySelectorAll('[data-setting]').forEach(control => {
      control.addEventListener('input', syncPreview);
      control.addEventListener('change', syncPreview);
    });
    panel.querySelector('[data-save-settings]').addEventListener('click', () => {
      project.coverSettings = syncPreview();
      saveProject(project);
      const card = panel.closest('.project-card');
      card.querySelector('.project-preview').href = projectLink(project);
      card.querySelector('.project-preview img')?.style.setProperty('object-position', `${project.coverSettings.focusX}% ${project.coverSettings.focusY}%`);
      panel.querySelector('.editor-status').textContent = 'Ajustes guardados. Copia el enlace actualizado para que se apliquen a tus clientes.';
    });
    panel.querySelector('[data-copy-settings]').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(projectLink(project)); panel.querySelector('.editor-status').textContent = 'Enlace actualizado copiado.'; }
      catch { panel.querySelector('.editor-status').textContent = 'No se pudo copiar. Usa «Copiar enlace» en la tarjeta después de guardar.'; }
    });
  });
  list.querySelectorAll('[data-copy-project]').forEach(button => button.addEventListener('click', async () => {
    const project = activeProjects().find(item => item.id === button.dataset.copyProject);
    if (!project) return;
    try {
      await navigator.clipboard.writeText(projectLink(project));
      button.textContent = 'Enlace copiado';
      window.setTimeout(() => { if (button.isConnected) button.textContent = 'Copiar enlace'; }, 1800);
    } catch {
      const status = document.querySelector('#form-error');
      if (status) status.textContent = 'No se pudo copiar automáticamente. Abre la galería y copia el enlace de la barra del navegador.';
    }
  }));
  list.querySelectorAll('[data-remove-project]').forEach(button => button.addEventListener('click', () => {
    localStorage.setItem(PROJECTS_KEY, JSON.stringify(activeProjects().filter(item => item.id !== button.dataset.removeProject)));
    renderActiveProjects();
  }));
}

function showStart(error = '') {
  document.body.classList.remove('gallery-page', 'gallery-scrolled', 'viewer-open');
  document.title = 'Gestionar galerías | Manu Romero';
  const siteTitle = document.querySelector('#gallery-title');
  if (siteTitle) siteTitle.textContent = 'Panel de galerías';
  app.innerHTML = `<div class="manager">
    <section class="manager-intro"><p class="eyebrow">Manu Romero</p><h1>Generar galería</h1><p class="count">Añade una carpeta de Google Drive y prepara un enlace para compartir con tu cliente.</p></section>
    <form class="start manager-form" id="open-form">
      <label for="drive-link">Enlace de la carpeta de Drive</label>
      <div class="manager-form-row"><input id="drive-link" type="text" required placeholder="Pega aquí el enlace de Drive"><button type="submit">Generar galería</button></div>
      <p class="form-error" id="form-error" role="status">${escapeHtml(error)}</p>
    </form>
    <section class="active-projects"><div class="projects-heading"><div><p class="eyebrow">Tu espacio</p><h2>Proyectos en activo</h2></div><span class="local-note">Guardados en este navegador</span></div><div class="project-grid" id="project-grid"></div></section>
  </div>`;
  renderActiveProjects();
  document.querySelector('#open-form').addEventListener('submit', async event => {
    event.preventDefault();
    const input = document.querySelector('#drive-link');
    const status = document.querySelector('#form-error');
    const button = event.currentTarget.querySelector('button[type="submit"]');
    const folder = parseDriveFolder(input.value);
    if (!folder) { status.textContent = 'Pega un enlace válido a una carpeta de Drive.'; return; }
    button.disabled = true;
    button.textContent = 'Preparando…';
    status.textContent = '';
    try {
      const gallery = await loadGallery(folder);
      const cover = gallery.cover || gallery.photos[0] || null;
      const project = {
        id: folder.id,
        resourceKey: folder.resourceKey || '',
        name: gallery.name,
        coverId: cover?.id || '',
        coverResourceKey: cover?.resourceKey || folder.resourceKey || '',
        coverOptions: [...(gallery.cover ? [gallery.cover] : []), ...gallery.photos].map(photo => ({ id: photo.id, name: photo.name, resourceKey: photo.resourceKey || '', width: photo.width, height: photo.height })),
        coverSettings: { ...DEFAULT_COVER_SETTINGS }
      };
      saveProject(project);
      renderActiveProjects();
      input.value = '';
      status.textContent = 'Galería añadida a Proyectos en activo. Ya puedes abrirla o copiar su enlace.';
    } catch (problem) {
      status.textContent = problem.message || 'No se pudo preparar la galería. Comprueba el enlace y los permisos de Drive.';
    } finally {
      button.disabled = false;
      button.textContent = 'Generar galería';
    }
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

async function listFolderContents(folder) {
  const files = [];
  let pageToken = '';
  do {
    const query = new URLSearchParams({
      q: `'${folder.id}' in parents and trashed=false`,
      fields: 'nextPageToken,files(id,name,mimeType,resourceKey,thumbnailLink,imageMediaMetadata(width,height))',
      pageSize: '1000', supportsAllDrives: 'true', includeItemsFromAllDrives: 'true',
    });
    if (pageToken) query.set('pageToken', pageToken);
    const page = await driveJson(`https://www.googleapis.com/drive/v3/files?${query}`, folder);
    files.push(...(page.files || []));
    pageToken = page.nextPageToken || '';
  } while (pageToken);
  return files;
}

function photoFromDriveFile(file, folder) {
  const resourceKeys = [];
  if (folder.resourceKey) resourceKeys.push(`${folder.id}/${folder.resourceKey}`);
  if (file.resourceKey) resourceKeys.push(`${file.id}/${file.resourceKey}`);
  return { id: file.id, name: file.name, resourceKey: file.resourceKey || folder.resourceKey || '', resourceKeys, thumbnailLink: file.thumbnailLink || '', width: file.imageMediaMetadata?.width || 4, height: file.imageMediaMetadata?.height || 3 };
}

async function loadGallery(folder) {
  if (!apiKey || apiKey === 'PEGA_AQUI_TU_CLAVE_DE_API') throw new Error('Falta configurar la clave pública restringida de Google Drive en site/config.js.');
  const metadataUrl = new URL(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(folder.id)}`);
  metadataUrl.search = new URLSearchParams({ fields: 'id,name,mimeType', supportsAllDrives: 'true' }).toString();
  const metadata = await driveJson(metadataUrl, folder);
  if (metadata.mimeType !== 'application/vnd.google-apps.folder') throw new Error('El enlace no corresponde a una carpeta de Drive.');

  const entries = await listFolderContents(folder);
  const rootPhotos = entries.filter(file => file.mimeType?.startsWith('image/')).map(file => photoFromDriveFile(file, folder));
  rootPhotos.sort((a, b) => a.name.localeCompare(b.name, 'es', { numeric: true, sensitivity: 'base' }));
  let cover = rootPhotos.find(photo => /^cover(?:\.[^.]+)?$/i.test(photo.name)) || null;
  const loosePhotos = rootPhotos.filter(photo => photo.id !== cover?.id);
  const childFolders = entries.filter(file => file.mimeType === 'application/vnd.google-apps.folder')
    .sort((a, b) => a.name.localeCompare(b.name, 'es', { numeric: true, sensitivity: 'base' }));
  const sections = [];
  if (loosePhotos.length) sections.push({ name: '', photos: loosePhotos });

  for (const child of childFolders) {
    const childFolder = { id: child.id, resourceKey: child.resourceKey || '' };
    const contents = await listFolderContents(childFolder);
    const sectionPhotos = contents.filter(file => file.mimeType?.startsWith('image/'))
      .map(file => photoFromDriveFile(file, childFolder))
      .sort((a, b) => a.name.localeCompare(b.name, 'es', { numeric: true, sensitivity: 'base' }));
    const displayName = child.name.replace(/^\d+_/, '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
    if (sectionPhotos.length) sections.push({ name: displayName || child.name, photos: sectionPhotos });
  }

  if (!cover) cover = loosePhotos[0] || sections.flatMap(section => section.photos)[0] || null;
  const defaultCover = cover;
  const requestedCover = params.get('cover');
  if (requestedCover) {
    const candidate = [cover, ...sections.flatMap(section => section.photos)].find(photo => photo?.id === requestedCover);
    if (candidate) {
      if (defaultCover && defaultCover.id !== candidate.id && /^cover(?:\.[^.]+)?$/i.test(defaultCover.name) &&
          !sections.some(section => section.photos.some(photo => photo.id === defaultCover.id))) {
        let looseSection = sections.find(section => !section.name);
        if (!looseSection) { looseSection = { name: '', photos: [] }; sections.unshift(looseSection); }
        looseSection.photos.push(defaultCover);
        looseSection.photos.sort((a, b) => a.name.localeCompare(b.name, 'es', { numeric: true, sensitivity: 'base' }));
      }
      cover = candidate;
    }
  }
  if (cover) for (const section of sections) section.photos = section.photos.filter(photo => photo.id !== cover.id);
  return { name: metadata.name || 'Galería', sections, photos: sections.flatMap(section => section.photos), cover };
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

const crc32Table = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let value = n;
    for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    table[n] = value >>> 0;
  }
  return table;
})();
function crc32(bytes) {
  let crc = 0xffffffff;
  for (let index = 0; index < bytes.length; index += 1) crc = crc32Table[(crc ^ bytes[index]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
function zipHeader(length, filenameLength, crc, size, offset = 0, central = false) {
  const bytes = new Uint8Array(central ? 46 + filenameLength : 30 + filenameLength);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, central ? 0x02014b50 : 0x04034b50, true);
  if (central) {
    view.setUint16(4, 20, true); view.setUint16(6, 20, true);
    view.setUint16(8, 0x0800, true); view.setUint16(10, 0, true);
    view.setUint32(16, crc, true); view.setUint32(20, size, true); view.setUint32(24, size, true);
    view.setUint16(28, filenameLength, true); view.setUint32(42, offset, true);
  } else {
    view.setUint16(4, 20, true); view.setUint16(6, 0x0800, true); view.setUint16(8, 0, true);
    view.setUint32(14, crc, true); view.setUint32(18, size, true); view.setUint32(22, size, true);
    view.setUint16(26, filenameLength, true);
  }
  return bytes;
}
function uniqueZipName(name, used) {
  const safe = String(name || 'fotografia').replace(/[\\/<>:"|?*\\u0000-\\u001f]/g, '_').trim() || 'fotografia';
  const dot = safe.lastIndexOf('.');
  const base = dot > 0 ? safe.slice(0, dot) : safe;
  const extension = dot > 0 ? safe.slice(dot) : '';
  let candidate = safe;
  let number = 2;
  while (used.has(candidate.toLocaleLowerCase())) candidate = `${base} (${number++})${extension}`;
  used.add(candidate.toLocaleLowerCase());
  return candidate;
}
async function downloadSelectedZip(photos, folder, onProgress) {
  const encoder = new TextEncoder();
  const entries = [];
  const usedNames = new Set();
  let localOffset = 0;
  for (let index = 0; index < photos.length; index += 1) {
    const photo = photos[index];
    onProgress(index + 1, photos.length, photo.name);
    const url = new URL(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(photo.id)}`);
    url.searchParams.set('alt', 'media');
    url.searchParams.set('supportsAllDrives', 'true');
    const headers = { 'X-Goog-Api-Key': apiKey };
    const resourceKeys = Array.isArray(photo.resourceKeys) ? [...photo.resourceKeys] : [];
    if (!resourceKeys.length && folder.resourceKey) resourceKeys.push(`${folder.id}/${folder.resourceKey}`);
    if (resourceKeys.length) headers['X-Goog-Drive-Resource-Keys'] = [...new Set(resourceKeys)].join(',');
    const response = await fetch(url, { headers });
    if (!response.ok) {
      const problem = await response.json().catch(() => ({}));
      throw new Error(`No se pudo descargar «${photo.name}»: ${problem.error?.message || `Google Drive respondió ${response.status}`}.`);
    }
    const blob = await response.blob();
    if (blob.size > 0xffffffff || localOffset + blob.size > 0xffffffff) throw new Error('La selección supera el tamaño máximo compatible para un ZIP en este navegador.');
    const nameBytes = encoder.encode(uniqueZipName(photo.name, usedNames));
    const checksum = crc32(new Uint8Array(await blob.arrayBuffer()));
    const localHeader = zipHeader(0, nameBytes.length, checksum, blob.size);
    localHeader.set(nameBytes, 30);
    entries.push({ blob, nameBytes, checksum, size: blob.size, offset: localOffset, localHeader });
    localOffset += localHeader.length + blob.size;
  }
  const centralParts = entries.map(entry => {
    const header = zipHeader(0, entry.nameBytes.length, entry.checksum, entry.size, entry.offset, true);
    header.set(entry.nameBytes, 46);
    return header;
  });
  const centralSize = centralParts.reduce((total, part) => total + part.length, 0);
  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  endView.setUint32(0, 0x06054b50, true);
  endView.setUint16(8, entries.length, true); endView.setUint16(10, entries.length, true);
  endView.setUint32(12, centralSize, true); endView.setUint32(16, localOffset, true);
  const parts = [];
  for (const entry of entries) parts.push(entry.localHeader, entry.blob);
  parts.push(...centralParts, end);
  const zip = new Blob(parts, { type: 'application/zip' });
  const objectUrl = URL.createObjectURL(zip);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = 'fotos-seleccionadas.zip';
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
}
function originalUrl(id, resourceKey) {
  const url = new URL('https://drive.google.com/uc');
  url.searchParams.set('export', 'download'); url.searchParams.set('id', id);
  if (resourceKey) url.searchParams.set('resourcekey', resourceKey);
  return url.toString();
}

function arrangeMosaic(photos, grid = document.querySelector('.grid')) {
  if (!grid) return [];
  const cards = [...grid.querySelectorAll('.tile')].sort((a, b) => Number(a.dataset.gridOrder) - Number(b.dataset.gridOrder));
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

function renderGallery(gallery, folder, preferences = DEFAULT_COVER_SETTINGS) {
  document.body.classList.add('gallery-page');
  const settings = coverSettings(preferences);
  const sections = gallery.sections?.length ? gallery.sections : [{ name: 'Fotografías', photos: gallery.photos }];
  const photos = sections.flatMap(section => section.photos);
  photos.forEach((photo, index) => { photo.galleryIndex = index; });
  const cover = gallery.cover;
  document.title = `${gallery.name} | Manu Romero`;
  const siteTitle = document.querySelector('#gallery-title');
  if (siteTitle) siteTitle.textContent = gallery.name;
  if (!photos.length && !cover) { app.innerHTML = '<p class="state">Esta carpeta todavía no contiene fotografías compatibles.</p>'; return; }
  const favoriteStorageKey = `gallery-favorites-${folder.id}`;
  let favorites = new Set();
  const selectedPhotos = new Set();
  let selectionMode = false;
  try { favorites = new Set(JSON.parse(localStorage.getItem(favoriteStorageKey) || '[]')); } catch {}
  const photoIds = new Set(photos.map((photo) => photo.id));
  favorites = new Set([...favorites].filter((id) => photoIds.has(id)));
  const [textY, textX] = settings.textPosition.split('-');
  const coverStyle = `style="--cover-focus-x:${settings.focusX}%;--cover-focus-y:${settings.focusY}%;--cover-mobile-focus-x:${settings.mobileFocusX}%;--cover-mobile-focus-y:${settings.mobileFocusY}%;--cover-title-scale:${settings.titleScale / 100};--cover-info-scale:${settings.infoScale / 100};--cover-title-spacing:${settings.titleSpacing}px;--cover-title-color:${settings.titleColor};--cover-info-color:${settings.infoColor};--cover-overlay:${settings.overlay / 100}" data-font="${settings.font}" data-text-x="${textX}" data-text-y="${textY}"`;
  const coverMarkup = cover
    ? `<section class="hero hero-gallery hero-with-cover" ${coverStyle}><img class="cover-image" src="${escapeHtml(imageUrl(cover.id, 2400, cover.resourceKey || folder.resourceKey))}" alt="${escapeHtml(gallery.name)}"><div class="cover-scrim"></div><div class="hero-content"><h1>${escapeHtml(gallery.name)}</h1><p class="count">${photos.length} fotografías <span aria-hidden="true">·</span> <span id="favorite-count">${favorites.size} favoritas</span></p></div></section>`
    : `<section class="hero hero-gallery hero-no-cover" ${coverStyle}><div class="hero-content"><h1>${escapeHtml(gallery.name)}</h1><p class="count">${photos.length} fotografías <span aria-hidden="true">·</span> <span id="favorite-count">${favorites.size} favoritas</span></p></div></section>`;
  const photosMarkup = photos.length
    ? sections.map((section, sectionIndex) => `<section class="gallery-section" data-section-index="${sectionIndex}">${section.name ? `<h2>${escapeHtml(section.name)}</h2>` : ''}<div class="grid">${section.photos.map((photo, sectionPhotoIndex) => {
        const isFavorite = favorites.has(photo.id);
        const cdnThumb = photo.thumbnailLink.replace(/=s\\d+$/, '=w640');
        const thumb = cdnThumb || imageUrl(photo.id, 640, photo.resourceKey || folder.resourceKey);
        const fallback = new URL(originalUrl(photo.id, photo.resourceKey || folder.resourceKey));
        fallback.searchParams.set('export', 'view');
        const index = photo.galleryIndex;
        return `<article class="tile" data-grid-order="${sectionPhotoIndex}"><button class="photo-open" data-index="${index}" aria-label="Abrir fotografía ${index + 1}"><img width="${photo.width}" height="${photo.height}" decoding="async" data-src="${escapeHtml(thumb)}" data-fallback="${escapeHtml(fallback.toString())}" alt="${escapeHtml(photo.name)}"></button><button class="select-toggle" type="button" data-select-index="${index}" aria-label="Seleccionar fotografía ${index + 1}" aria-pressed="false"><span aria-hidden="true">✓</span></button><button class="favorite-toggle${isFavorite ? ' is-favorite' : ''}" type="button" data-favorite-index="${index}" aria-label="${isFavorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}: ${escapeHtml(photo.name)}" aria-pressed="${isFavorite}"><span aria-hidden="true">${isFavorite ? '♥' : '♡'}</span></button></article>`;
      }).join('')}</div></section>`).join('')
    : '<p class="empty-photos">La portada está lista. Esta carpeta todavía no tiene más fotografías.</p>';
  app.innerHTML = `${coverMarkup}${photosMarkup}<div class="viewer" id="viewer" hidden><div class="viewerbar"><span id="position"></span><button id="viewer-favorite" type="button"></button><button id="close">Cerrar</button></div><img id="large" alt=""><div class="controls"><button id="prev" aria-label="Anterior">←</button><a id="single" target="_blank" rel="noopener">Descargar original</a><button id="next" aria-label="Siguiente">→</button></div></div>`;
  const updateHeader = () => {
    const hero = document.querySelector('.hero-gallery');
    if (!hero) return;
    document.body.classList.toggle('gallery-scrolled', hero.getBoundingClientRect().bottom <= 120);
  };
  updateHeader();
  window.addEventListener('scroll', updateHeader, { passive: true });
  const selectionToggle = document.querySelector('#selection-toggle');
  const selectionToolbar = document.querySelector('#selection-toolbar');
  const selectionCount = document.querySelector('#selection-count');
  const selectionStatus = document.querySelector('#selection-status');
  const mosaicImages = sections.flatMap((section, index) => arrangeMosaic(section.photos, document.querySelectorAll('.gallery-section')[index]?.querySelector('.grid')));
  let mosaicFrame = 0;
  let lastMosaicWidth = window.innerWidth;
  window.addEventListener('resize', () => {
    const nextWidth = window.innerWidth;
    if (nextWidth === lastMosaicWidth) return;
    lastMosaicWidth = nextWidth;
    window.cancelAnimationFrame(mosaicFrame);
    mosaicFrame = window.requestAnimationFrame(() => sections.forEach((section, index) => arrangeMosaic(section.photos, document.querySelectorAll('.gallery-section')[index]?.querySelector('.grid'))));
  }, { passive: true });
  loadDeferredImages(mosaicImages);
  function updateSelectionUI() {
    document.body.classList.toggle('selection-mode', selectionMode);
    selectionToolbar.hidden = !selectionMode;
    selectionToggle.textContent = selectionMode ? 'Cancelar' : 'Seleccionar';
    selectionToggle.setAttribute('aria-pressed', String(selectionMode));
    selectionCount.textContent = selectedPhotos.size + (selectedPhotos.size === 1 ? ' foto seleccionada' : ' fotos seleccionadas');
    const allSelected = selectedPhotos.size === photos.length;
    document.querySelector('#select-all').textContent = allSelected ? 'Quitar selección' : 'Seleccionar todas';
    const allFavorite = selectedPhotos.size > 0 && [...selectedPhotos].every(index => favorites.has(photos[index].id));
    document.querySelector('#bulk-favorite').textContent = allFavorite ? 'Quitar de favoritas' : 'Añadir a favoritas';
    document.querySelectorAll('.select-toggle').forEach(button => {
      const index = Number(button.dataset.selectIndex);
      const isSelected = selectedPhotos.has(index);
      button.classList.toggle('is-selected', isSelected);
      button.setAttribute('aria-pressed', String(isSelected));
      const marker = button.querySelector('span');
      if (marker) marker.textContent = isSelected ? '✓' : '';
      button.setAttribute('aria-label', (isSelected ? 'Quitar selección de' : 'Seleccionar') + ' fotografía ' + (index + 1));
      button.closest('.tile')?.classList.toggle('is-selected', isSelected);
    });
  }
  function toggleSelection(index) {
    if (selectedPhotos.has(index)) selectedPhotos.delete(index);
    else selectedPhotos.add(index);
    selectionStatus.textContent = '';
    updateSelectionUI();
  }
  selectionToggle.addEventListener('click', () => {
    selectionMode = !selectionMode;
    if (!selectionMode) selectedPhotos.clear();
    selectionStatus.textContent = '';
    updateSelectionUI();
  });
  document.querySelector('#select-all').addEventListener('click', () => {
    if (selectedPhotos.size === photos.length) selectedPhotos.clear();
    else photos.forEach((_, index) => selectedPhotos.add(index));
    selectionStatus.textContent = '';
    updateSelectionUI();
  });
  document.querySelector('#invert-selection').addEventListener('click', () => {
    const next = new Set(photos.map((_, index) => index).filter(index => !selectedPhotos.has(index)));
    selectedPhotos.clear();
    next.forEach(index => selectedPhotos.add(index));
    selectionStatus.textContent = '';
    updateSelectionUI();
  });
  document.querySelector('#bulk-favorite').addEventListener('click', () => {
    if (!selectedPhotos.size) { selectionStatus.textContent = 'Selecciona alguna fotografía primero.'; return; }
    const remove = [...selectedPhotos].every(index => favorites.has(photos[index].id));
    selectedPhotos.forEach(index => remove ? favorites.delete(photos[index].id) : favorites.add(photos[index].id));
    try { localStorage.setItem(favoriteStorageKey, JSON.stringify([...favorites])); } catch {}
    selectionStatus.textContent = remove ? 'Fotos quitadas de favoritas.' : 'Fotos añadidas a favoritas.';
    updateFavorites();
    updateSelectionUI();
  });
  document.querySelector('#bulk-download').addEventListener('click', async event => {
    if (!selectedPhotos.size) { selectionStatus.textContent = 'Selecciona alguna fotografía primero.'; return; }
    const indices = [...selectedPhotos].sort((a, b) => a - b);
    const selected = indices.map(index => photos[index]);
    const button = event.currentTarget;
    button.disabled = true;
    try {
      await downloadSelectedZip(selected, folder, (position, total, name) => {
        selectionStatus.textContent = `Preparando ZIP · ${position} de ${total}: ${name}`;
      });
      selectionStatus.textContent = `ZIP descargado con ${selected.length} ${selected.length === 1 ? 'fotografía original' : 'fotografías originales'}.`;
    } catch (problem) {
      selectionStatus.textContent = problem.message || 'No se pudo preparar la descarga. Vuelve a intentarlo.';
    } finally {
      button.disabled = false;
    }
  });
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
  document.querySelectorAll('.photo-open').forEach(button => button.addEventListener('click', () => {
    const index = Number(button.dataset.index);
    if (selectionMode) toggleSelection(index); else open(index);
  }));
  document.querySelectorAll('.select-toggle').forEach(button => button.addEventListener('click', () => toggleSelection(Number(button.dataset.selectIndex))));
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
  updateSelectionUI();
}

const folder = parseDriveFolder(params.get('folder') || '');
if (!folder) showStart();
else loadGallery({ ...folder, resourceKey: params.get('rk') || folder.resourceKey }).then((gallery) => renderGallery(gallery, { ...folder, resourceKey: params.get('rk') || folder.resourceKey }, settingsFromUrl(params))).catch((error) => showStart(error.message));
