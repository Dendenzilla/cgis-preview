'use strict';
(() => {
  const header = document.querySelector('.site-header');
  const nav = document.querySelector('.site-nav');
  const toggle = document.querySelector('.nav-toggle');
  const closeNav = () => { nav?.classList.remove('is-open'); toggle?.setAttribute('aria-expanded', 'false'); };
  toggle?.addEventListener('click', () => { const open = nav.classList.toggle('is-open'); toggle.setAttribute('aria-expanded', String(open)); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && nav?.classList.contains('is-open')) { closeNav(); toggle.focus(); } });
  if (header) {
    const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 0);
    onScroll(); window.addEventListener('scroll', onScroll, {passive:true});
  }
  const listings = {"bien-demo-01.html":{"city":"Woluwe-Saint-Pierre","type":"Maison","area":170,"bedrooms":3,"price":625000},"bien-demo-02.html":{"city":"Etterbeek","type":"Appartement","area":92,"bedrooms":2,"price":345000},"bien-demo-03.html":{"city":"Kraainem","type":"Maison","area":210,"bedrooms":4,"price":795000},"bien-demo-04.html":{"city":"Ixelles","type":"Appartement","area":87,"bedrooms":2,"price":1450},"bien-demo-05.html":{"city":"Uccle","type":"Maison","area":155,"bedrooms":4,"price":570000},"bien-demo-06.html":{"city":"Bruxelles","type":"Appartement","area":110,"bedrooms":3,"price":1750}};
  // Les critères ne sont appliqués qu'aux cartes publiques déjà rendues.
  function applyFilters(doc, params) {
    const form = doc.querySelector('.filters');
    if (!form) return;
    for (const key of ['city','type','area','budget','beds','sort']) {
      const field = form.elements.namedItem(key);
      field.value = params.get(key) || '';
      if (field.selectedIndex === -1) field.selectedIndex = 0;
    }
    const value = key => form.elements.namedItem(key).value;
    form.querySelector('details').open = !!value('area');
    form.querySelector('.filters-clear').hidden = !['city','type','area','budget','beds','sort'].some(value);
    const results = doc.querySelector('.catalogue-results');
    const grid = results.querySelector('.property-grid');
    if (!grid) return;
    const cards = [...grid.children].map(card => ({
      card, p:listings[card.querySelector('a').getAttribute('href')]
    })).filter(({p}) => (!value('city') || p.city === value('city')) &&
      (!value('type') || p.type === value('type')) &&
      (!value('budget') || p.price <= Number(value('budget'))) &&
      p.bedrooms >= Number(value('beds')) && p.area >= Number(value('area')));
    if (value('sort')) cards.sort((a,b)=>(a.p.price-b.p.price)*(value('sort')==='desc'?-1:1));
    grid.replaceChildren(...cards.map(item=>item.card));
    if (!cards.length) grid.replaceWith('Aucun bien ne correspond à ces critères.');
    results.querySelector('.demo-note').textContent = cards.length+(cards.length>1?' biens disponibles':' bien disponible');
    const search = new URLSearchParams({goal:doc.body.dataset.page});
    for (const key of ['city','type','budget','beds','area']) if (value(key)) search.set(key,value(key));
    doc.querySelector('.catalogue-invite a').setAttribute('href','mon-bien-ideal.html?'+search);
  }
  const query = new URLSearchParams(location.search);
  applyFilters(document, query);
  const ideal = document.querySelector('[data-ideal-form]');
  if (ideal) {
    const rent = query.get('goal') === 'rent';
    ideal.elements.goal.value = rent ? 'rent' : 'buy';
    ideal.elements.city.value = query.get('city') || '';
    ideal.elements.beds.value = query.get('beds') || '';
    ideal.elements.budget.value = query.get('budget') || (rent ? 1500 : 500000);
    ideal.elements.area.value = query.get('area') || 0;
    const slider = ideal.querySelector('#area-range');
    slider.max = Math.max(500,Number(ideal.elements.area.value));
    slider.value = ideal.elements.area.value;
    for (const input of ideal.querySelectorAll('[name="types[]"]')) input.checked = input.value === query.get('type');
  }
  if (document.body.dataset.page === 'contact' && /^demo-\d+$/.test(query.get('visit'))) {
    document.querySelector('.contact-layout .form-grid .full input:not([required])').value =
      'Demande de visite — Réf. '+query.get('visit');
  }

  const filters = document.querySelector('.filters');
  if (filters && window.fetch && window.AbortController) {
    let button = filters.querySelector('button[type=submit]');
    const tabs = document.querySelector('.catalogue-switch');
    const syncClear = () => {
      filters.querySelector('.filters-clear').hidden = !Array.from(filters.querySelectorAll('select, input:not([type=hidden])')).some(field => field.value !== '');
    };
    syncClear();
    const results = document.querySelector('.catalogue-results');
    const status = document.querySelector('[data-filter-status]');
    const invite = document.querySelector('.catalogue-invite a');
    let timer, request;
    button.hidden = true;
    status.classList.add('visually-hidden');

    async function refresh(destination = null, back = false) {
      clearTimeout(timer);
      request?.abort();
      const url = new URL(destination || filters.action);
      if (!destination) {
        for (const [key, value] of new FormData(filters)) {
          if (value) url.searchParams.set(key, value);
        }
      }
      const controller = new AbortController();
      request = controller;
      results.setAttribute('aria-busy', 'true');
      status.textContent = 'Recherche en cours…';
      try {
        const response = await fetch(url, {signal: controller.signal});
        if (!response.ok) throw new Error();
        const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
        if (controller.signal.aborted) return;
        applyFilters(doc, url.searchParams);
        const next = doc.querySelector('.catalogue-results');
        const link = doc.querySelector('.catalogue-invite a');
        if (!next || !link) throw new Error();
        if (destination) {
          const transaction = doc.body.dataset.page;
          const tab = [...tabs.querySelectorAll('a')].find(a => new URL(a.href).pathname === url.pathname);
          if (!tab || !doc.querySelector('.filters')) throw new Error();
          document.title = doc.title;
          document.body.dataset.page = transaction;
          document.querySelector('.catalogue-head h1').textContent = doc.querySelector('.catalogue-head h1').textContent;
          document.querySelector('.catalogue-history').replaceWith(doc.querySelector('.catalogue-history'));
          document.querySelector('.site-nav [aria-current]').href = tab.href;
          tabs.querySelector('[aria-current]').removeAttribute('aria-current');
          tab.setAttribute('aria-current', 'page');
          filters.action = doc.querySelector('.filters').getAttribute('action');
          filters.replaceChildren(...doc.querySelector('.filters').childNodes);
          button = filters.querySelector('button[type=submit]');
          button.hidden = true;
          if (!back) history.pushState(null, '', url);
        } else {
          history.replaceState(null, '', url);
        }
        results.replaceChildren(...next.childNodes);
        invite.href = link.getAttribute('href');
        status.classList.add('visually-hidden');
        status.textContent = results.querySelector('.demo-note').textContent;
      } catch (error) {
        if (controller.signal.aborted) return;
        if (destination) {
          location.assign(url);
          return;
        }
        button.hidden = false;
        status.classList.remove('visually-hidden');
        status.textContent = 'Actualisation interrompue. Cliquez sur Filtrer pour réessayer.';
      } finally {
        if (controller === request) results.removeAttribute('aria-busy');
      }
    }

    function navigate(event) {
      const link = event.target.closest('.catalogue-switch a, .filters-clear');
      if (!link || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (link.matches('.filters-clear')) filters.querySelector('select').focus();
      refresh(link.href);
    }
    tabs.addEventListener('click', navigate);
    filters.addEventListener('click', navigate);
    window.addEventListener('popstate', () => refresh(location.href, true));
    filters.addEventListener('input', event => {
      syncClear();
      clearTimeout(timer);
      request?.abort();
      status.classList.add('visually-hidden');
      status.textContent = '';
      if (!button.hidden || !filters.checkValidity()) return;
      timer = setTimeout(() => refresh(), event.target.type === 'number' ? 350 : 0);
    });
    filters.addEventListener('submit', event => {
      if (!button.hidden) return;
      event.preventDefault();
      clearTimeout(timer);
      request?.abort();
      refresh();
    });
  }

  document.querySelectorAll('[data-gallery]').forEach(gallery => {
    const main = gallery.querySelector('[data-gallery-main]');
    const thumbs = [...gallery.querySelectorAll('[data-gallery-src]')];
    const controls = gallery.querySelector('.gallery__controls');
    let index = 0;
    function show(i) {
      index = (i + thumbs.length) % thumbs.length;
      main.src = thumbs[index].href;
      main.alt = 'Photo du bien ' + (index + 1);
      controls.querySelector('[role=status]').textContent = (index + 1) + ' / ' + thumbs.length;
      const focused = thumbs.includes(document.activeElement);
      thumbs.forEach((thumb, n) => {
        const offset = (n - index + thumbs.length) % thumbs.length;
        thumb.hidden = offset !== 1 && offset !== 2;
        thumb.style.order = offset;
      });
      if (focused) controls.querySelector('[data-direction="1"]').focus({preventScroll:true});
    }
    controls.hidden = thumbs.length < 2;
    thumbs.forEach((thumb, i) => thumb.addEventListener('click', event => {
      event.preventDefault();
      show(i);
    }));
    controls.querySelectorAll('button').forEach(button => button.addEventListener('click', () => show(index + Number(button.dataset.direction))));
    gallery.addEventListener('keydown', event => {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        show(index + (event.key === 'ArrowLeft' ? -1 : 1));
      }
    });
  });
  document.querySelector('[data-demo-call]')?.addEventListener('click', () => window.alert('Pour joindre l’agence, consultez la page Contact.'));
  const attachments = document.querySelector('#attachments');
  if (attachments) {
    const picker = attachments.closest('.contact-files');
    picker.querySelector('label').hidden = false;
    attachments.classList.add('visually-hidden');
    attachments.addEventListener('change', () => {
      picker.querySelector('[role=status]').textContent = Array.from(attachments.files, file => file.name).join(', ');
    });
  }
  document.querySelectorAll('[data-demo-form]').forEach(form => form.addEventListener('submit', event => {
    event.preventDefault(); form.querySelector('[data-feedback]').textContent = 'Envoi indisponible. Aucune donnée transmise.';
  }));
  const form = document.querySelector('[data-ideal-form]');
  if (!form) return;
  const steps = [...form.querySelectorAll('[data-step]')];
  const indicators = [...document.querySelectorAll('.form-steps li')];
  const prev = form.querySelector('[data-prev]'), next = form.querySelector('[data-next]'), submit = form.querySelector('[data-submit]'), feedback = form.querySelector('[data-feedback]');
  const budgetRange = form.querySelector('#budget-range'), budgetNumber = form.querySelector('#budget-number');
  let step = 0;
  function linkRange(range, number) {
    range.addEventListener('input', () => {number.value = range.value;});
    number.addEventListener('input', () => { if (number.value !== '') range.value = number.value; });
  }
  linkRange(budgetRange, budgetNumber); linkRange(form.querySelector('#area-range'), form.querySelector('#area-number'));
  function configureBudget(reset=false) {
    const rent = form.querySelector('[name="goal"]:checked').value === 'rent';
    budgetRange.max = rent ? '10000' : '1500000'; budgetRange.step = rent ? '50' : '5000';
    // Numeric field accepts larger values than the slider, if needed.
    budgetNumber.removeAttribute('max');
    if (reset) budgetNumber.value = rent ? '1500' : '500000';
    budgetRange.value = budgetNumber.value;
    form.querySelector('[data-budget-label]').textContent = rent ? 'Budget maximum mensuel (€)' : 'Budget maximum (€)';
    form.querySelector('[data-condition]').hidden = rent;
  }
  configureBudget(); form.querySelectorAll('[name="goal"]').forEach(r => r.addEventListener('change', () => configureBudget(true)));
  function validateStep() {
    if (step === 0 && !form.querySelector('[name="types[]"]:checked')) { feedback.textContent = 'Sélectionnez au moins un type de bien.'; form.querySelector('[name="types[]"]').focus(); return false; }
    for (const field of steps[step].querySelectorAll('input,select,textarea')) { if (field.closest('[hidden]')) continue; if (!field.checkValidity()) { field.reportValidity(); return false; } }
    return true;
  }
  function showStep(value, focus=true) {
    step = value; feedback.textContent = '';
    steps.forEach((s,i) => {s.hidden = i !== step;});
    indicators.forEach((el,i) => {
      el.classList.toggle('is-complete', i < step);
      if (i === step) el.setAttribute('aria-current','step');
      else el.removeAttribute('aria-current');
    });
    prev.hidden = step === 0; next.hidden = step === 2; submit.hidden = step !== 2;
    if (focus) {const heading=steps[step].querySelector('h2');heading.tabIndex=-1;heading.focus();}
  }
  next.addEventListener('click', () => {if(validateStep()) showStep(step+1);}); prev.addEventListener('click', () => showStep(step-1));
  form.addEventListener('submit', event => {event.preventDefault(); if(!validateStep())return;if(step<2){showStep(step+1);return;}feedback.textContent='Envoi indisponible. Aucune donnée transmise.';});
})();
