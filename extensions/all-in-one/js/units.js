/* Editgoo Calculator – unit converter data and conversion. Each unit has a factor to the category's base unit
   (temperature uses functions). Exact factors where a definition exists (inch = 2.54 cm, pound = 0.45359237 kg …).
   Classic script: defines self.EGUnits (popup and tests). */
(function (root) {
  'use strict';

  const CATEGORIES = {
    length: {
      label: 'Length', base: 'm',
      units: {
        mm: ['Millimetre', 0.001], cm: ['Centimetre', 0.01], m: ['Metre', 1], km: ['Kilometre', 1000],
        um: ['Micrometre (µm)', 1e-6], in: ['Inch', 0.0254], ft: ['Foot', 0.3048], yd: ['Yard', 0.9144],
        mi: ['Mile', 1609.344], nmi: ['Nautical mile', 1852],
      },
    },
    mass: {
      label: 'Mass / weight', base: 'kg',
      units: {
        mg: ['Milligram', 1e-6], g: ['Gram', 0.001], kg: ['Kilogram', 1], t: ['Tonne (metric)', 1000],
        oz: ['Ounce', 0.028349523125], lb: ['Pound', 0.45359237], st: ['Stone', 6.35029318],
        ton_us: ['US ton (short)', 907.18474], ton_uk: ['UK ton (long)', 1016.0469088],
      },
    },
    temperature: {
      label: 'Temperature', base: 'K',
      units: { C: ['Celsius (°C)'], F: ['Fahrenheit (°F)'], K: ['Kelvin (K)'] },
    },
    volume: {
      label: 'Volume', base: 'L',
      units: {
        ml: ['Millilitre', 0.001], l: ['Litre', 1], m3: ['Cubic metre', 1000], cm3: ['Cubic centimetre', 0.001],
        tsp: ['Teaspoon (US)', 0.00492892159375], tbsp: ['Tablespoon (US)', 0.01478676478125],
        floz: ['Fluid ounce (US)', 0.0295735295625], cup: ['Cup (US)', 0.2365882365], pt: ['Pint (US)', 0.473176473],
        qt: ['Quart (US)', 0.946352946], gal: ['Gallon (US)', 3.785411784], pt_uk: ['Pint (UK)', 0.56826125],
        gal_uk: ['Gallon (UK)', 4.54609], in3: ['Cubic inch', 0.016387064], ft3: ['Cubic foot', 28.316846592],
      },
    },
    area: {
      label: 'Area', base: 'm²',
      units: {
        mm2: ['Square millimetre', 1e-6], cm2: ['Square centimetre', 1e-4], m2: ['Square metre', 1],
        ha: ['Hectare', 1e4], km2: ['Square kilometre', 1e6], in2: ['Square inch', 0.00064516],
        ft2: ['Square foot', 0.09290304], yd2: ['Square yard', 0.83612736], acre: ['Acre', 4046.8564224],
        mi2: ['Square mile', 2589988.110336],
      },
    },
    speed: {
      label: 'Speed', base: 'm/s',
      units: {
        ms: ['Metres per second', 1], kmh: ['Kilometres per hour', 1 / 3.6], mph: ['Miles per hour', 0.44704],
        kn: ['Knot', 1852 / 3600], fts: ['Feet per second', 0.3048],
      },
    },
    time: {
      label: 'Time', base: 's',
      units: {
        msec: ['Millisecond', 0.001], s: ['Second', 1], min: ['Minute', 60], h: ['Hour', 3600], d: ['Day', 86400],
        wk: ['Week', 604800], mo: ['Month (average)', 2629746], yr: ['Year (average, 365.2425 days)', 31556952],
      },
    },
    data: {
      label: 'Data', base: 'B',
      units: {
        bit: ['Bit', 0.125], B: ['Byte', 1], kB: ['Kilobyte (1000 B)', 1e3], MB: ['Megabyte (1000² B)', 1e6],
        GB: ['Gigabyte (1000³ B)', 1e9], TB: ['Terabyte (1000⁴ B)', 1e12], KiB: ['Kibibyte (1024 B)', 1024],
        MiB: ['Mebibyte (1024² B)', 1048576], GiB: ['Gibibyte (1024³ B)', 1073741824], TiB: ['Tebibyte (1024⁴ B)', 1099511627776],
        kbit: ['Kilobit', 125], Mbit: ['Megabit', 125000], Gbit: ['Gigabit', 125000000],
      },
    },
    pressure: {
      label: 'Pressure', base: 'Pa',
      units: {
        Pa: ['Pascal', 1], hPa: ['Hectopascal', 100], kPa: ['Kilopascal', 1000], bar: ['Bar', 1e5],
        atm: ['Atmosphere', 101325], psi: ['Pound per square inch (psi)', 6894.757293168361],
        mmHg: ['Millimetre of mercury', 133.322387415], inHg: ['Inch of mercury', 3386.388640341],
      },
    },
    energy: {
      label: 'Energy', base: 'J',
      units: {
        J: ['Joule', 1], kJ: ['Kilojoule', 1000], cal: ['Calorie', 4.184], kcal: ['Kilocalorie', 4184],
        Wh: ['Watt-hour', 3600], kWh: ['Kilowatt-hour', 3.6e6], BTU: ['BTU', 1055.05585262],
        eV: ['Electronvolt', 1.602176634e-19], ftlbf: ['Foot-pound force', 1.3558179483314004],
      },
    },
  };

  const toKelvin = { C: (v) => v + 273.15, F: (v) => ((v - 32) * 5) / 9 + 273.15, K: (v) => v };
  const fromKelvin = { C: (v) => v - 273.15, F: (v) => ((v - 273.15) * 9) / 5 + 32, K: (v) => v };

  /** Converts value from unit `from` to unit `to` in a category. Throws on unknown units. */
  function convert(category, value, from, to) {
    const cat = CATEGORIES[category];
    if (!cat || !cat.units[from] || !cat.units[to]) throw new Error('Unknown unit');
    const v = Number(value);
    if (category === 'temperature') return fromKelvin[to](toKelvin[from](v));
    return (v * cat.units[from][1]) / cat.units[to][1];
  }

  const api = { CATEGORIES, convert };
  root.EGUnits = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
