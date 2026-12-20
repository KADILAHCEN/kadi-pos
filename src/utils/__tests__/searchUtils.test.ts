import { describe, it, expect } from 'vitest';
import { normalizeSearchText, matchesProductSearch, findSearchSubmitTarget } from '../searchUtils';

describe('searchUtils - normalizeSearchText', () => {
  it('normalizes Arabic Alef forms with and without Hamza', () => {
    expect(normalizeSearchText('أتاي')).toBe('اتاي');
    expect(normalizeSearchText('إيديال')).toBe('ايديال');
    expect(normalizeSearchText('آيس كريم')).toBe('ايس كريم');
    expect(normalizeSearchText('ٱبن')).toBe('ابن');
  });

  it('normalizes Arabic Taa Marbouta and Haa', () => {
    expect(normalizeSearchText('شوكلاطة')).toBe('شوكلاطه');
    expect(normalizeSearchText('قهوة')).toBe('قهوه');
  });

  it('normalizes Arabic Yaa and Alef Maqsoura', () => {
    expect(normalizeSearchText('حلوى')).toBe('حلوي');
    expect(normalizeSearchText('شاي')).toBe('شاي');
    expect(normalizeSearchText('دقيق')).toBe('دقيق');
  });

  it('strips Arabic Tashkeel / Harakat and Tatweel', () => {
    expect(normalizeSearchText('حَلِيبٌ')).toBe('حليب');
    expect(normalizeSearchText('زَيْـتٌ')).toBe('زيت');
  });

  it('converts Arabic-Indic digits to standard 0-9', () => {
    expect(normalizeSearchText('٠١٢٣٤٥٦٧٨٩')).toBe('0123456789');
    expect(normalizeSearchText('زيت ٥ لتر')).toBe('زيت 5 لتر');
  });

  it('strips French accents and converts to lowercase', () => {
    expect(normalizeSearchText('Pâte à Tartiner')).toBe('pate a tartiner');
    expect(normalizeSearchText('Café Moulu')).toBe('cafe moulu');
    expect(normalizeSearchText('Crème Fraîche')).toBe('creme fraiche');
    expect(normalizeSearchText('Algérienne')).toBe('algerienne');
  });
});

describe('searchUtils - matchesProductSearch', () => {
  const products = [
    {
      id: '1',
      name: 'أتاي الصويري السبع',
      nameEn: 'Souiri Tea 250g',
      barcode: '6111002233445',
      sku: 'TEA-001'
    },
    {
      id: '2',
      name: 'حليب سنترال معقم 1L',
      nameEn: 'Centrale UHT Milk 1L',
      barcode: '6111005566778',
      sku: 'MILK-100'
    },
    {
      id: '3',
      name: 'Pâte à Tartiner Choco',
      nameEn: 'Chocolate Spread 400g',
      barcode: '6111009988776',
      sku: 'CHOCO-400'
    },
    {
      id: '4',
      name: 'زيت المائدة لوسيور 5 لتر',
      nameEn: 'Lesieur Table Oil 5L',
      barcode: '6111001122334',
      sku: 'OIL-5L'
    }
  ];

  it('matches Arabic product when query lacks hamza', () => {
    expect(matchesProductSearch(products[0], 'اتاي')).toBe(true);
    expect(matchesProductSearch(products[0], 'السبع')).toBe(true);
  });

  it('matches Arabic query with "ال" when product name lacks it or vice-versa', () => {
    expect(matchesProductSearch(products[1], 'الحليب')).toBe(true);
    expect(matchesProductSearch(products[1], 'حليب')).toBe(true);
  });

  it('matches French accented products when typing unaccented French', () => {
    expect(matchesProductSearch(products[2], 'pate')).toBe(true);
    expect(matchesProductSearch(products[2], 'tartiner')).toBe(true);
    expect(matchesProductSearch(products[2], 'pate choco')).toBe(true);
  });

  it('matches product by barcode or SKU with standard or Arabic numbers', () => {
    expect(matchesProductSearch(products[0], '6111002233445')).toBe(true);
    expect(matchesProductSearch(products[0], 'TEA-001')).toBe(true);
    // Arabic digits for barcode
    expect(matchesProductSearch(products[0], '٦١١١٠٠٢٢٣٣٤٤٥')).toBe(true);
  });

  it('matches multi-word queries in any order', () => {
    expect(matchesProductSearch(products[3], 'لوسيور زيت')).toBe(true);
    expect(matchesProductSearch(products[3], 'زيت 5 لتر')).toBe(true);
    expect(matchesProductSearch(products[3], 'زيت ٥')).toBe(true);
  });

  it('matches Arabic category names with hamza, taa marbouta, alef maqsoura, and tashkeel normalization', () => {
    expect(matchesProductSearch(products[0], 'مشروبات', 'مَشْرُوبَاتٌ')).toBe(true);
    expect(matchesProductSearch(products[1], 'البان', 'أَلْبَانٌ وَأَجْبَانٌ')).toBe(true);
    expect(matchesProductSearch(products[1], 'مشتقات الحليب', 'مشتقاتُ الحليبِ')).toBe(true);
    expect(matchesProductSearch({ ...products[2], category: 'حَلْوَى وَشُوكُولَاطَةٌ' }, 'حلوي')).toBe(true);
    expect(matchesProductSearch({ ...products[2], category: 'حَلْوَى وَشُوكُولَاطَةٌ' }, 'شوكولاطه')).toBe(true);
  });

  it('matches "حليب" to "الحليب", "حليب نيدو", and prefixed Arabic forms flexibly', () => {
    const milkItems = [
      { name: 'الحليب الطازج' },
      { name: 'حليب نيدو 400g' },
      { name: 'صابون بالحليب' },
      { name: 'فرماج', categoryName: 'ألبان ومشتقات الحليب', categoryNameEn: 'Produits laitiers' }
    ];
    for (const item of milkItems) {
      expect(matchesProductSearch(item, 'حليب')).toBe(true);
    }
    expect(matchesProductSearch(milkItems[1], 'الحليب')).toBe(true);
    expect(matchesProductSearch(milkItems[0], 'بالحليب')).toBe(true);
    expect(matchesProductSearch(milkItems[3], 'produits laitiers')).toBe(true);
    expect(matchesProductSearch(milkItems[3], 'ألبان')).toBe(true);
  });
});

describe('searchUtils - findSearchSubmitTarget', () => {
  const sampleProducts = [
    { name: 'حليب سنترال 1L', barcode: '123456', sku: 'MILK1' },
    { name: 'زيت لوسيور 1L', barcode: '654321', sku: 'OIL1' }
  ];

  it('finds exact barcode match first', () => {
    const target = findSearchSubmitTarget(sampleProducts, '123456', sampleProducts);
    expect(target?.name).toBe('حليب سنترال 1L');
  });

  it('finds exact barcode with Arabic-indic numerals', () => {
    const target = findSearchSubmitTarget(sampleProducts, '١٢٣٤٥٦', sampleProducts);
    expect(target?.name).toBe('حليب سنترال 1L');
  });

  it('falls back to first filtered product', () => {
    const target = findSearchSubmitTarget(sampleProducts, 'زيت', [sampleProducts[1]]);
    expect(target?.name).toBe('زيت لوسيور 1L');
  });
});
