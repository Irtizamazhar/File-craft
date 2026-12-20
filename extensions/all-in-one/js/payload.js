/* Editgoo QR Code Generator – payload builders (no DOM). Classic script: self.EGPayload (popup and tests).
   Wi-Fi: the de-facto "WIFI:" format read by Android and iOS cameras; \ ; , : " are escaped with a backslash.
   Contact: vCard 3.0 (RFC 2426) with CRLF line breaks; text values escape \ , ; and new lines. */
(function (root) {
  'use strict';

  const escapeWifi = (value) => String(value ?? '').replace(/([\\;,:"])/g, '\\$1');

  /** security: 'WPA' (WPA/WPA2/WPA3 personal), 'WEP' or 'nopass' (open network). */
  function wifi({ ssid = '', password = '', security = 'WPA', hidden = false } = {}) {
    if (!String(ssid).trim()) throw new Error('Enter the network name (SSID).');
    const type = ['WPA', 'WEP', 'nopass'].includes(security) ? security : 'WPA';
    if (type !== 'nopass' && !password) throw new Error('Enter the Wi-Fi password, or choose "None" for an open network.');
    let out = `WIFI:T:${type};S:${escapeWifi(ssid)};`;
    if (type !== 'nopass') out += `P:${escapeWifi(password)};`;
    out += `H:${hidden ? 'true' : 'false'};;`;
    return out;
  }

  const escapeVcard = (value) => String(value ?? '').trim()
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
  const oneLine = (value) => String(value ?? '').replace(/[\r\n]+/g, ' ').trim();

  /** vCard 3.0. Needs at least a name or a company (FN is required by the format). */
  function vcard(c = {}) {
    const first = oneLine(c.first);
    const last = oneLine(c.last);
    const org = oneLine(c.org);
    const fullName = [first, last].filter(Boolean).join(' ') || org;
    if (!fullName) throw new Error('Enter a name or a company.');
    const lines = ['BEGIN:VCARD', 'VERSION:3.0', `N:${escapeVcard(last)};${escapeVcard(first)};;;`, `FN:${escapeVcard(fullName)}`];
    if (org) lines.push(`ORG:${escapeVcard(org)}`);
    if (oneLine(c.title)) lines.push(`TITLE:${escapeVcard(c.title)}`);
    if (oneLine(c.phone)) lines.push(`TEL;TYPE=CELL:${escapeVcard(c.phone)}`);
    if (oneLine(c.email)) lines.push(`EMAIL;TYPE=INTERNET:${escapeVcard(c.email)}`);
    if (oneLine(c.url)) lines.push(`URL:${oneLine(c.url)}`); // a URI value, not text: no escaping
    if (oneLine(c.address)) lines.push(`ADR;TYPE=WORK:;;${escapeVcard(c.address)};;;;`);
    lines.push('END:VCARD');
    return lines.join('\r\n');
  }

  /** Adds https:// when the user typed a bare domain like "example.com/page". */
  function url(input) {
    const value = String(input ?? '').trim();
    if (!value) throw new Error('Enter a web address.');
    if (/^[a-z][a-z0-9+.-]*:/i.test(value)) return value;
    if (/^[^\s/]+\.[^\s/]{2,}/.test(value)) return `https://${value}`;
    throw new Error('This does not look like a web address.');
  }

  function text(input) {
    const value = String(input ?? '');
    if (!value.trim()) throw new Error('Type the text for the QR code.');
    return value;
  }

  /** UTF-8 byte length (what the QR code has to store). */
  const byteLength = (value) => new TextEncoder().encode(String(value)).length;

  /** File-name friendly slug. */
  const slug = (value, fallback = 'qr-code') => String(value ?? '').normalize('NFKD').replace(/[^\w\s.-]/g, '').trim()
    .replace(/[\s.]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, 40) || fallback;

  const api = { escapeWifi, wifi, escapeVcard, vcard, url, text, byteLength, slug };
  root.EGPayload = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
