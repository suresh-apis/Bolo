/*
 * Bol Slip - parser.js
 * Turns what a person SAID (text from speech recognition) into clean values.
 * Works with English, Hindi and Telugu words, Hinglish mixes, and native digits.
 * No keys, no network: this is what makes the demo run on any judge's machine.
 * Runs in the browser (window.Parser) and in Node (for tests/parser.test.js).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Parser = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------- word tables ----------
  // Single digits 0-9 in English, romanised Hindi/Telugu, Devanagari and Telugu script.
  const DIGIT_WORDS = {};
  const addDigits = (n, words) => words.forEach((w) => (DIGIT_WORDS[w] = n));
  addDigits(0, ['zero', 'oh', 'shunya', 'sunna', 'sifar', 'शून्य', 'सिफर', 'సున్న', 'సున్నా']);
  addDigits(1, ['one', 'ek', 'okati', 'onti', 'एक', 'ఒకటి', 'ఒక్కటి']);
  addDigits(2, ['two', 'do', 'rendu', 'दो', 'రెండు']);
  addDigits(3, ['three', 'teen', 'moodu', 'mudu', 'तीन', 'మూడు']);
  addDigits(4, ['four', 'char', 'chaar', 'naalugu', 'nalugu', 'चार', 'నాలుగు']);
  addDigits(5, ['five', 'paanch', 'panch', 'pach', 'aidu', 'ayidu', 'पांच', 'पाँच', 'ఐదు']);
  addDigits(6, ['six', 'chhe', 'che', 'chhah', 'chah', 'aaru', 'aru', 'छह', 'छे', 'छः', 'ఆరు']);
  addDigits(7, ['seven', 'saat', 'sat', 'edu', 'सात', 'ఏడు']);
  addDigits(8, ['eight', 'aath', 'aat', 'enimidi', 'enimide', 'आठ', 'ఎనిమిది']);
  addDigits(9, ['nine', 'nau', 'nao', 'tommidi', 'नौ', 'తొమ్మిది']);

  // Tens, teens and a few common fractions (used for amounts).
  const NUM_WORDS = {
    ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
    seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50,
    sixty: 60, seventy: 70, eighty: 80, ninety: 90,
    das: 10, gyarah: 11, barah: 12, terah: 13, chaudah: 14, pandrah: 15, solah: 16,
    bees: 20, tees: 30, chalis: 40, pachaas: 50, pachas: 50, saath: 60, sattar: 70, assi: 80, nabbe: 90,
    padi: 10, iruvai: 20, muppai: 30, nalabhai: 40, yabhai: 50, aravai: 60, debbhai: 70, enabhai: 80, tombhai: 90,
    दस: 10, पंद्रह: 15, बीस: 20, तीस: 30, चालीस: 40, पचास: 50, साठ: 60, सत्तर: 70, अस्सी: 80, नब्बे: 90,
    పది: 10, ఇరవై: 20, ముప్పై: 30, నలభై: 40, యాభై: 50, అరవై: 60, డెబ్బై: 70, ఎనభై: 80, తొంభై: 90,
    dedh: 1.5, dhai: 2.5, डेढ़: 1.5, ढाई: 2.5,
  };

  // Multipliers. Indian system: hundred, thousand, lakh (1,00,000), crore.
  const MULT = {};
  const addMult = (n, words) => words.forEach((w) => (MULT[w] = n));
  addMult(100, ['hundred', 'sau', 'सौ', 'vanda', 'vandalu', 'వంద', 'వందలు']);
  addMult(1000, ['thousand', 'hazaar', 'hazar', 'hajar', 'हज़ार', 'हजार', 'veyyi', 'veyi', 'వేయి', 'వెయ్యి', 'వేలు', 'వేల']);
  addMult(100000, ['lakh', 'lakhs', 'lac', 'lacs', 'laksh', 'लाख', 'లక్ష', 'లక్షలు']);
  addMult(10000000, ['crore', 'karod', 'करोड़', 'కోటి']);

  const DOUBLE = ['double', 'dabal', 'डबल', 'డబుల్'];
  const TRIPLE = ['triple', 'tripal', 'ट्रिपल', 'ట్రిపుల్'];

  // ---------- helpers ----------
  /** Turn Devanagari and Telugu numerals into 0-9 and drop commas inside numbers. */
  function normalizeDigits(s) {
    return String(s || '')
      .replace(/[\u0966-\u096F]/g, (c) => String(c.charCodeAt(0) - 0x0966))
      .replace(/[\u0C66-\u0C6F]/g, (c) => String(c.charCodeAt(0) - 0x0C66))
      .replace(/(\d),(?=\d)/g, '$1');
  }

  function tokenize(text) {
    return normalizeDigits(text)
      .toLowerCase()
      .split(/[^\p{L}\p{N}\p{M}]+/u)
      .filter(Boolean);
  }

  const isDigitToken = (t) => /^\d+$/.test(t);

  // ---------- number parsing ----------
  /** "five thousand", "paanch hazaar", "50,000", "2 lakh", "5k" -> integer, or null. */
  function parseAmount(text) {
    const toks = tokenize(text);
    if (!toks.length) return null;

    // Case 1: someone dictates digit by digit ("five zero zero zero").
    const asDigits = [];
    let digitOnly = true;
    for (const t of toks) {
      if (isDigitToken(t) && t.length === 1) asDigits.push(t);
      else if (t in DIGIT_WORDS && !(t in MULT)) asDigits.push(String(DIGIT_WORDS[t]));
      else if (/^(rupees?|rs|inr|rupaye|rupaya|rupayalu|రూపాయలు|रुपये|रुपया|only|please|amount)$/.test(t)) continue;
      else { digitOnly = false; break; }
    }
    if (digitOnly && asDigits.length >= 3) return finalizeAmount(Number(asDigits.join('')));

    // Case 2: normal number words and numerals.
    let total = 0;
    let cur = 0;
    let seen = false;
    for (const t of toks) {
      let m;
      if (isDigitToken(t)) { cur += Number(t); seen = true; }
      else if ((m = /^(\d+)k$/.exec(t))) { total += Number(m[1]) * 1000; seen = true; }
      else if (t in DIGIT_WORDS) { cur += DIGIT_WORDS[t]; seen = true; }
      else if (t in NUM_WORDS) { cur += NUM_WORDS[t]; seen = true; }
      else if (t in MULT) {
        const mult = MULT[t];
        if (mult === 100) cur = (cur || 1) * 100;
        else { total += (cur || 1) * mult; cur = 0; }
        seen = true;
      }
    }
    total += cur;
    return seen ? finalizeAmount(Math.round(total)) : null;
  }

  function finalizeAmount(n) {
    if (!Number.isFinite(n) || n <= 0 || n >= 10000000) return null; // under 1 crore
    return n;
  }

  /** Reads a run of digits: "9 8 7 6", "double five", "98765 43210" -> "9876554321". */
  function parseDigits(text) {
    const toks = tokenize(text);
    let out = '';
    for (let i = 0; i < toks.length; i++) {
      const t = toks[i];
      if (isDigitToken(t)) out += t;
      else if (t in DIGIT_WORDS) out += DIGIT_WORDS[t];
      else if (DOUBLE.includes(t) || TRIPLE.includes(t)) {
        const rep = DOUBLE.includes(t) ? 2 : 3;
        const next = toks[i + 1];
        let d = null;
        if (next !== undefined && isDigitToken(next) && next.length === 1) d = next;
        else if (next !== undefined && next in DIGIT_WORDS) d = String(DIGIT_WORDS[next]);
        if (d !== null) { out += d.repeat(rep); i++; }
      }
    }
    return out;
  }

  /** Strips +91 / 91 / leading 0 so an Indian mobile is exactly 10 digits when valid. */
  function normalizeMobile(d) {
    let s = String(d || '');
    if (s.length === 12 && s.startsWith('91')) s = s.slice(2);
    if (s.length === 11 && s.startsWith('0')) s = s.slice(1);
    return s;
  }

  const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven',
    'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  function below100(n) {
    return n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + ONES[n % 10] : '');
  }
  function below1000(n) {
    const h = Math.floor(n / 100);
    const r = n % 100;
    return (h ? ONES[h] + ' Hundred' + (r ? ' ' : '') : '') + (r ? below100(r) : '');
  }

  /** 5000 -> "Rupees Five Thousand Only" (Indian grouping: lakh, crore). */
  function amountWords(n) {
    if (!n) return '';
    const parts = [];
    const crore = Math.floor(n / 10000000);
    const lakh = Math.floor((n % 10000000) / 100000);
    const thousand = Math.floor((n % 100000) / 1000);
    const rest = n % 1000;
    if (crore) parts.push(below1000(crore) + ' Crore');
    if (lakh) parts.push(below100(lakh) + ' Lakh');
    if (thousand) parts.push(below100(thousand) + ' Thousand');
    if (rest) parts.push(below1000(rest));
    return 'Rupees ' + parts.join(' ') + ' Only';
  }

  const formatINR = (n) => '\u20B9' + Number(n).toLocaleString('en-IN');

  // ---------- yes / no / commands ----------
  const NO_WORDS = ['no', 'nope', 'nahi', 'nahin', 'nai', 'wrong', 'galat', 'incorrect', 'not', 'kaadu', 'kadu', 'ledu',
    'కాదు', 'లేదు', 'नहीं', 'नही', 'गलत'];
  const YES_WORDS = ['yes', 'yeah', 'yep', 'yup', 'correct', 'right', 'sahi', 'haan', 'han', 'ha', 'haa', 'theek', 'thik',
    'ok', 'okay', 'confirm', 'avunu', 'avnu', 'sare', 'అవును', 'సరే', 'సరైనది', 'కరెక్ట్', 'हाँ', 'हां', 'सही', 'ठीक', 'जी'];

  /** Returns 'yes', 'no' or null. "No" wins if both appear ("not right"). */
  function parseYesNo(text) {
    const toks = tokenize(text);
    if (toks.some((t) => NO_WORDS.includes(t))) return 'no';
    if (toks.some((t) => YES_WORDS.includes(t))) return 'yes';
    return null;
  }

  const CHANGE_WORDS = ['change', 'edit', 'badlo', 'badal', 'badalna', 'marchu', 'maarchu', 'మార్చు', 'మార్చండి', 'बदलो', 'बदल', 'बदलना'];
  const FIELD_WORDS = {
    name: ['name', 'naam', 'peru', 'పేరు', 'नाम'],
    branch: ['branch', 'shakha', 'బ్రాంచ్', 'శాఖ', 'शाखा'],
    account: ['account', 'khata', 'khaata', 'ఖాతా', 'खाता'],
    amount: ['amount', 'rakam', 'paisa', 'paise', 'mottam', 'మొత్తం', 'रकम', 'राशि'],
    mobile: ['mobile', 'phone', 'ఫోన్', 'మొబైల్', 'मोबाइल', 'फोन'],
  };

  /**
   * Global spoken commands: restart, go back, "change the amount".
   * Returns {type:'restart'} | {type:'back'} | {type:'change', field} | null.
   */
  function detectCommand(text) {
    const t = normalizeDigits(text).toLowerCase();
    if (/(start again|start over|restart|shuru se|dobara shuru|మళ్ళీ మొదలు|फिर से शुरू)/.test(t)) return { type: 'restart' };
    if (/(go back|previous|peeche|venakki|వెనక్కి|पीछे)/.test(t)) return { type: 'back' };
    const toks = tokenize(t);
    if (toks.some((w) => CHANGE_WORDS.includes(w))) {
      for (const field of Object.keys(FIELD_WORDS)) {
        if (FIELD_WORDS[field].some((kw) => t.includes(kw))) return { type: 'change', field };
      }
    }
    return null;
  }

  // ---------- names and branches ----------
  const titleCase = (s) =>
    s.replace(/\p{L}[\p{L}\p{M}'.-]*/gu, (w) => (/[A-Za-z]/.test(w[0]) ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w));

  /** "my name is lakshmi devi" -> "Lakshmi Devi". Returns null when nothing usable. */
  function cleanName(text) {
    let s = String(text || '').trim();
    s = s.replace(/^(my name is|my name|this is|i am|i'm|name is|mera naam hai|mera naam|mera nam|naam|naa peru|na peru|నా పేరు|मेरा नाम)\s*/i, '');
    s = s.replace(/\s*(hai|है|ani|అని|please)\s*$/i, '');
    s = s.replace(/[^\p{L}\p{M}\s.'-]/gu, ' ').replace(/\s+/g, ' ').trim();
    if (s.length < 2) return null;
    return titleCase(s);
  }

  /** "kondapur branch" -> "Kondapur". */
  function cleanBranch(text) {
    let s = String(text || '').trim();
    s = s.replace(/\b(my|the|branch|is|ka|ki|hai|ke)\b/gi, ' ').replace(/(బ్రాంచ్|శాఖ|शाखा|है)/g, ' ');
    s = s.replace(/[^\p{L}\p{M}\s.'-]/gu, ' ').replace(/\s+/g, ' ').trim();
    if (s.length < 2) return null;
    return titleCase(s);
  }

  return {
    tokenize, normalizeDigits, parseAmount, parseDigits, normalizeMobile, amountWords, formatINR,
    parseYesNo, detectCommand, cleanName, cleanBranch,
  };
});
