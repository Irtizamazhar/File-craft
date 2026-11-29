/**
 * OCR languages served from /engines/tesseract/lang. Each code needs the matching @tesseract.js-data/<code> package;
 * scripts/copy-tool-engines.mjs copies its 4.0.0_best_int traineddata (keep both lists in sync; a unit test checks).
 */
export const OCR_LANGUAGES:readonly {code:string;label:string}[]=[
  {code:'eng',label:'English'},
  {code:'spa',label:'Spanish'},
  {code:'fra',label:'French'},
  {code:'deu',label:'German'},
  {code:'ita',label:'Italian'},
  {code:'por',label:'Portuguese'},
  {code:'nld',label:'Dutch'},
  {code:'tur',label:'Turkish'},
  {code:'ind',label:'Indonesian'},
  {code:'rus',label:'Russian'},
  {code:'ara',label:'Arabic'},
  {code:'hin',label:'Hindi'},
  {code:'urd',label:'Urdu'},
  {code:'chi_sim',label:'Chinese (Simplified)'},
  {code:'jpn',label:'Japanese'},
  {code:'kor',label:'Korean'}
];
