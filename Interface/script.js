let API_BASE = localStorage.getItem('ftApiBase') || 'http://localhost:5029/api';
document.getElementById('apiBase').value = API_BASE;

// ---------- Navigation ----------
document.querySelectorAll('.nav-item').forEach(btn => {
  btn.addEventListener('click', () => switchView(btn.dataset.view));
});
document.querySelectorAll('[data-goto]').forEach(btn => {
  btn.addEventListener('click', () => switchView(btn.dataset.goto));
});

const titles = {
  dashboard: ['Tableau de bord', "Vue d'ensemble de la traçabilité"],
  suppliers: ['Fournisseurs', 'Gestion des fournisseurs'],
  rawMaterials: ['Matières premières', 'Lots reçus et leur statut'],
  finishedProducts: ['Produits finis', 'Lots fabriqués'],
  links: ['Liens de traçabilité', 'Relier matières premières et produits finis']
};

function switchView(view) {
  document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.view === view));
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === `view-${view}`));
  document.getElementById('pageTitle').textContent = titles[view][0];
  document.getElementById('pageSubtitle').textContent = titles[view][1];
}

// ---------- Config API ----------
document.getElementById('configBtn').addEventListener('click', () => {
  document.getElementById('configRow').hidden = !document.getElementById('configRow').hidden;
});
document.getElementById('saveApiBtn').addEventListener('click', () => {
  API_BASE = document.getElementById('apiBase').value.trim().replace(/\/$/, '');
  localStorage.setItem('ftApiBase', API_BASE);
  showMsg("URL de l'API mise à jour.", 'success');
  document.getElementById('configRow').hidden = true;
  refreshAll();
});

function showMsg(text, type) {
  const el = document.getElementById('globalMsg');
  el.textContent = text;
  el.className = 'msg ' + type;
  setTimeout(() => { el.className = 'msg'; }, 4000);
}

function setApiStatus(ok) {
  document.getElementById('apiDot').classList.toggle('ok', ok);
  document.getElementById('apiStatusText').textContent = ok ? 'API connectée' : 'API injoignable';
}

function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

function fmtDate(d) {
  return d ? new Date(d).toLocaleDateString('fr-FR') : '';
}

function statusPill(status) {
  const map = { 'Conforme': 'ok', 'Non conforme': 'bad', 'En attente': 'warn', 'Disponible': 'ok', 'Épuisé': 'warn', 'Bloqué': 'bad'};
  const cls = map[status] || 'ok';
  return `<span class="status-pill ${cls}">${escapeHtml(status)}</span>`;
}

async function apiFetch(path, options = {}) {
  const res = await fetch(API_BASE + path, { headers: { 'Content-Type': 'application/json' }, ...options });
  setApiStatus(true);
  if (!res.ok) {
    let detail = '';
    try { detail = await res.text(); } catch (e) {}
    throw new Error(`Erreur ${res.status} : ${detail || res.statusText}`);
  }
  if (res.status === 204) return null;
  return res.json();
}

// ---------- Suppliers ----------
async function loadSuppliers() {
  try {
    const items = await apiFetch('/Suppliers');
    document.getElementById('stat-suppliers').textContent = items.length;
    renderSuppliers(items, 'list-suppliers');
  } catch (e) {
    setApiStatus(false);
    document.getElementById('list-suppliers').innerHTML = `<div class="empty">${escapeHtml(e.message)}</div>`;
  }
}
function renderSuppliers(items, targetId) {
  const el = document.getElementById(targetId);
  if (!items.length) { el.innerHTML = '<div class="empty">Aucun fournisseur.</div>'; return; }
  el.innerHTML = `<table><tr><th>ID</th><th>Nom</th><th>Email</th><th>Téléphone</th><th>Adresse</th><th></th></tr>
    ${items.map(s => `<tr><td>${s.id}</td><td>${escapeHtml(s.name)}</td><td>${escapeHtml(s.contactEmail)}</td><td>${escapeHtml(s.phone)}</td><td>${escapeHtml(s.address)}</td>
      <td class="actions"><button onclick="deleteItem('/Suppliers', ${s.id}, loadSuppliers)">Supprimer</button></td></tr>`).join('')}</table>`;
}
document.getElementById('supplierForm').addEventListener('submit', async e => {
  e.preventDefault();
  try {
    await apiFetch('/Suppliers', { method: 'POST', body: JSON.stringify({
      name: document.getElementById('sp-name').value,
      contactEmail: document.getElementById('sp-email').value,
      phone: Number(document.getElementById('sp-phone').value),
      address: document.getElementById('sp-address').value
    })});
    showMsg('Fournisseur ajouté.', 'success');
    e.target.reset();
    loadSuppliers();
  } catch (err) { showMsg(err.message, 'error'); }
});

// ---------- Raw Materials ----------
async function loadRawMaterials() {
  try {
    const items = await apiFetch('/RawMaterials');
    document.getElementById('stat-rawMaterials').textContent = items.length;
    renderRawMaterials(items, 'list-rawMaterials');
    renderRawMaterials(items.slice(-5).reverse(), 'dash-rawMaterials');
  } catch (e) {
    setApiStatus(false);
    document.getElementById('list-rawMaterials').innerHTML = `<div class="empty">${escapeHtml(e.message)}</div>`;
    document.getElementById('dash-rawMaterials').innerHTML = `<div class="empty">Impossible de charger.</div>`;
  }
}
function renderRawMaterials(items, targetId) {
  const el = document.getElementById(targetId);
  if (!items.length) { el.innerHTML = '<div class="empty">Aucune matière première.</div>'; return; }
  const showActions = targetId === 'list-rawMaterials';
  el.innerHTML = `<table><tr><th>ID</th><th>Nom</th><th>Lot</th><th>Réception</th><th>Péremption</th><th>Statut</th><th>Fourn.</th>${showActions ? '<th></th>' : ''}</tr>
    ${items.map(r => `<tr><td>${r.id}</td><td>${escapeHtml(r.name)}</td><td>${escapeHtml(r.batchNumber)}</td><td>${fmtDate(r.receptionDate)}</td><td>${fmtDate(r.expiryDate)}</td><td>${statusPill(r.status)}</td><td>${r.supplierId}</td>
      ${showActions ? `<td class="actions"><button onclick="deleteItem('/RawMaterials', ${r.id}, loadRawMaterials)">Supprimer</button></td>` : ''}</tr>`).join('')}</table>`;
}
document.getElementById('rawMaterialForm').addEventListener('submit', async e => {
  e.preventDefault();
  try {
    await apiFetch('/RawMaterials', { method: 'POST', body: JSON.stringify({
      name: document.getElementById('rm-name').value,
      batchNumber: document.getElementById('rm-batch').value,
      receptionDate: document.getElementById('rm-reception').value,
      expiryDate: document.getElementById('rm-expiry').value,
      status: document.getElementById('rm-status').value,
      supplierId: Number(document.getElementById('rm-supplier').value)
    })});
    showMsg('Matière première ajoutée.', 'success');
    e.target.reset();
    loadRawMaterials();
  } catch (err) { showMsg(err.message, 'error'); }
});

// ---------- Finished Products ----------
async function loadFinishedProducts() {
  try {
    const items = await apiFetch('/FinishedProducts');
    document.getElementById('stat-finishedProducts').textContent = items.length;
    renderFinishedProducts(items, 'list-finishedProducts');
    renderFinishedProducts(items.slice(-5).reverse(), 'dash-finishedProducts');
  } catch (e) {
    setApiStatus(false);
    document.getElementById('list-finishedProducts').innerHTML = `<div class="empty">${escapeHtml(e.message)}</div>`;
    document.getElementById('dash-finishedProducts').innerHTML = `<div class="empty">Impossible de charger.</div>`;
  }
}
function renderFinishedProducts(items, targetId) {
  const el = document.getElementById(targetId);
  if (!items.length) { el.innerHTML = '<div class="empty">Aucun produit fini.</div>'; return; }
  const showActions = targetId === 'list-finishedProducts';
  el.innerHTML = `<table><tr><th>ID</th><th>Nom</th><th>Lot interne</th><th>Production</th><th>Quantité</th>${showActions ? '<th></th>' : ''}</tr>
    ${items.map(p => `<tr><td>${p.id}</td><td>${escapeHtml(p.name)}</td><td>${escapeHtml(p.internalBatchNumber)}</td><td>${fmtDate(p.productionDate)}</td><td>${p.quantity}</td>
      ${showActions ? `<td class="actions"><button onclick="deleteItem('/FinishedProducts', ${p.id}, loadFinishedProducts)">Supprimer</button></td>` : ''}</tr>`).join('')}</table>`;
}
document.getElementById('finishedProductForm').addEventListener('submit', async e => {
  e.preventDefault();
  try {
    await apiFetch('/FinishedProducts', { method: 'POST', body: JSON.stringify({
      name: document.getElementById('fp-name').value,
      internalBatchNumber: document.getElementById('fp-batch').value,
      productionDate: document.getElementById('fp-date').value,
      quantity: Number(document.getElementById('fp-qty').value)
    })});
    showMsg('Produit fini ajouté.', 'success');
    e.target.reset();
    loadFinishedProducts();
  } catch (err) { showMsg(err.message, 'error'); }
});

// ---------- Traceability Links ----------
async function loadLinks() {
  try {
    const items = await apiFetch('/TraceabilityLinks');
    document.getElementById('stat-links').textContent = items.length;
    renderLinks(items, 'list-links');
    renderLinks(items.slice(-5).reverse(), 'dash-links');
  } catch (e) {
    setApiStatus(false);
    document.getElementById('list-links').innerHTML = `<div class="empty">${escapeHtml(e.message)}</div>`;
    document.getElementById('dash-links').innerHTML = `<div class="empty">Impossible de charger.</div>`;
  }
}
function renderLinks(items, targetId) {
  const el = document.getElementById(targetId);
  if (!items.length) { el.innerHTML = '<div class="empty">Aucun lien.</div>'; return; }
  el.innerHTML = `<table><tr><th>ID</th><th>Produit fini</th><th>Matière première</th><th>Quantité</th></tr>
    ${items.map(l => `<tr><td>${l.id}</td><td>${l.finishedProductId}</td><td>${l.rawMaterialId}</td><td>${l.quantityUsed}</td></tr>`).join('')}</table>`;
}
document.getElementById('linkForm').addEventListener('submit', async e => {
  e.preventDefault();
  try {
    await apiFetch('/TraceabilityLinks', { method: 'POST', body: JSON.stringify({
      finishedProductId: Number(document.getElementById('tl-fp').value),
      rawMaterialId: Number(document.getElementById('tl-rm').value),
      quantityUsed: Number(document.getElementById('tl-qty').value)
    })});
    showMsg('Lien de traçabilité créé.', 'success');
    e.target.reset();
    loadLinks();
  } catch (err) { showMsg(err.message, 'error'); }
});

// Recherche par produit fini
document.getElementById('searchByProductForm').addEventListener('submit', async e => {
  e.preventDefault();
  const id = document.getElementById('search-fp').value;
  const el = document.getElementById('search-fp-result');
  try {
    const items = await apiFetch(`/TraceabilityLinks/product/${id}`);
    el.innerHTML = `<table><tr><th>Matière première</th><th>Lot</th><th>Quantité</th></tr>
      ${items.map(r => `<tr><td>${escapeHtml(r.rawMaterialName)}</td><td>${escapeHtml(r.batchNumber)}</td><td>${r.quantityUsed}</td></tr>`).join('')}</table>`;
  } catch (err) { el.innerHTML = `<div class="empty">${escapeHtml(err.message)}</div>`; }
});

// Recherche par matière première
document.getElementById('searchByMaterialForm').addEventListener('submit', async e => {
  e.preventDefault();
  const id = document.getElementById('search-rm').value;
  const el = document.getElementById('search-rm-result');
  try {
    const items = await apiFetch(`/TraceabilityLinks/rawmaterial/${id}`);
    el.innerHTML = `<table><tr><th>Produit fini</th><th>Lot interne</th><th>Quantité</th></tr>
      ${items.map(r => `<tr><td>${escapeHtml(r.finishedProductName)}</td><td>${escapeHtml(r.internalBatchNumber)}</td><td>${r.quantityUsed}</td></tr>`).join('')}</table>`;
  } catch (err) { el.innerHTML = `<div class="empty">${escapeHtml(err.message)}</div>`; }
});

// Traçabilité rapide (tableau de bord)
document.getElementById('quickTraceForm').addEventListener('submit', async e => {
  e.preventDefault();
  const id = document.getElementById('quickTraceId').value;
  const el = document.getElementById('quickTraceResult');
  try {
    const items = await apiFetch(`/TraceabilityLinks/rawmaterial/${id}`);
    el.innerHTML = `<table><tr><th>Produit fini</th><th>Quantité</th></tr>
      ${items.map(r => `<tr><td>${escapeHtml(r.finishedProductName)}</td><td>${r.quantityUsed}</td></tr>`).join('')}</table>`;
  } catch (err) { el.innerHTML = `<div class="empty">${escapeHtml(err.message)}</div>`; }
});

// ---------- Delete générique ----------
async function deleteItem(path, id, reload) {
  if (!confirm('Confirmer la suppression ?')) return;
  try {
    await apiFetch(`${path}/${id}`, { method: 'DELETE' });
    showMsg('Élément supprimé.', 'success');
    reload();
    loadAllStats();
  } catch (e) { showMsg(e.message, 'error'); }
}

// ---------- Init ----------
function refreshAll() {
  loadSuppliers();
  loadRawMaterials();
  loadFinishedProducts();
  loadLinks();
}
function loadAllStats() { refreshAll(); }
refreshAll();