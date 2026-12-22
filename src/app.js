(() => {
  'use strict';
  const DATA_URL = './data/species.json';
  const STORAGE_KEY = 'galapagos-field-guide-sightings-v1';
  let database = { meta: {}, species: [] };
  let sightings = readSightings();
  let currentView = 'species';
  let quickOrigin = '';
  let deferredInstallPrompt = null;
  let toastTimer = null;
  const $ = (id) => document.getElementById(id);
  const esc = (value='') => String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const today = () => { const d = new Date(); const pad = n => String(n).padStart(2,'0'); return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`; };
  const speciesById = id => database.species.find(s => s.id === id);
  const getPhoto = s => s.photo || s.image || s.photoRemote || s.photos?.[0]?.src || '';
  const islandLabels = s => (s.islands && s.islands.length ? s.islands.join(', ') : 'Verbreitung siehe Karte');

  function readSightings() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'); }
    catch (e) { return {}; }
  }
  function saveSightings() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sightings));
    updateProgress();
  }
  function showToast(message) {
    const el = $('toast'); el.textContent = message; el.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }
  function photoHtml(s, className='') {
    const src = getPhoto(s);
    if (!src) return `<div class="image-placeholder ${className}">G</div>`;
    return `<img class="${className}" src="${esc(src)}" alt="${esc(s.name)}" loading="lazy" onerror="this.outerHTML='<div class=&quot;image-placeholder&quot;>G</div>'">`;
  }
  function updateProgress() {
    const count = Object.keys(sightings).filter(id => sightings[id]?.seen && speciesById(id)).length;
    const total = database.species.length;
    const percent = total ? Math.round(count / total * 100) : 0;
    $('progressText').textContent = `${count} / ${total}`;
    $('progressBar').style.width = `${percent}%`;
    $('progressPercent').textContent = `${percent} % gesehen`;
    $('remainingText').textContent = `${total-count} offen`;
    $('checkedNav').textContent = count;
  }
  function setupFilters() {
    const groups = [...new Set(database.species.map(s=>s.group))].sort((a,b)=>a.localeCompare(b,'de'));
    const origins = [...new Set(database.species.map(s=>s.origin).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'de'));
    const islands = [...new Set(database.species.flatMap(s=>s.islands||[]).filter(i=>i!=='Archipelweit'))].sort((a,b)=>a.localeCompare(b,'de'));
    $('groupFilter').innerHTML = '<option value="">Alle Tiergruppen</option>' + groups.map(g=>`<option value="${esc(g)}">${esc(g)}</option>`).join('');
    $('originFilter').innerHTML = '<option value="">Alle Herkünfte / Status</option>' + origins.map(o=>`<option value="${esc(o)}">${esc(o)}</option>`).join('');
    $('islandFilter').innerHTML = '<option value="">Alle Inseln</option>' + islands.map(i=>`<option value="${esc(i)}">${esc(i)}</option>`).join('') + '<option value="Archipelweit">Archipelweit</option>';
  }
  function visibleSpecies() {
    const q = $('searchInput').value.trim().toLocaleLowerCase('de');
    const group = $('groupFilter').value, origin = $('originFilter').value, island = $('islandFilter').value, seenFilter = $('seenFilter').value;
    return database.species.filter(s => {
      const searchable = [s.name,s.english,s.scientific,s.group,s.habitat,s.distribution,(s.islands||[]).join(' ')].join(' ').toLocaleLowerCase('de');
      if (q && !searchable.includes(q)) return false;
      if (group && s.group !== group) return false;
      if (origin && s.origin !== origin) return false;
      if (quickOrigin === 'endemic' && !String(s.origin||'').startsWith('Endemisch')) return false;
      if (quickOrigin === 'introduced' && !String(s.origin||'').startsWith('Eingeschleppt')) return false;
      if (island && !(s.islands||[]).includes(island)) return false;
      const seen = Boolean(sightings[s.id]?.seen);
      if (seenFilter === 'seen' && !seen) return false;
      if (seenFilter === 'notSeen' && seen) return false;
      return true;
    }).sort((a,b)=>a.name.localeCompare(b.name,'de'));
  }
  function cardTemplate(s) {
    const seen = Boolean(sightings[s.id]?.seen);
    const status = s.origin || 'Status offen';
    return `<article class="species-card" data-id="${esc(s.id)}" tabindex="0" role="button" aria-label="Details zu ${esc(s.name)} öffnen">
      <div class="card-image">${photoHtml(s)}<div class="card-badges"><span class="mini-badge">${esc(s.group)}</span></div>${seen?'<span class="seen-mark" title="Gesehen">✓</span>':''}</div>
      <div class="card-body"><div class="card-group">${esc(status)}</div><div class="card-title">${esc(s.name)}</div><div class="card-scientific">${esc(s.scientific)}</div><div class="card-foot"><span class="card-location">${esc((s.islands||[]).slice(0,2).join(' · ') || (s.atlasPage ? 'Verbreitungskarte' : 'Feldführer'))}</span><span class="card-arrow">↗</span></div></div>
    </article>`;
  }
  function renderSpecies() {
    const items = visibleSpecies();
    $('speciesGrid').innerHTML = items.map(cardTemplate).join('');
    $('resultCount').textContent = `${items.length} ${items.length===1?'Eintrag':'Einträge'}`;
    $('emptyState').classList.toggle('hidden',items.length>0);
  }
  function changeView(view) {
    currentView = view;
    document.querySelectorAll('.tab').forEach(t=>t.classList.toggle('active',t.dataset.view===view));
    document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'));
    $(`${view}View`).classList.add('active');
    if (view==='checklist') renderChecklist();
    if (view==='about') renderAbout();
    window.scrollTo({top:0,behavior:'smooth'});
  }
  function openDetail(id) {
    const s = speciesById(id); if (!s) return;
    const entry = sightings[id] || {seen:false,date:today(),location:'',notes:''};
    const bookPages = s.fieldGuidePages || s.sourcePages || [];
    const srcPage = s.atlasPage ? `Galapagos Atlas (2026), S. ${esc(s.atlasPage)}${Number(s.atlasPage)%2===0?`–${Number(s.atlasPage)+1}`:''}` : `Wildlife of the Galápagos (2016), S. ${bookPages.length ? esc(bookPages.join(', ')) : 'keine Seitenangabe'}`;
    const photo = getPhoto(s);
    const photoBlock = photo ? `<img class="detail-photo" src="${esc(photo)}" alt="${esc(s.name)}">` : `<div class="detail-photo image-placeholder">G</div>`;
    const photoCaption = s.photoSearchUrl && !photo && !s.photoRemote && !s.photos?.length
      ? `<p class="credit-caption">Kein lokal gespeichertes Foto · <a href="${esc(s.photoSearchUrl)}" target="_blank" rel="noopener">Exakte Art auf Wikimedia Commons suchen ↗</a> (Bildlizenz vor Nutzung prüfen).</p>`
      : s.imageCredit ? `<p class="credit-caption">Bildnachweis: ${esc(s.imageCredit)}${s.photoLicense ? ` · ${esc(s.photoLicense)}` : ''}${s.photoSourceUrl ? ` · <a href="${esc(s.photoSourceUrl)}" target="_blank" rel="noopener">Quelleninformation ↗</a>` : ''}</p>` : '';
    const galleryItems = (s.photos || []).filter(p => p.src && p.src !== photo).map(p => `<figure class="detail-gallery-item"><a href="${esc(p.src)}" target="_blank" rel="noopener" title="Bild in voller Größe öffnen"><img src="${esc(p.src)}" alt="${esc(s.name)} – ${esc(p.caption || 'Bildtafel')}" loading="lazy"></a><figcaption>${esc(p.caption || p.source || 'Zusätzliches Bild')}${p.sourceUrl ? ` · <a href="${esc(p.sourceUrl)}" target="_blank" rel="noopener">Quelle ↗</a>` : ''}</figcaption></figure>`).join('');
    const galleryBlock = galleryItems ? `<section class="detail-gallery-section"><h3>Weitere Bilder</h3><div class="detail-gallery">${galleryItems}</div></section>` : '';
    const mapBlock = s.mapImage ? `<div class="detail-section"><h3>Verbreitung auf Galápagos</h3><img class="distribution-map" src="${esc(s.mapImage)}" alt="Verbreitungskarte für ${esc(s.name)}"><div class="map-caption">Verbreitungskarte aus dem Galapagos Atlas (2026), S. ${esc(s.atlasPage)}. Die Karte ist lokal gespeichert und offline verfügbar.</div></div>` : '';
    $('dialogCounter').textContent = `${s.group} · ${s.origin || 'Status nicht angegeben'}`;
    $('detailContent').innerHTML = `
      <div class="detail-hero"><div><div class="detail-badges"><span class="detail-badge">${esc(s.group)}</span><span class="detail-badge ${String(s.origin||'').startsWith('Eingeschleppt')?'status-introduced':''}">${esc(s.origin||'Status offen')}</span></div><h2>${esc(s.name)}</h2><div class="sci">${esc(s.scientific)}</div><div class="detail-lead">${esc(s.description||'Für diese Art liegen noch keine ausführlichen Beschreibungsdaten vor.')}</div></div><div>${photoBlock}${photoCaption}</div></div>
      ${galleryBlock}
      <div class="detail-layout"><div>
        <section class="detail-section"><h3>Lebensraum</h3><p>${esc(s.habitat||'Im vorliegenden Quellenmaterial nicht genauer beschrieben.')}</p></section>
        <section class="detail-section"><h3>Verbreitung</h3><p>${esc(s.distribution||'Siehe Verbreitungskarte bzw. weiterführende Quelle.')}</p>${(s.islands||[]).length?`<div class="detail-islands" style="margin-top:9px">${s.islands.map(i=>`<span class="island-tag">${esc(i)}</span>`).join('')}</div>`:''}</section>
        <section class="detail-section"><h3>Nahrung</h3><p>${esc(s.diet||'Im vorliegenden Quellenmaterial nicht genauer angegeben.')}</p></section>
        <section class="detail-section"><h3>Beobachtungstipp</h3><p>${esc(s.tip||'Achte auf den angegebenen Lebensraum und prüfe vor Ort die aktuellen Hinweise des Nationalparks.')}</p></section>
        ${s.fieldGuide?`<section class="detail-section"><h3>Ergänzung aus dem Naturführer</h3><p>${esc(s.fieldGuide)}</p></section>`:''}
        ${mapBlock}
      </div><div>
        <div class="sighting-card"><div class="sighting-head"><h3>Meine Sichtung</h3><label class="sighting-toggle"><input id="seenToggle" type="checkbox" ${entry.seen?'checked':''}> Gesehen</label></div><div class="sighting-fields"><label>Datum<input id="sightingDate" type="date" value="${esc(entry.date||today())}"></label><label>Ort / Insel<input id="sightingLocation" type="text" placeholder="z. B. Punta Espinosa" value="${esc(entry.location||'')}"></label><label style="grid-column:1/-1">Notizen<textarea id="sightingNotes" placeholder="Besonderheiten, Verhalten, Foto …">${esc(entry.notes||'')}</textarea></label></div></div>
        ${!s.mapImage?mapBlock:''}
        <div class="detail-source"><strong>Quellen:</strong><br>${esc(srcPage)}${s.atlasPage && s.fieldGuidePages?.length?`<br>Fitter et al. (2016), ergänzende Hinweise S. ${esc(s.fieldGuidePages.join(', '))}.`:''}${(s.sources||[]).map(src=>`<br><a href="${esc(src.url)}" target="_blank" rel="noopener">${esc(src.label)} ↗</a>`).join('')}</div>
      </div></div>`;
    const dialog = $('speciesDialog');
    if (!dialog.open) dialog.showModal();
    bindSightingFields(s);
  }
  function bindSightingFields(s) {
    const toggle = $('seenToggle'), date = $('sightingDate'), location = $('sightingLocation'), notes = $('sightingNotes');
    const persist = () => {
      const old = sightings[s.id] || {};
      const seen = toggle.checked;
      const value = {seen,date:date.value || '',location:location.value.trim(),notes:notes.value.trim()};
      if (seen || value.date || value.location || value.notes) sightings[s.id] = value;
      else delete sightings[s.id];
      saveSightings(); renderSpecies();
    };
    [toggle,date,location,notes].forEach(el => {el.addEventListener(el===toggle?'change':'change',persist); if(el===location||el===notes) el.addEventListener('blur',persist);});
  }
  function renderChecklist() {
    const items = database.species.filter(s=>sightings[s.id]?.seen).sort((a,b)=>(sightings[a.id].date||'').localeCompare(sightings[b.id].date||''));
    const byGroup = {};
    items.forEach(s=>byGroup[s.group]=(byGroup[s.group]||0)+1);
    $('checklistSummary').innerHTML = `<div class="summary-tile"><strong>${items.length}</strong><span>Arten abgehakt</span></div><div class="summary-tile"><strong>${Object.keys(byGroup).length}</strong><span>Tiergruppen entdeckt</span></div><div class="summary-tile"><strong>${database.species.length-items.length}</strong><span>Arten noch offen</span></div>`;
    if (!items.length) {$('checklistList').innerHTML='<div class="empty-checklist">Noch keine Sichtungen eingetragen.<br>Öffne eine Art im Lexikon und setze „Gesehen“.</div>';return;}
    $('checklistList').innerHTML = items.map(s=>`<div class="check-row" data-open="${esc(s.id)}">${photoHtml(s,'check-thumb')}<div><div class="check-name">${esc(s.name)}</div><div class="check-meta">${esc(sightings[s.id].location||s.group)}${sightings[s.id].notes?' · '+esc(sightings[s.id].notes.slice(0,60)):''}</div></div><div class="check-date">${esc(sightings[s.id].date||'')}</div></div>`).join('');
  }
  function renderAbout() {
    $('coverageTitle').textContent = `${database.meta.recordCount} Steckbriefe`;
    $('coverageNote').textContent = database.meta.coverageNote || '';
    $('sourceList').innerHTML = (database.meta.sources||[]).map(src=>`<a class="source-item" href="${esc(src.url)}" target="_blank" rel="noopener"><span><strong>${esc(src.name)}</strong><small>${esc(src.note)}</small></span><span class="out">↗</span></a>`).join('');
  }
  function exportData() {
    const payload={schema:'galapagos-field-guide-sightings-v1',exportedAt:new Date().toISOString(),sightings};
    const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download=`galapagos-sichtungen-${today()}.json`; a.click(); URL.revokeObjectURL(url); showToast('Sichtungen exportiert.');
  }
  function importData(file) {
    if(!file)return;
    const reader=new FileReader(); reader.onload=()=>{
      try{const parsed=JSON.parse(reader.result);const data=parsed.sightings||parsed;if(!data||typeof data!=='object')throw new Error('Dateiformat nicht erkannt');
        const valid={};Object.entries(data).forEach(([id,v])=>{if(speciesById(id)&&v&&typeof v==='object')valid[id]={seen:Boolean(v.seen),date:String(v.date||''),location:String(v.location||''),notes:String(v.notes||'')};});
        sightings={...sightings,...valid};saveSightings();renderSpecies();renderChecklist();showToast(`${Object.keys(valid).length} Sichtungen importiert.`);
      }catch(e){showToast('Import fehlgeschlagen: ungültige JSON-Datei.');}
    };reader.readAsText(file);file.value='';
  }
  function resetFilters(){quickOrigin='';$('searchInput').value='';$('groupFilter').value='';$('originFilter').value='';$('islandFilter').value='';$('seenFilter').value='all';document.querySelectorAll('.chip').forEach(c=>c.classList.toggle('active',c.dataset.quick==='all'));renderSpecies();}
  function setupEvents(){
    document.querySelectorAll('.tab').forEach(t=>t.addEventListener('click',()=>changeView(t.dataset.view)));
    ['searchInput','groupFilter','originFilter','islandFilter','seenFilter'].forEach(id=>$(id).addEventListener('input',()=>{quickOrigin='';document.querySelectorAll('.chip').forEach(c=>c.classList.remove('active'));renderSpecies();}));
    document.querySelectorAll('.chip').forEach(c=>c.addEventListener('click',()=>{document.querySelectorAll('.chip').forEach(x=>x.classList.toggle('active',x===c));quickOrigin='';$('searchInput').value='';$('originFilter').value='';$('seenFilter').value='all';if(c.dataset.quick==='seen')$('seenFilter').value='seen';if(c.dataset.quick==='notSeen')$('seenFilter').value='notSeen';if(c.dataset.quick==='endemic')quickOrigin='endemic';if(c.dataset.quick==='introduced')quickOrigin='introduced';renderSpecies();}));
    $('speciesGrid').addEventListener('click',e=>{const card=e.target.closest('[data-id]');if(card)openDetail(card.dataset.id);});
    $('speciesGrid').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('[data-id]')){e.preventDefault();openDetail(e.target.dataset.id);}});
    $('checklistList').addEventListener('click',e=>{const row=e.target.closest('[data-open]');if(row)openDetail(row.dataset.open);});
    $('closeDialog').addEventListener('click',()=>$('speciesDialog').close());
    $('speciesDialog').addEventListener('click',e=>{if(e.target===$('speciesDialog'))$('speciesDialog').close();});
    $('exportBtn').addEventListener('click',exportData);$('exportBtn2').addEventListener('click',exportData);$('backupTopBtn').addEventListener('click',exportData);
    $('importFile').addEventListener('change',e=>importData(e.target.files[0]));$('importFileDialog').addEventListener('change',e=>importData(e.target.files[0]));
    $('resetFilters').addEventListener('click',resetFilters);
    window.addEventListener('online',updateNetwork);window.addEventListener('offline',updateNetwork);
    window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstallPrompt=e;$('installBtn').classList.remove('hidden');});
    $('installBtn').addEventListener('click',async()=>{if(!deferredInstallPrompt)return;deferredInstallPrompt.prompt();await deferredInstallPrompt.userChoice;deferredInstallPrompt=null;$('installBtn').classList.add('hidden');});
  }
  function updateNetwork(){const el=$('networkStatus');el.classList.toggle('offline',!navigator.onLine);el.querySelector('span').textContent=navigator.onLine?'Online':'Offline – gespeicherte Inhalte';}
  async function init(){
    try{const res=await fetch(DATA_URL);if(!res.ok)throw new Error('Daten nicht geladen');database=await res.json();
      $('progressText').textContent=`0 / ${database.species.length}`;setupFilters();setupEvents();renderSpecies();updateProgress();updateNetwork();renderAbout();
      if('serviceWorker' in navigator){navigator.serviceWorker.register('./sw.js').catch(()=>{});}
      document.querySelectorAll('.quick-filters .chip')[0]?.classList.add('active');
    }catch(e){document.querySelector('main').innerHTML='<section class="empty-state"><h3>Daten konnten nicht geladen werden</h3><p>Bitte die App über einen lokalen Webserver oder eine HTTPS-Adresse öffnen – nicht direkt als Datei.</p></section>';}
  }
  init();
})();
