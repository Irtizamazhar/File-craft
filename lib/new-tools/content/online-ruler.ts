import type {ToolContent} from './types';

const content:ToolContent={
  title:'Online Ruler - Actual Size Ruler in cm, mm and Inches',
  metaDescription:'Measure objects with an actual size online ruler in centimetres, millimetres and inches. Calibrate it once with a bank card so it matches your screen exactly.',
  h1:'Actual Size Online Ruler',
  applicationCategory:'UtilitiesApplication',
  features:['Centimetre and millimetre scale with an inch scale below','Calibration with any bank or ID card (85.6 mm wide)','Calibration from your screen size as an alternative','Click, drag or use arrow keys to measure','Calibration saved on your device and adjusted for browser zoom'],
  intro:[
    'Measure a small object, a screw, a ring or a printed page with a ruler on your screen. The top edge shows centimetres and millimetres; the bottom edge shows inches in sixteenths.',
    'Screens have different pixel densities, so no online ruler is accurate until it is calibrated. Hold any standard bank card against the screen, match the box to it once, and the ruler shows real size on this device.'
  ],
  howToHeading:'How to measure with the online ruler',
  steps:[
    'Calibrate: hold a bank card, ID card or store card flat on the screen and drag the slider until the box matches the card exactly. Save.',
    'Place the object against the screen with one end at 0 on the left edge of the ruler.',
    'Click or drag along the ruler to the other end of the object. The length appears in cm, inches and mm.'
  ],
  sections:[
    {heading:'Why calibrate with a card?',paragraphs:[
      'Bank cards, ID cards and most loyalty cards follow the ISO/IEC 7810 ID-1 size: 85.60 mm × 53.98 mm. That makes them a reliable reference that almost everyone has. The calibration stores how many screen pixels make one millimetre on your display.'
    ]},
    {heading:'Tips for accurate measuring',list:[
      'Keep the browser zoom at the level you calibrated with. If you change it, the ruler adjusts, but recalibrating is the most accurate.',
      'Calibrate again on each device and each external monitor.',
      'Do not press hard on the screen, especially on laptops and phones.',
      'For long objects, measure in parts or use a physical tape measure.'
    ]}
  ],
  faqs:[
    ['Is the online ruler accurate?','After calibration with a card it is usually accurate to about half a millimetre. Without calibration it assumes a standard 96 pixels per inch, which is often wrong on laptops and phones.'],
    ['What size is a credit card?','A standard bank card is 85.60 mm wide and 53.98 mm tall (3.370 × 2.125 inches), set by ISO/IEC 7810 ID-1.'],
    ['I do not have a card. What can I use?','Enter your screen’s diagonal size in inches instead. It is less exact because it relies on the resolution your browser reports.'],
    ['Is my calibration saved?','Yes, in this browser’s local storage on this device. Use Reset to remove it.'],
    ['Does it work on phones?','Yes. Calibrate on the phone itself; the ruler shows as much length as fits on the screen.']
  ],
  related:['unit-converter','dead-pixel-test','percentage-calculator'],
  aside:[
    'Centimetres, millimetres and inches.',
    'Calibrate once with any bank card.',
    'Converting the result? Use the [Unit Converter](/unit-converter).'
  ]
};
export default content;
