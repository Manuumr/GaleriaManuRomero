const app=document.querySelector('#app');
const params=new URLSearchParams(location.search);
const slug=params.get('g');
const asset=(id,w=900)=>`https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w${w}`;
const original=(id)=>`https://drive.google.com/uc?export=download&id=${encodeURIComponent(id)}`;
const esc=(s)=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function showError(message){app.innerHTML=`<p class="state">${esc(message)}</p>`}
if(!slug||!/^[a-zA-Z0-9_-]{8,80}$/.test(slug))showError('Enlace de galería no válido.');
else fetch(`./galleries/${encodeURIComponent(slug)}.json`,{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('notfound');return r.json()}).then(data=>render(data)).catch(()=>showError('No se pudo abrir esta galería. Comprueba el enlace o pide uno nuevo.'));
function render(data){
 document.title=`${data.name} | Manu Romero`;
 const photos=data.photos||[];
 if(!photos.length)return showError('Esta galería todavía no tiene fotografías.');
 app.innerHTML=`<section class="hero"><p class="eyebrow">Galería</p><h1>${esc(data.name)}</h1><p class="count">${photos.length} fotografías</p></section><div class="tools"><span>Selecciona fotos para descargarlas</span><button id="all">Seleccionar todas</button></div><section class="grid">${photos.map((p,i)=>`<button class="tile" data-index="${i}" aria-label="Abrir fotografía ${i+1}"><img loading="lazy" decoding="async" src="${esc(asset(p.id,700))}" alt="${esc(p.name)}"><span class="pick">✓</span></button>`).join('')}</section><div class="selection" id="selection" hidden><span id="selected-count"></span><button id="download-selected">Descargar seleccionadas</button><a id="download-all" href="${esc(data.driveFolderUrl)}" target="_blank" rel="noopener">Ver y descargar originales en Drive</a></div><div class="viewer" id="viewer" hidden><div class="viewerbar"><span id="position"></span><button id="close">Cerrar</button></div><img id="large" alt=""><div class="controls"><button id="prev">←</button><a id="single" download>Descargar original</a><button id="next">→</button></div></div>`;
 const selected=new Set();let current=0;
 const tiles=[...document.querySelectorAll('.tile')];
 function update(){document.querySelector('#selected-count').textContent=`${selected.size} seleccionada${selected.size===1?'':'s'}`;document.querySelector('#selection').hidden=!selected.size;tiles.forEach((b,i)=>b.classList.toggle('chosen',selected.has(i)))}
 function open(i){current=i;const p=photos[i];document.querySelector('#large').src=asset(p.id,2400);document.querySelector('#position').textContent=`${i+1} / ${photos.length}`;document.querySelector('#single').href=original(p.id);document.querySelector('#viewer').hidden=false}
 tiles.forEach((b,i)=>b.addEventListener('click',e=>{if(e.target.closest('.pick')){selected.has(i)?selected.delete(i):selected.add(i);update()}else open(i)}));
 document.querySelector('#all').onclick=()=>{if(selected.size===photos.length)selected.clear();else photos.forEach((_,i)=>selected.add(i));update()};
 document.querySelector('#download-selected').onclick=()=>{[...selected].forEach((i,n)=>setTimeout(()=>{const a=document.createElement('a');a.href=original(photos[i].id);a.download=photos[i].name;document.body.append(a);a.click();a.remove()},n*350))};
 document.querySelector('#close').onclick=()=>document.querySelector('#viewer').hidden=true;
 document.querySelector('#prev').onclick=()=>open((current+photos.length-1)%photos.length);
 document.querySelector('#next').onclick=()=>open((current+1)%photos.length);
 document.addEventListener('keydown',e=>{if(document.querySelector('#viewer').hidden)return;if(e.key==='Escape')document.querySelector('#viewer').hidden=true;if(e.key==='ArrowLeft')document.querySelector('#prev').click();if(e.key==='ArrowRight')document.querySelector('#next').click()});
}
