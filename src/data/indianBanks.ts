import { PaymentAppPreference } from '../types/chat';

export interface IndianBankEntry {
  code: string;
  canonicalName: string;
  shortLabel: string;
  aliases: string[];
  themeColor: string;
  ifscPrefix: string;
  pspHandles: string[];
}

export const INDIAN_BANKS: IndianBankEntry[] = [
  {
    code: 'SBI',
    canonicalName: 'State Bank of India',
    shortLabel: 'SBI',
    aliases: ['sbi', 'state bank', 'state bank of india', 'sbi bank', 'sbin'],
    themeColor: '#1E64D8',
    ifscPrefix: 'SBIN',
    pspHandles: ['oksbi', 'sbi', 'ybl', 'ibl'],
  },
  {
    code: 'HDFC',
    canonicalName: 'HDFC Bank',
    shortLabel: 'HDFC',
    aliases: ['hdfc', 'hdfc bank', 'housing development finance', 'hdfc0'],
    themeColor: '#004C8F',
    ifscPrefix: 'HDFC',
    pspHandles: ['okhdfcbank', 'hdfcbank', 'ybl'],
  },
  {
    code: 'ICICI',
    canonicalName: 'ICICI Bank',
    shortLabel: 'ICICI',
    aliases: ['icici', 'icici bank', 'icic'],
    themeColor: '#F37021',
    ifscPrefix: 'ICIC',
    pspHandles: ['okicici', 'icici', 'ibl'],
  },
  {
    code: 'AXIS',
    canonicalName: 'Axis Bank',
    shortLabel: 'AXIS',
    aliases: ['axis', 'axis bank', 'uti bank', 'utib'],
    themeColor: '#97144D',
    ifscPrefix: 'UTIB',
    pspHandles: ['okaxis', 'axisbank', 'axl'],
  },
  {
    code: 'KOTAK',
    canonicalName: 'Kotak Mahindra Bank',
    shortLabel: 'KOTAK',
    aliases: ['kotak', 'kotak bank', 'kotak mahindra', 'kotak mahindra bank', 'kkbk'],
    themeColor: '#ED1C24',
    ifscPrefix: 'KKBK',
    pspHandles: ['kotak', 'okaxis', 'ybl'],
  },
  {
    code: 'PNB',
    canonicalName: 'Punjab National Bank',
    shortLabel: 'PNB',
    aliases: ['pnb', 'punjab national', 'punjab national bank', 'punb'],
    themeColor: '#A20A3A',
    ifscPrefix: 'PUNB',
    pspHandles: ['pnb', 'oksbi', 'paytm'],
  },
  {
    code: 'BOB',
    canonicalName: 'Bank of Baroda',
    shortLabel: 'BOB',
    aliases: ['bob', 'bank of baroda', 'baroda', 'baroda bank', 'barb'],
    themeColor: '#F26522',
    ifscPrefix: 'BARB',
    pspHandles: ['barodampay', 'okhdfcbank', 'ybl'],
  },
  {
    code: 'CANARA',
    canonicalName: 'Canara Bank',
    shortLabel: 'CANARA',
    aliases: ['canara', 'canara bank', 'cnrb'],
    themeColor: '#008FD5',
    ifscPrefix: 'CNRB',
    pspHandles: ['cnrb', 'oksbi', 'ybl'],
  },
  {
    code: 'UNION',
    canonicalName: 'Union Bank of India',
    shortLabel: 'UNION',
    aliases: ['union', 'union bank', 'union bank of india', 'ubi', 'ubin'],
    themeColor: '#E11B22',
    ifscPrefix: 'UBIN',
    pspHandles: ['uboi', 'unionbank', 'ybl'],
  },
  {
    code: 'INDUSIND',
    canonicalName: 'IndusInd Bank',
    shortLabel: 'INDUS',
    aliases: ['indusind', 'indusind bank', 'indus', 'indb'],
    themeColor: '#98272A',
    ifscPrefix: 'INDB',
    pspHandles: ['indus', 'indusind', 'ybl'],
  },
  {
    code: 'YES',
    canonicalName: 'Yes Bank',
    shortLabel: 'YES',
    aliases: ['yes', 'yes bank', 'yesb'],
    themeColor: '#005197',
    ifscPrefix: 'YESB',
    pspHandles: ['yesbank', 'ybl', 'ibl'],
  },
  {
    code: 'IDFC',
    canonicalName: 'IDFC First Bank',
    shortLabel: 'IDFC',
    aliases: ['idfc', 'idfc first', 'idfc bank', 'idfc first bank', 'idfb'],
    themeColor: '#9D1D27',
    ifscPrefix: 'IDFB',
    pspHandles: ['idfcbank', 'idfc', 'ybl'],
  },
  {
    code: 'FEDERAL',
    canonicalName: 'Federal Bank',
    shortLabel: 'FED',
    aliases: ['federal', 'federal bank', 'fdrl'],
    themeColor: '#005A9C',
    ifscPrefix: 'FDRL',
    pspHandles: ['federal', 'fbl', 'ybl'],
  },
  {
    code: 'JKB',
    canonicalName: 'Jammu & Kashmir Bank',
    shortLabel: 'J&K',
    aliases: ['jk', 'jkb', 'j&k', 'jk bank', 'j&k bank', 'jammu and kashmir bank', 'jammu & kashmir bank', 'jaka'],
    themeColor: '#006A4E',
    ifscPrefix: 'JAKA',
    pspHandles: ['jkbank', 'oksbi', 'ybl'],
  },
  {
    code: 'INDIAN',
    canonicalName: 'Indian Bank',
    shortLabel: 'IB',
    aliases: ['indian bank', 'indian', 'idib'],
    themeColor: '#004A8F',
    ifscPrefix: 'IDIB',
    pspHandles: ['indianbank', 'indbank', 'oksbi'],
  },
  {
    code: 'BOI',
    canonicalName: 'Bank of India',
    shortLabel: 'BOI',
    aliases: ['boi', 'bank of india', 'bkid'],
    themeColor: '#F58220',
    ifscPrefix: 'BKID',
    pspHandles: ['boi', 'oksbi', 'ybl'],
  },
  {
    code: 'CBI',
    canonicalName: 'Central Bank of India',
    shortLabel: 'CBI',
    aliases: ['cbi', 'central bank', 'central bank of india', 'cbin'],
    themeColor: '#0054A6',
    ifscPrefix: 'CBIN',
    pspHandles: ['centralbank', 'cbin', 'oksbi'],
  },
  {
    code: 'IOB',
    canonicalName: 'Indian Overseas Bank',
    shortLabel: 'IOB',
    aliases: ['iob', 'indian overseas', 'indian overseas bank', 'ioba'],
    themeColor: '#0D47A1',
    ifscPrefix: 'IOBA',
    pspHandles: ['iob', 'oksbi'],
  },
  {
    code: 'UCO',
    canonicalName: 'UCO Bank',
    shortLabel: 'UCO',
    aliases: ['uco', 'uco bank', 'ucba'],
    themeColor: '#0066B3',
    ifscPrefix: 'UCBA',
    pspHandles: ['uco', 'oksbi'],
  },
  {
    code: 'BOM',
    canonicalName: 'Bank of Maharashtra',
    shortLabel: 'BOM',
    aliases: ['bom', 'mahabank', 'bank of maharashtra', 'mahb'],
    themeColor: '#0072BC',
    ifscPrefix: 'MAHB',
    pspHandles: ['mahb', 'oksbi'],
  },
  {
    code: 'RBL',
    canonicalName: 'RBL Bank',
    shortLabel: 'RBL',
    aliases: ['rbl', 'rbl bank', 'ratnakar bank', 'ratn'],
    themeColor: '#224099',
    ifscPrefix: 'RATN',
    pspHandles: ['rbl', 'ybl'],
  },
  {
    code: 'BANDHAN',
    canonicalName: 'Bandhan Bank',
    shortLabel: 'BANDHAN',
    aliases: ['bandhan', 'bandhan bank', 'bdbl'],
    themeColor: '#E31E24',
    ifscPrefix: 'BDBL',
    pspHandles: ['bandhan', 'ybl'],
  },
  {
    code: 'SIB',
    canonicalName: 'South Indian Bank',
    shortLabel: 'SIB',
    aliases: ['sib', 'south indian', 'south indian bank', 'sibl'],
    themeColor: '#B71C1C',
    ifscPrefix: 'SIBL',
    pspHandles: ['sib', 'ybl'],
  },
  {
    code: 'KBL',
    canonicalName: 'Karnataka Bank',
    shortLabel: 'KBL',
    aliases: ['kbl', 'karnataka bank', 'karnataka', 'karb'],
    themeColor: '#7B1FA2',
    ifscPrefix: 'KARB',
    pspHandles: ['kbl', 'ybl'],
  },
  {
    code: 'KVB',
    canonicalName: 'Karur Vysya Bank',
    shortLabel: 'KVB',
    aliases: ['kvb', 'karur vysya', 'karur vysya bank', 'kvbl'],
    themeColor: '#1B5E20',
    ifscPrefix: 'KVBL',
    pspHandles: ['kvb', 'ybl'],
  },
  {
    code: 'CUB',
    canonicalName: 'City Union Bank',
    shortLabel: 'CUB',
    aliases: ['cub', 'city union', 'city union bank', 'ciub'],
    themeColor: '#0D47A1',
    ifscPrefix: 'CIUB',
    pspHandles: ['cub', 'ybl'],
  },
  {
    code: 'AU',
    canonicalName: 'AU Small Finance Bank',
    shortLabel: 'AU',
    aliases: ['au', 'au bank', 'au small finance', 'au small finance bank', 'aubl'],
    themeColor: '#5B2C83',
    ifscPrefix: 'AUBL',
    pspHandles: ['aubank', 'ybl'],
  },
  {
    code: 'EQUITAS',
    canonicalName: 'Equitas Small Finance Bank',
    shortLabel: 'EQUITAS',
    aliases: ['equitas', 'equitas bank', 'equitas small finance', 'esfb'],
    themeColor: '#004A8F',
    ifscPrefix: 'ESFB',
    pspHandles: ['equitas', 'ybl'],
  },
  {
    code: 'AIRTEL',
    canonicalName: 'Airtel Payments Bank',
    shortLabel: 'AIRTEL',
    aliases: ['airtel', 'airtel bank', 'airtel payments bank', 'airtel payment bank', 'airp'],
    themeColor: '#E40000',
    ifscPrefix: 'AIRP',
    pspHandles: ['airtel', 'airtelpaymentsbank'],
  },
  {
    code: 'IPPB',
    canonicalName: 'India Post Payments Bank',
    shortLabel: 'IPPB',
    aliases: ['ippb', 'india post', 'india post payments bank', 'post office bank', 'ipos'],
    themeColor: '#C62828',
    ifscPrefix: 'IPOS',
    pspHandles: ['postbank', 'ippb'],
  },
  {
    code: 'PAYTM_BANK',
    canonicalName: 'Paytm Payments Bank',
    shortLabel: 'PYTM',
    aliases: ['paytm bank', 'paytm payments bank', 'pytm'],
    themeColor: '#00BAF2',
    ifscPrefix: 'PYTM',
    pspHandles: ['paytm'],
  },
  {
    code: 'JIO',
    canonicalName: 'Jio Payments Bank',
    shortLabel: 'JIO',
    aliases: ['jio', 'jio bank', 'jio payments bank', 'jiop'],
    themeColor: '#0A2885',
    ifscPrefix: 'JIOP',
    pspHandles: ['jio'],
  },
  {
    code: 'DBS',
    canonicalName: 'DBS Bank India',
    shortLabel: 'DBS',
    aliases: ['dbs', 'digibank', 'dbs bank', 'dbss'],
    themeColor: '#E31837',
    ifscPrefix: 'DBSS',
    pspHandles: ['dbs', 'ybl'],
  },
  {
    code: 'HSBC',
    canonicalName: 'HSBC India',
    shortLabel: 'HSBC',
    aliases: ['hsbc', 'hsbc bank', 'hsbc india'],
    themeColor: '#DB0011',
    ifscPrefix: 'HSBC',
    pspHandles: ['hsbc'],
  },
  {
    code: 'SCB',
    canonicalName: 'Standard Chartered Bank',
    shortLabel: 'SCB',
    aliases: ['scb', 'standard chartered', 'standard chartered bank', 'scbl'],
    themeColor: '#0072AA',
    ifscPrefix: 'SCBL',
    pspHandles: ['scb', 'ybl'],
  },
];

function cleanBankToken(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9&\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function resolveIndianBank(input: string): IndianBankEntry | null {
  const cleaned = cleanBankToken(input);
  if (!cleaned) return null;

  for (const bank of INDIAN_BANKS) {
    if (cleanBankToken(bank.canonicalName) === cleaned) return bank;
    if (bank.shortLabel.toLowerCase() === cleaned) return bank;
    if (bank.code.toLowerCase() === cleaned) return bank;
    if (bank.aliases.some((alias) => cleanBankToken(alias) === cleaned)) return bank;
  }

  // Fallback substring match for longer user inputs like "State Bank of India Mumbai"
  if (cleaned.length >= 3) {
    for (const bank of INDIAN_BANKS) {
      if (cleaned.includes(cleanBankToken(bank.canonicalName))) return bank;
      if (
        bank.aliases.some((alias) => {
          const a = cleanBankToken(alias);
          return a.length >= 3 && cleaned.includes(a);
        })
      ) {
        return bank;
      }
    }
  }

  return null;
}

export function getBankSuggestions(input: string, limit = 6): IndianBankEntry[] {
  const cleaned = cleanBankToken(input);
  if (!cleaned) return INDIAN_BANKS.slice(0, limit);

  const exact: IndianBankEntry[] = [];
  const prefix: IndianBankEntry[] = [];
  const contains: IndianBankEntry[] = [];

  for (const bank of INDIAN_BANKS) {
    const canon = cleanBankToken(bank.canonicalName);
    const shortL = bank.shortLabel.toLowerCase();
    const aliasExact = bank.aliases.some((a) => cleanBankToken(a) === cleaned);
    const aliasPrefix = bank.aliases.some((a) => cleanBankToken(a).startsWith(cleaned));
    const aliasContains = bank.aliases.some((a) => cleanBankToken(a).includes(cleaned));

    if (canon === cleaned || shortL === cleaned || aliasExact) {
      exact.push(bank);
    } else if (canon.startsWith(cleaned) || shortL.startsWith(cleaned) || aliasPrefix) {
      prefix.push(bank);
    } else if (canon.includes(cleaned) || aliasContains) {
      contains.push(bank);
    }
  }

  return [...exact, ...prefix, ...contains].slice(0, limit);
}

const KNOWN_UPI_PSP_SUFFIXES = new Set([
  'okaxis',
  'okhdfcbank',
  'okicici',
  'oksbi',
  'ybl',
  'ibl',
  'axl',
  'paytm',
  'ptyes',
  'ptaxis',
  'pthdfc',
  'ptsbi',
  'upi',
  'apl',
  'rapl',
  'yapl',
  'waicici',
  'wahdfcbank',
  'wasbi',
  'waaxis',
  'axisb',
  'axisbank',
  'icici',
  'hdfcbank',
  'sbi',
  'kotak',
  'pnb',
  'barodampay',
  'cnrb',
  'uboi',
  'unionbank',
  'indus',
  'indusind',
  'yesbank',
  'yespay',
  'idfcbank',
  'federal',
  'fbl',
  'jkbank',
  'indianbank',
  'boi',
  'centralbank',
  'iob',
  'uco',
  'mahb',
  'rbl',
  'bandhan',
  'sib',
  'kbl',
  'kvb',
  'cub',
  'aubank',
  'equitas',
  'airtel',
  'airtelpaymentsbank',
  'postbank',
  'ippb',
  'jio',
  'dbs',
  'hsbc',
  'scb',
  'slice',
  'jupiteraxis',
  'fi',
  'fam',
  'fkaxis',
  'freecharge',
  'pingpay',
  'superyes',
  'naviaxis',
  'cred',
  'icp',
  'allbank',
  'kmbl',
  'mahabank',
  'timecosmos',
]);

const GIBBERISH_WORDS = new Set([
  'test',
  'testing',
  'asdf',
  'qwerty',
  'zxcv',
  'abcd',
  'abc',
  'xyz',
  'fake',
  'dummy',
  'none',
  'null',
  'na',
  'n/a',
  'unknown',
  'user',
  'member',
  'admin',
  'demo',
  'sample',
  'bank',
  'upi',
  'aaa',
  'bbb',
  'xxx',
]);

export interface FieldCheckResult {
  valid: boolean;
  reason?: string;
}

export function validateHolderNameLocal(rawName: string): FieldCheckResult {
  const name = rawName.trim();
  if (name.length < 3) {
    return { valid: false, reason: 'Enter at least 3 characters of account holder name.' };
  }
  if (!/^[A-Za-z][A-Za-z.\s'-]{1,78}[A-Za-z.]$/.test(name)) {
    return { valid: false, reason: 'Use only valid letters, spaces, dots, or hyphens.' };
  }
  const lower = name.toLowerCase();
  if (GIBBERISH_WORDS.has(lower)) {
    return { valid: false, reason: 'Enter a real bank-registered full name.' };
  }
  if (/(.)\1{3,}/i.test(name.replace(/\s+/g, ''))) {
    return { valid: false, reason: 'Name appears invalid (repeated characters).' };
  }
  const alphaTokens = name
    .replace(/[^A-Za-z\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (alphaTokens.length === 0 || alphaTokens.every((t) => GIBBERISH_WORDS.has(t.toLowerCase()))) {
    return { valid: false, reason: 'Enter a genuine full name matching your bank.' };
  }
  return { valid: true };
}

export function validateUpiIdLocal(rawUpi: string): FieldCheckResult {
  const upi = rawUpi.trim().toLowerCase();
  if (!upi) {
    return { valid: false, reason: 'Enter your UPI ID.' };
  }
  const parts = upi.split('@');
  if (parts.length !== 2) {
    return { valid: false, reason: 'UPI ID must include @ (e.g. name@okicici).' };
  }
  const [prefix, handle] = parts;
  if (!prefix || prefix.length < 2 || !/^[a-z0-9._-]+$/.test(prefix)) {
    return { valid: false, reason: 'Invalid UPI username before @.' };
  }
  if (!handle || handle.length < 2 || !/^[a-z0-9.-]+$/.test(handle)) {
    return { valid: false, reason: 'Invalid bank/app handle after @.' };
  }
  if (handle.includes('.com') || handle.includes('.in') || handle.includes('.org')) {
    return { valid: false, reason: 'Use a UPI handle (e.g. @okaxis, @ybl), not an email.' };
  }
  if (GIBBERISH_WORDS.has(prefix) && !KNOWN_UPI_PSP_SUFFIXES.has(handle)) {
    return { valid: false, reason: 'Unrecognized UPI handle.' };
  }
  if (!KNOWN_UPI_PSP_SUFFIXES.has(handle) && handle.length < 3) {
    return { valid: false, reason: 'Enter a recognized Indian UPI handle after @.' };
  }
  return { valid: true };
}

export function validateBankNameLocal(
  rawBank: string,
  ifscCode?: string
): FieldCheckResult & { resolvedBank: IndianBankEntry | null } {
  const bankText = rawBank.trim();
  if (bankText.length < 2) {
    return { valid: false, resolvedBank: null, reason: 'Enter a valid Indian bank name or short code (e.g. SBI, HDFC).' };
  }
  const resolved = resolveIndianBank(bankText);
  if (resolved) {
    const cleanIfsc = (ifscCode || '').trim().toUpperCase();
    if (cleanIfsc) {
      if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(cleanIfsc)) {
        return {
          valid: false,
          resolvedBank: resolved,
          reason: 'IFSC format must be 11 characters (e.g. SBIN0001234).',
        };
      }
      if (resolved.ifscPrefix && !cleanIfsc.startsWith(resolved.ifscPrefix)) {
        return {
          valid: false,
          resolvedBank: resolved,
          reason: `IFSC prefix ${cleanIfsc.slice(0, 4)} does not match ${resolved.canonicalName} (${resolved.ifscPrefix}).`,
        };
      }
    }
    return { valid: true, resolvedBank: resolved };
  }

  const lower = bankText.toLowerCase();
  if (GIBBERISH_WORDS.has(lower) || !/[a-z]{2,}/i.test(bankText) || /(.)\1{3,}/i.test(bankText)) {
    return {
      valid: false,
      resolvedBank: null,
      reason: 'Bank name not recognized. Try SBI, HDFC, ICICI, Axis, JK, etc.',
    };
  }

  // Require recognizable bank wording if not an exact known bank code
  if (!/\b(bank|co-operative|cooperative|gramin|finance|payments)\b/i.test(bankText)) {
    return {
      valid: false,
      resolvedBank: null,
      reason: 'Please enter a valid Indian bank name (e.g. SBI, HDFC Bank, JK Bank).',
    };
  }

  return { valid: true, resolvedBank: null };
}

export interface UpiAppOptionMeta {
  id: PaymentAppPreference;
  enLabel: string;
  hiLabel: string;
  brandColor: string;
}

export const UPI_APP_CATALOG: UpiAppOptionMeta[] = [
  { id: 'any', enLabel: 'Any UPI App', hiLabel: 'कोई भी UPI ऐप', brandColor: '#10B981' },
  { id: 'gpay', enLabel: 'Google Pay', hiLabel: 'Google Pay', brandColor: '#4285F4' },
  { id: 'phonepe', enLabel: 'PhonePe', hiLabel: 'PhonePe', brandColor: '#5F259F' },
  { id: 'paytm', enLabel: 'Paytm', hiLabel: 'Paytm', brandColor: '#00BAF2' },
  { id: 'bhim', enLabel: 'BHIM UPI', hiLabel: 'BHIM UPI', brandColor: '#F37021' },
  { id: 'amazonpay', enLabel: 'Amazon Pay', hiLabel: 'Amazon Pay', brandColor: '#FF9900' },
  { id: 'cred', enLabel: 'CRED Pay', hiLabel: 'CRED Pay', brandColor: '#1A1A1A' },
  { id: 'whatsapp', enLabel: 'WhatsApp Pay', hiLabel: 'WhatsApp Pay', brandColor: '#25D366' },
  { id: 'supermoney', enLabel: 'Super.Money', hiLabel: 'Super.Money', brandColor: '#7C3AED' },
  { id: 'navi', enLabel: 'Navi UPI', hiLabel: 'Navi UPI', brandColor: '#22C55E' },
  { id: 'other', enLabel: 'Other UPI', hiLabel: 'अन्य UPI ऐप', brandColor: '#6D28D9' },
];
