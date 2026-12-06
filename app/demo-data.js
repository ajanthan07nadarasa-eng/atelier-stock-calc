/*
 * Atelier Stock Calc — demo-data.js
 * Jeu de démonstration (SPEC.md, section 12) : une savonnerie artisanale fictive.
 * Données seules, au format d'un fichier d'export (section 10.1).
 * Ce jeu est chargé par AtelierCore.loadDemo, qui lui applique les mêmes contrôles
 * qu'à un fichier importé. Il n'est jamais modifié.
 */
var AtelierDemo = {
  format: 'atelier-stock-calc',
  formatVersion: 1,
  appVersion: '1.0.0',
  exportedAt: '2026-02-20T17:30:00.000Z',
  data: {
    isDemo: true,
    settings: { targetMarginOnPricePct: 40 },

    // 12.2 — Les 8 matières premières.
    materials: [
      { id: 'mat_demo01', name: "Huile d'olive", category: 'Huiles', unit: 'kg', unitCost: 6.5, stockQty: 12.5, alertThreshold: 5, createdAt: '2026-01-05T08:00:00.000Z', updatedAt: '2026-01-05T08:00:00.000Z' },
      { id: 'mat_demo02', name: 'Huile de coco', category: 'Huiles', unit: 'kg', unitCost: 5.2, stockQty: 3, alertThreshold: 3, createdAt: '2026-01-05T08:00:00.000Z', updatedAt: '2026-01-05T08:00:00.000Z' },
      { id: 'mat_demo03', name: 'Beurre de karité', category: 'Beurres', unit: 'kg', unitCost: 12, stockQty: 0.8, alertThreshold: 1, createdAt: '2026-01-05T08:00:00.000Z', updatedAt: '2026-01-05T08:00:00.000Z' },
      { id: 'mat_demo04', name: 'Soude caustique', category: 'Bases', unit: 'kg', unitCost: 4.8, stockQty: 4, alertThreshold: 1, createdAt: '2026-01-05T08:00:00.000Z', updatedAt: '2026-01-05T08:00:00.000Z' },
      { id: 'mat_demo05', name: 'Huile essentielle de lavande', category: 'Parfums', unit: 'mL', unitCost: 0.45, stockQty: 0, alertThreshold: 50, createdAt: '2026-01-05T08:00:00.000Z', updatedAt: '2026-01-05T08:00:00.000Z' },
      { id: 'mat_demo06', name: 'Argile verte', category: 'Additifs', unit: 'g', unitCost: 0.012, stockQty: 1500, alertThreshold: 500, createdAt: '2026-01-05T08:00:00.000Z', updatedAt: '2026-01-05T08:00:00.000Z' },
      { id: 'mat_demo07', name: 'Étiquette kraft', category: 'Emballages', unit: 'unit', unitCost: 0.08, stockQty: 180, alertThreshold: 100, createdAt: '2026-01-05T08:00:00.000Z', updatedAt: '2026-01-05T08:00:00.000Z' },
      { id: 'mat_demo08', name: 'Eau déminéralisée', category: 'Bases', unit: 'L', unitCost: 0.6, stockQty: 20, alertThreshold: 5, createdAt: '2026-01-05T08:00:00.000Z', updatedAt: '2026-01-05T08:00:00.000Z' }
    ],

    // 12.3 — Les 4 produits finis. Les quantités de recette valent pour UN savon.
    products: [
      {
        id: 'prd_demo01',
        name: 'Savon Olive Doux',
        description: "Savon doux à l'huile d'olive, 100 g",
        recipe: [
          { materialId: 'mat_demo01', qty: 60, unit: 'g' },
          { materialId: 'mat_demo02', qty: 20, unit: 'g' },
          { materialId: 'mat_demo04', qty: 11, unit: 'g' },
          { materialId: 'mat_demo08', qty: 25, unit: 'mL' },
          { materialId: 'mat_demo07', qty: 1, unit: 'unit' }
        ],
        laborCost: 0.8,
        packagingCost: 0.15,
        sellingPrice: 5.5,
        stockQty: 24,
        createdAt: '2026-01-05T08:00:00.000Z',
        updatedAt: '2026-01-05T08:00:00.000Z'
      },
      {
        id: 'prd_demo02',
        name: 'Savon Lavande',
        description: 'Savon parfumé à la lavande, 100 g',
        recipe: [
          { materialId: 'mat_demo01', qty: 50, unit: 'g' },
          { materialId: 'mat_demo02', qty: 25, unit: 'g' },
          { materialId: 'mat_demo03', qty: 10, unit: 'g' },
          { materialId: 'mat_demo04', qty: 12, unit: 'g' },
          { materialId: 'mat_demo08', qty: 28, unit: 'mL' },
          { materialId: 'mat_demo05', qty: 3, unit: 'mL' },
          { materialId: 'mat_demo07', qty: 1, unit: 'unit' }
        ],
        laborCost: 0.9,
        packagingCost: 0.15,
        sellingPrice: 5,
        stockQty: 6,
        createdAt: '2026-01-05T08:00:00.000Z',
        updatedAt: '2026-01-05T08:00:00.000Z'
      },
      {
        id: 'prd_demo03',
        name: 'Savon Argile Verte',
        description: "Savon à l'argile verte, 100 g",
        recipe: [
          { materialId: 'mat_demo01', qty: 55, unit: 'g' },
          { materialId: 'mat_demo02', qty: 20, unit: 'g' },
          { materialId: 'mat_demo03', qty: 5, unit: 'g' },
          { materialId: 'mat_demo04', qty: 11, unit: 'g' },
          { materialId: 'mat_demo08', qty: 26, unit: 'mL' },
          { materialId: 'mat_demo06', qty: 8, unit: 'g' },
          { materialId: 'mat_demo07', qty: 1, unit: 'unit' }
        ],
        laborCost: 0.85,
        packagingCost: 0.15,
        sellingPrice: 6,
        stockQty: 12,
        createdAt: '2026-01-05T08:00:00.000Z',
        updatedAt: '2026-01-05T08:00:00.000Z'
      },
      {
        id: 'prd_demo04',
        name: 'Savon Karité Surgras',
        description: 'Savon surgras au beurre de karité, 100 g',
        recipe: [
          { materialId: 'mat_demo01', qty: 40, unit: 'g' },
          { materialId: 'mat_demo02', qty: 20, unit: 'g' },
          { materialId: 'mat_demo03', qty: 0.03, unit: 'kg' },
          { materialId: 'mat_demo04', qty: 10, unit: 'g' },
          { materialId: 'mat_demo08', qty: 0.025, unit: 'L' },
          { materialId: 'mat_demo07', qty: 1, unit: 'unit' }
        ],
        laborCost: 1,
        packagingCost: 0.2,
        sellingPrice: null,
        stockQty: 0,
        createdAt: '2026-01-05T08:00:00.000Z',
        updatedAt: '2026-01-05T08:00:00.000Z'
      }
    ],

    // 12.4 — Les 8 mouvements d'exemple, dans l'ordre d'enregistrement.
    movements: [
      {
        id: 'mvt_demo01',
        date: '2026-01-05T09:00:00.000Z',
        type: 'adjustment',
        itemType: 'material',
        itemId: 'mat_demo01',
        itemName: "Huile d'olive",
        unit: 'kg',
        qty: 10,
        stockBefore: 5.96,
        stockAfter: 15.96,
        adjustmentMode: 'add',
        components: [],
        note: 'Réception fournisseur'
      },
      {
        id: 'mvt_demo02',
        date: '2026-01-06T08:30:00.000Z',
        type: 'production',
        itemType: 'product',
        itemId: 'prd_demo01',
        itemName: 'Savon Olive Doux',
        unit: 'unit',
        qty: 30,
        stockBefore: 0,
        stockAfter: 30,
        adjustmentMode: null,
        components: [
          { materialId: 'mat_demo01', materialName: "Huile d'olive", unit: 'kg', qty: 1.8, stockBefore: 15.96, stockAfter: 14.16 },
          { materialId: 'mat_demo02', materialName: 'Huile de coco', unit: 'kg', qty: 0.6, stockBefore: 4.34, stockAfter: 3.74 },
          { materialId: 'mat_demo04', materialName: 'Soude caustique', unit: 'kg', qty: 0.33, stockBefore: 4.702, stockAfter: 4.372 },
          { materialId: 'mat_demo08', materialName: 'Eau déminéralisée', unit: 'L', qty: 0.75, stockBefore: 21.622, stockAfter: 20.872 },
          { materialId: 'mat_demo07', materialName: 'Étiquette kraft', unit: 'unit', qty: 30, stockBefore: 242, stockAfter: 212 }
        ],
        note: ''
      },
      {
        id: 'mvt_demo03',
        date: '2026-01-08T08:30:00.000Z',
        type: 'production',
        itemType: 'product',
        itemId: 'prd_demo02',
        itemName: 'Savon Lavande',
        unit: 'unit',
        qty: 20,
        stockBefore: 0,
        stockAfter: 20,
        adjustmentMode: null,
        components: [
          { materialId: 'mat_demo01', materialName: "Huile d'olive", unit: 'kg', qty: 1, stockBefore: 14.16, stockAfter: 13.16 },
          { materialId: 'mat_demo02', materialName: 'Huile de coco', unit: 'kg', qty: 0.5, stockBefore: 3.74, stockAfter: 3.24 },
          { materialId: 'mat_demo03', materialName: 'Beurre de karité', unit: 'kg', qty: 0.2, stockBefore: 1.06, stockAfter: 0.86 },
          { materialId: 'mat_demo04', materialName: 'Soude caustique', unit: 'kg', qty: 0.24, stockBefore: 4.372, stockAfter: 4.132 },
          { materialId: 'mat_demo08', materialName: 'Eau déminéralisée', unit: 'L', qty: 0.56, stockBefore: 20.872, stockAfter: 20.312 },
          { materialId: 'mat_demo05', materialName: 'Huile essentielle de lavande', unit: 'mL', qty: 60, stockBefore: 60, stockAfter: 0 },
          { materialId: 'mat_demo07', materialName: 'Étiquette kraft', unit: 'unit', qty: 20, stockBefore: 212, stockAfter: 192 }
        ],
        note: ''
      },
      {
        id: 'mvt_demo04',
        date: '2026-01-12T14:00:00.000Z',
        type: 'production',
        itemType: 'product',
        itemId: 'prd_demo03',
        itemName: 'Savon Argile Verte',
        unit: 'unit',
        qty: 12,
        stockBefore: 0,
        stockAfter: 12,
        adjustmentMode: null,
        components: [
          { materialId: 'mat_demo01', materialName: "Huile d'olive", unit: 'kg', qty: 0.66, stockBefore: 13.16, stockAfter: 12.5 },
          { materialId: 'mat_demo02', materialName: 'Huile de coco', unit: 'kg', qty: 0.24, stockBefore: 3.24, stockAfter: 3 },
          { materialId: 'mat_demo03', materialName: 'Beurre de karité', unit: 'kg', qty: 0.06, stockBefore: 0.86, stockAfter: 0.8 },
          { materialId: 'mat_demo04', materialName: 'Soude caustique', unit: 'kg', qty: 0.132, stockBefore: 4.132, stockAfter: 4 },
          { materialId: 'mat_demo08', materialName: 'Eau déminéralisée', unit: 'L', qty: 0.312, stockBefore: 20.312, stockAfter: 20 },
          { materialId: 'mat_demo06', materialName: 'Argile verte', unit: 'g', qty: 96, stockBefore: 1600, stockAfter: 1504 },
          { materialId: 'mat_demo07', materialName: 'Étiquette kraft', unit: 'unit', qty: 12, stockBefore: 192, stockAfter: 180 }
        ],
        note: ''
      },
      {
        id: 'mvt_demo05',
        date: '2026-02-14T10:15:00.000Z',
        type: 'sale',
        itemType: 'product',
        itemId: 'prd_demo01',
        itemName: 'Savon Olive Doux',
        unit: 'unit',
        qty: 6,
        stockBefore: 30,
        stockAfter: 24,
        adjustmentMode: null,
        components: [],
        note: 'Marché artisanal'
      },
      {
        id: 'mvt_demo06',
        date: '2026-02-14T10:20:00.000Z',
        type: 'sale',
        itemType: 'product',
        itemId: 'prd_demo02',
        itemName: 'Savon Lavande',
        unit: 'unit',
        qty: 13,
        stockBefore: 20,
        stockAfter: 7,
        adjustmentMode: null,
        components: [],
        note: 'Marché artisanal'
      },
      {
        id: 'mvt_demo07',
        date: '2026-02-16T16:00:00.000Z',
        type: 'adjustment',
        itemType: 'product',
        itemId: 'prd_demo02',
        itemName: 'Savon Lavande',
        unit: 'unit',
        qty: 1,
        stockBefore: 7,
        stockAfter: 6,
        adjustmentMode: 'remove',
        components: [],
        note: 'Savon abîmé'
      },
      {
        id: 'mvt_demo08',
        date: '2026-02-20T17:30:00.000Z',
        type: 'adjustment',
        itemType: 'material',
        itemId: 'mat_demo06',
        itemName: 'Argile verte',
        unit: 'g',
        qty: 4,
        stockBefore: 1504,
        stockAfter: 1500,
        adjustmentMode: 'set',
        components: [],
        note: 'Inventaire physique'
      }
    ]
  }
};
if (typeof module !== 'undefined' && module.exports) { module.exports = AtelierDemo; }
