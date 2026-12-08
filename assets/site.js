document.documentElement.classList.add('js');

/* Tema claro/escuro: modo "auto" segue o sistema; a escolha manual fica salva neste navegador */
(function () {
  const root = document.documentElement;
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const modes = ['auto', 'light', 'dark'];
  const names = { auto: 'Automático', light: 'Claro', dark: 'Escuro' };
  const icons = {
    auto: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 3v18" /><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/></svg>',
    light: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    dark: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/></svg>'
  };
  const read = () => { try { return localStorage.getItem('tema'); } catch (e) { return null; } };
  const save = (mode) => { try { mode === 'auto' ? localStorage.removeItem('tema') : localStorage.setItem('tema', mode); } catch (e) {} };
  let mode = modes.includes(read()) ? read() : 'auto';

  function apply() {
    root.dataset.theme = mode === 'auto' ? (media.matches ? 'dark' : 'light') : mode;
    root.dataset.mode = mode;
    if (button) {
      const next = modes[(modes.indexOf(mode) + 1) % modes.length];
      button.innerHTML = icons[mode] + '<span>Tema: ' + names[mode] + '</span>';
      button.setAttribute('aria-label', 'Tema: ' + names[mode] + '. Ativar: ' + names[next]);
    }
  }

  const row = document.querySelector('.top-row');
  const button = row ? document.createElement('button') : null;
  if (button) {
    button.type = 'button';
    button.className = 'theme-toggle';
    button.addEventListener('click', () => {
      mode = modes[(modes.indexOf(mode) + 1) % modes.length];
      save(mode);
      apply();
    });
    row.append(button);
  }
  media.addEventListener('change', () => { if (mode === 'auto') apply(); });
  apply();
})();

const processBox = document.querySelector('[data-process]');

if (processBox) {
  const buttons = [...processBox.querySelectorAll('[data-view]')];
  const viewer = processBox.querySelector('[data-viewer]');
  const diagram = viewer.querySelector('.diagram-scroll');
  const image = diagram.querySelector('img');
  const scaleOutput = viewer.querySelector('[data-scale]');
  const dialog = processBox.querySelector('dialog');
  const dialogContent = dialog.querySelector('[data-dialog-content]');
  const fullButton = viewer.querySelector('[data-action="full"]');
  const zoomIn = viewer.querySelector('[data-action="in"]');
  const zoomOut = viewer.querySelector('[data-action="out"]');

  let scale = null;
  let fit = 1;
  let drag;
  let embeddedView;

  function updateZoom({ center = false } = {}) {
    if (!image.naturalWidth || !diagram.clientWidth) return;
    const previousWidth = image.getBoundingClientRect().width;
    const previousHeight = image.getBoundingClientRect().height;
    const centerX = (diagram.scrollLeft + diagram.clientWidth / 2) / previousWidth;
    const centerY = (diagram.scrollTop + diagram.clientHeight / 2) / previousHeight;
    fit = Math.min(1, diagram.clientWidth / image.naturalWidth);
    if (scale !== null) scale = Math.max(fit, scale);
    const effective = scale ?? fit;
    image.style.width = `${Math.floor(image.naturalWidth * effective)}px`;
    scaleOutput.value = `${Math.round(effective * 100)}%`;
    zoomOut.disabled = effective <= fit + 0.001;
    zoomIn.disabled = effective >= 1.5;

    if (center && scale !== null) {
      diagram.scrollLeft = centerX * image.getBoundingClientRect().width - diagram.clientWidth / 2;
      diagram.scrollTop = centerY * image.getBoundingClientRect().height - diagram.clientHeight / 2;
    }
    if (scale === null) diagram.scrollTo(0, 0);
  }

  function changeZoom(direction) {
    const current = scale ?? fit;
    const next = current * (direction === 1 ? 1.37 : 1 / 1.37);
    scale = next <= fit + 0.001 ? null : Math.min(1.5, next);
    updateZoom({ center: true });
  }

  function selectView(id) {
    for (const button of buttons) {
      const active = button.dataset.view === id;
      button.setAttribute('aria-pressed', String(active));
      document.getElementById(button.getAttribute('aria-controls')).hidden = !active;
    }
    if (id === 'tobe') updateZoom();
  }

  for (const button of buttons) {
    button.addEventListener('click', () => selectView(button.dataset.view));
  }
  selectView('tobe');
  image.addEventListener('load', () => updateZoom());
  new ResizeObserver(() => updateZoom()).observe(diagram);

  viewer.addEventListener('click', (event) => {
    switch (event.target.closest('button')?.dataset.action) {
      case 'in':
        changeZoom(1);
        break;
      case 'out':
        changeZoom(-1);
        break;
      case 'fit':
        scale = null;
        updateZoom();
        break;
      case 'full':
        embeddedView = { scale, left: diagram.scrollLeft, top: diagram.scrollTop };
        scale = Math.max(0.8, scale ?? fit);
        dialogContent.append(viewer);
        dialog.showModal();
        updateZoom();
        break;
    }
  });

  dialog.querySelector('[data-action="close"]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    document.querySelector('#tobe').prepend(viewer);
    scale = embeddedView.scale;
    updateZoom();
    diagram.scrollTo(embeddedView.left, embeddedView.top);
    fullButton.focus({ preventScroll: true });
  });

  diagram.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    if (diagram.scrollWidth <= diagram.clientWidth && diagram.scrollHeight <= diagram.clientHeight) return;
    if (event.offsetX >= diagram.clientWidth && event.target === diagram) return;
    if (event.offsetY >= diagram.clientHeight && event.target === diagram) return;
    diagram.setPointerCapture(event.pointerId);
    diagram.classList.add('dragging');
    drag = { x: event.clientX, y: event.clientY, left: diagram.scrollLeft, top: diagram.scrollTop };
  });

  diagram.addEventListener('pointermove', (event) => {
    if (!drag) return;
    diagram.scrollLeft = drag.left + drag.x - event.clientX;
    diagram.scrollTop = drag.top + drag.y - event.clientY;
  });

  diagram.addEventListener('lostpointercapture', () => {
    drag = undefined;
    diagram.classList.remove('dragging');
  });
}
