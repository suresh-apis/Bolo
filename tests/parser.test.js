// Run with: node tests/parser.test.js   (no installs needed)
const assert = require('node:assert');
const P = require('../public/parser.js');

let passed = 0;
const eq = (actual, expected, label) => {
  assert.deepStrictEqual(actual, expected, label + ` -> got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`);
  passed++;
};

// Amounts: English
eq(P.parseAmount('five thousand rupees'), 5000, 'en 5000');
eq(P.parseAmount('fifty thousand'), 50000, 'en 50000');
eq(P.parseAmount('two thousand five hundred'), 2500, 'en 2500');
eq(P.parseAmount('ten thousand'), 10000, 'en 10000');
eq(P.parseAmount('one lakh'), 100000, 'en 1 lakh');
eq(P.parseAmount('2 lakh'), 200000, 'numeral + lakh');
eq(P.parseAmount('5,000'), 5000, 'comma digits');
eq(P.parseAmount('₹ 7500'), 7500, 'rupee sign');
eq(P.parseAmount('5k'), 5000, '5k');
eq(P.parseAmount('five zero zero zero'), 5000, 'digit by digit');
// Amounts: Hindi / Hinglish / Telugu
eq(P.parseAmount('paanch hazaar'), 5000, 'hi 5000');
eq(P.parseAmount('das hazaar rupaye'), 10000, 'hi 10000');
eq(P.parseAmount('dedh hazaar'), 1500, 'hi 1500');
eq(P.parseAmount('ek lakh'), 100000, 'hi 1 lakh');
eq(P.parseAmount('पाँच हज़ार'), 5000, 'devanagari 5000');
eq(P.parseAmount('५०००'), 5000, 'devanagari digits');
eq(P.parseAmount('ఐదు వేలు'), 5000, 'telugu 5000');
eq(P.parseAmount('పది వేలు'), 10000, 'telugu 10000');
eq(P.parseAmount('౫౦౦౦'), 5000, 'telugu digits');
// Amounts: rejects
eq(P.parseAmount('hello there'), null, 'no number');
eq(P.parseAmount('zero'), null, 'zero');
eq(P.parseAmount('ten crore'), null, 'too large');

// Digit strings (account / mobile)
eq(P.parseDigits('9 8 7 6 5 4 3 2 1 0 9 8'), '987654321098', 'spaced digits');
eq(P.parseDigits('nine eight seven six five four three two one zero'), '9876543210', 'english digit words');
eq(P.parseDigits('double nine eight seven six five four three two one'), '9987654321', 'double');
eq(P.parseDigits('triple five one two'), '5551' + '2', 'triple');
eq(P.parseDigits('98765 43210'), '9876543210', 'grouped digits');
eq(P.parseDigits('नौ आठ सात छह पांच चार तीन दो एक शून्य'), '9876543210', 'hindi words');
eq(P.parseDigits('తొమ్మిది ఎనిమిది ఏడు ఆరు ఐదు నాలుగు మూడు రెండు ఒకటి సున్న'), '9876543210', 'telugu words');
eq(P.normalizeMobile('919876543210'), '9876543210', '+91 stripped');
eq(P.normalizeMobile('09876543210'), '9876543210', 'leading 0 stripped');

// Amount in words (Indian system)
eq(P.amountWords(5000), 'Rupees Five Thousand Only', 'words 5000');
eq(P.amountWords(50000), 'Rupees Fifty Thousand Only', 'words 50000');
eq(P.amountWords(2500), 'Rupees Two Thousand Five Hundred Only', 'words 2500');
eq(P.amountWords(125000), 'Rupees One Lakh Twenty Five Thousand Only', 'words 1.25 lakh');
eq(P.amountWords(9999999), 'Rupees Ninety Nine Lakh Ninety Nine Thousand Nine Hundred Ninety Nine Only', 'words max');

// Yes / No
eq(P.parseYesNo('yes that is correct'), 'yes', 'yes');
eq(P.parseYesNo('haan sahi hai'), 'yes', 'haan');
eq(P.parseYesNo('అవును'), 'yes', 'avunu telugu');
eq(P.parseYesNo('no five thousand'), 'no', 'no');
eq(P.parseYesNo('not right'), 'no', 'not right is no');
eq(P.parseYesNo('nahi galat hai'), 'no', 'nahi');
eq(P.parseYesNo('five thousand'), null, 'neither');

// Commands
eq(P.detectCommand('change the amount'), { type: 'change', field: 'amount' }, 'change amount');
eq(P.detectCommand('amount badlo'), { type: 'change', field: 'amount' }, 'badlo amount');
eq(P.detectCommand('I want to change my name'), { type: 'change', field: 'name' }, 'change name');
eq(P.detectCommand('go back'), { type: 'back' }, 'go back');
eq(P.detectCommand('start again'), { type: 'restart' }, 'restart');
eq(P.detectCommand('yes correct'), null, 'no command');
eq(P.detectCommand('correct'), null, 'correct is not a command');

// Names and branches
eq(P.cleanName('my name is lakshmi devi'), 'Lakshmi Devi', 'name prefix');
eq(P.cleanName('mera naam ramu hai'), 'Ramu', 'hinglish name');
eq(P.cleanName('x'), null, 'too short name');
eq(P.cleanBranch('kondapur branch'), 'Kondapur', 'branch');
eq(P.cleanBranch('my branch is gachibowli'), 'Gachibowli', 'branch prefix');

console.log(`All ${passed} parser checks passed.`);
