/*
 * Atelier Stock Calc — core.js
 * Logique métier pure : nombres, unités, calculs de coût et de marge, opérations
 * sur l'état, alertes, import/export, persistance.
 *
 * Ce fichier ne touche jamais à la page et ne lit jamais l'heure courante :
 * la date (`now`) et l'objet de stockage sont toujours reçus en paramètre.
 * Il est chargé tel quel par le navigateur (script classique) et par Node.js.
 *
 * Les numéros de section cités en commentaire renvoient à SPEC.md.
 */
var AtelierCore = (function () {
  'use strict';

  /* ==================================================================
   * 1. Constantes (15.1, 4.11, 16)
   * ================================================================== */

  var APP_ID = 'atelier-stock-calc';
  var APP_VERSION = '1.0.0';
  var FORMAT_VERSION = 1;
  var STORAGE_KEY = 'atelier-stock-calc/v1/data';
  var STORAGE_PROBE_KEY = 'atelier-stock-calc/v1/probe';

  var UNITS = {
    kg: { family: 'mass', factor: 1000, label: 'kg' },
    g: { family: 'mass', factor: 1, label: 'g' },
    L: { family: 'volume', factor: 1000, label: 'L' },
    mL: { family: 'volume', factor: 1, label: 'mL' },
    unit: { family: 'count', factor: 1, label: 'unité' }
  };
  var UNIT_CODES = ['kg', 'g', 'L', 'mL', 'unit'];

  var LIMITS = {
    MAX_NUMBER: 1000000000,
    MAX_DECIMALS: 6,
    NAME_MAX: 80,
    CATEGORY_MAX: 40,
    DESCRIPTION_MAX: 300,
    NOTE_MAX: 200,
    MAX_MATERIALS: 1000,
    MAX_PRODUCTS: 1000,
    MAX_RECIPE_LINES: 30,
    MAX_MOVEMENTS: 2000,
    MAX_TARGET_PCT: 99,
    MAX_IMPORT_CHARS: 5242880,
    MAX_REPORTED_ERRORS: 20,
    BACKUP_REMINDER_CHANGES: 20,
    BACKUP_REMINDER_DAYS: 7
  };

  // Modèles de message de la section 16, au mot près. Les variables sont entre accolades.
  var MESSAGES = {
    // 16.1 — Validation des champs
    TEXT_REQUIRED: 'Ce champ est obligatoire.',
    TEXT_TOO_LONG: '{max} caractères au maximum.',
    TEXT_INVALID_CHARS: 'Ce champ contient un caractère non autorisé (saut de ligne, tabulation ou caractère de contrôle).',
    TEXT_NOT_TRIMMED: 'Le texte ne doit ni commencer ni finir par une espace.',
    NAME_DUPLICATE: 'Ce nom est déjà utilisé.',
    NUMBER_REQUIRED: 'Saisissez un nombre.',
    NUMBER_INVALID: 'Nombre invalide. Exemples acceptés : 12 ; 12,5 ; 0.75 ; 1 250,5.',
    NUMBER_NEGATIVE: 'La valeur ne peut pas être négative.',
    NUMBER_NOT_POSITIVE: 'La valeur doit être supérieure à 0.',
    NUMBER_NOT_INTEGER: 'Saisissez un nombre entier, sans décimale.',
    NUMBER_TOO_MANY_DECIMALS: '6 chiffres après la virgule au maximum.',
    NUMBER_TOO_LARGE: 'La valeur dépasse le maximum autorisé (1 000 000 000).',
    PRICE_NOT_POSITIVE: 'Le prix de vente doit être supérieur à 0, ou laissé vide.',
    TARGET_RATE_OUT_OF_RANGE: 'Le taux de marque cible doit être compris entre 0 et 99 %. À 100 %, le prix de vente conseillé serait infini.',
    UNIT_UNKNOWN: 'Unité inconnue. Unités acceptées : kg, g, L, mL, unité.',
    UNIT_INCOMPATIBLE: 'Unité incompatible : impossible de convertir {from} en {to}.',
    TYPE_INVALID: 'Type de donnée inattendu.',
    VALUE_INVALID: 'Valeur non reconnue.',
    ID_INVALID: 'Identifiant invalide.',
    ID_DUPLICATE: 'Identifiant en double.',
    DATE_INVALID: 'Date invalide.',

    // 16.2 — Règles métier
    MATERIAL_NOT_FOUND: 'Matière introuvable : elle a peut-être été supprimée.',
    PRODUCT_NOT_FOUND: 'Produit introuvable : il a peut-être été supprimé.',
    MATERIAL_IN_USE: "Suppression impossible : « {name} » est utilisée dans {count} recette(s) : {products}. Retirez-la d'abord de ces recettes.",
    RECIPE_EMPTY: 'La recette doit contenir au moins une matière première.',
    RECIPE_TOO_MANY_LINES: 'Une recette ne peut pas dépasser 30 lignes.',
    RECIPE_DUPLICATE_MATERIAL: 'Cette matière figure déjà dans la recette.',
    RECIPE_QTY_TOO_PRECISE: 'Quantité trop précise : convertie en {unit}, elle dépasserait 6 décimales.',
    INSUFFICIENT_MATERIAL: "Production refusée : stock insuffisant pour {count} matière(s). {shortages} Aucun stock n'a été modifié.",
    INSUFFICIENT_PRODUCT: "Vente refusée : stock insuffisant pour « {productName} » (demandé : {requested}, disponible : {available}). Aucun stock n'a été modifié.",
    INSUFFICIENT_STOCK: 'Ajustement refusé : impossible de retirer {requested}, le stock disponible est de {available}.',
    NO_CHANGE: 'La quantité saisie est identique au stock actuel : aucun ajustement à enregistrer.',
    STOCK_OVERFLOW: 'Opération refusée : le stock dépasserait le maximum autorisé (1 000 000 000).',
    HISTORY_FULL: "L'historique a atteint son maximum de 2 000 mouvements. Exportez une sauvegarde JSON, puis purgez les mouvements anciens dans la section Historique.",
    NOTHING_TO_PURGE: 'Aucun mouvement antérieur à cette date.',
    LIMIT_MATERIALS: 'Nombre maximal de matières atteint (1 000).',
    LIMIT_PRODUCTS: 'Nombre maximal de produits atteint (1 000).',
    LIMIT_MOVEMENTS: 'Le fichier contient plus de 2 000 mouvements.',
    REFERENCE_NOT_FOUND: 'La recette fait référence à une matière absente du fichier.',
    MOVEMENT_INCONSISTENT: 'Mouvement incohérent : nature, quantité, stock avant et stock après ne concordent pas.',

    // 16.3 — Import
    IMPORT_TOO_LARGE: 'Fichier trop volumineux : la taille maximale est de 5 Mo.',
    IMPORT_READ_FAILED: 'Lecture du fichier impossible.',
    IMPORT_NOT_JSON: "Ce fichier n'est pas un fichier JSON lisible.",
    IMPORT_BAD_STRUCTURE: "Structure inattendue : ce fichier n'est pas une sauvegarde Atelier Stock Calc.",
    IMPORT_BAD_FORMAT: "Ce fichier n'est pas une sauvegarde Atelier Stock Calc (identifiant de format absent ou différent).",
    IMPORT_VERSION_TOO_NEW: "Cette sauvegarde provient d'une version plus récente de l'application (format {found} ; format pris en charge : 1). Ouvrez-la avec la version qui l'a créée.",
    IMPORT_VERSION_UNSUPPORTED: 'Version de format absente ou non prise en charge.',

    // 16.4 — Stockage
    STORAGE_UNAVAILABLE: 'Le stockage du navigateur est indisponible : vos données ne seront pas conservées à la fermeture de cette page. Exportez une sauvegarde JSON avant de quitter.',
    STORAGE_QUOTA: "Enregistrement impossible : l'espace de stockage du navigateur est plein. L'opération a été annulée ; vos données précédentes sont intactes. Exportez une sauvegarde JSON, puis purgez l'historique ancien.",
    STORAGE_WRITE_FAILED: "Enregistrement impossible : le navigateur a refusé l'écriture. L'opération a été annulée. Exportez une sauvegarde JSON.",
    STORAGE_CONFLICT: "Les données ont été modifiées dans un autre onglet ou une autre fenêtre. L'opération a été annulée. Rechargez la page pour continuer.",
    STORAGE_CORRUPT: "Les données enregistrées dans ce navigateur sont illisibles. Elles n'ont pas été modifiées.",
    STORAGE_VERSION_TOO_NEW: "Les données enregistrées proviennent d'une version plus récente de l'application. Elles n'ont pas été modifiées."
  };

  var NBSP = ' '; // espace insécable
  var DASH = '—'; // tiret cadratin, affiché pour une valeur absente
  var BOM = '﻿';
  var MS_PER_DAY = 86400000;

  var MOVEMENT_TYPES = ['production', 'sale', 'adjustment'];
  var ITEM_TYPES = ['material', 'product'];
  var ADJUSTMENT_MODES = ['add', 'remove', 'set'];
  var STORED_ADJUSTMENT_MODES = [null, 'add', 'remove', 'set'];
  var STATUS_LABELS = { ok: 'Stock normal', low: 'Stock bas', out: 'Épuisé' };

  var NOTE_INITIAL_STOCK = 'Stock initial';
  var NOTE_MATERIAL_DELETED = 'Suppression de la matière';
  var NOTE_PRODUCT_DELETED = 'Suppression du produit';

  /* ==================================================================
   * 2. Outils généraux et erreurs (7.1, 10.3, 15)
   * ================================================================== */

  var hasOwnProp = Object.prototype.hasOwnProperty;

  function hasOwn(object, key) {
    return hasOwnProp.call(object, key);
  }

  // Lit une propriété propre. Une clé absente ou héritée vaut undefined (10.3).
  function own(object, key) {
    return hasOwn(object, key) ? object[key] : undefined;
  }

  // « Objet simple » au sens de 10.3.
  function isPlainObject(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  }

  // Transforme -0 en 0 sans toucher aux autres valeurs (5.1).
  function normalizeZero(value) {
    return value === 0 ? 0 : value;
  }

  // Remplace les variables {nom} d'un modèle en une seule passe.
  function fillTemplate(template, vars) {
    return template.replace(/\{([A-Za-z]+)\}/g, function (match, key) {
      return vars && hasOwn(vars, key) ? String(vars[key]) : match;
    });
  }

  // Forme d'une erreur, partout : { code, field, message, details } (15).
  function makeError(code, field, vars, details) {
    return {
      code: code,
      field: field === undefined ? null : field,
      message: fillTemplate(MESSAGES[code], vars),
      details: details === undefined ? null : details
    };
  }

  function failure(errors) {
    return { ok: false, errors: errors };
  }

  function fail(code, field, vars, details) {
    return failure([makeError(code, field, vars, details)]);
  }

  /* ==================================================================
   * 3. Nombres (5.1 à 5.3)
   * ================================================================== */

  // 5.3 — Implémentation de référence, reprise telle quelle.
  function roundDecimal(x, d) {
    var f = Math.pow(10, d);
    var sign = x < 0 ? -1 : 1;
    var scaled = Number((Math.abs(x) * f).toPrecision(15));
    return (sign * Math.round(scaled) / f) + 0; // « + 0 » transforme -0 en 0
  }

  function roundQty(x) {
    return roundDecimal(x, LIMITS.MAX_DECIMALS);
  }

  // 5.1 — Renvoie le code de la première règle violée (N1 à N6), ou null si le nombre est valide.
  function numberErrorCode(x, mustBePositive, mustBeInteger) {
    if (typeof x !== 'number' || !Number.isFinite(x)) { return 'NUMBER_INVALID'; }
    if (!(x >= 0)) { return 'NUMBER_NEGATIVE'; }
    if (x > LIMITS.MAX_NUMBER) { return 'NUMBER_TOO_LARGE'; }
    if (roundDecimal(x, LIMITS.MAX_DECIMALS) !== x) { return 'NUMBER_TOO_MANY_DECIMALS'; }
    if (mustBePositive && !(x > 0)) { return 'NUMBER_NOT_POSITIVE'; }
    if (mustBeInteger && !Number.isInteger(x)) { return 'NUMBER_NOT_INTEGER'; }
    return null;
  }

  // Prix de vente : null, ou nombre valide différent de 0 (4.4, D6).
  function sellingPriceErrorCode(value) {
    var code;
    if (value === null) { return null; }
    code = numberErrorCode(value, false, false);
    if (code) { return code; }
    return value === 0 ? 'PRICE_NOT_POSITIVE' : null;
  }

  // Taux de marque cible : nombre valide, puis 99 au plus (7.8, D2).
  function targetRateErrorCode(value) {
    var code = numberErrorCode(value, false, false);
    if (code) { return code; }
    return value > LIMITS.MAX_TARGET_PCT ? 'TARGET_RATE_OUT_OF_RANGE' : null;
  }

  var SIMPLE_NUMBER = /^\d+(?:[.,]\d+)?$/;
  var GROUPED_NUMBER = /^\d{1,3}(?:[   ]\d{3})+(?:[.,]\d+)?$/;

  function isAcceptableNumberText(s) {
    return SIMPLE_NUMBER.test(s) || GROUPED_NUMBER.test(s);
  }

  // 5.2 — Conversion d'une saisie en nombre. Une saisie vide donne value: null.
  function parseDecimal(text) {
    var s, parts, value;
    if (typeof text !== 'string') { return fail('NUMBER_INVALID'); }
    s = text.trim();
    if (s.length === 0) { return { ok: true, value: null }; }
    if (s.length > 30) { return fail('NUMBER_INVALID'); }
    if (s.charAt(0) === '-' && isAcceptableNumberText(s.slice(1))) { return fail('NUMBER_NEGATIVE'); }
    if (!isAcceptableNumberText(s)) { return fail('NUMBER_INVALID'); }
    parts = s.replace(/[   ]/g, '').split(/[.,]/);
    if (parts.length > 1 && parts[1].length > LIMITS.MAX_DECIMALS) { return fail('NUMBER_TOO_MANY_DECIMALS'); }
    value = Number(parts.length > 1 ? parts[0] + '.' + parts[1] : parts[0]);
    if (value > LIMITS.MAX_NUMBER) { return fail('NUMBER_TOO_LARGE'); }
    return { ok: true, value: value };
  }

  /* ==================================================================
   * 4. Unités (5.6, 6.1)
   * ================================================================== */

  function isKnownUnit(unit) {
    return typeof unit === 'string' && hasOwn(UNITS, unit);
  }

  function unitFamily(unit) {
    return isKnownUnit(unit) ? UNITS[unit].family : null;
  }

  // Libellé affiché d'une unité ; une unité inconnue est rendue telle quelle.
  function unitLabel(unit) {
    return isKnownUnit(unit) ? UNITS[unit].label : String(unit);
  }

  function compatibleUnits(unit) {
    var family = unitFamily(unit);
    var result = [];
    var i;
    if (family === null) { return result; }
    for (i = 0; i < UNIT_CODES.length; i++) {
      if (UNITS[UNIT_CODES[i]].family === family) { result.push(UNIT_CODES[i]); }
    }
    return result;
  }

  // 5.6 — Multiplication avant la division, sans arrondi.
  function convertQty(qty, fromUnit, toUnit) {
    if (!isKnownUnit(fromUnit) || !isKnownUnit(toUnit)) { return fail('UNIT_UNKNOWN'); }
    if (UNITS[fromUnit].family !== UNITS[toUnit].family) {
      return fail('UNIT_INCOMPATIBLE', null, { from: unitLabel(fromUnit), to: unitLabel(toUnit) });
    }
    return { ok: true, value: qty * UNITS[fromUnit].factor / UNITS[toUnit].factor };
  }

  // 6.1 — Quantité d'une ligne de recette dans l'unité de la matière.
  // Renvoie { ok: true, lineQty } ou { ok: false, code, vars }.
  function resolveLineQty(qty, lineUnit, materialUnit) {
    var converted = convertQty(qty, lineUnit, materialUnit);
    var rounded;
    if (!converted.ok) {
      return {
        ok: false,
        code: converted.errors[0].code,
        vars: { from: unitLabel(lineUnit), to: unitLabel(materialUnit) }
      };
    }
    rounded = roundQty(converted.value);
    if (!(Math.abs(converted.value - rounded) < 5e-10)) {
      return { ok: false, code: 'RECIPE_QTY_TOO_PRECISE', vars: { unit: unitLabel(materialUnit) } };
    }
    if (rounded > LIMITS.MAX_NUMBER) {
      return { ok: false, code: 'NUMBER_TOO_LARGE', vars: null };
    }
    return { ok: true, lineQty: rounded };
  }

  /* ==================================================================
   * 5. Affichage des nombres et des dates (5.5, 4.9)
   * ================================================================== */

  function isDisplayableNumber(value) {
    return typeof value === 'number' && Number.isFinite(value);
  }

  // 5.5 — Une valeur absente (null) ou non numérique est rendue par un tiret cadratin.
  function formatNumber(value, minDecimals, maxDecimals, useGrouping) {
    var v, parts, intPart, decPart;
    if (!isDisplayableNumber(value)) { return DASH; }
    v = roundDecimal(value, maxDecimals);
    parts = Math.abs(v).toFixed(maxDecimals).split('.');
    intPart = parts[0];
    decPart = parts.length > 1 ? parts[1] : '';
    while (decPart.length > minDecimals && decPart.charAt(decPart.length - 1) === '0') {
      decPart = decPart.slice(0, -1);
    }
    if (useGrouping !== false) {
      intPart = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
    }
    return (v < 0 ? '-' : '') + intPart + (decPart.length > 0 ? ',' + decPart : '');
  }

  function formatMoney(value) {
    if (!isDisplayableNumber(value)) { return DASH; }
    return formatNumber(value, 2, 2) + NBSP + '€';
  }

  function formatUnitCost(value, unit) {
    if (!isDisplayableNumber(value)) { return DASH; }
    return formatNumber(value, 2, 6) + NBSP + '€/' + unitLabel(unit);
  }

  function formatQty(value, unit) {
    var label;
    if (!isDisplayableNumber(value)) { return DASH; }
    label = unitLabel(unit);
    if (unit === 'unit' && roundQty(value) >= 2) { label = 'unités'; }
    return formatNumber(value, 0, 6) + NBSP + label;
  }

  function formatCount(value) {
    return formatNumber(value, 0, 0);
  }

  function formatPercent(value) {
    if (!isDisplayableNumber(value)) { return DASH; }
    return formatNumber(value, 1, 1) + NBSP + '%';
  }

  function padNumber(value, length) {
    var text = String(value);
    while (text.length < length) { text = '0' + text; }
    return text;
  }

  // Heure locale de l'appareil, JJ/MM/AAAA HH:mm.
  function formatDateTime(iso) {
    var d;
    if (typeof iso !== 'string') { return DASH; }
    d = new Date(iso);
    if (isNaN(d.getTime())) { return DASH; }
    return padNumber(d.getDate(), 2) + '/' + padNumber(d.getMonth() + 1, 2) + '/' + padNumber(d.getFullYear(), 4) +
      ' ' + padNumber(d.getHours(), 2) + ':' + padNumber(d.getMinutes(), 2);
  }

  /* ==================================================================
   * 6. Textes, dates, identifiants (4.8 à 4.10)
   * ================================================================== */

  var FORBIDDEN_CHARS = /[\u0000-\u001F\u007F-\u009F\u2028\u2029]/;
  var DATE_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
  var ID_PATTERNS = {
    mat: /^mat_[a-z0-9]{6,32}$/,
    prd: /^prd_[a-z0-9]{6,32}$/,
    mvt: /^mvt_[a-z0-9]{6,32}$/
  };

  // 4.10, 10.4 — Renvoie { code, vars } pour la première règle violée, ou null.
  // `checkTrimmed` vaut true à l'import : un texte non nettoyé y est refusé, pas corrigé.
  function textProblem(value, maxLength, required, checkTrimmed) {
    if (typeof value !== 'string') { return { code: 'TYPE_INVALID', vars: null }; }
    if (required && value.length === 0) { return { code: 'TEXT_REQUIRED', vars: null }; }
    if (value.length > maxLength) { return { code: 'TEXT_TOO_LONG', vars: { max: maxLength } }; }
    if (FORBIDDEN_CHARS.test(value)) { return { code: 'TEXT_INVALID_CHARS', vars: null }; }
    if (checkTrimmed && value !== value.trim()) { return { code: 'TEXT_NOT_TRIMMED', vars: null }; }
    return null;
  }

  // 4.9 — Chaîne ISO 8601 en UTC avec millisecondes, désignant une date réelle.
  function isValidDate(value) {
    var d;
    if (typeof value !== 'string' || !DATE_PATTERN.test(value)) { return false; }
    d = new Date(value);
    if (isNaN(d.getTime())) { return false; }
    return d.toISOString() === value;
  }

  function isValidId(value, prefix) {
    return typeof value === 'string' && ID_PATTERNS[prefix].test(value);
  }

  // Douze caractères hexadécimaux tirés de six octets aléatoires (4.8).
  function randomHex(byteCount) {
    var source = null;
    var bytes, i, part;
    var text = '';
    if (typeof globalThis !== 'undefined' && globalThis.crypto &&
        typeof globalThis.crypto.getRandomValues === 'function' && typeof Uint8Array === 'function') {
      source = globalThis.crypto;
    }
    if (source) {
      bytes = new Uint8Array(byteCount);
      source.getRandomValues(bytes);
    } else {
      bytes = [];
      for (i = 0; i < byteCount; i++) { bytes.push(Math.floor(Math.random() * 256)); }
    }
    for (i = 0; i < byteCount; i++) {
      part = bytes[i].toString(16);
      text += part.length < 2 ? '0' + part : part;
    }
    return text;
  }

  // 4.8 — Nouveau tirage tant que l'identifiant figure déjà dans existingIds.
  function generateId(prefix, existingIds) {
    var taken = Array.isArray(existingIds) ? existingIds : [];
    var id;
    do {
      id = prefix + '_' + randomHex(6);
    } while (taken.indexOf(id) !== -1);
    return id;
  }

  /* ==================================================================
   * 7. État : création et recopie champ par champ (4, 10.5)
   * ================================================================== */

  function createEmptyState() {
    return {
      isDemo: false,
      settings: { targetMarginOnPricePct: 40 },
      materials: [],
      products: [],
      movements: [],
      backup: { lastBackupAt: null, changesSinceBackup: 0, unsavedSince: null }
    };
  }

  function isStateEmpty(state) {
    return state.materials.length === 0 && state.products.length === 0 &&
      state.movements.length === 0 && state.settings.targetMarginOnPricePct === 40;
  }

  /*
   * Les fonctions copy* servent à la fois à copier un état avant une opération (7.1)
   * et à reconstruire des données importées déjà validées (10.5). Chaque objet est
   * créé par un littéral qui nomme une à une les clés du modèle, dans l'ordre des
   * tableaux de la section 4 : une clé inconnue de la source n'est jamais recopiée.
   */

  function copyList(list, copyItem) {
    var result = [];
    var i;
    for (i = 0; i < list.length; i++) { result.push(copyItem(list[i])); }
    return result;
  }

  function copyMaterial(source) {
    return {
      id: own(source, 'id'),
      name: own(source, 'name'),
      category: own(source, 'category'),
      unit: own(source, 'unit'),
      unitCost: normalizeZero(own(source, 'unitCost')),
      stockQty: normalizeZero(own(source, 'stockQty')),
      alertThreshold: normalizeZero(own(source, 'alertThreshold')),
      createdAt: own(source, 'createdAt'),
      updatedAt: own(source, 'updatedAt')
    };
  }

  function copyRecipeLine(source) {
    return {
      materialId: own(source, 'materialId'),
      qty: own(source, 'qty'),
      unit: own(source, 'unit')
    };
  }

  function copyProduct(source) {
    return {
      id: own(source, 'id'),
      name: own(source, 'name'),
      description: own(source, 'description'),
      recipe: copyList(own(source, 'recipe'), copyRecipeLine),
      laborCost: normalizeZero(own(source, 'laborCost')),
      packagingCost: normalizeZero(own(source, 'packagingCost')),
      sellingPrice: own(source, 'sellingPrice'),
      stockQty: normalizeZero(own(source, 'stockQty')),
      createdAt: own(source, 'createdAt'),
      updatedAt: own(source, 'updatedAt')
    };
  }

  function copyComponent(source) {
    return {
      materialId: own(source, 'materialId'),
      materialName: own(source, 'materialName'),
      unit: own(source, 'unit'),
      qty: own(source, 'qty'),
      stockBefore: normalizeZero(own(source, 'stockBefore')),
      stockAfter: normalizeZero(own(source, 'stockAfter'))
    };
  }

  function copyMovement(source) {
    return {
      id: own(source, 'id'),
      date: own(source, 'date'),
      type: own(source, 'type'),
      itemType: own(source, 'itemType'),
      itemId: own(source, 'itemId'),
      itemName: own(source, 'itemName'),
      unit: own(source, 'unit'),
      qty: own(source, 'qty'),
      stockBefore: normalizeZero(own(source, 'stockBefore')),
      stockAfter: normalizeZero(own(source, 'stockAfter')),
      adjustmentMode: own(source, 'adjustmentMode'),
      components: copyList(own(source, 'components'), copyComponent),
      note: own(source, 'note')
    };
  }

  // Bloc `data` : même forme dans l'export (10.1) et dans le stockage (9.2).
  function copyData(source) {
    return {
      isDemo: own(source, 'isDemo'),
      settings: { targetMarginOnPricePct: normalizeZero(own(own(source, 'settings'), 'targetMarginOnPricePct')) },
      materials: copyList(own(source, 'materials'), copyMaterial),
      products: copyList(own(source, 'products'), copyProduct),
      movements: copyList(own(source, 'movements'), copyMovement)
    };
  }

  function copyBackup(source) {
    return {
      lastBackupAt: own(source, 'lastBackupAt'),
      changesSinceBackup: own(source, 'changesSinceBackup'),
      unsavedSince: own(source, 'unsavedSince')
    };
  }

  function stateFromData(data, backup) {
    return {
      isDemo: data.isDemo,
      settings: data.settings,
      materials: data.materials,
      products: data.products,
      movements: data.movements,
      backup: backup
    };
  }

  // Copie complète d'un état : aucun objet n'est partagé avec l'original (7.1).
  function copyState(state) {
    return stateFromData(copyData(state), copyBackup(state.backup));
  }

  /* ==================================================================
   * 8. Outils communs aux opérations (7.1)
   * ================================================================== */

  function findById(list, id) {
    var i;
    for (i = 0; i < list.length; i++) {
      if (list[i].id === id) { return list[i]; }
    }
    return null;
  }

  function idsOf(list) {
    var ids = [];
    var i;
    for (i = 0; i < list.length; i++) { ids.push(list[i].id); }
    return ids;
  }

  // Identifiants déjà portés par une matière ou un produit, présents ou cités par
  // l'historique : un identifiant n'est jamais réutilisé (4.8).
  function knownItemIds(state, itemType) {
    var ids = idsOf(itemType === 'material' ? state.materials : state.products);
    var i, j, movement;
    for (i = 0; i < state.movements.length; i++) {
      movement = state.movements[i];
      if (movement.itemType === itemType) { ids.push(movement.itemId); }
      if (itemType === 'material') {
        for (j = 0; j < movement.components.length; j++) { ids.push(movement.components[j].materialId); }
      }
    }
    return ids;
  }

  function compareNames(a, b) {
    return a.name.localeCompare(b.name, 'fr');
  }

  // Deux noms sont identiques s'ils ne diffèrent que par la casse (4.10).
  function nameExists(list, name, ignoredId) {
    var lower = name.toLowerCase();
    var i;
    for (i = 0; i < list.length; i++) {
      if (list[i].id !== ignoredId && list[i].name.toLowerCase() === lower) { return true; }
    }
    return false;
  }

  function isHistoryFull(state) {
    return state.movements.length >= LIMITS.MAX_MOVEMENTS;
  }

  // Contrôles préalables communs : date de l'opération et objet d'entrée.
  // Renvoie un échec, ou null si l'appel est recevable.
  function checkCall(input, now) {
    if (!isValidDate(now)) { return fail('DATE_INVALID', 'now'); }
    if (!isPlainObject(input)) { return fail('TYPE_INVALID'); }
    return null;
  }

  // Lit un champ texte de l'entrée et retire les espaces de début et de fin (4.10).
  // `defaultsToEmpty` : une clé absente vaut une chaîne vide.
  function readText(input, key, defaultsToEmpty) {
    var value = own(input, key);
    if (value === undefined && defaultsToEmpty) { return ''; }
    return typeof value === 'string' ? value.trim() : value;
  }

  function addTextError(errors, field, value, maxLength, required) {
    var problem = textProblem(value, maxLength, required, false);
    if (problem) { errors.push(makeError(problem.code, field, problem.vars)); }
    return problem === null;
  }

  function addNameError(errors, name, list, ignoredId) {
    if (addTextError(errors, 'name', name, LIMITS.NAME_MAX, true) && nameExists(list, name, ignoredId)) {
      errors.push(makeError('NAME_DUPLICATE', 'name'));
    }
  }

  function addNumberError(errors, field, value, mustBePositive, mustBeInteger) {
    var code = numberErrorCode(value, mustBePositive, mustBeInteger);
    if (code) { errors.push(makeError(code, field)); }
  }

  function addSellingPriceError(errors, value) {
    var code = sellingPriceErrorCode(value);
    if (code) { errors.push(makeError(code, 'sellingPrice')); }
  }

  // Compteur de sauvegarde : à appeler sur la copie, après toute opération réussie de la section 7.
  function touchBackup(next, now) {
    next.backup.changesSinceBackup = next.backup.changesSinceBackup + 1;
    if (next.backup.unsavedSince === null) { next.backup.unsavedSince = now; }
  }

  // Mouvement d'ajustement (4.6). `qty` est l'écart absolu entre les deux stocks.
  function adjustmentMovement(state, now, itemType, item, unit, mode, stockBefore, stockAfter, note) {
    return {
      id: generateId('mvt', idsOf(state.movements)),
      date: now,
      type: 'adjustment',
      itemType: itemType,
      itemId: item.id,
      itemName: item.name,
      unit: unit,
      qty: roundQty(Math.abs(stockAfter - stockBefore)),
      stockBefore: stockBefore,
      stockAfter: stockAfter,
      adjustmentMode: mode,
      components: [],
      note: note
    };
  }

  /* ==================================================================
   * 9. Matières premières (7.2)
   * ================================================================== */

  function createMaterial(state, input, now) {
    var refused = checkCall(input, now);
    var errors = [];
    var name, category, unit, unitCost, stockQty, alertThreshold, next, material, movement;
    if (refused) { return refused; }

    name = readText(input, 'name', false);
    category = readText(input, 'category', true);
    unit = own(input, 'unit');
    unitCost = own(input, 'unitCost');
    stockQty = own(input, 'stockQty');
    alertThreshold = own(input, 'alertThreshold');

    addNameError(errors, name, state.materials, null);
    addTextError(errors, 'category', category, LIMITS.CATEGORY_MAX, false);
    if (!isKnownUnit(unit)) { errors.push(makeError('UNIT_UNKNOWN', 'unit')); }
    addNumberError(errors, 'unitCost', unitCost, false, false);
    addNumberError(errors, 'stockQty', stockQty, false, false);
    addNumberError(errors, 'alertThreshold', alertThreshold, false, false);
    if (errors.length > 0) { return failure(errors); }
    if (state.materials.length >= LIMITS.MAX_MATERIALS) { return fail('LIMIT_MATERIALS'); }
    if (stockQty > 0 && isHistoryFull(state)) { return fail('HISTORY_FULL'); }

    next = copyState(state);
    material = {
      id: generateId('mat', knownItemIds(state, 'material')),
      name: name,
      category: category,
      unit: unit,
      unitCost: normalizeZero(unitCost),
      stockQty: roundQty(stockQty),
      alertThreshold: normalizeZero(alertThreshold),
      createdAt: now,
      updatedAt: now
    };
    next.materials.push(material);
    movement = null;
    if (material.stockQty > 0) {
      movement = adjustmentMovement(next, now, 'material', material, material.unit, 'set', 0, material.stockQty, NOTE_INITIAL_STOCK);
      next.movements.push(movement);
    }
    touchBackup(next, now);
    return { ok: true, state: next, material: material, movement: movement };
  }

  function updateMaterial(state, materialId, input, now) {
    var refused = checkCall(input, now);
    var errors = [];
    var name, category, unitCost, alertThreshold, next, material;
    if (refused) { return refused; }
    if (!findById(state.materials, materialId)) { return fail('MATERIAL_NOT_FOUND'); }

    name = readText(input, 'name', false);
    category = readText(input, 'category', false);
    unitCost = own(input, 'unitCost');
    alertThreshold = own(input, 'alertThreshold');

    addNameError(errors, name, state.materials, materialId);
    addTextError(errors, 'category', category, LIMITS.CATEGORY_MAX, false);
    addNumberError(errors, 'unitCost', unitCost, false, false);
    addNumberError(errors, 'alertThreshold', alertThreshold, false, false);
    if (errors.length > 0) { return failure(errors); }

    // Identifiant, unité, stock et date de création restent ceux de la fiche.
    next = copyState(state);
    material = findById(next.materials, materialId);
    material.name = name;
    material.category = category;
    material.unitCost = normalizeZero(unitCost);
    material.alertThreshold = normalizeZero(alertThreshold);
    material.updatedAt = now;
    touchBackup(next, now);
    return { ok: true, state: next, material: material };
  }

  // Texte {products} du message MATERIAL_IN_USE : cinq noms au plus, puis le nombre restant (16.2).
  function describeProducts(products) {
    var names = [];
    var i;
    for (i = 0; i < products.length && i < 5; i++) { names.push(products[i].name); }
    return names.join(', ') + (products.length > 5 ? ' et ' + (products.length - 5) + ' autre(s)' : '');
  }

  function deleteMaterial(state, materialId, now) {
    var material, users, i, j, recipe, stock, next, movement, kept;
    if (!isValidDate(now)) { return fail('DATE_INVALID', 'now'); }
    material = findById(state.materials, materialId);
    if (!material) { return fail('MATERIAL_NOT_FOUND'); }

    users = [];
    for (i = 0; i < state.products.length; i++) {
      recipe = state.products[i].recipe;
      for (j = 0; j < recipe.length; j++) {
        if (recipe[j].materialId === materialId) {
          users.push({ productId: state.products[i].id, name: state.products[i].name });
          break;
        }
      }
    }
    if (users.length > 0) {
      users.sort(compareNames);
      return fail('MATERIAL_IN_USE', null,
        { name: material.name, count: formatCount(users.length), products: describeProducts(users) },
        { products: users });
    }

    stock = roundQty(material.stockQty);
    if (stock > 0 && isHistoryFull(state)) { return fail('HISTORY_FULL'); }

    next = copyState(state);
    movement = null;
    if (stock > 0) {
      movement = adjustmentMovement(next, now, 'material', material, material.unit, 'set', stock, 0, NOTE_MATERIAL_DELETED);
      next.movements.push(movement);
    }
    kept = [];
    for (i = 0; i < next.materials.length; i++) {
      if (next.materials[i].id !== materialId) { kept.push(next.materials[i]); }
    }
    next.materials = kept;
    touchBackup(next, now);
    return { ok: true, state: next, movement: movement };
  }

  /* ==================================================================
   * 10. Produits et recettes (7.3, 6.1)
   * ================================================================== */

  /*
   * Valide une recette saisie par rapport aux matières de l'état (tableau de 7.3.1).
   * Ajoute à `errors` au plus une erreur par champ. Renvoie les lignes résolues
   * { materialId, qty, unit, material, lineQty } ; ce tableau n'est exploitable
   * que si aucune erreur n'a été ajoutée.
   */
  function checkRecipe(materials, recipe, errors) {
    var lines = [];
    var seen = [];
    var i, line, path, materialId, unit, qty, material, unitOk, qtyCode, resolved;

    if (!Array.isArray(recipe)) { errors.push(makeError('TYPE_INVALID', 'recipe')); return lines; }
    if (recipe.length === 0) { errors.push(makeError('RECIPE_EMPTY', 'recipe')); return lines; }
    if (recipe.length > LIMITS.MAX_RECIPE_LINES) { errors.push(makeError('RECIPE_TOO_MANY_LINES', 'recipe')); return lines; }

    for (i = 0; i < recipe.length; i++) {
      line = recipe[i];
      path = 'recipe[' + i + ']';
      if (!isPlainObject(line)) { errors.push(makeError('TYPE_INVALID', path)); continue; }
      materialId = own(line, 'materialId');
      unit = own(line, 'unit');
      qty = own(line, 'qty');

      material = findById(materials, materialId);
      if (!material) {
        errors.push(makeError('MATERIAL_NOT_FOUND', path + '.materialId'));
      } else {
        if (seen.indexOf(materialId) !== -1) { errors.push(makeError('RECIPE_DUPLICATE_MATERIAL', path + '.materialId')); }
        seen.push(materialId);
      }

      unitOk = false;
      if (!isKnownUnit(unit)) {
        errors.push(makeError('UNIT_UNKNOWN', path + '.unit'));
      } else if (material && unitFamily(unit) !== unitFamily(material.unit)) {
        errors.push(makeError('UNIT_INCOMPATIBLE', path + '.unit', { from: unitLabel(unit), to: unitLabel(material.unit) }));
      } else {
        unitOk = true;
      }

      qtyCode = numberErrorCode(qty, true, false);
      if (qtyCode) {
        errors.push(makeError(qtyCode, path + '.qty'));
      } else if (material && unitOk) {
        resolved = resolveLineQty(qty, unit, material.unit);
        if (!resolved.ok) {
          errors.push(makeError(resolved.code, path + '.qty', resolved.vars));
        } else {
          lines.push({ materialId: materialId, qty: qty, unit: unit, material: material, lineQty: resolved.lineQty });
        }
      }
    }
    return lines;
  }

  // Lignes de recette à enregistrer : les trois clés, telles que saisies (7.3.1, étape 3).
  function recipeToStore(lines) {
    var recipe = [];
    var i;
    for (i = 0; i < lines.length; i++) {
      recipe.push({ materialId: lines[i].materialId, qty: lines[i].qty, unit: lines[i].unit });
    }
    return recipe;
  }

  function createProduct(state, input, now) {
    var refused = checkCall(input, now);
    var errors = [];
    var name, description, lines, laborCost, packagingCost, sellingPrice, stockQty, next, product, movement;
    if (refused) { return refused; }

    name = readText(input, 'name', false);
    description = readText(input, 'description', true);
    laborCost = own(input, 'laborCost');
    packagingCost = own(input, 'packagingCost');
    sellingPrice = own(input, 'sellingPrice');
    stockQty = own(input, 'stockQty');

    addNameError(errors, name, state.products, null);
    addTextError(errors, 'description', description, LIMITS.DESCRIPTION_MAX, false);
    lines = checkRecipe(state.materials, own(input, 'recipe'), errors);
    addNumberError(errors, 'laborCost', laborCost, false, false);
    addNumberError(errors, 'packagingCost', packagingCost, false, false);
    addSellingPriceError(errors, sellingPrice);
    addNumberError(errors, 'stockQty', stockQty, false, true);
    if (errors.length > 0) { return failure(errors); }
    if (state.products.length >= LIMITS.MAX_PRODUCTS) { return fail('LIMIT_PRODUCTS'); }
    if (stockQty > 0 && isHistoryFull(state)) { return fail('HISTORY_FULL'); }

    next = copyState(state);
    product = {
      id: generateId('prd', knownItemIds(state, 'product')),
      name: name,
      description: description,
      recipe: recipeToStore(lines),
      laborCost: normalizeZero(laborCost),
      packagingCost: normalizeZero(packagingCost),
      sellingPrice: sellingPrice,
      stockQty: normalizeZero(stockQty),
      createdAt: now,
      updatedAt: now
    };
    next.products.push(product);
    movement = null;
    if (product.stockQty > 0) {
      movement = adjustmentMovement(next, now, 'product', product, 'unit', 'set', 0, product.stockQty, NOTE_INITIAL_STOCK);
      next.movements.push(movement);
    }
    touchBackup(next, now);
    return { ok: true, state: next, product: product, movement: movement };
  }

  function updateProduct(state, productId, input, now) {
    var refused = checkCall(input, now);
    var errors = [];
    var name, description, lines, laborCost, packagingCost, sellingPrice, next, product;
    if (refused) { return refused; }
    if (!findById(state.products, productId)) { return fail('PRODUCT_NOT_FOUND'); }

    name = readText(input, 'name', false);
    description = readText(input, 'description', false);
    laborCost = own(input, 'laborCost');
    packagingCost = own(input, 'packagingCost');
    sellingPrice = own(input, 'sellingPrice');

    addNameError(errors, name, state.products, productId);
    addTextError(errors, 'description', description, LIMITS.DESCRIPTION_MAX, false);
    lines = checkRecipe(state.materials, own(input, 'recipe'), errors);
    addNumberError(errors, 'laborCost', laborCost, false, false);
    addNumberError(errors, 'packagingCost', packagingCost, false, false);
    addSellingPriceError(errors, sellingPrice);
    if (errors.length > 0) { return failure(errors); }

    // Identifiant, stock et date de création restent ceux de la fiche ; la recette est remplacée en entier.
    next = copyState(state);
    product = findById(next.products, productId);
    product.name = name;
    product.description = description;
    product.recipe = recipeToStore(lines);
    product.laborCost = normalizeZero(laborCost);
    product.packagingCost = normalizeZero(packagingCost);
    product.sellingPrice = sellingPrice;
    product.updatedAt = now;
    touchBackup(next, now);
    return { ok: true, state: next, product: product };
  }

  function deleteProduct(state, productId, now) {
    var product, next, movement, kept, i;
    if (!isValidDate(now)) { return fail('DATE_INVALID', 'now'); }
    product = findById(state.products, productId);
    if (!product) { return fail('PRODUCT_NOT_FOUND'); }
    if (product.stockQty > 0 && isHistoryFull(state)) { return fail('HISTORY_FULL'); }

    next = copyState(state);
    movement = null;
    if (product.stockQty > 0) {
      movement = adjustmentMovement(next, now, 'product', product, 'unit', 'set', product.stockQty, 0, NOTE_PRODUCT_DELETED);
      next.movements.push(movement);
    }
    kept = [];
    for (i = 0; i < next.products.length; i++) {
      if (next.products[i].id !== productId) { kept.push(next.products[i]); }
    }
    next.products = kept;
    touchBackup(next, now);
    return { ok: true, state: next, movement: movement };
  }

  /* ==================================================================
   * 11. Calculs : coûts, prix conseillé, marges (6)
   * ================================================================== */

  // 6.4 — Forme costPrice * 100 / (100 - t), moins sensible au bruit binaire.
  function computeSuggestedPrice(costPrice, targetPct) {
    if (typeof targetPct !== 'number' || !Number.isFinite(targetPct) || targetPct < 0 || targetPct >= 100) { return null; }
    if (typeof costPrice !== 'number' || !Number.isFinite(costPrice) || costPrice < 0) { return null; }
    return costPrice * 100 / (100 - targetPct);
  }

  // 6.5 — Les marges ne sont calculées que si le produit a un prix de vente strictement positif.
  function computeMargins(costPrice, sellingPrice) {
    var none = { grossMargin: null, marginOnCostPct: null, marginOnPricePct: null };
    var grossMargin;
    if (typeof sellingPrice !== 'number' || !Number.isFinite(sellingPrice) || sellingPrice <= 0) { return none; }
    if (typeof costPrice !== 'number' || !Number.isFinite(costPrice) || costPrice < 0) { return none; }
    grossMargin = sellingPrice - costPrice;
    return {
      grossMargin: grossMargin,
      marginOnCostPct: costPrice === 0 ? null : grossMargin / costPrice * 100, // coût nul : taux non défini
      marginOnPricePct: grossMargin / sellingPrice * 100
    };
  }

  // 6.6 — Conditions évaluées dans l'ordre ; la comparaison au prix conseillé se fait au centime.
  function computeMarginStatus(costPrice, sellingPrice, suggestedPrice) {
    if (sellingPrice === null) { return 'none'; }
    if (sellingPrice < costPrice) { return 'loss'; }
    if (roundDecimal(sellingPrice, 2) < roundDecimal(suggestedPrice, 2)) { return 'below_target'; }
    return 'on_target';
  }

  // 6.1 à 6.6 — Fiche de coût d'un produit enregistré ou d'un brouillon en cours de saisie.
  function computeProductCosting(state, product) {
    var errors = [];
    var costingLines = [];
    var materialCost = 0;
    var lines, laborCost, packagingCost, sellingPrice, i, lineCost, costPrice, targetPct, suggestedPrice, margins;
    if (!isPlainObject(product)) { return fail('TYPE_INVALID'); }

    laborCost = own(product, 'laborCost');
    packagingCost = own(product, 'packagingCost');
    sellingPrice = own(product, 'sellingPrice');
    lines = checkRecipe(state.materials, own(product, 'recipe'), errors);
    addNumberError(errors, 'laborCost', laborCost, false, false);
    addNumberError(errors, 'packagingCost', packagingCost, false, false);
    addSellingPriceError(errors, sellingPrice);
    if (errors.length > 0) { return failure(errors); }

    // 6.2 — Somme dans l'ordre de la recette, au coût actuel de chaque matière, sans arrondi.
    for (i = 0; i < lines.length; i++) {
      lineCost = lines[i].lineQty * lines[i].material.unitCost;
      materialCost += lineCost;
      costingLines.push({
        materialId: lines[i].material.id,
        materialName: lines[i].material.name,
        unit: lines[i].material.unit,
        lineQty: lines[i].lineQty,
        unitCost: lines[i].material.unitCost,
        lineCost: lineCost
      });
    }
    costPrice = materialCost + laborCost + packagingCost; // 6.3
    targetPct = state.settings.targetMarginOnPricePct;
    suggestedPrice = computeSuggestedPrice(costPrice, targetPct);
    margins = computeMargins(costPrice, sellingPrice);
    return {
      ok: true,
      costing: {
        lines: costingLines,
        materialCost: materialCost,
        laborCost: laborCost,
        packagingCost: packagingCost,
        costPrice: costPrice,
        targetMarginOnPricePct: targetPct,
        suggestedPrice: suggestedPrice,
        sellingPrice: sellingPrice,
        grossMargin: margins.grossMargin,
        marginOnCostPct: margins.marginOnCostPct,
        marginOnPricePct: margins.marginOnPricePct,
        marginStatus: computeMarginStatus(costPrice, sellingPrice, suggestedPrice)
      }
    };
  }

  /* ==================================================================
   * 12. Alertes, inventaire, tableau de bord (8.1, 8.2, 6.7, 11.4)
   * ================================================================== */

  // 8.1 — Comparaisons sur des valeurs passées par roundQty (règle P2).
  function materialStatus(material) {
    var stock = roundQty(material.stockQty);
    var threshold = roundQty(material.alertThreshold);
    if (stock === 0) { return 'out'; }
    if (threshold > 0 && stock <= threshold) { return 'low'; }
    return 'ok';
  }

  // 8.2 — Matières épuisées d'abord, puis en stock bas ; à état égal, par nom.
  function listAlerts(state) {
    var alerts = [];
    var i, material, status;
    for (i = 0; i < state.materials.length; i++) {
      material = state.materials[i];
      status = materialStatus(material);
      if (status !== 'ok') {
        alerts.push({
          materialId: material.id,
          name: material.name,
          category: material.category,
          unit: material.unit,
          stockQty: material.stockQty,
          alertThreshold: material.alertThreshold,
          status: status,
          gapToThreshold: roundQty(Math.max(0, material.alertThreshold - material.stockQty))
        });
      }
    }
    alerts.sort(function (a, b) {
      if (a.status !== b.status) { return a.status === 'out' ? -1 : 1; }
      return compareNames(a, b);
    });
    return alerts;
  }

  // 11.4 — Une entrée par matière, triées par nom.
  function listInventory(state) {
    var rows = [];
    var i, material;
    for (i = 0; i < state.materials.length; i++) {
      material = state.materials[i];
      rows.push({
        materialId: material.id,
        name: material.name,
        category: material.category,
        unit: material.unit,
        unitCost: material.unitCost,
        stockQty: material.stockQty,
        alertThreshold: material.alertThreshold,
        stockValue: material.stockQty * material.unitCost,
        status: materialStatus(material)
      });
    }
    rows.sort(compareNames);
    return rows;
  }

  // 6.7, 12.6 — Indicateurs du tableau de bord, valeurs de stock au dernier coût saisi.
  function computeDashboard(state) {
    var lowCount = 0;
    var outCount = 0;
    var materialStockValue = 0;
    var productStockValue = 0;
    var i, status, costing;
    for (i = 0; i < state.materials.length; i++) {
      status = materialStatus(state.materials[i]);
      if (status === 'low') { lowCount += 1; }
      if (status === 'out') { outCount += 1; }
      materialStockValue += state.materials[i].stockQty * state.materials[i].unitCost;
    }
    for (i = 0; i < state.products.length; i++) {
      costing = computeProductCosting(state, state.products[i]);
      if (!costing.ok) {
        // Ne se produit pas sur un état valide. La valeur est alors déclarée
        // non calculable (null, affichée par un tiret) plutôt que faussée.
        productStockValue = null;
        break;
      }
      productStockValue += state.products[i].stockQty * costing.costing.costPrice;
    }
    return {
      materialCount: state.materials.length,
      productCount: state.products.length,
      lowCount: lowCount,
      outCount: outCount,
      materialStockValue: materialStockValue,
      productStockValue: productStockValue
    };
  }

  /* ==================================================================
   * 13. Production, simulation, capacité (7.4, 8.3, 8.4)
   * ================================================================== */

  // Recette enregistrée d'un produit, résolue en { material, lineQty } dans l'ordre de la recette.
  function resolveStoredRecipe(state, product) {
    var lines = [];
    var i, line, material, resolved;
    for (i = 0; i < product.recipe.length; i++) {
      line = product.recipe[i];
      material = findById(state.materials, line.materialId);
      if (!material) { return fail('MATERIAL_NOT_FOUND'); }
      resolved = resolveLineQty(line.qty, line.unit, material.unit);
      if (!resolved.ok) { return fail(resolved.code, null, resolved.vars); }
      lines.push({ material: material, lineQty: resolved.lineQty });
    }
    return { ok: true, lines: lines };
  }

  // Besoins d'une production de `qty` unités. Calcul commun à recordProduction
  // et à simulateProduction : une production est acceptée si et seulement si
  // sa simulation est réalisable (8.3).
  function planProduction(state, product, qty) {
    var resolved = resolveStoredRecipe(state, product);
    var lines = [];
    var shortages = [];
    var i, material, required, available, missing;
    if (!resolved.ok) { return resolved; }
    for (i = 0; i < resolved.lines.length; i++) {
      material = resolved.lines[i].material;
      required = roundQty(resolved.lines[i].lineQty * qty);
      available = roundQty(material.stockQty);
      missing = required > available ? roundQty(required - available) : 0;
      lines.push({ material: material, required: required, available: available, missing: missing });
      if (required > available) {
        shortages.push({
          materialId: material.id,
          materialName: material.name,
          unit: material.unit,
          required: required,
          available: available,
          missing: missing
        });
      }
    }
    return { ok: true, lines: lines, shortages: shortages };
  }

  // Texte {shortages} du message INSUFFICIENT_MATERIAL (16.2).
  function describeShortages(shortages) {
    var parts = [];
    var i, s;
    for (i = 0; i < shortages.length; i++) {
      s = shortages[i];
      parts.push(s.materialName + ' : besoin ' + formatQty(s.required, s.unit) +
        ', disponible ' + formatQty(s.available, s.unit) +
        ', manque ' + formatQty(s.missing, s.unit) + '.');
    }
    return parts.join(' ');
  }

  function recordProduction(state, input, now) {
    var refused = checkCall(input, now);
    var errors = [];
    var components = [];
    var qty, note, product, plan, next, i, line, material, nextProduct, movement;
    if (refused) { return refused; }

    // 1. Entrées.
    qty = own(input, 'qty');
    note = readText(input, 'note', true);
    addNumberError(errors, 'qty', qty, true, true);
    addTextError(errors, 'note', note, LIMITS.NOTE_MAX, false);
    if (errors.length > 0) { return failure(errors); }
    // 2. Produit.
    product = findById(state.products, own(input, 'productId'));
    if (!product) { return fail('PRODUCT_NOT_FOUND'); }
    // 3. Historique.
    if (isHistoryFull(state)) { return fail('HISTORY_FULL'); }
    // 4 et 5. Besoins et manques : tous les manques sont rapportés.
    plan = planProduction(state, product, qty);
    if (!plan.ok) { return plan; }
    if (plan.shortages.length > 0) {
      return fail('INSUFFICIENT_MATERIAL', null,
        { count: formatCount(plan.shortages.length), shortages: describeShortages(plan.shortages) },
        { shortages: plan.shortages });
    }
    // 6. Plafond du stock de produits finis.
    if (product.stockQty + qty > LIMITS.MAX_NUMBER) { return fail('STOCK_OVERFLOW'); }

    // 7. Application sur une copie.
    next = copyState(state);
    for (i = 0; i < plan.lines.length; i++) {
      line = plan.lines[i];
      material = findById(next.materials, line.material.id);
      material.stockQty = roundQty(line.available - line.required);
      components.push({
        materialId: material.id,
        materialName: material.name,
        unit: material.unit,
        qty: line.required,
        stockBefore: line.available,
        stockAfter: material.stockQty
      });
    }
    nextProduct = findById(next.products, product.id);
    nextProduct.stockQty = product.stockQty + qty;
    movement = {
      id: generateId('mvt', idsOf(state.movements)),
      date: now,
      type: 'production',
      itemType: 'product',
      itemId: product.id,
      itemName: product.name,
      unit: 'unit',
      qty: qty,
      stockBefore: product.stockQty,
      stockAfter: nextProduct.stockQty,
      adjustmentMode: null,
      components: components,
      note: note
    };
    next.movements.push(movement);
    touchBackup(next, now);
    return { ok: true, state: next, movement: movement };
  }

  // 8.4 — Calcul en millionièmes d'unité, pour rester en nombres entiers.
  function productionCapacity(state, productId) {
    var product = findById(state.products, productId);
    var counts = [];
    var limiting = [];
    var resolved, maxProducible, i, count;
    if (!product) { return fail('PRODUCT_NOT_FOUND'); }
    resolved = resolveStoredRecipe(state, product);
    if (!resolved.ok) { return resolved; }

    maxProducible = LIMITS.MAX_NUMBER - product.stockQty;
    for (i = 0; i < resolved.lines.length; i++) {
      count = Math.floor(Math.round(resolved.lines[i].material.stockQty * 1000000) / Math.round(resolved.lines[i].lineQty * 1000000));
      counts.push(count);
      if (count < maxProducible) { maxProducible = count; }
    }
    for (i = 0; i < resolved.lines.length; i++) {
      if (counts[i] === maxProducible) {
        limiting.push({ materialId: resolved.lines[i].material.id, materialName: resolved.lines[i].material.name });
      }
    }
    return { ok: true, maxProducible: maxProducible, limiting: limiting };
  }

  // 8.3 — Effet d'une production envisagée, sans rien modifier.
  function simulateProduction(state, productId, qty) {
    var qtyCode = numberErrorCode(qty, true, true);
    var lines = [];
    var product, plan, capacity, i, line, stockAfter;
    if (qtyCode) { return fail(qtyCode, 'qty'); }
    product = findById(state.products, productId);
    if (!product) { return fail('PRODUCT_NOT_FOUND'); }
    plan = planProduction(state, product, qty);
    if (!plan.ok) { return plan; }
    capacity = productionCapacity(state, productId);
    if (!capacity.ok) { return capacity; }

    for (i = 0; i < plan.lines.length; i++) {
      line = plan.lines[i];
      stockAfter = line.missing === 0 ? roundQty(line.available - line.required) : null;
      lines.push({
        materialId: line.material.id,
        materialName: line.material.name,
        unit: line.material.unit,
        required: line.required,
        available: line.available,
        missing: line.missing,
        stockAfter: stockAfter,
        statusAfter: stockAfter === null ? null :
          materialStatus({ stockQty: stockAfter, alertThreshold: line.material.alertThreshold })
      });
    }
    return {
      ok: true,
      simulation: {
        productId: productId,
        qty: qty,
        feasible: plan.shortages.length === 0,
        maxProducible: capacity.maxProducible,
        lines: lines
      }
    };
  }

  /* ==================================================================
   * 14. Vente, ajustement, purge, paramètres (7.5 à 7.8)
   * ================================================================== */

  // 7.5 — Une vente ne lit pas la recette et ne modifie le stock d'aucune matière.
  function recordSale(state, input, now) {
    var refused = checkCall(input, now);
    var errors = [];
    var qty, note, product, next, nextProduct, movement;
    if (refused) { return refused; }

    qty = own(input, 'qty');
    note = readText(input, 'note', true);
    addNumberError(errors, 'qty', qty, true, true);
    addTextError(errors, 'note', note, LIMITS.NOTE_MAX, false);
    if (errors.length > 0) { return failure(errors); }
    product = findById(state.products, own(input, 'productId'));
    if (!product) { return fail('PRODUCT_NOT_FOUND'); }
    if (isHistoryFull(state)) { return fail('HISTORY_FULL'); }
    if (qty > product.stockQty) {
      return fail('INSUFFICIENT_PRODUCT', null,
        { productName: product.name, requested: formatCount(qty), available: formatCount(product.stockQty) },
        { productId: product.id, productName: product.name, requested: qty, available: product.stockQty });
    }

    next = copyState(state);
    nextProduct = findById(next.products, product.id);
    nextProduct.stockQty = product.stockQty - qty;
    movement = {
      id: generateId('mvt', idsOf(state.movements)),
      date: now,
      type: 'sale',
      itemType: 'product',
      itemId: product.id,
      itemName: product.name,
      unit: 'unit',
      qty: qty,
      stockBefore: product.stockQty,
      stockAfter: nextProduct.stockQty,
      adjustmentMode: null,
      components: [],
      note: note
    };
    next.movements.push(movement);
    touchBackup(next, now);
    return { ok: true, state: next, movement: movement };
  }

  // 7.6 — Ajustement manuel du stock d'une matière ou d'un produit fini.
  function adjustStock(state, input, now) {
    var refused = checkCall(input, now);
    var errors = [];
    var targetType, targetId, mode, qty, note, isProduct, target, unit, before, after, next, nextTarget, movement;
    if (refused) { return refused; }

    // 1. Entrées.
    targetType = own(input, 'targetType');
    targetId = own(input, 'targetId');
    mode = own(input, 'mode');
    qty = own(input, 'qty');
    note = readText(input, 'note', true);
    if (ITEM_TYPES.indexOf(targetType) === -1) { errors.push(makeError('VALUE_INVALID', 'targetType')); }
    if (ADJUSTMENT_MODES.indexOf(mode) === -1) { errors.push(makeError('VALUE_INVALID', 'mode')); }
    isProduct = targetType === 'product';
    addNumberError(errors, 'qty', qty, mode === 'add' || mode === 'remove', isProduct);
    addTextError(errors, 'note', note, LIMITS.NOTE_MAX, false);
    if (errors.length > 0) { return failure(errors); }
    // 2. Élément visé.
    target = findById(isProduct ? state.products : state.materials, targetId);
    if (!target) { return fail(isProduct ? 'PRODUCT_NOT_FOUND' : 'MATERIAL_NOT_FOUND'); }
    // 3. Historique.
    if (isHistoryFull(state)) { return fail('HISTORY_FULL'); }
    // 4. Contrôles propres au mode.
    unit = isProduct ? 'unit' : target.unit;
    before = roundQty(target.stockQty);
    if (mode === 'add') {
      // Test en micro-unités entières (exact) : la somme arrondie perdrait la dernière décimale au-dessus de 1e9.
      if (Math.round(before * 1000000) + Math.round(qty * 1000000) > LIMITS.MAX_NUMBER * 1000000) { return fail('STOCK_OVERFLOW'); }
      after = roundQty(before + qty);
    } else if (mode === 'remove') {
      if (qty > before) {
        return fail('INSUFFICIENT_STOCK', null,
          { requested: formatQty(qty, unit), available: formatQty(before, unit) },
          { requested: qty, available: before, unit: unit });
      }
      after = roundQty(before - qty);
    } else {
      after = roundQty(qty);
      if (after === before) { return fail('NO_CHANGE'); }
    }

    // 5. Application sur une copie.
    next = copyState(state);
    nextTarget = findById(isProduct ? next.products : next.materials, targetId);
    nextTarget.stockQty = after;
    movement = adjustmentMovement(next, now, targetType, target, unit, mode, before, after, note);
    next.movements.push(movement);
    touchBackup(next, now);
    return { ok: true, state: next, movement: movement };
  }

  // 7.7 — Supprime les mouvements strictement antérieurs à beforeIso. Les stocks ne sont pas modifiés.
  function purgeMovements(state, beforeIso, now) {
    var kept = [];
    var limit, next, i, removedCount;
    if (!isValidDate(now)) { return fail('DATE_INVALID', 'now'); }
    if (!isValidDate(beforeIso)) { return fail('DATE_INVALID', 'beforeIso'); }
    limit = new Date(beforeIso).getTime();

    next = copyState(state);
    for (i = 0; i < next.movements.length; i++) {
      if (!(new Date(next.movements[i].date).getTime() < limit)) { kept.push(next.movements[i]); }
    }
    removedCount = next.movements.length - kept.length;
    if (removedCount === 0) { return fail('NOTHING_TO_PURGE'); }
    next.movements = kept;
    touchBackup(next, now);
    return { ok: true, state: next, removedCount: removedCount };
  }

  // 7.8 — Taux de marque cible.
  function updateSettings(state, input, now) {
    var refused = checkCall(input, now);
    var value, code, next;
    if (refused) { return refused; }
    value = own(input, 'targetMarginOnPricePct');
    code = targetRateErrorCode(value);
    if (code) { return fail(code, 'targetMarginOnPricePct'); }

    next = copyState(state);
    next.settings.targetMarginOnPricePct = normalizeZero(value);
    touchBackup(next, now);
    return { ok: true, state: next };
  }

  /* ==================================================================
   * 15. Suivi de la sauvegarde (9.7)
   * ================================================================== */

  // Après un export JSON réussi. N'est pas comptée comme une modification.
  function markBackupDone(state, now) {
    var next;
    if (!isValidDate(now)) { return fail('DATE_INVALID', 'now'); }
    next = copyState(state);
    next.backup = { lastBackupAt: now, changesSinceBackup: 0, unsavedSince: null };
    return { ok: true, state: next };
  }

  function shouldRemindBackup(state, now) {
    var backup = state.backup;
    var elapsed;
    if (!(backup.changesSinceBackup >= 1)) { return false; }
    if (backup.changesSinceBackup >= LIMITS.BACKUP_REMINDER_CHANGES) { return true; }
    if (backup.unsavedSince === null) { return false; }
    elapsed = new Date(now).getTime() - new Date(backup.unsavedSince).getTime();
    return elapsed >= LIMITS.BACKUP_REMINDER_DAYS * MS_PER_DAY;
  }

  /* ==================================================================
   * 16. Validation du bloc `data` (10.4)
   * ================================================================== */

  // Collecteur borné à MAX_REPORTED_ERRORS : au-delà, les erreurs ne sont plus ajoutées.
  function createCollector() {
    var list = [];
    return {
      list: list,
      add: function (code, field, vars) {
        if (list.length < LIMITS.MAX_REPORTED_ERRORS) { list.push(makeError(code, field, vars)); }
      },
      isFull: function () {
        return list.length >= LIMITS.MAX_REPORTED_ERRORS;
      }
    };
  }

  function checkText(collector, path, value, maxLength, required) {
    var problem = textProblem(value, maxLength, required, true);
    if (problem) { collector.add(problem.code, path, problem.vars); }
  }

  function checkNumber(collector, path, value, mustBePositive, mustBeInteger) {
    var code = numberErrorCode(value, mustBePositive, mustBeInteger);
    if (code) { collector.add(code, path); }
  }

  function checkDate(collector, path, value) {
    if (!isValidDate(value)) { collector.add('DATE_INVALID', path); }
  }

  function checkId(collector, path, value, prefix) {
    if (!isValidId(value, prefix)) { collector.add('ID_INVALID', path); }
  }

  function checkUnit(collector, path, value) {
    if (!isKnownUnit(value)) { collector.add('UNIT_UNKNOWN', path); }
  }

  function checkChoice(collector, path, value, choices) {
    if (choices.indexOf(value) === -1) { collector.add('VALUE_INVALID', path); }
  }

  // D4
  function checkMaterialShape(collector, path, material) {
    if (!isPlainObject(material)) { collector.add('TYPE_INVALID', path); return; }
    checkId(collector, path + '.id', own(material, 'id'), 'mat');
    checkText(collector, path + '.name', own(material, 'name'), LIMITS.NAME_MAX, true);
    checkText(collector, path + '.category', own(material, 'category'), LIMITS.CATEGORY_MAX, false);
    checkUnit(collector, path + '.unit', own(material, 'unit'));
    checkNumber(collector, path + '.unitCost', own(material, 'unitCost'), false, false);
    checkNumber(collector, path + '.stockQty', own(material, 'stockQty'), false, false);
    checkNumber(collector, path + '.alertThreshold', own(material, 'alertThreshold'), false, false);
    checkDate(collector, path + '.createdAt', own(material, 'createdAt'));
    checkDate(collector, path + '.updatedAt', own(material, 'updatedAt'));
  }

  // D7
  function checkRecipeShape(collector, path, recipe) {
    var i, line, linePath;
    if (!Array.isArray(recipe)) { collector.add('TYPE_INVALID', path); return; }
    if (recipe.length === 0) { collector.add('RECIPE_EMPTY', path); return; }
    if (recipe.length > LIMITS.MAX_RECIPE_LINES) { collector.add('RECIPE_TOO_MANY_LINES', path); return; }
    for (i = 0; i < recipe.length && !collector.isFull(); i++) {
      line = recipe[i];
      linePath = path + '[' + i + ']';
      if (!isPlainObject(line)) { collector.add('TYPE_INVALID', linePath); continue; }
      checkId(collector, linePath + '.materialId', own(line, 'materialId'), 'mat');
      checkNumber(collector, linePath + '.qty', own(line, 'qty'), true, false);
      checkUnit(collector, linePath + '.unit', own(line, 'unit'));
    }
  }

  // D6, puis D7 pour la recette du produit.
  function checkProductShape(collector, path, product) {
    var priceCode;
    if (!isPlainObject(product)) { collector.add('TYPE_INVALID', path); return; }
    checkId(collector, path + '.id', own(product, 'id'), 'prd');
    checkText(collector, path + '.name', own(product, 'name'), LIMITS.NAME_MAX, true);
    checkText(collector, path + '.description', own(product, 'description'), LIMITS.DESCRIPTION_MAX, false);
    checkNumber(collector, path + '.laborCost', own(product, 'laborCost'), false, false);
    checkNumber(collector, path + '.packagingCost', own(product, 'packagingCost'), false, false);
    priceCode = sellingPriceErrorCode(own(product, 'sellingPrice'));
    if (priceCode) { collector.add(priceCode, path + '.sellingPrice'); }
    checkNumber(collector, path + '.stockQty', own(product, 'stockQty'), false, true);
    checkDate(collector, path + '.createdAt', own(product, 'createdAt'));
    checkDate(collector, path + '.updatedAt', own(product, 'updatedAt'));
    checkRecipeShape(collector, path + '.recipe', own(product, 'recipe'));
  }

  function checkComponentShape(collector, path, component) {
    if (!isPlainObject(component)) { collector.add('TYPE_INVALID', path); return; }
    checkId(collector, path + '.materialId', own(component, 'materialId'), 'mat');
    checkText(collector, path + '.materialName', own(component, 'materialName'), LIMITS.NAME_MAX, true);
    checkUnit(collector, path + '.unit', own(component, 'unit'));
    checkNumber(collector, path + '.qty', own(component, 'qty'), true, false);
    checkNumber(collector, path + '.stockBefore', own(component, 'stockBefore'), false, false);
    checkNumber(collector, path + '.stockAfter', own(component, 'stockAfter'), false, false);
  }

  // D9
  function checkMovementShape(collector, path, movement) {
    var itemType, itemId, idOk, components, j;
    if (!isPlainObject(movement)) { collector.add('TYPE_INVALID', path); return; }
    itemType = own(movement, 'itemType');
    itemId = own(movement, 'itemId');
    checkId(collector, path + '.id', own(movement, 'id'), 'mvt');
    checkDate(collector, path + '.date', own(movement, 'date'));
    checkChoice(collector, path + '.type', own(movement, 'type'), MOVEMENT_TYPES);
    checkChoice(collector, path + '.itemType', itemType, ITEM_TYPES);
    // Le format attendu de itemId dépend de itemType ; si celui-ci est invalide, les deux formats sont admis.
    if (itemType === 'material') {
      idOk = isValidId(itemId, 'mat');
    } else if (itemType === 'product') {
      idOk = isValidId(itemId, 'prd');
    } else {
      idOk = isValidId(itemId, 'mat') || isValidId(itemId, 'prd');
    }
    if (!idOk) { collector.add('ID_INVALID', path + '.itemId'); }
    checkText(collector, path + '.itemName', own(movement, 'itemName'), LIMITS.NAME_MAX, true);
    checkUnit(collector, path + '.unit', own(movement, 'unit'));
    checkNumber(collector, path + '.qty', own(movement, 'qty'), true, false);
    checkNumber(collector, path + '.stockBefore', own(movement, 'stockBefore'), false, false);
    checkNumber(collector, path + '.stockAfter', own(movement, 'stockAfter'), false, false);
    checkChoice(collector, path + '.adjustmentMode', own(movement, 'adjustmentMode'), STORED_ADJUSTMENT_MODES);
    components = own(movement, 'components');
    if (!Array.isArray(components) || components.length > LIMITS.MAX_RECIPE_LINES) {
      collector.add('TYPE_INVALID', path + '.components');
    } else {
      for (j = 0; j < components.length && !collector.isFull(); j++) {
        checkComponentShape(collector, path + '.components[' + j + ']', components[j]);
      }
    }
    checkText(collector, path + '.note', own(movement, 'note'), LIMITS.NOTE_MAX, false);
  }

  // Passe 1 — structure, types, unités, quantités (D1 à D9, dans l'ordre).
  function checkDataShape(data, collector) {
    var settings, materials, products, movements, rateCode, i;

    if (typeof own(data, 'isDemo') !== 'boolean') { collector.add('TYPE_INVALID', 'data.isDemo'); }

    settings = own(data, 'settings');
    if (!isPlainObject(settings)) {
      collector.add('TYPE_INVALID', 'data.settings');
    } else {
      rateCode = targetRateErrorCode(own(settings, 'targetMarginOnPricePct'));
      if (rateCode) { collector.add(rateCode, 'data.settings.targetMarginOnPricePct'); }
    }

    materials = own(data, 'materials');
    if (!Array.isArray(materials)) {
      collector.add('TYPE_INVALID', 'data.materials');
    } else if (materials.length > LIMITS.MAX_MATERIALS) {
      collector.add('LIMIT_MATERIALS', 'data.materials');
    } else {
      for (i = 0; i < materials.length && !collector.isFull(); i++) {
        checkMaterialShape(collector, 'data.materials[' + i + ']', materials[i]);
      }
    }

    products = own(data, 'products');
    if (!Array.isArray(products)) {
      collector.add('TYPE_INVALID', 'data.products');
    } else if (products.length > LIMITS.MAX_PRODUCTS) {
      collector.add('LIMIT_PRODUCTS', 'data.products');
    } else {
      for (i = 0; i < products.length && !collector.isFull(); i++) {
        checkProductShape(collector, 'data.products[' + i + ']', products[i]);
      }
    }

    movements = own(data, 'movements');
    if (!Array.isArray(movements)) {
      collector.add('TYPE_INVALID', 'data.movements');
    } else if (movements.length > LIMITS.MAX_MOVEMENTS) {
      collector.add('LIMIT_MOVEMENTS', 'data.movements');
    } else {
      for (i = 0; i < movements.length && !collector.isFull(); i++) {
        checkMovementShape(collector, 'data.movements[' + i + ']', movements[i]);
      }
    }
  }

  // X1 — `field` désigne la seconde occurrence.
  function checkUniqueIds(collector, list, path) {
    var seen = new Set();
    var i;
    for (i = 0; i < list.length && !collector.isFull(); i++) {
      if (seen.has(list[i].id)) { collector.add('ID_DUPLICATE', path + '[' + i + '].id'); }
      seen.add(list[i].id);
    }
  }

  // X2 — Noms comparés sans tenir compte de la casse (4.10).
  function checkUniqueNames(collector, list, path) {
    var seen = new Set();
    var i, lower;
    for (i = 0; i < list.length && !collector.isFull(); i++) {
      lower = list[i].name.toLowerCase();
      if (seen.has(lower)) { collector.add('NAME_DUPLICATE', path + '[' + i + '].name'); }
      seen.add(lower);
    }
  }

  // Parcourt toutes les lignes de recette, produit par produit, tant que le collecteur n'est pas plein.
  function eachRecipeLine(products, collector, visit) {
    var i, j;
    for (i = 0; i < products.length; i++) {
      for (j = 0; j < products[i].recipe.length; j++) {
        if (collector.isFull()) { return; }
        visit(products[i].recipe, j, 'data.products[' + i + '].recipe[' + j + ']');
      }
    }
  }

  // Règle M — Tableau de cohérence de 4.6, relations comparées après roundQty.
  function isMovementConsistent(movement) {
    var qty = roundQty(movement.qty);
    var before = roundQty(movement.stockBefore);
    var after = roundQty(movement.stockAfter);
    var mode = movement.adjustmentMode;
    var components = movement.components;
    var i, component;

    if (movement.type === 'production') {
      if (movement.itemType !== 'product' || mode !== null || components.length < 1) { return false; }
      if (roundQty(before + qty) !== after) { return false; }
    } else if (movement.type === 'sale') {
      if (movement.itemType !== 'product' || mode !== null || components.length !== 0) { return false; }
      if (roundQty(before - qty) !== after) { return false; }
    } else {
      if (components.length !== 0) { return false; }
      if (mode === 'add') {
        if (roundQty(before + qty) !== after) { return false; }
      } else if (mode === 'remove') {
        if (roundQty(before - qty) !== after) { return false; }
      } else if (mode === 'set') {
        if (roundQty(Math.abs(after - before)) !== qty) { return false; }
      } else {
        return false;
      }
    }
    if (movement.itemType === 'product') {
      if (movement.unit !== 'unit' || !Number.isInteger(movement.qty) ||
          !Number.isInteger(movement.stockBefore) || !Number.isInteger(movement.stockAfter)) { return false; }
    }
    for (i = 0; i < components.length; i++) {
      component = components[i];
      if (roundQty(roundQty(component.stockBefore) - roundQty(component.qty)) !== roundQty(component.stockAfter)) { return false; }
    }
    return true;
  }

  // Passe 2 — identifiants, références, cohérence (X1 à X6 puis M, dans l'ordre).
  // Travaille sur la copie reconstruite, dont la structure a été validée par la passe 1.
  function checkDataConsistency(data, collector) {
    var materialsById = new Map();
    var i;

    checkUniqueIds(collector, data.materials, 'data.materials');
    checkUniqueIds(collector, data.products, 'data.products');
    checkUniqueIds(collector, data.movements, 'data.movements');

    checkUniqueNames(collector, data.materials, 'data.materials');
    checkUniqueNames(collector, data.products, 'data.products');

    for (i = 0; i < data.materials.length; i++) {
      if (!materialsById.has(data.materials[i].id)) { materialsById.set(data.materials[i].id, data.materials[i]); }
    }

    // X3
    eachRecipeLine(data.products, collector, function (recipe, index, path) {
      if (!materialsById.has(recipe[index].materialId)) { collector.add('REFERENCE_NOT_FOUND', path + '.materialId'); }
    });
    // X4
    eachRecipeLine(data.products, collector, function (recipe, index, path) {
      var k;
      for (k = 0; k < index; k++) {
        if (recipe[k].materialId === recipe[index].materialId) {
          collector.add('RECIPE_DUPLICATE_MATERIAL', path + '.materialId');
          return;
        }
      }
    });
    // X5
    eachRecipeLine(data.products, collector, function (recipe, index, path) {
      var material = materialsById.get(recipe[index].materialId);
      if (material && unitFamily(recipe[index].unit) !== unitFamily(material.unit)) {
        collector.add('UNIT_INCOMPATIBLE', path + '.unit',
          { from: unitLabel(recipe[index].unit), to: unitLabel(material.unit) });
      }
    });
    // X6
    eachRecipeLine(data.products, collector, function (recipe, index, path) {
      var material = materialsById.get(recipe[index].materialId);
      var resolved;
      if (material && unitFamily(recipe[index].unit) === unitFamily(material.unit)) {
        resolved = resolveLineQty(recipe[index].qty, recipe[index].unit, material.unit);
        if (!resolved.ok) { collector.add(resolved.code, path + '.qty', resolved.vars); }
      }
    });
    // M
    for (i = 0; i < data.movements.length && !collector.isFull(); i++) {
      if (!isMovementConsistent(data.movements[i])) { collector.add('MOVEMENT_INCONSISTENT', 'data.movements[' + i + ']'); }
    }
  }

  // 10.4 — Deux passes ; la seconde n'est exécutée que si la première n'a trouvé aucune erreur.
  function validateData(data) {
    var collector = createCollector();
    var rebuilt;
    if (!isPlainObject(data)) { return fail('TYPE_INVALID', 'data'); }
    checkDataShape(data, collector);
    if (collector.list.length > 0) { return failure(collector.list); }
    rebuilt = copyData(data);
    checkDataConsistency(rebuilt, collector);
    if (collector.list.length > 0) { return failure(collector.list); }
    return { ok: true, data: rebuilt };
  }

  /* ==================================================================
   * 17. Export et import JSON, démonstration (10, 12.1)
   * ================================================================== */

  // 10.1 — Le bloc `backup` n'est pas exporté.
  function buildExportText(state, exportedAt) {
    return JSON.stringify({
      format: APP_ID,
      formatVersion: FORMAT_VERSION,
      appVersion: APP_VERSION,
      exportedAt: exportedAt,
      data: copyData(state)
    }, null, 2);
  }

  // Contrôles E3 à E9 (10.3), puis contrôles du bloc `data` (10.4).
  // Renvoie { ok: true, data, exportedAt } ou un échec portant une seule erreur d'enveloppe.
  function validateEnvelope(root) {
    var version, exportedAt, appVersion, data, checked;
    if (!isPlainObject(root)) { return fail('IMPORT_BAD_STRUCTURE'); }
    if (own(root, 'format') !== APP_ID) { return fail('IMPORT_BAD_FORMAT', 'format'); }
    version = own(root, 'formatVersion');
    if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
      return fail('IMPORT_VERSION_UNSUPPORTED', 'formatVersion');
    }
    if (version > FORMAT_VERSION) { return fail('IMPORT_VERSION_TOO_NEW', 'formatVersion', { found: version }); }
    exportedAt = own(root, 'exportedAt');
    if (!isValidDate(exportedAt)) { return fail('DATE_INVALID', 'exportedAt'); }
    appVersion = own(root, 'appVersion');
    if (typeof appVersion !== 'string' || appVersion.length < 1 || appVersion.length > 20) {
      return fail('TYPE_INVALID', 'appVersion');
    }
    data = own(root, 'data');
    if (!isPlainObject(data)) { return fail('IMPORT_BAD_STRUCTURE', 'data'); }
    checked = validateData(data);
    if (!checked.ok) { return checked; }
    return { ok: true, data: checked.data, exportedAt: exportedAt };
  }

  // 10.3 à 10.6 — Ne reçoit pas l'état courant : un import refusé ne peut rien modifier.
  function parseImport(text) {
    var root, checked;
    if (typeof text !== 'string' || text.length > LIMITS.MAX_IMPORT_CHARS) { return fail('IMPORT_TOO_LARGE'); }
    try {
      root = JSON.parse(text.charAt(0) === BOM ? text.slice(1) : text);
    } catch (error) {
      return fail('IMPORT_NOT_JSON');
    }
    checked = validateEnvelope(root);
    if (!checked.ok) { return checked; }
    return {
      ok: true,
      state: stateFromData(checked.data, { lastBackupAt: checked.exportedAt, changesSinceBackup: 0, unsavedSince: null }),
      summary: {
        materialCount: checked.data.materials.length,
        productCount: checked.data.products.length,
        movementCount: checked.data.movements.length,
        exportedAt: checked.exportedAt,
        isDemo: checked.data.isDemo
      }
    };
  }

  // 12.1 — Le jeu de démonstration passe les mêmes contrôles qu'un fichier importé.
  function loadDemo(demoEnvelope) {
    var checked = validateEnvelope(demoEnvelope);
    if (!checked.ok) { return checked; }
    return {
      ok: true,
      state: stateFromData(checked.data, { lastBackupAt: null, changesSinceBackup: 0, unsavedSince: null })
    };
  }

  /* ==================================================================
   * 18. Export CSV (11)
   * ================================================================== */

  // 11.2 — Neutralisation des formules, puis échappement.
  function csvCell(text) {
    var cell = text === null || text === undefined ? '' : String(text);
    if (/^[=+\-@\t\r]/.test(cell)) { cell = "'" + cell; }
    if (/[;"\r\n]/.test(cell)) { cell = '"' + cell.replace(/"/g, '""') + '"'; }
    return cell;
  }

  function csvLine(cells) {
    return cells.join(';') + '\r\n';
  }

  function csvQty(value) {
    return formatNumber(value, 0, 6, false);
  }

  function buildInventoryCsv(state) {
    var rows = listInventory(state);
    var text = BOM + csvLine([
      csvCell('Nom'), csvCell('Catégorie'), csvCell('Unité'), csvCell('Coût unitaire (€)'),
      csvCell('Quantité en stock'), csvCell("Seuil d'alerte"), csvCell('Valeur du stock (€)'), csvCell('État')
    ]);
    var i, row;
    for (i = 0; i < rows.length; i++) {
      row = rows[i];
      text += csvLine([
        csvCell(row.name),
        csvCell(row.category),
        csvCell(unitLabel(row.unit)),
        formatNumber(row.unitCost, 2, 6, false),
        csvQty(row.stockQty),
        csvQty(row.alertThreshold),
        formatNumber(row.stockValue, 2, 2, false),
        csvCell(STATUS_LABELS[row.status])
      ]);
    }
    return text;
  }

  function buildAlertsCsv(state) {
    var alerts = listAlerts(state);
    var text = BOM + csvLine([
      csvCell('Nom'), csvCell('Catégorie'), csvCell('Unité'), csvCell('Quantité en stock'),
      csvCell("Seuil d'alerte"), csvCell('Écart au seuil'), csvCell('État')
    ]);
    var i, alert;
    for (i = 0; i < alerts.length; i++) {
      alert = alerts[i];
      text += csvLine([
        csvCell(alert.name),
        csvCell(alert.category),
        csvCell(unitLabel(alert.unit)),
        csvQty(alert.stockQty),
        csvQty(alert.alertThreshold),
        csvQty(alert.gapToThreshold),
        csvCell(STATUS_LABELS[alert.status])
      ]);
    }
    return text;
  }

  /* ==================================================================
   * 19. Persistance (9) — le stockage est toujours reçu en paramètre
   * ================================================================== */

  // 9.2 — Chaîne JSON compacte ; le bloc `backup` n'existe que dans le stockage.
  function serializeState(state, savedAt) {
    return JSON.stringify({
      format: APP_ID,
      formatVersion: FORMAT_VERSION,
      appVersion: APP_VERSION,
      savedAt: savedAt,
      data: copyData(state),
      backup: copyBackup(state.backup)
    });
  }

  // Bloc `backup` reconstruit s'il respecte 4.7, sinon null.
  function readBackup(source) {
    var lastBackupAt, changes, unsavedSince;
    if (!isPlainObject(source)) { return null; }
    lastBackupAt = own(source, 'lastBackupAt');
    changes = own(source, 'changesSinceBackup');
    unsavedSince = own(source, 'unsavedSince');
    if (lastBackupAt !== null && !isValidDate(lastBackupAt)) { return null; }
    if (typeof changes !== 'number' || !Number.isInteger(changes) || changes < 0) { return null; }
    if (unsavedSince !== null && !isValidDate(unsavedSince)) { return null; }
    if (changes === 0 && unsavedSince !== null) { return null; }
    return { lastBackupAt: lastBackupAt, changesSinceBackup: changes, unsavedSince: unsavedSince };
  }

  // 9.4 — Règles S1 à S5, dans l'ordre.
  function parseStored(text) {
    var root, version, checked, backup;
    if (typeof text !== 'string') { return fail('STORAGE_CORRUPT'); }
    try {
      root = JSON.parse(text);
    } catch (error) {
      return fail('STORAGE_CORRUPT');
    }
    if (!isPlainObject(root) || own(root, 'format') !== APP_ID) { return fail('STORAGE_CORRUPT'); }
    version = own(root, 'formatVersion');
    if (typeof version !== 'number' || !Number.isInteger(version)) { return fail('STORAGE_CORRUPT'); }
    if (version > FORMAT_VERSION) { return fail('STORAGE_VERSION_TOO_NEW'); }
    if (version !== FORMAT_VERSION || !isValidDate(own(root, 'savedAt')) || typeof own(root, 'appVersion') !== 'string') {
      return fail('STORAGE_CORRUPT');
    }
    checked = validateData(own(root, 'data'));
    if (!checked.ok) { return fail('STORAGE_CORRUPT', null, null, { errors: checked.errors }); }
    backup = readBackup(own(root, 'backup'));
    if (backup === null) { return fail('STORAGE_CORRUPT'); }
    return { ok: true, state: stateFromData(checked.data, backup) };
  }

  // Écrit, relit puis supprime la clé de test. Toute exception vaut indisponibilité.
  function probeStorage(storage) {
    var readBack;
    if (!storage) { return false; }
    try {
      storage.setItem(STORAGE_PROBE_KEY, '1');
      readBack = storage.getItem(STORAGE_PROBE_KEY);
      storage.removeItem(STORAGE_PROBE_KEY);
      return readBack === '1';
    } catch (error) {
      return false;
    }
  }

  // Valeur enregistrée sous la clé des données ; null si la clé n'existe pas.
  function readStoredValue(storage) {
    var value = storage.getItem(STORAGE_KEY);
    return value === undefined ? null : value;
  }

  function isQuotaError(error) {
    return !!error && (error.name === 'QuotaExceededError' || error.name === 'NS_ERROR_DOM_QUOTA_REACHED');
  }

  // 9.4 — Chargement au démarrage. Ne modifie jamais la valeur enregistrée.
  function loadFromStorage(storage) {
    var raw, parsed;
    if (!probeStorage(storage)) {
      return { status: 'unavailable', errors: [makeError('STORAGE_UNAVAILABLE')] };
    }
    try {
      raw = readStoredValue(storage);
    } catch (error) {
      return { status: 'unavailable', errors: [makeError('STORAGE_UNAVAILABLE')] };
    }
    if (raw === null) { return { status: 'empty' }; }
    parsed = parseStored(raw);
    if (parsed.ok) { return { status: 'ok', state: parsed.state, raw: raw }; }
    if (parsed.errors[0].code === 'STORAGE_VERSION_TOO_NEW') {
      return { status: 'too_new', raw: raw, errors: parsed.errors };
    }
    return { status: 'corrupt', raw: raw, errors: parsed.errors };
  }

  // 9.3 — Écriture contrôlée : détection d'un autre onglet, puis relecture.
  function saveToStorage(storage, state, savedAt, lastRaw) {
    var current, raw, readBack;
    if (!storage) { return fail('STORAGE_UNAVAILABLE'); }
    if (!isValidDate(savedAt)) { return fail('DATE_INVALID', 'savedAt'); }
    try {
      current = readStoredValue(storage);
    } catch (error) {
      return fail('STORAGE_WRITE_FAILED');
    }
    if (current !== (lastRaw === undefined ? null : lastRaw)) { return fail('STORAGE_CONFLICT'); }
    raw = serializeState(state, savedAt);
    // Invariant : tout état écrit avec succès doit pouvoir être relu par parseStored.
    if (!parseStored(raw).ok) { return fail('STORAGE_WRITE_FAILED'); }
    try {
      storage.setItem(STORAGE_KEY, raw);
    } catch (error) {
      return fail(isQuotaError(error) ? 'STORAGE_QUOTA' : 'STORAGE_WRITE_FAILED');
    }
    try {
      readBack = readStoredValue(storage);
    } catch (error) {
      return fail('STORAGE_WRITE_FAILED');
    }
    if (readBack !== raw) { return fail('STORAGE_WRITE_FAILED'); }
    return { ok: true, raw: raw };
  }

  /* ==================================================================
   * 20. API publique (15)
   * ================================================================== */

  return {
    // 15.1 — Constantes
    APP_ID: APP_ID,
    APP_VERSION: APP_VERSION,
    FORMAT_VERSION: FORMAT_VERSION,
    STORAGE_KEY: STORAGE_KEY,
    STORAGE_PROBE_KEY: STORAGE_PROBE_KEY,
    UNITS: UNITS,
    LIMITS: LIMITS,
    MESSAGES: MESSAGES,
    // 15.2 — Nombres, formats, unités
    parseDecimal: parseDecimal,
    roundDecimal: roundDecimal,
    roundQty: roundQty,
    formatNumber: formatNumber,
    formatMoney: formatMoney,
    formatUnitCost: formatUnitCost,
    formatQty: formatQty,
    formatCount: formatCount,
    formatPercent: formatPercent,
    formatDateTime: formatDateTime,
    unitFamily: unitFamily,
    compatibleUnits: compatibleUnits,
    convertQty: convertQty,
    // 15.3 — État, matières, produits
    createEmptyState: createEmptyState,
    isStateEmpty: isStateEmpty,
    validateData: validateData,
    createMaterial: createMaterial,
    updateMaterial: updateMaterial,
    deleteMaterial: deleteMaterial,
    createProduct: createProduct,
    updateProduct: updateProduct,
    deleteProduct: deleteProduct,
    updateSettings: updateSettings,
    // 15.4 — Calculs
    computeSuggestedPrice: computeSuggestedPrice,
    computeMargins: computeMargins,
    computeMarginStatus: computeMarginStatus,
    computeProductCosting: computeProductCosting,
    computeDashboard: computeDashboard,
    // 15.5 — Stock, alertes
    recordProduction: recordProduction,
    recordSale: recordSale,
    adjustStock: adjustStock,
    purgeMovements: purgeMovements,
    simulateProduction: simulateProduction,
    productionCapacity: productionCapacity,
    materialStatus: materialStatus,
    listAlerts: listAlerts,
    listInventory: listInventory,
    // 15.6 — Sauvegarde, import, export, persistance, identifiants
    markBackupDone: markBackupDone,
    shouldRemindBackup: shouldRemindBackup,
    buildExportText: buildExportText,
    parseImport: parseImport,
    loadDemo: loadDemo,
    csvCell: csvCell,
    buildInventoryCsv: buildInventoryCsv,
    buildAlertsCsv: buildAlertsCsv,
    probeStorage: probeStorage,
    serializeState: serializeState,
    parseStored: parseStored,
    loadFromStorage: loadFromStorage,
    saveToStorage: saveToStorage,
    generateId: generateId
  };
})();
if (typeof module !== 'undefined' && module.exports) { module.exports = AtelierCore; }
