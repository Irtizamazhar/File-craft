/* Sensitive-field rules (shared by the popup, the service worker and the page script).
   A field is sensitive when it is a password field, its autocomplete token is a payment/password/one-time-code
   token, or its name/id/label/placeholder mentions passwords, cards, bank or ID numbers, PINs or one-time codes.
   Sensitive fields are never filled and their values are never stored. Defines self.EGSensitive. */
(() => {
  'use strict';
  const root = typeof self !== 'undefined' ? self : globalThis;
  if (root.EGSensitive) return;

  // Whole words (after splitting names like "cardNumber" or "cc_cvv2" into words, trailing digits removed).
  const TOKENS = new Set([
    'password', 'passwd', 'pwd', 'pass', 'passcode', 'passphrase', 'passwort', 'wachtwoord', 'senha', 'contrasena', 'haslo',
    'pin', 'pincode', 'otp', 'totp', 'hotp', 'mfa', '2fa', 'tfa', 'cvv', 'cvc', 'csc', 'cvn', 'ccv', 'cvv2',
    'card', 'cc', 'ccnum', 'ccnumber', 'cardnumber', 'creditcard', 'debitcard', 'tarjeta', 'kreditkarte', 'cartao',
    'iban', 'bic', 'swift', 'routing', 'sortcode', 'account', 'acct', 'accountnumber',
    'ssn', 'sin', 'nino', 'tin', 'tax', 'taxid', 'passport', 'license', 'licence', 'cnic', 'aadhaar', 'aadhar', 'nric',
    'dni', 'nie', 'curp', 'pesel', 'bsn', 'cpf', 'secret', 'token', 'apikey',
  ]);
  // Compound words looked for in the joined text ("security code" -> "securitycode").
  const COMPOUNDS = /password|passwort|motdepasse|contrasena|passcode|creditcard|debitcard|cardnumber|cardnum|cardholder|nameoncard|ccnumber|securitycode|cardcode|cardverification|onetimecode|onetimepass|onetimepin|verificationcode|authcode|authenticationcode|smscode|securitypin|socialsecurity|nationalid|idnumber|personalid|accountnumber|accountno|routingnumber|sortcode|iban|taxid|taxnumber|kartennummer|numerodecarte|securityanswer|securityquestion|secretanswer|apikey|privatekey|secretkey/;
  const AUTOCOMPLETE = /(^|\s)(cc-[a-z-]+|current-password|new-password|one-time-code|transaction-[a-z]+)(\s|$)/i;

  /** Splits "billingCardNumber_2" into ["billing", "card", "number"]. Accents are removed. */
  function tokenize(text) {
    return String(text || '')
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .normalize('NFKD').replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter(Boolean)
      .map((t) => (/^\d+$/.test(t) ? t : t.replace(/\d+$/, '')));
  }

  /** Returns the word that makes the text sensitive, or ''. */
  function sensitiveText(text) {
    const tokens = tokenize(text);
    for (const t of tokens) if (TOKENS.has(t)) return t;
    const joined = tokens.join('');
    const m = joined.match(COMPOUNDS);
    return m ? m[0] : '';
  }

  const sensitiveAutocomplete = (value) => AUTOCOMPLETE.test(String(value || ''));

  function luhn(digits) {
    let sum = 0;
    for (let i = 0; i < digits.length; i++) {
      let d = Number(digits[digits.length - 1 - i]);
      if (i % 2) { d *= 2; if (d > 9) d -= 9; }
      sum += d;
    }
    return sum % 10 === 0;
  }

  /** Values that look like a payment card number or an IBAN. */
  function sensitiveValue(value) {
    const v = String(value || '').trim();
    const compact = v.replace(/[\s-]/g, '');
    if (/^\d{13,19}$/.test(compact) && luhn(compact)) return 'card number';
    if (/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/i.test(compact) && /^[A-Z]{2}\d{2}/i.test(v)) return 'IBAN';
    return '';
  }

  root.EGSensitive = { tokenize, sensitiveText, sensitiveAutocomplete, sensitiveValue };
})();
