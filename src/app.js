(() => {
  'use strict';
  const DATA_URL = './data/species.json';
  const STORAGE_KEY = 'galapagos-field-guide-sightings-v1';
  const FILTER_STORAGE_KEY = 'galapagos-field-guide-filters-v1';
  let database = { meta: {}, species: [] };
  let sightings = readSightings();
  let currentView = 'species';
  let quickOrigin = '';
  let deferredInstallPrompt = null;
  let toastTimer = null;
  let viewerScale = 1;
  let viewerOffset = {x:0,y:0};
  const viewerPointers = new Map();
  let viewerPinch = null;
  const $ = (id) => document.getElementById(id);
  const esc = (value='') => String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const today = () => { const d = new Date(); const pad = n => String(n).padStart(2,'0'); return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`; };
  const speciesById = id => database.species.find(s => s.id === id);
  const getPhoto = s => s.photo || s.image || s.photoRemote || s.photos?.[0]?.src || '';
  const islandLabels = s => (s.islands && s.islands.length ? s.islands.join(', ') : 'Verbreitung siehe Karte');
  const sortIslands = islands => [...(islands || [])].sort((a,b) => {
    const rank = name => name === 'Alle Inseln' ? 0 : name === 'Panama' ? 2 : name === 'San Blas' ? 3 : 1;
    return rank(a) - rank(b) || a.localeCompare(b,'de');
  });
  const MAP_SIZE = {width:1014,height:1062};
  const MAP_REGIONS = [
    {key:'darwin',name:'Darwin',aliases:['Darwin'],x:74,y:210,rx:48,ry:34,cluster:'north'},
    {key:'wolf',name:'Wolf',aliases:['Wolf'],x:185,y:212,rx:48,ry:40,cluster:'north'},
    {key:'pinta',name:'Pinta',aliases:['Pinta'],x:400,y:230,rx:22,ry:28,cluster:'north'},
    {key:'marchena',name:'Marchena',aliases:['Marchena'],x:495,y:332,rx:31,ry:23,cluster:'north'},
    {key:'genovesa',name:'Genovesa',aliases:['Genovesa'],x:676,y:338,rx:17,ry:20,cluster:'north'},
    {key:'isabela',name:'Isabela',aliases:['Isabela','Bainbridge'],x:206,y:468,rx:57,ry:77,cluster:'central'},
    {key:'isabela',name:'Isabela',aliases:['Isabela','Bainbridge'],x:264,y:582,rx:80,ry:88,cluster:'central'},
    {key:'isabela',name:'Isabela',aliases:['Isabela','Bainbridge'],x:314,y:690,rx:76,ry:82,cluster:'central'},
    {key:'fernandina',name:'Fernandina',aliases:['Fernandina'],x:137,y:584,rx:52,ry:58,cluster:'central'},
    {key:'santiago',name:'Santiago',aliases:['Santiago','Bartolomé','Sombrero Chino'],x:415,y:529,rx:54,ry:50,cluster:'central'},
    {key:'bartolome',name:'Bartolomé',aliases:['Bartolomé'],x:475,y:489,rx:12,ry:12,cluster:'central'},
    {key:'daphne',name:'Daphne',aliases:['Daphne'],x:506,y:493,rx:9,ry:11,cluster:'central'},
    {key:'sombrero-chino',name:'Sombrero Chino',aliases:['Sombrero Chino'],x:488,y:550,rx:9,ry:10,cluster:'central'},
    {key:'rabida',name:'Rábida',aliases:['Rábida'],x:433,y:614,rx:13,ry:13,cluster:'central'},
    {key:'baltra',name:'Baltra',aliases:['Baltra'],x:558,y:594,rx:17,ry:21,cluster:'central'},
    {key:'seymour',name:'Seymour',aliases:['Seymour','North Seymour'],x:547,y:553,rx:12,ry:15,cluster:'central'},
    {key:'santa-cruz',name:'Santa Cruz',aliases:['Santa Cruz'],x:537,y:652,rx:66,ry:58,cluster:'central'},
    {key:'plaza',name:'Plaza-Inseln',aliases:['Plaza Norte','Plaza Sur','South Plaza'],x:627,y:675,rx:16,ry:13,cluster:'central'},
    {key:'pinzon',name:'Pinzón',aliases:['Pinzón'],x:431,y:681,rx:15,ry:17,cluster:'central'},
    {key:'santa-fe',name:'Santa Fe',aliases:['Santa Fe','Santa Fé'],x:642,y:732,rx:17,ry:15,cluster:'central'},
    {key:'san-cristobal',name:'San Cristóbal',aliases:['San Cristóbal'],x:849,y:728,rx:60,ry:48,cluster:'central'},
    {key:'floreana',name:'Floreana',aliases:['Floreana','Champion','Gardner'],x:505,y:867,rx:32,ry:31,cluster:'south'},
    {key:'espanola',name:'Española',aliases:['Española','Gardner'],x:758,y:920,rx:36,ry:22,cluster:'south'}
  ];
  const MAP_ISLAND_OPTIONS = [...new Map(MAP_REGIONS.map(region=>[region.key,region])).values()];
  let mapManifest = null;
  let mapAtlases = [];
  let mapAtlasPromise = null;
  let selectedMapPoint = null;
  let mapLayerError = '';
  let mapSampleCanvas = null;
  let activeSighting = null;
  let sightingMap = null;
  let sightingMarker = null;
  let leafletPromise = null;

  function locationCoordinates(location) {
    if(!location||typeof location!=='object')return null;
    if(location.lat===null||location.lat===undefined||location.lon===null||location.lon===undefined)return null;
    const lat=Number(location.lat),lon=Number(location.lon);
    return Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180?{lat,lon}:null;
  }
  function formatStoredLocation(location) {
    if(typeof location==='string')return location.trim();
    const coordinates=locationCoordinates(location);
    if(!coordinates)return '';
    const source={device:'Gerätestandort',map:'Kartenpunkt',photo:'GPS aus Foto'}[location.source]||'Standort';
    return `${source} · ${coordinates.lat.toFixed(5)}, ${coordinates.lon.toFixed(5)}`;
  }
  function locationLink(location) {
    const coordinates=locationCoordinates(location);
    if(!coordinates)return '';
    const href=`https://www.openstreetmap.org/?mlat=${coordinates.lat}&mlon=${coordinates.lon}#map=15/${coordinates.lat}/${coordinates.lon}`;
    return `<a href="${esc(href)}" target="_blank" rel="noopener">${esc(formatStoredLocation(location))} ↗</a>`;
  }
  function validLocationSource(source) {
    return ['device','map','photo'].includes(source)?source:'map';
  }
  function normalizeImportedLocation(location) {
    if(typeof location==='string')return location;
    const coordinates=locationCoordinates(location);
    return coordinates?{...coordinates,source:validLocationSource(location.source)}:'';
  }
  function makeLocation(lat,lon,source) {
    return {lat:Number(lat),lon:Number(lon),source:validLocationSource(source)};
  }

  function readFilters() {
    try { return JSON.parse(localStorage.getItem(FILTER_STORAGE_KEY) || '{}'); }
    catch (e) { return {}; }
  }
  function saveFilters() {
    localStorage.setItem(FILTER_STORAGE_KEY, JSON.stringify({
      search: $('searchInput').value,
      group: $('groupFilter').value,
      origin: $('originFilter').value,
      island: $('islandFilter').value,
      seen: $('seenFilter').value,
      quick: document.querySelector('.quick-filters .chip.active')?.dataset.quick || 'all'
    }));
  }
  function restoreFilters() {
    const saved = readFilters();
    const setIfValid = (id, value) => {
      const field = $(id);
      if (typeof value === 'string' && [...field.options].some(option => option.value === value)) field.value = value;
    };
    $('searchInput').value = typeof saved.search === 'string' ? saved.search : '';
    setIfValid('groupFilter', saved.group);
    setIfValid('originFilter', saved.origin);
    setIfValid('islandFilter', saved.island);
    setIfValid('seenFilter', saved.seen);
    const quick = ['all', 'seen', 'notSeen', 'endemic', 'introduced'].includes(saved.quick) ? saved.quick : 'all';
    document.querySelectorAll('.quick-filters .chip').forEach(chip => chip.classList.toggle('active', chip.dataset.quick === quick));
    quickOrigin = quick === 'endemic' || quick === 'introduced' ? quick : '';
  }

  function readSightings() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'); }
    catch (e) { return {}; }
  }
  function saveSightings() {
    let saved=true;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(sightings)); }
    catch(e) { saved=false;showToast('Speicher voll. Exportiere deine Sichtungen oder entferne ein Foto.'); }
    updateProgress();
    return saved;
  }
  function showToast(message) {
    const el = $('toast'); el.textContent = message; el.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }
  function renderSightingLocation(context) {
    if(activeSighting!==context)return;
    const location=context.selectedLocation||context.legacyLocation;
    $('sightingLocationSummary').innerHTML=location?locationLink(location)||esc(formatStoredLocation(location)):'Kein Standort ausgewählt';
    $('sightingLocationSummary').classList.toggle('is-pending',Boolean(context.locating));
  }
  function persistSighting(context) {
    if(activeSighting!==context)return;
    const date=$('sightingDate'),toggle=$('seenToggle'),notes=$('sightingNotes');
    if(!date||!toggle||!notes)return;
    const location=context.selectedLocation||context.legacyLocation||'';
    const value={seen:toggle.checked,date:date.value||'',location,notes:notes.value.trim(),photo:context.photo||''};
    if(value.seen||value.date||value.location||value.notes||value.photo)sightings[context.id]=value;
    else delete sightings[context.id];
    const saved=saveSightings();
    renderSpecies();
    if(currentView==='checklist')renderChecklist();
    return saved;
  }
  function updateSightingMarker(location,center=false) {
    const coordinates=locationCoordinates(location);
    if(!sightingMap||!coordinates)return;
    const point=[coordinates.lat,coordinates.lon];
    if(!sightingMarker){
      sightingMarker=window.L.circleMarker(point,{radius:8,color:'#fff',weight:3,fillColor:'#b34136',fillOpacity:1}).addTo(sightingMap);
    }else sightingMarker.setLatLng(point);
    if(center)sightingMap.setView(point,Math.max(sightingMap.getZoom(),13));
  }
  function setSightingLocation(context,location,center=false) {
    if(activeSighting!==context)return;
    const coordinates=locationCoordinates(location);
    if(!coordinates)return;
    context.selectedLocation=makeLocation(coordinates.lat,coordinates.lon,location.source);
    context.legacyLocation='';
    context.locating=false;
    renderSightingLocation(context);
    updateSightingMarker(context.selectedLocation,center);
    return persistSighting(context);
  }
  function requestCurrentLocation(context=activeSighting,onlyIfEmpty=false) {
    if(!context||activeSighting!==context)return;
    if(!navigator.geolocation){
      context.locating=false;
      if(!context.selectedLocation&&!context.legacyLocation)$('sightingLocationSummary').textContent='Geräteortung nicht verfügbar. Bitte einen Punkt auf der Karte wählen.';
      $('sightingLocationSummary').classList.remove('is-pending');
      return;
    }
    context.locating=true;
    if(!context.selectedLocation&&!context.legacyLocation)$('sightingLocationSummary').textContent='Aktuellen Standort wird ermittelt …';
    navigator.geolocation.getCurrentPosition(position=>{
      if(activeSighting!==context)return;
      context.locating=false;
      if(onlyIfEmpty&&(context.selectedLocation||context.legacyLocation))return;
      setSightingLocation(context,makeLocation(position.coords.latitude,position.coords.longitude,'device'),true);
    },()=>{
      if(activeSighting!==context)return;
      context.locating=false;
      if(!context.selectedLocation&&!context.legacyLocation)$('sightingLocationSummary').textContent='Standort nicht ermittelt. Bitte einen Punkt auf der Karte wählen.';
      $('sightingLocationSummary').classList.remove('is-pending');
    },{enableHighAccuracy:true,timeout:12000,maximumAge:60000});
  }
  function initializeSightingMap(context) {
    if(activeSighting!==context)return;
    if(!window.L){
      const mapElement=$('sightingMap');
      mapElement.innerHTML='<p class="map-offline-message">OpenStreetMap wird geladen …</p>';
      if(!leafletPromise){
        leafletPromise=new Promise((resolve,reject)=>{
          if(!document.querySelector('link[data-leaflet-css]')){
            const style=document.createElement('link');style.rel='stylesheet';style.href='https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css';style.dataset.leafletCss='true';document.head.appendChild(style);
          }
          const script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js';script.async=true;
          script.onload=()=>resolve();script.onerror=()=>reject(new Error('Leaflet konnte nicht geladen werden.'));
          document.head.appendChild(script);
        }).catch(error=>{leafletPromise=null;throw error;});
      }
      leafletPromise.then(()=>initializeSightingMap(context)).catch(()=>{
        if(activeSighting===context)$('sightingMap').innerHTML='<p class="map-offline-message">OpenStreetMap konnte nicht geladen werden. Stelle eine Internetverbindung her. Bereits gespeicherte Sichtungen kannst du weiter bearbeiten.</p>';
      });
      return;
    }
    if(sightingMap){sightingMap.remove();sightingMap=null;sightingMarker=null;}
    const current=locationCoordinates(context.selectedLocation);
    const legacy=locationCoordinates(context.legacyLocation);
    const point=current||legacy;
    const center=point?[point.lat,point.lon]:[-0.75,-90.5];
    const map=window.L.map('sightingMap',{scrollWheelZoom:true}).setView(center,point?13:7);
    sightingMap=map;
    const tileUrl=$('sightingMap').dataset.tileUrl;
    window.L.tileLayer(tileUrl,{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>'}).addTo(map);
    if(point)updateSightingMarker(point);
    map.on('click',event=>{
      if(activeSighting!==context)return;
      setSightingLocation(context,makeLocation(event.latlng.lat,event.latlng.lng,'map'));
    });
    window.setTimeout(()=>map.invalidateSize(),100);
  }
  function parseExifTiffGps(buffer,tiff,end) {
    const view=new DataView(buffer),littleEndian=String.fromCharCode(view.getUint8(tiff),view.getUint8(tiff+1))==='II';
    const order=String.fromCharCode(view.getUint8(tiff),view.getUint8(tiff+1));
    if((order!=='II'&&order!=='MM')||tiff+8>end)return null;
    const u16=offset=>offset>=tiff&&offset+2<=end?view.getUint16(offset,littleEndian):null;
    const u32=offset=>offset>=tiff&&offset+4<=end?view.getUint32(offset,littleEndian):null;
    if(u16(tiff+2)!==42)return null;
    const ifd0Offset=u32(tiff+4);
    if(ifd0Offset===null)return null;
    const ifd0=tiff+ifd0Offset,count=u16(ifd0);
    if(count===null||count>4096)return null;
    let gpsOffset=null;
    for(let index=0;index<count;index++){
      const entry=ifd0+2+index*12;
      if(entry+12>end)break;
      if(u16(entry)===0x8825){gpsOffset=u32(entry+8);break;}
    }
    if(gpsOffset===null)return null;
    const gpsIfd=tiff+gpsOffset,gpsCount=u16(gpsIfd);
    if(gpsCount===null||gpsCount>4096)return null;
    const entries=new Map();
    for(let index=0;index<gpsCount;index++){
      const entry=gpsIfd+2+index*12;
      if(entry+12>end)break;
      entries.set(u16(entry),{type:u16(entry+2),count:u32(entry+4),value:entry+8});
    }
    const ascii=tag=>{
      const item=entries.get(tag);if(!item||item.type!==2||!item.count)return '';
      const pointer=u32(item.value),offset=item.count<=4?item.value:tiff+pointer;
      if(offset<tiff||offset+item.count>end||item.count>64)return '';
      return String.fromCharCode(...new Uint8Array(buffer,offset,item.count)).replace(/\0/g,'').trim();
    };
    const rationals=tag=>{
      const item=entries.get(tag);if(!item||item.type!==5||item.count<3)return null;
      const pointer=u32(item.value);if(pointer===null)return null;
      const offset=tiff+pointer;if(offset<tiff||offset+24>end)return null;
      return [0,1,2].map(index=>{const numerator=u32(offset+index*8),denominator=u32(offset+index*8+4);return denominator?numerator/denominator:null;});
    };
    const latitude=rationals(2),longitude=rationals(4);
    if(!latitude||!longitude||latitude.some(value=>value===null)||longitude.some(value=>value===null))return null;
    const degrees=values=>values[0]+values[1]/60+values[2]/3600;
    const lat=degrees(latitude)*(ascii(1).toUpperCase()==='S'?-1:1);
    const lon=degrees(longitude)*(ascii(3).toUpperCase()==='W'?-1:1);
    return Math.abs(lat)<=90&&Math.abs(lon)<=180?{lat,lon}:null;
  }
  function readExifGps(file) {
    return file.arrayBuffer().then(buffer=>{
      const view=new DataView(buffer),limit=view.byteLength;
      if(limit<12)return null;
      if(view.getUint16(0,false)===0xffd8){
        let position=2;
        while(position+4<limit){
          if(view.getUint8(position)!==0xff){position++;continue;}
          let marker=view.getUint8(position+1);
          while(marker===0xff&&position+2<limit){position++;marker=view.getUint8(position+1);}
          if(marker===0xd9||marker===0xda)break;
          const segmentLength=view.getUint16(position+2,false),segmentStart=position+4,segmentEnd=position+2+segmentLength;
          if(segmentLength<2||segmentEnd>limit)break;
          if(marker===0xe1&&segmentLength>=14&&view.getUint32(segmentStart,false)===0x45786966&&view.getUint16(segmentStart+4,false)===0)return parseExifTiffGps(buffer,segmentStart+6,segmentEnd);
          position=segmentEnd;
        }
      }
      if(view.getUint16(0,false)===0x4949||view.getUint16(0,false)===0x4d4d){
        const tiffLocation=parseExifTiffGps(buffer,0,limit);
        if(tiffLocation)return tiffLocation;
      }
      const isPng=limit>8&&view.getUint32(0,false)===0x89504e47&&view.getUint32(4,false)===0x0d0a1a0a;
      if(isPng){
        let position=8;
        while(position+12<=limit){
          const length=view.getUint32(position,false),type=String.fromCharCode(view.getUint8(position+4),view.getUint8(position+5),view.getUint8(position+6),view.getUint8(position+7));
          const data=position+8,end=data+length;
          if(end>limit)break;
          if(type==='eXIf')return parseExifTiffGps(buffer,data,end);
          position=end+4;
        }
      }
      const isWebp=limit>12&&view.getUint32(0,false)===0x52494646&&view.getUint32(8,false)===0x57454250;
      if(isWebp){
        let position=12;
        while(position+8<=limit){
          const type=String.fromCharCode(view.getUint8(position),view.getUint8(position+1),view.getUint8(position+2),view.getUint8(position+3)),length=view.getUint32(position+4,true);
          const data=position+8,end=data+length;
          if(end>limit)break;
          if(type==='EXIF'){
            const hasExifPrefix=length>=6&&view.getUint32(data,false)===0x45786966&&view.getUint16(data+4,false)===0;
            return parseExifTiffGps(buffer,data+(hasExifPrefix?6:0),end);
          }
          position=end+(length%2);
        }
      }
      return null;
    }).catch(()=>null);
  }
  function compressSightingPhoto(file) {
    return new Promise((resolve,reject)=>{
      const objectUrl=URL.createObjectURL(file),image=new Image();
      image.onload=()=>{
        try{
          const maxSide=1152,scale=Math.min(1,maxSide/Math.max(image.naturalWidth,image.naturalHeight));
          let width=Math.max(1,Math.round(image.naturalWidth*scale)),height=Math.max(1,Math.round(image.naturalHeight*scale));
          const canvas=document.createElement('canvas'),context=canvas.getContext('2d');
          if(!context)throw new Error('Foto konnte nicht verarbeitet werden.');
          let dataUrl='';
          for(let attempt=0;attempt<5;attempt++){
            canvas.width=width;canvas.height=height;
            context.fillStyle='#fff';context.fillRect(0,0,width,height);context.drawImage(image,0,0,width,height);
            dataUrl=canvas.toDataURL('image/jpeg',attempt < 2 ? 0.74 : 0.6);
            if(dataUrl.length<=900000)break;
            width=Math.max(1,Math.round(width*.78));height=Math.max(1,Math.round(height*.78));
          }
          if(dataUrl.length>900000)throw new Error('Das Foto ist zu groß. Bitte ein kleineres Foto auswählen.');
          resolve(dataUrl);
        }catch(error){reject(error);}
        finally{URL.revokeObjectURL(objectUrl);}
      };
      image.onerror=()=>{URL.revokeObjectURL(objectUrl);reject(new Error('Dieses Bildformat kann nicht geöffnet werden.'));};
      image.src=objectUrl;
    });
  }
  function renderSightingPhoto(context) {
    if(activeSighting!==context)return;
    const preview=$('sightingPhotoPreview');
    preview.innerHTML=context.photo?`<img src="${esc(context.photo)}" alt="Hochgeladenes Sichtungsfoto"><button id="removeSightingPhoto" class="photo-remove-button" type="button">Foto entfernen</button>`:'';
    const remove=$('removeSightingPhoto');
    if(remove)remove.addEventListener('click',()=>{context.photo='';renderSightingPhoto(context);persistSighting(context);});
  }
  async function handleSightingPhoto(context,file) {
    if(!file||activeSighting!==context)return;
    try{
      const gps=await readExifGps(file);
      const photo=await compressSightingPhoto(file);
      if(activeSighting!==context)return;
      context.photo=photo;
      renderSightingPhoto(context);
      const saved=gps?setSightingLocation(context,makeLocation(gps.lat,gps.lon,'photo'),true):persistSighting(context);
      if(saved)showToast(gps?'Foto-GPS hat den Standort ersetzt.':'Foto zur Sichtung gespeichert.');
    }catch(error){showToast(error.message||'Foto konnte nicht geladen werden.');}
  }
  function photoHtml(s, className='') {
    const src = getPhoto(s);
    if (!src) return `<div class="image-placeholder ${className}">G</div>`;
    return `<img class="${className}" data-image-viewer src="${esc(src)}" alt="${esc(s.name)}" tabindex="0" role="button" aria-label="Bild von ${esc(s.name)} vergrößern" loading="lazy" onerror="this.outerHTML='<div class=&quot;image-placeholder&quot;>G</div>'">`;
  }
  function updateImageViewerTransform() {
    $('imageViewerImage').style.transform = `translate3d(${viewerOffset.x}px,${viewerOffset.y}px,0) scale(${viewerScale})`;
  }
  function setImageViewerScale(scale) {
    viewerScale = Math.min(5,Math.max(1,scale));
    if (viewerScale === 1) viewerOffset = {x:0,y:0};
    updateImageViewerTransform();
  }
  function openImageViewer(image) {
    $('imageViewerImage').src = image.currentSrc || image.src;
    $('imageViewerImage').alt = image.alt;
    $('imageViewerCaption').textContent = image.alt;
    viewerPointers.clear();
    viewerPinch = null;
    setImageViewerScale(1);
    $('imageViewer').showModal();
  }
  function bindImageViewer() {
    const stage = $('imageViewerStage');
    stage.addEventListener('pointerdown',event=>{
      if(event.target!==$('imageViewerImage'))return;
      event.preventDefault();
      stage.setPointerCapture(event.pointerId);
      viewerPointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
      if(viewerPointers.size===2){
        const [first,second]=[...viewerPointers.values()];
        viewerPinch={distance:Math.hypot(second.x-first.x,second.y-first.y),scale:viewerScale,offset:{...viewerOffset},center:{x:(first.x+second.x)/2,y:(first.y+second.y)/2}};
      }
    });
    stage.addEventListener('pointermove',event=>{
      if(!viewerPointers.has(event.pointerId))return;
      const previous=viewerPointers.get(event.pointerId);
      viewerPointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
      if(viewerPointers.size===2&&viewerPinch){
        const [first,second]=[...viewerPointers.values()];
        const distance=Math.hypot(second.x-first.x,second.y-first.y);
        const center={x:(first.x+second.x)/2,y:(first.y+second.y)/2};
        viewerScale=Math.min(5,Math.max(1,viewerPinch.scale*distance/viewerPinch.distance));
        viewerOffset={x:viewerPinch.offset.x+center.x-viewerPinch.center.x,y:viewerPinch.offset.y+center.y-viewerPinch.center.y};
        if(viewerScale===1)viewerOffset={x:0,y:0};
        updateImageViewerTransform();
      }else if(viewerScale>1){
        viewerOffset={x:viewerOffset.x+event.clientX-previous.x,y:viewerOffset.y+event.clientY-previous.y};
        updateImageViewerTransform();
      }
    });
    const endPointer=event=>{
      viewerPointers.delete(event.pointerId);
      viewerPinch=null;
      if(viewerPointers.size===1){
        const [remainingId,point]=[...viewerPointers.entries()][0];
        viewerPointers.set(remainingId,{...point});
      }
    };
    stage.addEventListener('pointerup',endPointer);
    stage.addEventListener('pointercancel',endPointer);
    stage.addEventListener('wheel',event=>{
      event.preventDefault();
      setImageViewerScale(viewerScale*(event.deltaY<0?1.2:1/1.2));
    },{passive:false});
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
    const islands = [...new Set(database.species.flatMap(s=>s.islands||[]).filter(i=>i!=='Alle Inseln'))].sort((a,b)=>a.localeCompare(b,'de'));
    $('groupFilter').innerHTML = '<option value="">Alle Tiergruppen</option>' + groups.map(g=>`<option value="${esc(g)}">${esc(g)}</option>`).join('');
    $('originFilter').innerHTML = '<option value="">Alle Herkünfte / Status</option>' + origins.map(o=>`<option value="${esc(o)}">${esc(o)}</option>`).join('');
    $('islandFilter').innerHTML = '<option value="">Keine Einschränkung</option>' + islands.map(i=>`<option value="${esc(i)}">${esc(i)}</option>`).join('') + '<option value="Alle Inseln">Alle Inseln</option>';
  }
  function visibleSpecies() {
    const q = $('searchInput').value.trim().toLocaleLowerCase('de');
    const group = $('groupFilter').value, origin = $('originFilter').value, island = $('islandFilter').value, seenFilter = $('seenFilter').value;
    return database.species.filter(s => {
      const searchable = [s.name,s.english,s.scientific,(s.synonyms||[]).join(' '),s.group,s.habitat,s.distribution,(s.islands||[]).join(' ')].join(' ').toLocaleLowerCase('de');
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
  function encounterRating(s) {
    const distribution = String(s.distribution || '').toLocaleLowerCase('de').replace(/nicht\s+(?:sehr\s+)?selten/g, '');
    if (/\b(?:sehr\s+)?selten\w*|\bgelegentlich\w*|\bunregelmäßig\w*|\bsaison\w*|\bdurchzügler\w*|\bbesucher\w*/.test(distribution)) {
      return {level:'low',label:'Eher selten'};
    }
    if (/\bhäufig(?!st)\w*/.test(distribution.replace(/\b(?:nicht|weniger)\s+häufig\w*/g, ''))) {
      return {level:'high',label:'Wahrscheinlich'};
    }
    return {level:'medium',label:'Möglich'};
  }
  function normalizeIsland(value) {
    return String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('de').trim();
  }
  function islandMatches(value, region) {
    const island = normalizeIsland(value);
    if (island === 'alle inseln') return true;
    if (island === 'zentrale inseln') return region.cluster === 'central';
    if (island === 'sudliche inseln') return region.cluster === 'south';
    return region.aliases.some(alias=>normalizeIsland(alias)===island);
  }
  function regionAtMapPoint(x,y) {
    let closest = null, closestScore = Infinity;
    MAP_REGIONS.forEach(region=>{
      const score=((x-region.x)/region.rx)**2+((y-region.y)/region.ry)**2;
      if(score<=1&&score<closestScore){closest=region;closestScore=score;}
    });
    return closest;
  }
  function setupMapControls() {
    $('mapIslandSelect').innerHTML = '<option value="">Punkt auf der Karte wählen</option>' +
      MAP_ISLAND_OPTIONS.map(region=>`<option value="${esc(region.key)}">${esc(region.name)}</option>`).join('');
  }
  function loadMapImage(src) {
    return new Promise((resolve,reject)=>{
      const image=new Image();
      image.onload=()=>resolve(image);
      image.onerror=()=>reject(new Error(`Kartenebene konnte nicht geladen werden: ${src}`));
      image.src=src;
    });
  }
  async function loadMapLayerData() {
    if(mapManifest&&mapAtlases.length)return;
    if(!mapAtlasPromise){
      mapAtlasPromise=(async()=>{
        const response=await fetch('./data/map-layers.json');
        if(!response.ok)throw new Error(`Kartenindex nicht geladen (${response.status})`);
        const manifest=await response.json();
        if(!Array.isArray(manifest.species)||manifest.species.length!==database.species.filter(s=>s.mapImage).length)throw new Error('Der Kartenindex passt nicht zur Arten-Datenbank.');
        const pageCount=Math.ceil(manifest.species.length/manifest.layersPerImage);
        const atlases=await Promise.all(Array.from({length:pageCount},(_,index)=>loadMapImage(`./assets/maps/population-layers-${index}.png`)));
        mapManifest=manifest;
        mapAtlases=atlases;
      })().catch(error=>{mapAtlasPromise=null;throw error;});
    }
    await mapAtlasPromise;
  }
  function atlasMapMatches(x,y,region) {
    const mapRect=$('mapBase').getBoundingClientRect();
    const gridX=Math.max(0,Math.min(mapManifest.width-1,Math.round(x/MAP_SIZE.width*(mapManifest.width-1))));
    const gridY=Math.max(0,Math.min(mapManifest.height-1,Math.round(y/MAP_SIZE.height*(mapManifest.height-1))));
    const radius=Math.max(3,Math.min(18,Math.round(9*MAP_SIZE.width/mapRect.width/2)));
    const left=Math.max(0,gridX-radius),top=Math.max(0,gridY-radius);
    const right=Math.min(mapManifest.width-1,gridX+radius),bottom=Math.min(mapManifest.height-1,gridY+radius);
    const width=right-left+1,height=bottom-top+1;
    if(!mapSampleCanvas)mapSampleCanvas=document.createElement('canvas');
    mapSampleCanvas.width=width;mapSampleCanvas.height=height;
    const context=mapSampleCanvas.getContext('2d',{willReadFrequently:true});
    const matches=[];
    mapManifest.species.forEach((entry,index)=>{
      const species=speciesById(entry.id);
      if(!species)return;
      if(region&&species.islands?.length&&!species.islands.some(island=>islandMatches(island,region)))return;
      if(!region&&species.islands?.length&&!species.islands.some(island=>normalizeIsland(island)==='alle inseln')&&!['Fische','Säugetiere','Vögel'].includes(species.group))return;
      const atlas=mapAtlases[Math.floor(index/mapManifest.layersPerImage)];
      const sourceY=(index%mapManifest.layersPerImage)*mapManifest.height+top;
      context.clearRect(0,0,width,height);
      context.drawImage(atlas,left,sourceY,width,height,0,0,width,height);
      const pixels=context.getImageData(0,0,width,height).data;
      let bestDistance=Infinity,bestColor='';
      const centerX=gridX-left,centerY=gridY-top;
      for(let py=0;py<height;py++)for(let px=0;px<width;px++){
        const pixel=(py*width+px)*4;
        if(!pixels[pixel+3])continue;
        const distance=(px-centerX)**2+(py-centerY)**2;
        if(distance>radius**2||distance>=bestDistance)continue;
        bestDistance=distance;
        const rgb=[pixels[pixel],pixels[pixel+1],pixels[pixel+2]];
        bestColor=entry.colors.reduce((best,color)=>{const c=color.slice(1).match(/.{2}/g).map(n=>parseInt(n,16));const d=(c[0]-rgb[0])**2+(c[1]-rgb[1])**2+(c[2]-rgb[2])**2;return d<best.distance?{color,distance:d}:best;},{color:'',distance:Infinity}).color;
      }
      if(bestColor)matches.push({species,color:bestColor});
    });
    return matches;
  }
  function renderMapResults() {
    if(!selectedMapPoint)return;
    const {region,results}=selectedMapPoint;
    const title=region?.name||'Kartenpunkt';
    $('mapResultTitle').textContent=title;
    $('mapDataWarning').textContent=mapLayerError;
    $('mapDataWarning').classList.toggle('hidden',!mapLayerError);
    const query=$('mapSearch').value.trim().toLocaleLowerCase('de');
    const visible=results.filter(({species})=>!query||[species.name,species.english,species.scientific,(species.synonyms||[]).join(' '),species.group].join(' ').toLocaleLowerCase('de').includes(query));
    $('mapResultCount').textContent=query?`${visible.length} / ${results.length} Arten`:`${results.length} ${results.length===1?'Art':'Arten'}`;
    if(!visible.length){
      $('mapSpeciesList').innerHTML=`<p class="map-empty">${results.length?'Keine passenden Tiere gefunden.':'Für diesen Ort sind keine Vorkommen hinterlegt.'}</p>`;
      return;
    }
    $('mapSpeciesList').innerHTML=visible.map(({species,color})=>`<button class="map-species-row" type="button" data-open="${esc(species.id)}">
      ${photoHtml(species,'map-species-thumb')}
      <span><span class="map-species-name">${esc(species.name)}</span><span class="map-species-scientific">${esc(species.scientific)}</span><span class="map-species-meta">${esc(species.group)} · ${color?'Atlas-Kartenmarkierung':'Inselvorkommen'}</span></span>
      ${color?`<span class="map-category" title="Farbkategorie der Atlas-Karte"><i style="--map-category:${esc(color)}"></i>Kartenfarbe</span>`:'<span class="card-arrow">↗</span>'}
    </button>`).join('');
  }
  async function selectMapPoint(x,y,region=regionAtMapPoint(x,y)) {
    selectedMapPoint={x,y,region,results:[]};
    mapLayerError='';
    $('mapPin').classList.remove('hidden');
    $('mapPin').style.left=`${x/MAP_SIZE.width*100}%`;
    $('mapPin').style.top=`${y/MAP_SIZE.height*100}%`;
    $('mapIslandSelect').value=region?.key||'';
    $('mapResultTitle').textContent=region?.name||'Kartenpunkt';
    $('mapResultCount').textContent='Wird geladen …';
    $('mapSpeciesList').innerHTML='<p class="map-empty">Atlas-Karten werden ausgewertet …</p>';
    try{
      await loadMapLayerData();
      const mapMatches=atlasMapMatches(x,y,region);
      const results=new Map();
      if(region)database.species.filter(species=>(species.islands||[]).some(island=>islandMatches(island,region))).forEach(species=>results.set(species.id,{species,color:''}));
      mapMatches.forEach(match=>{const previous=results.get(match.species.id);results.set(match.species.id,{species:match.species,color:match.color||previous?.color||''});});
      selectedMapPoint.results=[...results.values()].sort((a,b)=>a.species.name.localeCompare(b.species.name,'de'));
    }catch(error){
      mapLayerError='Die Atlas-Kartenebenen konnten nicht geladen werden. Angezeigt werden weiterhin die dokumentierten Inselvorkommen.';
      console.error('Atlas-Kartenebenen konnten nicht geladen werden:',error);
      if(region)selectedMapPoint.results=database.species.filter(species=>(species.islands||[]).some(island=>islandMatches(island,region))).map(species=>({species,color:''})).sort((a,b)=>a.species.name.localeCompare(b.species.name,'de'));
    }
    renderMapResults();
  }
  function cardTemplate(s) {
    const seen = Boolean(sightings[s.id]?.seen);
    const status = s.origin || 'Status offen';
    const encounter = encounterRating(s);
    const islands = sortIslands(s.islands);
    return `<article class="species-card" data-id="${esc(s.id)}" tabindex="0" role="button" aria-label="Details zu ${esc(s.name)} öffnen">
      <div class="card-image">${photoHtml(s)}<div class="card-badges"><span class="mini-badge">${esc(s.group)}</span></div>${seen?'<span class="seen-mark" title="Gesehen">✓</span>':''}</div>
      <div class="card-body"><div class="card-group">${esc(status)}</div><div class="card-title">${esc(s.name)}</div><div class="card-scientific">${esc(s.scientific)}</div><div class="card-encounter encounter-${encounter.level}" title="Qualitative Schätzung anhand der Verbreitungsangabe"><span class="encounter-light" aria-hidden="true"></span><span>${encounter.label}</span></div><div class="card-foot"><span class="card-location">${esc(islands.join(' · ') || (s.atlasPage ? 'Verbreitungskarte' : 'Feldführer'))}</span><span class="card-arrow">↗</span></div></div>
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
    if (view==='map'&&selectedMapPoint) renderMapResults();
    window.scrollTo({top:0,behavior:'smooth'});
  }
  function openDetail(id) {
    const s = speciesById(id); if (!s) return;
    const entry = sightings[id] || {seen:false,date:today(),location:'',notes:''};
    activeSighting=null;
    if(sightingMap){sightingMap.remove();sightingMap=null;sightingMarker=null;}
    const bookPages = s.fieldGuidePages || s.sourcePages || [];
    const srcPage = s.atlasPage ? `Galapagos Atlas (2026), S. ${esc(s.atlasPage)}${Number(s.atlasPage)%2===0?`–${Number(s.atlasPage)+1}`:''}` : `Wildlife of the Galápagos (2016), S. ${bookPages.length ? esc(bookPages.join(', ')) : 'keine Seitenangabe'}`;
    const photo = getPhoto(s);
    const photoBlock = photo ? `<img class="detail-photo" data-image-viewer src="${esc(photo)}" alt="${esc(s.name)}" tabindex="0" role="button" aria-label="Bild von ${esc(s.name)} vergrößern">` : `<div class="detail-photo image-placeholder">G</div>`;
    const photoCaption = s.photoSearchUrl && !photo && !s.photoRemote && !s.photos?.length
      ? `<p class="credit-caption">Kein lokal gespeichertes Foto · <a href="${esc(s.photoSearchUrl)}" target="_blank" rel="noopener">Exakte Art auf Wikimedia Commons suchen ↗</a> (Bildlizenz vor Nutzung prüfen).</p>`
      : s.imageCredit ? `<p class="credit-caption">Bildnachweis: ${esc(s.imageCredit)}${s.photoLicense ? ` · ${esc(s.photoLicense)}` : ''}${s.photoSourceUrl ? ` · <a href="${esc(s.photoSourceUrl)}" target="_blank" rel="noopener">Quelleninformation ↗</a>` : ''}</p>` : '';
    const galleryItems = (s.photos || []).filter(p => p.src && p.src !== photo).map(p => `<figure class="detail-gallery-item"><a href="${esc(p.src)}" target="_blank" rel="noopener" title="Bild in voller Größe öffnen"><img data-image-viewer src="${esc(p.src)}" alt="${esc(s.name)} – ${esc(p.caption || 'Bildtafel')}" tabindex="0" role="button" aria-label="Bild von ${esc(s.name)} vergrößern" loading="lazy"></a><figcaption>${esc(p.caption || p.source || 'Zusätzliches Bild')}${p.sourceUrl ? ` · <a href="${esc(p.sourceUrl)}" target="_blank" rel="noopener">Quelle ↗</a>` : ''}</figcaption></figure>`).join('');
    const galleryBlock = galleryItems ? `<section class="detail-gallery-section"><h3>Weitere Bilder</h3><div class="detail-gallery">${galleryItems}</div></section>` : '';
    const mapBlock = s.mapImage ? `<div class="detail-section"><h3>Verbreitung auf Galápagos</h3><img class="distribution-map" src="${esc(s.mapImage)}" alt="Verbreitungskarte für ${esc(s.name)}"><div class="map-caption">Verbreitungskarte aus dem Galapagos Atlas (2026), S. ${esc(s.atlasPage)}. Die Karte ist lokal gespeichert und offline verfügbar.</div></div>` : '';
    $('dialogCounter').textContent = `${s.group} · ${s.origin || 'Status nicht angegeben'}`;
    $('detailContent').innerHTML = `
      <div class="detail-hero"><div><div class="detail-badges"><span class="detail-badge">${esc(s.group)}</span><span class="detail-badge ${String(s.origin||'').startsWith('Eingeschleppt')?'status-introduced':''}">${esc(s.origin||'Status offen')}</span></div><h2>${esc(s.name)}</h2><div class="sci">${esc(s.scientific)}</div><div class="detail-lead">${esc(s.description||'Für diese Art liegen noch keine ausführlichen Beschreibungsdaten vor.')}</div></div><div>${photoBlock}${photoCaption}</div></div>
      ${galleryBlock}
      <div class="detail-layout"><div>
        <section class="detail-section"><h3>Lebensraum</h3><p>${esc(s.habitat||'Im vorliegenden Quellenmaterial nicht genauer beschrieben.')}</p></section>
        <section class="detail-section"><h3>Verbreitung</h3><p>${esc(s.distribution||'Siehe Verbreitungskarte bzw. weiterführende Quelle.')}</p>${(s.islands||[]).length?`<div class="detail-islands" style="margin-top:9px">${sortIslands(s.islands).map(i=>`<span class="island-tag">${esc(i)}</span>`).join('')}</div>`:''}</section>
        <section class="detail-section"><h3>Nahrung</h3><p>${esc(s.diet||'Im vorliegenden Quellenmaterial nicht genauer angegeben.')}</p></section>
        <section class="detail-section"><h3>Beobachtungstipp</h3><p>${esc(s.tip||'Achte auf den angegebenen Lebensraum und prüfe vor Ort die aktuellen Hinweise des Nationalparks.')}</p></section>
        ${s.fieldGuide?`<section class="detail-section"><h3>Ergänzung aus dem Naturführer</h3><p>${esc(s.fieldGuide)}</p></section>`:''}
        ${mapBlock}
      </div><div>
        <div class="sighting-card"><div class="sighting-head"><h3>Meine Sichtung</h3><label class="sighting-toggle"><input id="seenToggle" type="checkbox" ${entry.seen?'checked':''}> Gesehen</label></div>
          <div class="sighting-fields">
            <label>Datum<input id="sightingDate" type="date" value="${esc(entry.date||today())}"></label>
            <div class="sighting-location-field"><span class="sighting-field-label">Standort</span><p id="sightingLocationSummary" class="sighting-location-summary">${esc(formatStoredLocation(entry.location)||'Kein Standort ausgewählt')}</p><button id="useCurrentLocation" class="button button-outline location-current-button" type="button">Aktuellen Standort nutzen</button>
              <details id="sightingMapPanel" class="sighting-map-panel"><summary>Punkt auf OpenStreetMap wählen</summary><p class="map-selection-help">Klicke auf die Karte, um den Fundort festzulegen. Die Kartenauswahl benötigt eine Internetverbindung.</p><div id="sightingMap" class="sighting-map" data-tile-url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" role="application" aria-label="OpenStreetMap zur Auswahl eines Sichtungsorts"></div></details>
            </div>
            <label class="sighting-photo-field">Foto hochladen<input id="sightingPhotoFile" type="file" accept="image/*"><span class="photo-upload-help">GPS-Daten im Foto überschreiben den ausgewählten Standort.</span></label>
            <div id="sightingPhotoPreview" class="sighting-photo-preview"></div>
            <label class="sighting-notes-field">Notizen<textarea id="sightingNotes" placeholder="Besonderheiten, Verhalten …">${esc(entry.notes||'')}</textarea></label>
          </div>
        </div>
        ${!s.mapImage?mapBlock:''}
        <div class="detail-source"><strong>Quellen:</strong><br>${esc(srcPage)}${s.atlasPage && s.fieldGuidePages?.length?`<br>Fitter et al. (2016), ergänzende Hinweise S. ${esc(s.fieldGuidePages.join(', '))}.`:''}${(s.sources||[]).map(src=>`<br><a href="${esc(src.url)}" target="_blank" rel="noopener">${esc(src.label)} ↗</a>`).join('')}</div>
      </div></div>`;
    const dialog = $('speciesDialog');
    if (!dialog.open) dialog.showModal();
    bindSightingFields(s,entry);
  }
  function bindSightingFields(s,entry) {
    const storedCoordinates=locationCoordinates(entry.location);
    const context={id:s.id,selectedLocation:storedCoordinates?makeLocation(storedCoordinates.lat,storedCoordinates.lon,entry.location.source):null,legacyLocation:typeof entry.location==='string'?entry.location.trim():'',photo:typeof entry.photo==='string'&&entry.photo.startsWith('data:image/')?entry.photo:'',locating:false};
    activeSighting=context;
    const toggle=$('seenToggle'),date=$('sightingDate'),notes=$('sightingNotes');
    renderSightingLocation(context);
    renderSightingPhoto(context);
    [toggle,date,notes].forEach(el=>{el.addEventListener('change',()=>persistSighting(context));if(el===notes)el.addEventListener('blur',()=>persistSighting(context));});
    $('useCurrentLocation').addEventListener('click',()=>requestCurrentLocation(context,false));
    $('sightingMapPanel').addEventListener('toggle',event=>{if(event.target.open)initializeSightingMap(context);});
    $('sightingPhotoFile').addEventListener('change',event=>{
      const file=event.target.files?.[0];
      if(file)handleSightingPhoto(context,file);
      event.target.value='';
    });
  }
  function renderChecklist() {
    const items = database.species.filter(s=>sightings[s.id]?.seen).sort((a,b)=>(sightings[a.id].date||'').localeCompare(sightings[b.id].date||''));
    const byGroup = {};
    items.forEach(s=>byGroup[s.group]=(byGroup[s.group]||0)+1);
    $('checklistSummary').innerHTML = `<div class="summary-tile"><strong>${items.length}</strong><span>Arten abgehakt</span></div><div class="summary-tile"><strong>${Object.keys(byGroup).length}</strong><span>Tiergruppen entdeckt</span></div><div class="summary-tile"><strong>${database.species.length-items.length}</strong><span>Arten noch offen</span></div>`;
    if (!items.length) {$('checklistList').innerHTML='<div class="empty-checklist">Noch keine Sichtungen eingetragen.<br>Öffne eine Art im Lexikon und setze „Gesehen“.</div>';return;}
    $('checklistList').innerHTML = items.map(s=>`<div class="check-row" data-open="${esc(s.id)}">${sightings[s.id].photo?`<img class="check-thumb" src="${esc(sightings[s.id].photo)}" alt="Sichtungsfoto von ${esc(s.name)}">`:photoHtml(s,'check-thumb')}<div><div class="check-name">${esc(s.name)}</div><div class="check-meta">${esc(formatStoredLocation(sightings[s.id].location)||s.group)}${sightings[s.id].notes?' · '+esc(sightings[s.id].notes.slice(0,60)):''}</div></div><div class="check-date">${esc(sightings[s.id].date||'')}</div></div>`).join('');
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
        const valid={};Object.entries(data).forEach(([id,v])=>{if(speciesById(id)&&v&&typeof v==='object')valid[id]={seen:Boolean(v.seen),date:String(v.date||''),location:normalizeImportedLocation(v.location),notes:String(v.notes||''),photo:typeof v.photo==='string'&&v.photo.startsWith('data:image/')?v.photo:''};});
        sightings={...sightings,...valid};saveSightings();renderSpecies();renderChecklist();showToast(`${Object.keys(valid).length} Sichtungen importiert.`);
      }catch(e){showToast('Import fehlgeschlagen: ungültige JSON-Datei.');}
    };reader.readAsText(file);file.value='';
  }
  function resetFilters(){quickOrigin='';$('searchInput').value='';$('groupFilter').value='';$('originFilter').value='';$('islandFilter').value='';$('seenFilter').value='all';document.querySelectorAll('.chip').forEach(c=>c.classList.toggle('active',c.dataset.quick==='all'));saveFilters();renderSpecies();}
  function setupEvents(){
    document.querySelectorAll('.tab').forEach(t=>t.addEventListener('click',()=>changeView(t.dataset.view)));
    ['searchInput','groupFilter','originFilter','islandFilter','seenFilter'].forEach(id=>$(id).addEventListener('input',()=>{quickOrigin='';document.querySelectorAll('.chip').forEach(c=>c.classList.remove('active'));saveFilters();renderSpecies();}));
    document.querySelectorAll('.chip').forEach(c=>c.addEventListener('click',()=>{document.querySelectorAll('.chip').forEach(x=>x.classList.toggle('active',x===c));quickOrigin='';$('searchInput').value='';$('originFilter').value='';$('seenFilter').value='all';if(c.dataset.quick==='seen')$('seenFilter').value='seen';if(c.dataset.quick==='notSeen')$('seenFilter').value='notSeen';if(c.dataset.quick==='endemic')quickOrigin='endemic';if(c.dataset.quick==='introduced')quickOrigin='introduced';saveFilters();renderSpecies();}));
    $('speciesGrid').addEventListener('click',e=>{const image=e.target.closest('img[data-image-viewer]');if(image){e.stopPropagation();openImageViewer(image);return;}const card=e.target.closest('[data-id]');if(card)openDetail(card.dataset.id);});
    $('speciesGrid').addEventListener('keydown',e=>{if(e.target.matches('img[data-image-viewer]')&&(e.key==='Enter'||e.key===' ')){e.preventDefault();e.stopPropagation();openImageViewer(e.target);return;}if((e.key==='Enter'||e.key===' ')&&e.target.matches('[data-id]')){e.preventDefault();openDetail(e.target.dataset.id);}});
    $('checklistList').addEventListener('click',e=>{const row=e.target.closest('[data-open]');if(row)openDetail(row.dataset.open);});
    $('mapCanvas').addEventListener('click',e=>{const rect=$('mapBase').getBoundingClientRect();selectMapPoint((e.clientX-rect.left)/rect.width*MAP_SIZE.width,(e.clientY-rect.top)/rect.height*MAP_SIZE.height);});
    $('mapCanvas').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();const region=MAP_ISLAND_OPTIONS[0],point=MAP_REGIONS.find(item=>item.key===region.key);selectMapPoint(point.x,point.y,region);}});
    $('mapIslandSelect').addEventListener('change',e=>{const region=MAP_ISLAND_OPTIONS.find(item=>item.key===e.target.value);if(region)selectMapPoint(region.x,region.y,region);});
    $('mapSearch').addEventListener('input',()=>{if(selectedMapPoint)renderMapResults();});
    $('mapSpeciesList').addEventListener('click',e=>{const row=e.target.closest('[data-open]');if(row)openDetail(row.dataset.open);});
    $('closeDialog').addEventListener('click',()=>$('speciesDialog').close());
    $('detailContent').addEventListener('click',e=>{const image=e.target.closest('img[data-image-viewer]');if(image){e.preventDefault();openImageViewer(image);}});
    $('detailContent').addEventListener('keydown',e=>{if(e.target.matches('img[data-image-viewer]')&&(e.key==='Enter'||e.key===' ')){e.preventDefault();openImageViewer(e.target);}});
    $('speciesDialog').addEventListener('click',e=>{if(e.target===$('speciesDialog'))$('speciesDialog').close();});
    $('closeImageViewer').addEventListener('click',()=>$('imageViewer').close());
    $('imageViewer').addEventListener('click',e=>{if(e.target===$('imageViewer'))$('imageViewer').close();});
    $('imageZoomIn').addEventListener('click',()=>setImageViewerScale(viewerScale*1.5));
    $('imageZoomOut').addEventListener('click',()=>setImageViewerScale(viewerScale/1.5));
    $('imageZoomReset').addEventListener('click',()=>setImageViewerScale(1));
    bindImageViewer();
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
      $('progressText').textContent=`0 / ${database.species.length}`;setupFilters();restoreFilters();setupMapControls();setupEvents();renderSpecies();updateProgress();updateNetwork();renderAbout();
      if('serviceWorker' in navigator){navigator.serviceWorker.register('./sw.js').catch(()=>{});}
    }catch(e){document.querySelector('main').innerHTML='<section class="empty-state"><h3>Daten konnten nicht geladen werden</h3><p>Bitte die App über einen lokalen Webserver oder eine HTTPS-Adresse öffnen – nicht direkt als Datei.</p></section>';}
  }
  init();
})();
