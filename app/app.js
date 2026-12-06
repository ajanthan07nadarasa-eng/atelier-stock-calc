/*
 * Atelier Stock Calc - interface.
 * Ce fichier ne contient aucune règle de calcul ni de validation métier : tout passe par AtelierCore.
 * Aucun texte venant de l'utilisateur n'est inséré comme du HTML : seulement textContent, value et setAttribute.
 */
(function () {
  'use strict';

  var C = AtelierCore;
  var NB = ' ';

  // ------------------------------------------------------------------ état de l'interface
  var appEl = document.getElementById('app');
  var state = null;
  var mode = 'normal';
  var storage = null;
  var lastRaw = null;
  var recoveryRaw = null;
  var remindDismissed = false;
  var historyLimit = 50;
  var currentSection = 'dashboard';
  var adjustTarget = null;
  var editingMaterialId = null;
  var editingProductId = null;
  var pendingAccept = null;

  var SECTIONS = ['dashboard', 'materials', 'products', 'production', 'sales', 'history', 'data', 'settings'];

  // ------------------------------------------------------------------ utilitaires DOM
  function $(id) { return document.getElementById(id); }
  function qs(sel, root) { return (root || document).querySelector(sel); }
  function qsa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function clear(node) { while (node.firstChild) { node.removeChild(node.firstChild); } }
  function mk(tag, text, attrs) {
    var e = document.createElement(tag);
    if (text !== undefined && text !== null) { e.textContent = text; }
    if (attrs) {
      Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    }
    return e;
  }
  function nowIso() { return new Date().toISOString(); }
  function byName(a, b) { return a.name.localeCompare(b.name, 'fr'); }
  function unitLabel(u) { return C.UNITS[u] ? C.UNITS[u].label : u; }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function fileStamp() {
    var d = new Date();
    return d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + '-' + pad2(d.getHours()) + pad2(d.getMinutes()) + pad2(d.getSeconds());
  }
  function sorted(list) { return list.slice().sort(byName); }
  function findById(list, id) {
    for (var i = 0; i < list.length; i++) { if (list[i].id === id) { return list[i]; } }
    return null;
  }

  function td(text, field, cls) {
    var c = mk('td', text);
    if (field) { c.setAttribute('data-field', field); }
    if (cls) { c.className = cls; }
    return c;
  }
  function statusBadge(status) {
    var label = status === 'out' ? 'Épuisé' : (status === 'low' ? 'Stock bas' : 'Stock normal');
    return mk('span', label, { 'class': 'status', 'data-status': status });
  }
  var MARGIN_LABELS = {
    none: 'Prix de vente non renseigné',
    loss: 'Vente à perte',
    below_target: 'Sous le prix conseillé',
    on_target: 'Objectif atteint'
  };
  function marginBadge(status) {
    return mk('span', MARGIN_LABELS[status] || '—', { 'class': 'status', 'data-margin-status': status });
  }
  function setEmpty(name, visible) {
    qsa('[data-empty="' + name + '"]').forEach(function (e) { e.hidden = !visible; });
  }

  // ------------------------------------------------------------------ messages
  function showMessage(type, text) {
    var area = $('message-area');
    area.setAttribute('data-message-type', type);
    area.setAttribute('role', type === 'error' ? 'alert' : 'status');
    $('message-text').textContent = text;
    area.hidden = false;
  }
  function hideMessage() { $('message-area').hidden = true; }

  // ------------------------------------------------------------------ erreurs de formulaire
  function clearErrors(root) {
    qsa('[data-error-for]', root).forEach(function (e) { e.textContent = ''; });
    qsa('[aria-invalid]', root).forEach(function (e) { e.removeAttribute('aria-invalid'); });
    qsa('.line-error', root).forEach(function (e) { e.textContent = ''; });
  }
  function setFieldError(root, key, text) {
    var holder = qs('[data-error-for="' + key + '"]', root);
    if (holder) { holder.textContent = text; }
    var input = $(key);
    if (input && root.contains(input)) { input.setAttribute('aria-invalid', 'true'); }
  }
  /* errors : liste {code, field, message} ; mapFn : nom de champ du noyau -> clé d'élément (ou null) */
  function applyErrors(root, errors, mapFn, formKey) {
    var first = null;
    errors.forEach(function (er) {
      var key = er.field ? mapFn(er.field) : null;
      if (!key) { key = formKey; }
      setFieldError(root, key, er.message);
      if (!first && key !== formKey && $(key)) { first = key; }
    });
    if (first) { $(first).focus(); }
  }
  function reportFailure(root, formKey, err) {
    if (err.code === 'STORAGE_CONFLICT') { enterConflict(err.message); return; }
    setFieldError(root, formKey, err.message);
  }

  // ------------------------------------------------------------------ lecture de nombres
  /* Renvoie {value} ou {error:{code,field,message}} ; key = id de l'élément de saisie */
  function readNumber(key, required) {
    var r = C.parseDecimal($(key).value);
    if (!r.ok) {
      var e = r.errors[0];
      return { error: { code: e.code, field: key, message: e.message } };
    }
    if (r.value === null) {
      if (required) { return { error: { code: 'NUMBER_REQUIRED', field: key, message: C.MESSAGES.NUMBER_REQUIRED } }; }
      return { value: null };
    }
    return { value: r.value };
  }

  // ------------------------------------------------------------------ dialogues
  /* Décrit l'élément déclencheur par un sélecteur, pour le retrouver si l'affichage est reconstruit. */
  function openerSelector(el) {
    if (!el || el === document.body) { return null; }
    var act = el.closest ? el.closest('[data-action]') : null;
    var row = act ? act.closest('tr') : null;
    var table = row ? row.closest('table') : null;
    if (act && row && table && table.id) {
      var rid = row.getAttribute('data-material-id') || row.getAttribute('data-product-id');
      if (rid) { return '#' + table.id + ' tr[data-material-id="' + rid + '"] [data-action="' + act.getAttribute('data-action') + '"], #' + table.id + ' tr[data-product-id="' + rid + '"] [data-action="' + act.getAttribute('data-action') + '"]'; }
    }
    return el.id ? '#' + el.id : null;
  }
  function focusAfterClose(dlg) {
    var o = dlg._opener;
    var sel = dlg._openerSel;
    dlg._opener = null;
    dlg._openerSel = null;
    if (o && o.isConnected && typeof o.focus === 'function') { o.focus(); return; }
    var again = sel ? qs(sel) : null;
    if (again) { again.focus(); return; }
    var h = $('h-' + currentSection);
    if (h) { h.setAttribute('tabindex', '-1'); h.focus(); }
  }
  function openDialog(dlg) {
    dlg._opener = document.activeElement;
    dlg._openerSel = openerSelector(document.activeElement);
    dlg.showModal();
  }
  function wireDialogFocus(dlg) {
    dlg.addEventListener('close', function () { focusAfterClose(dlg); });
  }

  function openConfirmDialog(kind, title, message, acceptLabel, onAccept) {
    var dlg = $('confirm-dialog');
    dlg.setAttribute('data-confirm-kind', kind);
    $('confirm-title').textContent = title;
    $('confirm-message').textContent = message;
    $('confirm-accept').textContent = acceptLabel;
    pendingAccept = onAccept;
    openDialog(dlg);
    $('confirm-cancel').focus();
  }

  // ------------------------------------------------------------------ persistance
  /* Enregistre le nouvel état ; renvoie null en cas de succès, sinon l'erreur (état inchangé). */
  function commit(newState) {
    if (mode === 'normal' && storage) {
      var r = C.saveToStorage(storage, newState, nowIso(), lastRaw);
      if (!r.ok) { return r.errors[0]; }
      lastRaw = r.raw;
    }
    state = newState;
    renderAll();
    return null;
  }

  function enterConflict(message) {
    mode = 'conflict';
    qsa('dialog').forEach(function (d) { if (d.open) { d.close(); } });
    $('conflict-message').textContent = message;
    applyMode();
  }

  function applyMode() {
    appEl.setAttribute('data-mode', mode);
    var recovery = mode === 'recovery';
    var conflict = mode === 'conflict';
    $('main-nav').hidden = recovery || conflict;
    qs('main').hidden = recovery || conflict;
    $('recovery-panel').hidden = !recovery;
    $('conflict-panel').hidden = !conflict;
    if (conflict) { $('backup-reminder').hidden = true; }
  }

  // ------------------------------------------------------------------ navigation
  function showSection(name) {
    if (SECTIONS.indexOf(name) < 0) { name = 'dashboard'; }
    currentSection = name;
    SECTIONS.forEach(function (s) { $('section-' + s).hidden = s !== name; });
    qsa('#main-nav [data-nav]').forEach(function (b) {
      if (b.getAttribute('data-nav') === name) { b.setAttribute('aria-current', 'page'); } else { b.removeAttribute('aria-current'); }
    });
    if (location.hash !== '#' + name) { location.hash = name; }
  }

  // ------------------------------------------------------------------ rendu
  function renderAll() {
    if (!state) { return; }
    renderHeader();
    renderDashboard();
    renderMaterials();
    renderProducts();
    renderProduction();
    renderSales();
    renderHistory();
    renderData();
    renderSettings();
  }

  function renderHeader() {
    $('demo-banner').hidden = !state.isDemo;
    var sb = $('storage-banner');
    if (mode === 'volatile') { sb.textContent = C.MESSAGES.STORAGE_UNAVAILABLE; sb.hidden = false; } else { sb.hidden = true; }
    var remind = mode !== 'conflict' && !remindDismissed && C.shouldRemindBackup(state, nowIso());
    $('backup-reminder').hidden = !remind;
    if (remind) {
      $('backup-reminder-text').textContent = 'Pensez à sauvegarder : ' + state.backup.changesSinceBackup +
        ' modification(s) non sauvegardée(s) depuis le ' + C.formatDateTime(state.backup.unsavedSince) + '.';
    }
    var v = C.APP_VERSION;
    $('app-version-header').textContent = 'version ' + v;
    $('about-version').textContent = 'Atelier Stock Calc ' + v + ' — format de données ' + C.FORMAT_VERSION;
  }

  function lastBackupText() {
    var b = state.backup;
    var when = b.lastBackupAt ? C.formatDateTime(b.lastBackupAt) : 'jamais';
    return 'Dernière sauvegarde JSON : ' + when + ' (' + b.changesSinceBackup + ' modification(s) depuis).';
  }

  function renderDashboard() {
    var d = C.computeDashboard(state);
    $('kpi-material-count').textContent = C.formatCount(d.materialCount);
    $('kpi-product-count').textContent = C.formatCount(d.productCount);
    $('kpi-low-count').textContent = C.formatCount(d.lowCount);
    $('kpi-out-count').textContent = C.formatCount(d.outCount);
    $('kpi-material-stock-value').textContent = C.formatMoney(d.materialStockValue);
    $('kpi-product-stock-value').textContent = C.formatMoney(d.productStockValue);
    var b = state.backup;
    $('kpi-last-backup').textContent = (b.lastBackupAt ? C.formatDateTime(b.lastBackupAt) : 'jamais') + ' — ' + b.changesSinceBackup + ' modification(s) depuis';
    setEmpty('dashboard', state.materials.length === 0 && state.products.length === 0);

    var alerts = C.listAlerts(state);
    setEmpty('alerts', alerts.length === 0 && state.materials.length > 0);
    var tb = qs('#alerts-table tbody');
    clear(tb);
    alerts.forEach(function (a) {
      var tr = mk('tr', null, { 'data-alert-id': a.materialId });
      tr.appendChild(td(a.name, 'name'));
      tr.appendChild(td(a.category, 'category'));
      tr.appendChild(td(C.formatQty(a.stockQty, a.unit), 'stockQty', 'num'));
      tr.appendChild(td(C.formatQty(a.alertThreshold, a.unit), 'alertThreshold', 'num'));
      tr.appendChild(td(C.formatQty(a.gapToThreshold, a.unit), 'gapToThreshold', 'num'));
      var c = td(null, 'status');
      c.appendChild(statusBadge(a.status));
      tr.appendChild(c);
      tb.appendChild(tr);
    });

    var cb = qs('#capacity-table tbody');
    clear(cb);
    sorted(state.products).forEach(function (p) {
      var cap = C.productionCapacity(state, p.id);
      var tr = mk('tr', null, { 'data-capacity-id': p.id });
      tr.appendChild(td(p.name, 'name'));
      tr.appendChild(td(C.formatCount(p.stockQty), 'stockQty', 'num'));
      if (cap.ok) {
        tr.appendChild(td(cap.maxProducible === 0 ? 'Fabrication impossible' : C.formatCount(cap.maxProducible), 'maxProducible', 'num'));
        tr.appendChild(td(cap.limiting.map(function (l) { return l.materialName; }).join(', '), 'limiting'));
      } else {
        tr.appendChild(td('—', 'maxProducible', 'num'));
        tr.appendChild(td('—', 'limiting'));
      }
      cb.appendChild(tr);
    });
  }

  // --- matières
  function renderMaterials() {
    var cats = {};
    state.materials.forEach(function (m) { if (m.category) { cats[m.category] = true; } });
    var dl = $('category-list');
    clear(dl);
    Object.keys(cats).sort().forEach(function (c) { dl.appendChild(mk('option', null, { value: c })); });

    var text = $('materials-filter').value.toLowerCase();
    var sf = $('materials-status-filter').value;
    var inv = C.listInventory(state).filter(function (m) {
      if (text && m.name.toLowerCase().indexOf(text) < 0 && m.category.toLowerCase().indexOf(text) < 0) { return false; }
      if (sf !== 'all' && m.status !== sf) { return false; }
      return true;
    });
    setEmpty('materials', state.materials.length === 0);
    setEmpty('filter', state.materials.length > 0 && inv.length === 0);
    $('btn-add-product').disabled = state.materials.length === 0;
    var tb = qs('#materials-table tbody');
    clear(tb);
    inv.forEach(function (m) {
      var tr = mk('tr', null, { 'data-material-id': m.materialId });
      tr.appendChild(td(m.name, 'name'));
      tr.appendChild(td(m.category, 'category'));
      tr.appendChild(td(C.formatQty(m.stockQty, m.unit), 'stockQty', 'num'));
      tr.appendChild(td(C.formatQty(m.alertThreshold, m.unit), 'alertThreshold', 'num'));
      tr.appendChild(td(C.formatUnitCost(m.unitCost, m.unit), 'unitCost', 'num'));
      tr.appendChild(td(C.formatMoney(m.stockValue), 'stockValue', 'num'));
      var sc = td(null, 'status');
      sc.appendChild(statusBadge(m.status));
      tr.appendChild(sc);
      var ac = td(null, 'actions');
      ac.appendChild(mk('button', 'Modifier', { type: 'button', 'data-action': 'edit-material', 'aria-label': 'Modifier ' + m.name }));
      ac.appendChild(mk('button', 'Ajuster le stock', { type: 'button', 'data-action': 'adjust-material', 'aria-label': 'Ajuster le stock de ' + m.name }));
      ac.appendChild(mk('button', 'Supprimer', { type: 'button', 'data-action': 'delete-material', 'aria-label': 'Supprimer ' + m.name }));
      tr.appendChild(ac);
      tb.appendChild(tr);
    });
  }

  // --- produits
  function renderProducts() {
    var t = state.settings.targetMarginOnPricePct;
    $('th-suggested').textContent = 'Prix conseillé (taux de marque ' + C.formatNumber(t, 0, 6) + ' %)';
    setEmpty('products-no-material', state.materials.length === 0);
    setEmpty('products', state.materials.length > 0 && state.products.length === 0);
    var tb = qs('#products-table tbody');
    clear(tb);
    sorted(state.products).forEach(function (p) {
      var res = C.computeProductCosting(state, p);
      var c = res.ok ? res.costing : null;
      var tr = mk('tr', null, { 'data-product-id': p.id });
      tr.appendChild(td(p.name, 'name'));
      tr.appendChild(td(C.formatCount(p.stockQty), 'stockQty', 'num'));
      tr.appendChild(td(c ? C.formatMoney(c.materialCost) : '—', 'materialCost', 'num'));
      tr.appendChild(td(c ? C.formatMoney(c.costPrice) : '—', 'costPrice', 'num'));
      tr.appendChild(td(c ? C.formatMoney(c.suggestedPrice) : '—', 'suggestedPrice', 'num'));
      tr.appendChild(td(C.formatMoney(p.sellingPrice), 'sellingPrice', 'num'));
      tr.appendChild(td(c ? C.formatMoney(c.grossMargin) : '—', 'grossMargin', 'num'));
      tr.appendChild(td(c ? C.formatPercent(c.marginOnCostPct) : '—', 'marginOnCostPct', 'num'));
      tr.appendChild(td(c ? C.formatPercent(c.marginOnPricePct) : '—', 'marginOnPricePct', 'num'));
      var sc = td(null, 'marginStatus');
      if (c) { sc.appendChild(marginBadge(c.marginStatus)); } else { sc.textContent = '—'; }
      tr.appendChild(sc);
      var ac = td(null, 'actions');
      ac.appendChild(mk('button', 'Voir le coût', { type: 'button', 'data-action': 'view-costing', 'aria-label': 'Voir le coût de ' + p.name }));
      ac.appendChild(mk('button', 'Modifier', { type: 'button', 'data-action': 'edit-product', 'aria-label': 'Modifier ' + p.name }));
      ac.appendChild(mk('button', 'Ajuster le stock', { type: 'button', 'data-action': 'adjust-product', 'aria-label': 'Ajuster le stock de ' + p.name }));
      ac.appendChild(mk('button', 'Supprimer', { type: 'button', 'data-action': 'delete-product', 'aria-label': 'Supprimer ' + p.name }));
      tr.appendChild(ac);
      tb.appendChild(tr);
    });
  }

  // --- production
  function fillProductSelect(sel, withStock) {
    var prev = sel.value;
    clear(sel);
    sorted(state.products).forEach(function (p) {
      var label = withStock ? p.name + ' (stock : ' + C.formatCount(p.stockQty) + ')' : p.name;
      sel.appendChild(mk('option', label, { value: p.id }));
    });
    if (prev && findById(state.products, prev)) { sel.value = prev; }
  }

  function renderProduction() {
    var has = state.products.length > 0;
    setEmpty('production', !has);
    $('production-form').hidden = !has;
    fillProductSelect($('production-product'), false);
    updateSimulation();
    var ul = $('production-recent');
    clear(ul);
    recentMovements('production').forEach(function (m) {
      ul.appendChild(mk('li', C.formatDateTime(m.date) + ' — ' + m.itemName + ' × ' + C.formatCount(m.qty)));
    });
  }

  function recentMovements(type) {
    var list = [];
    for (var i = state.movements.length - 1; i >= 0 && list.length < 10; i--) {
      if (state.movements[i].type === type) { list.push(state.movements[i]); }
    }
    return list;
  }

  function updateSimulation() {
    var pid = $('production-product').value;
    var tb = qs('#production-simulation tbody');
    clear(tb);
    var maxEl = $('production-max');
    if (!pid) { maxEl.textContent = ''; return; }
    var cap = C.productionCapacity(state, pid);
    if (cap.ok) {
      var names = cap.limiting.map(function (l) { return l.materialName; }).join(', ');
      maxEl.textContent = 'Quantité maximale fabricable avec le stock actuel : ' + C.formatCount(cap.maxProducible) +
        (names ? ' (matière(s) limitante(s) : ' + names + ')' : '');
    } else { maxEl.textContent = ''; }
    var q = C.parseDecimal($('production-qty').value);
    if (!q.ok || q.value === null) { return; }
    var sim = C.simulateProduction(state, pid, q.value);
    if (!sim.ok) { return; }
    sim.simulation.lines.forEach(function (l) {
      var tr = mk('tr', null, { 'data-sim-id': l.materialId });
      if (l.missing > 0) { tr.setAttribute('data-shortage', 'true'); }
      tr.appendChild(td(l.materialName, 'name'));
      tr.appendChild(td(C.formatQty(l.required, l.unit), 'required', 'num'));
      tr.appendChild(td(C.formatQty(l.available, l.unit), 'available', 'num'));
      tr.appendChild(td(l.missing > 0 ? 'Manque ' + C.formatQty(l.missing, l.unit) : '—', 'missing', 'num'));
      tr.appendChild(td(l.stockAfter === null ? '—' : C.formatQty(l.stockAfter, l.unit), 'stockAfter', 'num'));
      var sc = td(null, 'statusAfter');
      if (l.statusAfter) { sc.appendChild(statusBadge(l.statusAfter)); } else { sc.textContent = '—'; }
      tr.appendChild(sc);
      tb.appendChild(tr);
    });
  }

  // --- ventes
  function renderSales() {
    var has = state.products.length > 0;
    setEmpty('sales', !has);
    $('sale-form').hidden = !has;
    fillProductSelect($('sale-product'), true);
    updateSaleAvailable();
    var ul = $('sales-recent');
    clear(ul);
    recentMovements('sale').forEach(function (m) {
      ul.appendChild(mk('li', C.formatDateTime(m.date) + ' — ' + m.itemName + ' × ' + C.formatCount(m.qty)));
    });
  }
  function updateSaleAvailable() {
    var p = findById(state.products, $('sale-product').value);
    $('sale-available').textContent = p ? 'Stock disponible : ' + C.formatCount(p.stockQty) : '';
  }

  // --- historique
  var NATURE = { production: 'Production', sale: 'Vente' };
  function natureOf(m) {
    if (NATURE[m.type]) { return NATURE[m.type]; }
    if (m.adjustmentMode === 'add') { return 'Ajustement (ajout)'; }
    if (m.adjustmentMode === 'remove') { return 'Ajustement (retrait)'; }
    return 'Ajustement (inventaire)';
  }
  function qtyText(v, m) { return m.itemType === 'product' ? C.formatCount(v) : C.formatQty(v, m.unit); }

  function renderHistory() {
    var type = $('history-filter-type').value;
    var text = $('history-filter-text').value.toLowerCase();
    var indexed = state.movements.map(function (m, i) { return { m: m, i: i }; });
    indexed.sort(function (a, b) {
      if (a.m.date < b.m.date) { return 1; }
      if (a.m.date > b.m.date) { return -1; }
      return b.i - a.i;
    });
    var list = indexed.filter(function (x) {
      if (type !== 'all' && x.m.type !== type) { return false; }
      if (text && x.m.itemName.toLowerCase().indexOf(text) < 0) { return false; }
      return true;
    });
    setEmpty('history', state.movements.length === 0);
    setEmpty('history-filter', state.movements.length > 0 && list.length === 0);
    $('history-count').textContent = list.length + (list.length > 1 ? ' mouvements' : ' mouvement');
    var tb = qs('#history-table tbody');
    clear(tb);
    list.slice(0, historyLimit).forEach(function (x) {
      var m = x.m;
      var exists = m.itemType === 'material' ? findById(state.materials, m.itemId) : findById(state.products, m.itemId);
      var tr = mk('tr', null, { 'data-movement-id': m.id });
      tr.appendChild(td(C.formatDateTime(m.date), 'date'));
      tr.appendChild(td(natureOf(m), 'nature'));
      var name = m.itemName + (exists ? '' : (m.itemType === 'material' ? ' (supprimée)' : ' (supprimé)'));
      tr.appendChild(td(name, 'itemName'));
      var sign = m.stockAfter > m.stockBefore ? '+' : '-';
      tr.appendChild(td(sign + qtyText(m.qty, m), 'qty', 'num'));
      tr.appendChild(td(qtyText(m.stockBefore, m), 'stockBefore', 'num'));
      tr.appendChild(td(qtyText(m.stockAfter, m), 'stockAfter', 'num'));
      var note = td(m.note, 'note');
      if (m.type === 'production' && m.components.length) {
        var det = mk('details');
        det.appendChild(mk('summary', 'Matières consommées'));
        var ul = mk('ul');
        m.components.forEach(function (c) {
          ul.appendChild(mk('li', c.materialName + ' : ' + C.formatQty(c.qty, c.unit) + ' (stock ' + C.formatQty(c.stockBefore, c.unit) + ' → ' + C.formatQty(c.stockAfter, c.unit) + ')'));
        });
        det.appendChild(ul);
        note.appendChild(det);
      }
      tr.appendChild(note);
      tb.appendChild(tr);
    });
    $('btn-history-more').hidden = list.length <= historyLimit;
  }

  function renderData() { $('last-backup').textContent = lastBackupText(); }

  function renderSettings() {
    var inp = $('setting-target-margin');
    if (document.activeElement !== inp) {
      inp.value = String(state.settings.targetMarginOnPricePct).replace('.', ',');
    }
  }

  // ------------------------------------------------------------------ téléchargements
  function downloadFile(name, text, type) {
    var blob = new Blob([text], { type: type });
    var href = URL.createObjectURL(blob);
    var a = mk('a', null, { href: href, download: name });
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(href); }, 2000);
  }

  // ------------------------------------------------------------------ matières : formulaires
  function updateUnitHint() {
    $('material-unit-hint').textContent = '(€ par ' + unitLabel($('material-unit').value) + ')';
  }

  function openMaterialDialog(materialId) {
    editingMaterialId = materialId;
    var form = $('material-form');
    clearErrors(form);
    form.reset();
    var edit = !!materialId;
    $('material-dialog-title').textContent = edit ? 'Modifier la matière' : 'Ajouter une matière';
    $('material-unit').disabled = edit;
    $('material-unit-help').hidden = !edit;
    $('material-stock-field').hidden = edit;
    $('material-stock-readonly').hidden = !edit;
    $('material-dates').hidden = !edit;
    if (edit) {
      var m = findById(state.materials, materialId);
      if (!m) { showMessage('error', C.MESSAGES.MATERIAL_NOT_FOUND); return; }
      $('material-name').value = m.name;
      $('material-category').value = m.category;
      $('material-unit').value = m.unit;
      $('material-unit-cost').value = String(m.unitCost).replace('.', ',');
      $('material-alert-threshold').value = String(m.alertThreshold).replace('.', ',');
      $('material-stock-current').textContent = C.formatQty(m.stockQty, m.unit);
      $('material-dates').textContent = 'Créée le ' + C.formatDateTime(m.createdAt) + ' ; modifiée le ' + C.formatDateTime(m.updatedAt) + '.';
    }
    updateUnitHint();
    openDialog($('dialog-material'));
    $('material-name').focus();
  }

  var MATERIAL_FIELDS = { name: 'material-name', category: 'material-category', unit: 'material-unit', unitCost: 'material-unit-cost', stockQty: 'material-stock-qty', alertThreshold: 'material-alert-threshold' };

  function submitMaterial(ev) {
    ev.preventDefault();
    var form = $('material-form');
    clearErrors(form);
    var edit = !!editingMaterialId;
    var errs = [];
    var cost = readNumber('material-unit-cost', true);
    var thr = readNumber('material-alert-threshold', true);
    var stock = edit ? { value: 0 } : readNumber('material-stock-qty', true);
    [cost, thr, stock].forEach(function (r) { if (r.error) { errs.push(r.error); } });
    if (errs.length) {
      applyErrors(form, errs, function (f) { return f; }, 'material-form');
      return;
    }
    var input = { name: $('material-name').value, category: $('material-category').value, unit: $('material-unit').value, unitCost: cost.value, alertThreshold: thr.value };
    if (!edit) { input.stockQty = stock.value; }
    var res = edit ? C.updateMaterial(state, editingMaterialId, input, nowIso()) : C.createMaterial(state, input, nowIso());
    if (!res.ok) { applyErrors(form, res.errors, function (f) { return MATERIAL_FIELDS[f]; }, 'material-form'); return; }
    var err = commit(res.state);
    if (err) { reportFailure(form, 'material-form', err); return; }
    $('dialog-material').close();
    showMessage('success', 'Matière « ' + res.material.name + ' » ' + (edit ? 'modifiée.' : 'ajoutée.'));
  }

  function deleteMaterialFlow(id) {
    var m = findById(state.materials, id);
    if (!m) { return; }
    var dry = C.deleteMaterial(state, id, nowIso());
    if (!dry.ok) { showMessage('error', dry.errors[0].message); return; }
    openConfirmDialog('delete-material', 'Supprimer la matière',
      'Supprimer la matière « ' + m.name + ' » ? Son stock (' + C.formatQty(m.stockQty, m.unit) + ') sera retiré de l\'inventaire. Les mouvements passés restent dans l\'historique.',
      'Supprimer', function () {
        var res = C.deleteMaterial(state, id, nowIso());
        if (!res.ok) { showMessage('error', res.errors[0].message); return; }
        var err = commit(res.state);
        if (err) { reportGlobal(err); return; }
        showMessage('success', 'Matière « ' + m.name + ' » supprimée.');
      });
  }

  function reportGlobal(err) {
    if (err.code === 'STORAGE_CONFLICT') { enterConflict(err.message); return; }
    showMessage('error', err.message);
  }

  // ------------------------------------------------------------------ ajustement
  function openAdjustDialog(type, id) {
    var item = type === 'material' ? findById(state.materials, id) : findById(state.products, id);
    if (!item) { return; }
    adjustTarget = { type: type, id: id };
    var form = $('adjust-form');
    clearErrors(form);
    form.reset();
    $('adjust-target-name').textContent = (type === 'material' ? 'Matière : ' : 'Produit : ') + item.name;
    updateAdjustPreview();
    openDialog($('dialog-adjust'));
    $('adjust-qty').focus();
  }

  function currentStockText(item) {
    return adjustTarget.type === 'material' ? C.formatQty(item.stockQty, item.unit) : C.formatCount(item.stockQty);
  }

  function updateAdjustPreview() {
    if (!adjustTarget) { return; }
    var item = adjustTarget.type === 'material' ? findById(state.materials, adjustTarget.id) : findById(state.products, adjustTarget.id);
    if (!item) { return; }
    var after = '—';
    var q = C.parseDecimal($('adjust-qty').value);
    if (q.ok && q.value !== null) {
      var res = C.adjustStock(state, { targetType: adjustTarget.type, targetId: adjustTarget.id, mode: $('adjust-mode').value, qty: q.value, note: '' }, nowIso());
      if (res.ok) {
        var ni = adjustTarget.type === 'material' ? findById(res.state.materials, adjustTarget.id) : findById(res.state.products, adjustTarget.id);
        after = currentStockText(ni);
      }
    }
    $('adjust-preview').textContent = 'Stock actuel : ' + currentStockText(item) + ' → nouveau stock : ' + after;
  }

  function submitAdjust(ev) {
    ev.preventDefault();
    var form = $('adjust-form');
    clearErrors(form);
    var q = readNumber('adjust-qty', true);
    if (q.error) { applyErrors(form, [q.error], function (f) { return f; }, 'adjust-form'); return; }
    var item = adjustTarget.type === 'material' ? findById(state.materials, adjustTarget.id) : findById(state.products, adjustTarget.id);
    var res = C.adjustStock(state, { targetType: adjustTarget.type, targetId: adjustTarget.id, mode: $('adjust-mode').value, qty: q.value, note: $('adjust-note').value }, nowIso());
    if (!res.ok) {
      applyErrors(form, res.errors, function (f) { return { qty: 'adjust-qty', note: 'adjust-note', mode: 'adjust-mode' }[f]; }, 'adjust-form');
      return;
    }
    var err = commit(res.state);
    if (err) { reportFailure(form, 'adjust-form', err); return; }
    var mv = res.movement;
    $('dialog-adjust').close();
    showMessage('success', 'Stock ajusté : « ' + item.name + ' » passe de ' + qtyText(mv.stockBefore, mv) + ' à ' + qtyText(mv.stockAfter, mv) + '.');
  }

  // ------------------------------------------------------------------ produits : formulaire de recette
  function materialOptions(select, selectedId) {
    clear(select);
    sorted(state.materials).forEach(function (m) { select.appendChild(mk('option', m.name, { value: m.id })); });
    if (selectedId && findById(state.materials, selectedId)) { select.value = selectedId; }
  }

  function fillUnitOptions(unitSel, materialId, preferred) {
    clear(unitSel);
    var m = findById(state.materials, materialId);
    if (!m) { return; }
    var units = C.compatibleUnits(m.unit);
    units.forEach(function (u) { unitSel.appendChild(mk('option', unitLabel(u), { value: u })); });
    unitSel.value = units.indexOf(preferred) >= 0 ? preferred : m.unit;
  }

  function addRecipeLine(line) {
    var wrap = $('recipe-lines');
    if (wrap.children.length >= C.LIMITS.MAX_RECIPE_LINES) { return; }
    var row = mk('div', null, { 'data-recipe-line': '' });
    var msel = mk('select', null, { 'data-role': 'recipe-material', 'aria-label': 'Matière de la ligne' });
    materialOptions(msel, line ? line.materialId : null);
    var qty = mk('input', null, { type: 'text', inputmode: 'decimal', 'data-role': 'recipe-qty', 'aria-label': 'Quantité par unité fabriquée', autocomplete: 'off' });
    var usel = mk('select', null, { 'data-role': 'recipe-unit', 'aria-label': 'Unité de la ligne' });
    fillUnitOptions(usel, msel.value, line ? line.unit : null);
    if (line) { qty.value = String(line.qty).replace('.', ','); }
    var rm = mk('button', 'Retirer', { type: 'button', 'data-role': 'recipe-remove', 'aria-label': 'Retirer cette ligne' });
    var er = mk('div', null, { 'class': 'line-error' });
    msel.addEventListener('change', function () { fillUnitOptions(usel, msel.value, usel.value); updateProductPreview(); });
    usel.addEventListener('change', updateProductPreview);
    qty.addEventListener('input', updateProductPreview);
    rm.addEventListener('click', function () { wrap.removeChild(row); updateProductPreview(); });
    row.appendChild(msel); row.appendChild(qty); row.appendChild(usel); row.appendChild(rm); row.appendChild(er);
    wrap.appendChild(row);
  }

  function readRecipe() {
    var lines = [];
    var errors = [];
    qsa('[data-recipe-line]', $('recipe-lines')).forEach(function (row, i) {
      var q = C.parseDecimal(qs('[data-role="recipe-qty"]', row).value);
      var qty = null;
      if (!q.ok) { errors.push({ line: i, message: q.errors[0].message }); } else if (q.value === null) { errors.push({ line: i, message: C.MESSAGES.NUMBER_REQUIRED }); } else { qty = q.value; }
      lines.push({ materialId: qs('[data-role="recipe-material"]', row).value, qty: qty, unit: qs('[data-role="recipe-unit"]', row).value });
    });
    return { lines: lines, errors: errors };
  }

  function readOptionalNumbers() {
    var labor = readNumber('product-labor-cost', false);
    var pack = readNumber('product-packaging-cost', false);
    var price = readNumber('product-selling-price', false);
    return { labor: labor, pack: pack, price: price };
  }

  function updateProductPreview() {
    var box = $('product-costing-preview');
    clear(box);
    var rec = readRecipe();
    var o = readOptionalNumbers();
    var bad = rec.errors.length > 0 || rec.lines.length === 0 || o.labor.error || o.pack.error || o.price.error;
    var costing = null;
    if (!bad) {
      var draft = { recipe: rec.lines, laborCost: o.labor.value === null ? 0 : o.labor.value, packagingCost: o.pack.value === null ? 0 : o.pack.value, sellingPrice: o.price.value };
      var r = C.computeProductCosting(state, draft);
      if (r.ok) { costing = r.costing; }
    }
    function line(label, text) { box.appendChild(mk('p', label + ' : ' + text)); }
    line('Coût matière', costing ? C.formatMoney(costing.materialCost) : '—');
    line('Coût de revient', costing ? C.formatMoney(costing.costPrice) : '—');
    line('Prix de vente conseillé', costing ? C.formatMoney(costing.suggestedPrice) : '—');
    if (costing && costing.sellingPrice !== null) {
      line('Marge brute', C.formatMoney(costing.grossMargin));
      line('Taux de marge', C.formatPercent(costing.marginOnCostPct));
      line('Taux de marque', C.formatPercent(costing.marginOnPricePct));
    }
  }

  function openProductDialog(productId) {
    editingProductId = productId;
    var form = $('product-form');
    clearErrors(form);
    form.reset();
    clear($('recipe-lines'));
    var edit = !!productId;
    $('product-dialog-title').textContent = edit ? 'Modifier le produit' : 'Ajouter un produit';
    $('product-stock-field').hidden = edit;
    if (edit) {
      var p = findById(state.products, productId);
      if (!p) { showMessage('error', C.MESSAGES.PRODUCT_NOT_FOUND); return; }
      $('product-name').value = p.name;
      $('product-description').value = p.description;
      p.recipe.forEach(function (l) { addRecipeLine(l); });
      $('product-labor-cost').value = String(p.laborCost).replace('.', ',');
      $('product-packaging-cost').value = String(p.packagingCost).replace('.', ',');
      $('product-selling-price').value = p.sellingPrice === null ? '' : String(p.sellingPrice).replace('.', ',');
    } else {
      addRecipeLine(null);
    }
    updateProductPreview();
    openDialog($('dialog-product'));
    $('product-name').focus();
  }

  var PRODUCT_FIELDS = { name: 'product-name', description: 'product-description', recipe: 'recipe-lines', laborCost: 'product-labor-cost', packagingCost: 'product-packaging-cost', sellingPrice: 'product-selling-price', stockQty: 'product-stock-qty' };

  function submitProduct(ev) {
    ev.preventDefault();
    var form = $('product-form');
    clearErrors(form);
    var edit = !!editingProductId;
    var rec = readRecipe();
    var lineEls = qsa('[data-recipe-line]', $('recipe-lines'));
    var o = readOptionalNumbers();
    var stock = edit ? { value: 0 } : readNumber('product-stock-qty', false);
    var fieldErrs = [];
    [o.labor, o.pack, o.price, stock].forEach(function (r) { if (r.error) { fieldErrs.push(r.error); } });
    if (rec.errors.length || fieldErrs.length) {
      rec.errors.forEach(function (e) { qs('.line-error', lineEls[e.line]).textContent = e.message; });
      if (fieldErrs.length) { applyErrors(form, fieldErrs, function (f) { return f; }, 'product-form'); }
      return;
    }
    var input = {
      name: $('product-name').value, description: $('product-description').value, recipe: rec.lines,
      laborCost: o.labor.value === null ? 0 : o.labor.value,
      packagingCost: o.pack.value === null ? 0 : o.pack.value,
      sellingPrice: o.price.value
    };
    if (!edit) { input.stockQty = stock.value === null ? 0 : stock.value; }
    var res = edit ? C.updateProduct(state, editingProductId, input, nowIso()) : C.createProduct(state, input, nowIso());
    if (!res.ok) {
      var firstLine = null;
      var others = [];
      res.errors.forEach(function (e) {
        var m = e.field ? /^recipe\[(\d+)\]/.exec(e.field) : null;
        if (m && lineEls[Number(m[1])]) {
          qs('.line-error', lineEls[Number(m[1])]).textContent = e.message;
          if (firstLine === null) { firstLine = Number(m[1]); }
        } else { others.push(e); }
      });
      applyErrors(form, others, function (f) { return PRODUCT_FIELDS[f]; }, 'product-form');
      if (firstLine !== null && !others.length) { qs('select, input', lineEls[firstLine]).focus(); }
      return;
    }
    var err = commit(res.state);
    if (err) { reportFailure(form, 'product-form', err); return; }
    $('dialog-product').close();
    showMessage('success', 'Produit « ' + res.product.name + ' » ' + (edit ? 'modifié.' : 'créé.'));
  }

  function openCostingDialog(productId) {
    var p = findById(state.products, productId);
    if (!p) { return; }
    var res = C.computeProductCosting(state, p);
    var body = $('costing-body');
    clear(body);
    $('costing-title').textContent = 'Fiche de coût : ' + p.name;
    if (!res.ok) {
      body.appendChild(mk('p', res.errors[0].message));
    } else {
      var c = res.costing;
      var wrap = mk('div', null, { 'class': 'table-wrap' });
      var table = mk('table');
      var head = mk('thead');
      var hr = mk('tr');
      ['Matière', 'Quantité par unité fabriquée', 'Coût unitaire', 'Coût de ligne'].forEach(function (h) { hr.appendChild(mk('th', h, { scope: 'col' })); });
      head.appendChild(hr);
      table.appendChild(head);
      var tb = mk('tbody');
      c.lines.forEach(function (l) {
        var tr = mk('tr');
        tr.appendChild(td(l.materialName));
        tr.appendChild(td(C.formatQty(l.lineQty, l.unit), null, 'num'));
        tr.appendChild(td(C.formatUnitCost(l.unitCost, l.unit), null, 'num'));
        tr.appendChild(td(C.formatMoney(l.lineCost), null, 'num'));
        tb.appendChild(tr);
      });
      table.appendChild(tb);
      wrap.appendChild(table);
      body.appendChild(wrap);
      var dl = mk('dl');
      function row(label, text) { dl.appendChild(mk('dt', label)); dl.appendChild(mk('dd', text)); }
      row('Coût matière', C.formatMoney(c.materialCost));
      row('Main-d\'œuvre', C.formatMoney(c.laborCost));
      row('Emballage', C.formatMoney(c.packagingCost));
      row('Coût de revient', C.formatMoney(c.costPrice));
      row('Prix de vente conseillé (taux de marque ' + C.formatNumber(c.targetMarginOnPricePct, 0, 6) + ' %)', C.formatMoney(c.suggestedPrice));
      row('Prix de vente HT', C.formatMoney(c.sellingPrice));
      row('Marge brute', C.formatMoney(c.grossMargin));
      row('Taux de marge', C.formatPercent(c.marginOnCostPct));
      row('Taux de marque', C.formatPercent(c.marginOnPricePct));
      var st = mk('dd');
      st.appendChild(marginBadge(c.marginStatus));
      dl.appendChild(mk('dt', 'Statut'));
      dl.appendChild(st);
      body.appendChild(dl);
    }
    openDialog($('dialog-costing'));
    $('costing-close').focus();
  }

  function deleteProductFlow(id) {
    var p = findById(state.products, id);
    if (!p) { return; }
    openConfirmDialog('delete-product', 'Supprimer le produit',
      'Supprimer le produit « ' + p.name + ' » et sa recette ? Son stock (' + C.formatCount(p.stockQty) + ') sera retiré de l\'inventaire. Les mouvements passés restent dans l\'historique.',
      'Supprimer', function () {
        var res = C.deleteProduct(state, id, nowIso());
        if (!res.ok) { showMessage('error', res.errors[0].message); return; }
        var err = commit(res.state);
        if (err) { reportGlobal(err); return; }
        showMessage('success', 'Produit « ' + p.name + ' » supprimé.');
      });
  }

  // ------------------------------------------------------------------ production et vente
  function submitMovementForm(opts) {
    var form = $(opts.form);
    clearErrors(form);
    var q = readNumber(opts.qty, true);
    if (q.error) { applyErrors(form, [q.error], function (f) { return f; }, opts.form); return; }
    var pid = $(opts.product).value;
    var res = opts.fn(state, { productId: pid, qty: q.value, note: $(opts.note).value }, nowIso());
    if (!res.ok) {
      applyErrors(form, res.errors, function (f) { return f === 'qty' ? opts.qty : (f === 'note' ? opts.note : null); }, opts.form);
      // un refus métier sans champ est aussi publié dans la zone de messages
      var general = res.errors.filter(function (e) { return !e.field; });
      if (general.length) { showMessage('error', general[0].message); }
      return;
    }
    var err = commit(res.state);
    if (err) { reportGlobal(err); return; }
    var p = findById(state.products, pid);
    showMessage('success', opts.success(res.movement, p));
    $(opts.qty).value = '';
    $(opts.note).value = '';
    updateSimulation();
  }

  // ------------------------------------------------------------------ purge
  function purgeIso() {
    var v = $('purge-date').value;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
    if (!m) { return null; }
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 0, 0, 0, 0).toISOString();
  }
  function updatePurgeCount() {
    var iso = purgeIso();
    var n = 0;
    if (iso) {
      var dry = C.purgeMovements(state, iso, nowIso());
      n = dry.ok ? dry.removedCount : 0;
    }
    $('purge-count').textContent = String(n);
    return n;
  }
  function submitPurge(ev) {
    ev.preventDefault();
    var form = $('purge-form');
    clearErrors(form);
    var iso = purgeIso();
    if (!iso) { setFieldError(form, 'purge-date', C.MESSAGES.DATE_INVALID); return; }
    var dry = C.purgeMovements(state, iso, nowIso());
    if (!dry.ok) { setFieldError(form, 'purge-form', dry.errors[0].message); return; }
    var dateText = $('purge-date').value.split('-').reverse().join('/');
    $('dialog-purge').close();
    openConfirmDialog('purge', 'Purger l\'historique',
      'Supprimer définitivement ' + dry.removedCount + ' mouvement(s) antérieur(s) au ' + dateText + ' ? Les stocks ne sont pas modifiés.',
      'Purger', function () {
        var res = C.purgeMovements(state, iso, nowIso());
        if (!res.ok) { showMessage('error', res.errors[0].message); return; }
        var err = commit(res.state);
        if (err) { reportGlobal(err); return; }
        showMessage('success', res.removedCount + ' mouvement(s) supprimé(s) de l\'historique.');
      });
  }

  // ------------------------------------------------------------------ export / import
  function exportJson() {
    var when = nowIso();
    var name = 'atelier-stock-calc-sauvegarde-' + fileStamp() + '.json';
    downloadFile(name, C.buildExportText(state, when), 'application/json');
    var done = C.markBackupDone(state, when);
    var err = commit(done.state);
    if (err) { reportGlobal(err); return; }
    showMessage('success', 'Sauvegarde exportée : ' + name + '. Conservez ce fichier en lieu sûr.');
  }
  function exportCsv(kind) {
    var text = kind === 'inventory' ? C.buildInventoryCsv(state) : C.buildAlertsCsv(state);
    var name = 'atelier-stock-calc-' + (kind === 'inventory' ? 'inventaire' : 'alertes') + '-' + fileStamp() + '.csv';
    downloadFile(name, text, 'text/csv;charset=utf-8');
    showMessage('success', 'Fichier CSV exporté : ' + name + '.');
  }

  function showImportErrors(listEl, errors) {
    clear(listEl);
    errors.slice(0, C.LIMITS.MAX_REPORTED_ERRORS).forEach(function (e) {
      listEl.appendChild(mk('li', (e.field ? e.field + ' : ' : '') + e.message));
    });
  }

  /* Lit un fichier choisi, le valide, puis appelle onValid(résultat). */
  function readImportFile(input, listEl, onValid) {
    var file = input.files && input.files[0];
    clear(listEl);
    if (!file) { return; }
    function done() { input.value = ''; }
    if (file.size > C.LIMITS.MAX_IMPORT_CHARS) {
      showImportErrors(listEl, [{ field: null, message: C.MESSAGES.IMPORT_TOO_LARGE }]);
      showMessage('error', 'Import refusé. Vos données actuelles n\'ont pas été modifiées.');
      done();
      return;
    }
    var reader = new FileReader();
    reader.onerror = function () {
      showImportErrors(listEl, [{ field: null, message: C.MESSAGES.IMPORT_READ_FAILED }]);
      showMessage('error', 'Import refusé. Vos données actuelles n\'ont pas été modifiées.');
      done();
    };
    reader.onload = function () {
      var res = C.parseImport(String(reader.result));
      if (!res.ok) {
        showImportErrors(listEl, res.errors);
        showMessage('error', 'Import refusé. Vos données actuelles n\'ont pas été modifiées.');
        done();
        return;
      }
      onValid(res);
      done();
    };
    reader.readAsText(file, 'UTF-8');
  }

  function importMessage(res, currentText) {
    var s = res.summary;
    return 'Le fichier contient ' + s.materialCount + ' matières, ' + s.productCount + ' produits et ' + s.movementCount +
      ' mouvements, exportés le ' + C.formatDateTime(s.exportedAt) + '. L\'importer remplacera ' + currentText + '. Cette action est irréversible.';
  }
  function countsText(st) {
    return '(' + st.materials.length + ' matières, ' + st.products.length + ' produits, ' + st.movements.length + ' mouvements)';
  }

  function applyImport(res) {
    var err = commit(res.state);
    if (err) { reportGlobal(err); return; }
    remindDismissed = false;
    showMessage('success', 'Import réussi : ' + res.summary.materialCount + ' matières, ' + res.summary.productCount + ' produits, ' + res.summary.movementCount + ' mouvements.');
  }

  function onImportFile() {
    readImportFile($('input-import-json'), $('import-errors'), function (res) {
      if (C.isStateEmpty(state)) { applyImport(res); return; }
      openConfirmDialog('import', 'Importer une sauvegarde',
        importMessage(res, 'toutes vos données actuelles ' + countsText(state)), 'Remplacer mes données', function () { applyImport(res); });
    });
  }

  function loadDemoFlow() {
    function run() {
      var res = C.loadDemo(AtelierDemo);
      if (!res.ok) { showMessage('error', res.errors[0].message); return; }
      var err = commit(res.state);
      if (err) { reportGlobal(err); return; }
      remindDismissed = false;
      showMessage('success', 'Atelier de démonstration chargé : 8 matières, 4 produits, 8 mouvements.');
    }
    if (C.isStateEmpty(state)) { run(); return; }
    openConfirmDialog('load-demo', 'Charger la démonstration',
      'Charger la démonstration remplacera toutes vos données actuelles (' + state.materials.length + ' matières, ' + state.products.length + ' produits, ' + state.movements.length +
      ' mouvements). Cette action est irréversible. Exportez d\'abord une sauvegarde JSON si vous souhaitez les conserver.',
      'Remplacer par la démonstration', run);
  }

  function resetAllFlow() {
    openConfirmDialog('reset', 'Effacer toutes les données',
      'Effacer toutes les données : ' + state.materials.length + ' matières, ' + state.products.length + ' produits, ' + state.movements.length +
      ' mouvements et les paramètres ? Cette action est irréversible. Exportez d\'abord une sauvegarde JSON si vous souhaitez les conserver.',
      'Tout effacer', function () {
        var err = commit(C.createEmptyState());
        if (err) { reportGlobal(err); return; }
        remindDismissed = false;
        showMessage('success', 'Toutes les données ont été effacées.');
      });
  }

  function submitSettings(ev) {
    ev.preventDefault();
    var form = $('settings-form');
    clearErrors(form);
    var r = readNumber('setting-target-margin', true);
    if (r.error) { applyErrors(form, [r.error], function (f) { return f; }, 'settings-form'); return; }
    var res = C.updateSettings(state, { targetMarginOnPricePct: r.value }, nowIso());
    if (!res.ok) { applyErrors(form, res.errors, function () { return 'setting-target-margin'; }, 'settings-form'); return; }
    var err = commit(res.state);
    if (err) { reportFailure(form, 'settings-form', err); return; }
    $('setting-target-margin').value = String(res.state.settings.targetMarginOnPricePct).replace('.', ',');
    showMessage('success', 'Paramètres enregistrés.');
  }

  // ------------------------------------------------------------------ mode récupération
  function leaveRecovery(newState) {
    var r = C.saveToStorage(storage, newState, nowIso(), recoveryRaw);
    if (!r.ok) {
      if (r.errors[0].code === 'STORAGE_CONFLICT') { enterConflict(r.errors[0].message); } else { showMessage('error', r.errors[0].message); }
      return false;
    }
    lastRaw = r.raw;
    recoveryRaw = null;
    state = newState;
    mode = 'normal';
    applyMode();
    renderAll();
    showSection('dashboard');
    return true;
  }

  function wireRecovery() {
    $('btn-recovery-download').addEventListener('click', function () {
      downloadFile('atelier-stock-calc-donnees-illisibles-' + fileStamp() + '.txt', recoveryRaw === null ? '' : recoveryRaw, 'text/plain;charset=utf-8');
    });
    $('input-recovery-import').addEventListener('change', function () {
      readImportFile($('input-recovery-import'), $('recovery-import-errors'), function (res) {
        openConfirmDialog('import', 'Importer une sauvegarde',
          importMessage(res, 'les données illisibles enregistrées dans ce navigateur'), 'Remplacer mes données', function () {
            if (leaveRecovery(res.state)) {
              showMessage('success', 'Import réussi : ' + res.summary.materialCount + ' matières, ' + res.summary.productCount + ' produits, ' + res.summary.movementCount + ' mouvements.');
            }
          });
      });
    });
    $('btn-recovery-reset').addEventListener('click', function () {
      openConfirmDialog('recovery-reset', 'Repartir d\'un atelier vide',
        'Les données illisibles seront définitivement remplacées par un atelier vide. Téléchargez-les d\'abord si vous souhaitez tenter de les récupérer.',
        'Repartir d\'un atelier vide', function () {
          if (leaveRecovery(C.createEmptyState())) { showMessage('success', 'Toutes les données ont été effacées.'); }
        });
    });
  }

  // ------------------------------------------------------------------ événements
  function tableAction(tableId, handler) {
    $(tableId).addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-action]');
      if (!btn) { return; }
      var tr = btn.closest('tr');
      handler(btn.getAttribute('data-action'), tr.getAttribute('data-material-id') || tr.getAttribute('data-product-id'));
    });
  }

  function wire() {
    qsa('#main-nav [data-nav]').forEach(function (b) {
      b.addEventListener('click', function () { showSection(b.getAttribute('data-nav')); });
    });
    window.addEventListener('hashchange', function () {
      var h = location.hash.replace('#', '');
      if (SECTIONS.indexOf(h) >= 0 && h !== currentSection) { showSection(h); }
    });
    $('message-close').addEventListener('click', hideMessage);
    $('btn-reload').addEventListener('click', function () { location.reload(); });

    qsa('dialog').forEach(wireDialogFocus);

    // confirmation
    $('confirm-cancel').addEventListener('click', function () { pendingAccept = null; $('confirm-dialog').close(); });
    $('confirm-dialog').addEventListener('close', function () { $('confirm-dialog').removeAttribute('data-confirm-kind'); });
    $('confirm-dialog').addEventListener('cancel', function () { pendingAccept = null; });
    $('confirm-accept').addEventListener('click', function () {
      var fn = pendingAccept;
      pendingAccept = null;
      $('confirm-dialog').close();
      if (fn) { fn(); }
    });

    // sauvegarde
    $('btn-backup-now').addEventListener('click', exportJson);
    $('btn-backup-later').addEventListener('click', function () { remindDismissed = true; $('backup-reminder').hidden = true; });

    // tableau de bord
    $('btn-load-demo').addEventListener('click', loadDemoFlow);

    // matières
    $('btn-add-material').addEventListener('click', function () { openMaterialDialog(null); });
    $('material-form').addEventListener('submit', submitMaterial);
    $('material-cancel').addEventListener('click', function () { $('dialog-material').close(); });
    $('material-unit').addEventListener('change', updateUnitHint);
    $('materials-filter').addEventListener('input', renderMaterials);
    $('materials-status-filter').addEventListener('change', renderMaterials);
    tableAction('materials-table', function (action, id) {
      if (action === 'edit-material') { openMaterialDialog(id); }
      else if (action === 'adjust-material') { openAdjustDialog('material', id); }
      else if (action === 'delete-material') { deleteMaterialFlow(id); }
    });

    // ajustement
    $('adjust-form').addEventListener('submit', submitAdjust);
    $('adjust-cancel').addEventListener('click', function () { $('dialog-adjust').close(); });
    $('adjust-qty').addEventListener('input', updateAdjustPreview);
    $('adjust-mode').addEventListener('change', updateAdjustPreview);

    // produits
    $('btn-add-product').addEventListener('click', function () { openProductDialog(null); });
    $('btn-add-recipe-line').addEventListener('click', function () { addRecipeLine(null); updateProductPreview(); });
    $('product-form').addEventListener('submit', submitProduct);
    $('product-cancel').addEventListener('click', function () { $('dialog-product').close(); });
    ['product-labor-cost', 'product-packaging-cost', 'product-selling-price'].forEach(function (id) { $(id).addEventListener('input', updateProductPreview); });
    $('costing-close').addEventListener('click', function () { $('dialog-costing').close(); });
    tableAction('products-table', function (action, id) {
      if (action === 'view-costing') { openCostingDialog(id); }
      else if (action === 'edit-product') { openProductDialog(id); }
      else if (action === 'adjust-product') { openAdjustDialog('product', id); }
      else if (action === 'delete-product') { deleteProductFlow(id); }
    });

    // production et ventes
    $('production-product').addEventListener('change', updateSimulation);
    $('production-qty').addEventListener('input', updateSimulation);
    $('production-form').addEventListener('submit', function (ev) {
      ev.preventDefault();
      submitMovementForm({
        form: 'production-form', product: 'production-product', qty: 'production-qty', note: 'production-note', fn: C.recordProduction,
        success: function (mv, p) { return 'Production enregistrée : ' + C.formatCount(mv.qty) + ' × « ' + mv.itemName + ' ». Stock de produits finis : ' + C.formatCount(mv.stockAfter) + '.'; }
      });
    });
    $('sale-product').addEventListener('change', updateSaleAvailable);
    $('sale-form').addEventListener('submit', function (ev) {
      ev.preventDefault();
      submitMovementForm({
        form: 'sale-form', product: 'sale-product', qty: 'sale-qty', note: 'sale-note', fn: C.recordSale,
        success: function (mv) { return 'Vente enregistrée : ' + C.formatCount(mv.qty) + ' × « ' + mv.itemName + ' ». Stock restant : ' + C.formatCount(mv.stockAfter) + '.'; }
      });
    });

    // historique
    $('history-filter-type').addEventListener('change', function () { historyLimit = 50; renderHistory(); });
    $('history-filter-text').addEventListener('input', function () { historyLimit = 50; renderHistory(); });
    $('btn-history-more').addEventListener('click', function () { historyLimit += 50; renderHistory(); });
    $('btn-purge-history').addEventListener('click', function () {
      var form = $('purge-form');
      clearErrors(form);
      form.reset();
      updatePurgeCount();
      openDialog($('dialog-purge'));
      $('purge-date').focus();
    });
    $('purge-date').addEventListener('input', updatePurgeCount);
    $('purge-date').addEventListener('change', updatePurgeCount);
    $('purge-form').addEventListener('submit', submitPurge);
    $('purge-cancel').addEventListener('click', function () { $('dialog-purge').close(); });

    // données
    $('btn-export-json').addEventListener('click', exportJson);
    $('input-import-json').addEventListener('change', onImportFile);
    $('btn-export-csv-inventory').addEventListener('click', function () { exportCsv('inventory'); });
    $('btn-export-csv-alerts').addEventListener('click', function () { exportCsv('alerts'); });

    // paramètres
    $('settings-form').addEventListener('submit', submitSettings);
    $('btn-reset-all').addEventListener('click', resetAllFlow);

    wireRecovery();
  }

  // ------------------------------------------------------------------ démarrage
  function boot() {
    try { storage = window.localStorage; } catch (e) { storage = null; }
    var res = C.loadFromStorage(storage);
    if (res.status === 'ok') {
      state = res.state; lastRaw = res.raw; mode = 'normal';
    } else if (res.status === 'empty') {
      state = C.createEmptyState(); lastRaw = null; mode = 'normal';
    } else if (res.status === 'unavailable') {
      state = C.createEmptyState(); mode = 'volatile';
    } else {
      mode = 'recovery';
      recoveryRaw = res.raw === undefined ? null : res.raw;
      $('recovery-message').textContent = res.errors[0].message;
    }
    wire();
    applyMode();
    if (state) { renderAll(); }
    var h = location.hash.replace('#', '');
    showSection(SECTIONS.indexOf(h) >= 0 ? h : 'dashboard');
    appEl.setAttribute('data-ready', 'true');
  }

  boot();
})();
