import type {ToolContent} from './types';

const content:ToolContent={
  title:'Unit Converter - Length, Weight, Temperature and More',
  metaDescription:'Free unit converter for length, weight, temperature, area, volume, speed, time, data size, pressure, energy and fuel economy, using exact conversion factors.',
  h1:'Unit Converter',
  applicationCategory:'UtilitiesApplication',
  features:['11 categories from length to fuel economy','Metric, imperial and US customary units','Exact defined conversion factors','Formula or factor shown for every conversion','Value converted to every unit in the category','Swap units in one click'],
  intro:[
    'This unit converter changes a value from one unit to another across eleven categories: length, weight and mass, temperature, area, volume, speed, time, digital storage, pressure, energy and fuel economy. It covers metric units as well as imperial and US customary units such as inches, pounds, US gallons and imperial pints.',
    'Every result comes with the factor or formula that was used, and a table shows the same value in every other unit of the category, so you can compare at a glance.'
  ],
  howToHeading:'How to convert units',
  steps:[
    'Choose a category, such as Length or Temperature.',
    'Type the value you want to convert. Commas for thousands are fine, for example 1,250.5.',
    'Pick the unit to convert from and the unit to convert to. Select the swap button to reverse them.',
    'Read the result and the formula below it, or select any unit in the table to convert to that unit instead.',
    'Select Copy result to paste the conversion elsewhere.'
  ],
  sections:[
    {heading:'Exact conversion factors',paragraphs:[
      'Many units are defined exactly in terms of metric units, and the converter uses those definitions: 1 inch is 0.0254 m, 1 foot is 0.3048 m, 1 mile is 1,609.344 m, 1 pound is 0.45359237 kg, 1 US gallon is 3.785411784 litres and 1 imperial gallon is 4.54609 litres. Results are rounded to 10 significant digits for display.'
    ]},
    {heading:'Units that need care',list:[
      'Temperature is not a simple multiplication: 0 °C is 32 °F. The formula is shown with each result, and values below absolute zero are refused.',
      'US and imperial (UK) gallons, pints and fluid ounces are different sizes, so they are listed separately.',
      'Data sizes come in two systems: kB, MB and GB use powers of 1000, while KiB, MiB and GiB use powers of 1024.',
      'Months and years in the Time category are averages (30.44 and 365.2425 days). For exact dates, use the [Age Calculator](/age-calculator) or the [Time Zone Converter](/time-zone-converter).',
      'Fuel economy in litres per 100 km is the reciprocal of distance per volume, so lower numbers mean better economy.'
    ]}
  ],
  faqs:[
    ['How do I convert Celsius to Fahrenheit?','Multiply by 9/5 and add 32. For example, 20 °C × 9/5 + 32 = 68 °F. To go back, subtract 32 and multiply by 5/9. The converter shows the formula for every pair of temperature units, including kelvin and Rankine.'],
    ['How many kilometres are in a mile?','One mile is exactly 1.609344 kilometres, and one kilometre is about 0.621371 miles.'],
    ['Why does my 1 TB drive show as 931 GB?','Drive makers use decimal units (1 TB = 1,000,000,000,000 bytes), while many operating systems count in binary units (1 GiB = 1,073,741,824 bytes) but label them GB. 1 TB is about 931.3 GiB. Convert between TB and GiB here to see the exact figure.'],
    ['What is the difference between a US and an imperial gallon?','A US gallon is 3.785411784 litres and an imperial (UK) gallon is 4.54609 litres, about 20% larger. That is why miles per gallon figures from the UK and the US are not directly comparable.'],
    ['Can I convert negative values?','Only temperatures can be negative, down to absolute zero (−273.15 °C). Lengths, weights, areas and the other quantities must be zero or more.'],
    ['Is my input sent anywhere?','No. All conversions are calculated in your browser.']
  ],
  related:['scientific-calculator','time-zone-converter','bmi-calculator'],
  aside:[
    '11 categories, including fuel economy and data sizes.',
    'Uses exact defined factors, e.g. 1 lb = 0.45359237 kg.',
    'Every result shows its formula.',
    'Runs entirely in your browser.'
  ]
};
export default content;
