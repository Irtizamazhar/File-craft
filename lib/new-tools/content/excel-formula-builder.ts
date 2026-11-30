import type {ToolContent} from './types';

const content:ToolContent={
  title:'Excel Formula Builder - VLOOKUP, IF, SUMIFS & More',
  metaDescription:'Build Excel and Google Sheets formulas step by step: VLOOKUP, XLOOKUP, IF, SUMIFS, COUNTIF, TEXT, dates and loans, with checks and plain-English help.',
  h1:'Excel Formula Builder',
  applicationCategory:'BusinessApplication',
  features:['52 functions in lookup, logical, maths, count, text, date and financial categories','Guided fields with hints and optional arguments','Criteria builder for SUMIF, COUNTIFS and AVERAGEIFS','Cell reference, range and sheet name checks','$ absolute reference toggle','Comma or semicolon argument separator','Plain-English explanation and worked examples'],
  intro:[
    'Spreadsheet formulas are easy to get almost right: a missing quote around text, a comparison written as >=100 instead of ">=100", or a sheet name with a space that is not in quotes. The Excel Formula Builder asks for each argument separately, checks it and writes the formula for you, ready to paste into Excel, Google Sheets or LibreOffice Calc.',
    'Pick a function, fill in the fields and copy the result. Each formula comes with a plain-English description of what it calculates, and many functions include a small worked example you can load to see how the arguments fit together.'
  ],
  howToHeading:'How to build a spreadsheet formula',
  steps:[
    'Search for a function or choose a category such as Lookup or Count, then select the function.',
    'Fill in the fields. Type cell references such as B2 or ranges such as A2:D100; text is put in quotes for you, and numbers stay as numbers.',
    'Use the $ button next to a range to make it absolute ($A$2:$D$100) before you copy the formula down a column.',
    'If your spreadsheet uses semicolons between arguments, switch the separator to semicolon.',
    'Copy the formula and paste it into a cell. It starts with = so the spreadsheet treats it as a formula.'
  ],
  sections:[
    {heading:'How the builder formats your input',list:[
      'Values that look like numbers, TRUE/FALSE or cell references are used as they are; anything else becomes quoted text. To force text that looks like a reference (such as AB12), type it in quotes: "AB12".',
      'Criteria combine a comparison with a value: greater than 100 becomes ">100", and a comparison with a cell becomes ">="&B1, which is the form spreadsheets require.',
      'Dates typed as YYYY-MM-DD become DATE(2026,11,30), which works in every regional setting. You can also use a cell or a formula such as =TODAY().',
      'To put a formula inside an argument, start the field with =, for example =5%/12 or =TODAY().',
      'Sheet names with spaces or symbols are wrapped in single quotes automatically, for example \'Sales 2026\'!A2:A50.'
    ]},
    {heading:'Excel, Google Sheets and LibreOffice differences',paragraphs:[
      'Most functions here work the same in all three programs. Newer functions are the exception: XLOOKUP needs Excel 2021 or Microsoft 365 (or Google Sheets, or LibreOffice 24.8 and later), and IFS, CONCAT and TEXTJOIN need Excel 2019 or later. The builder shows a note on those functions and offers INDEX and MATCH or a nested IF as alternatives that work everywhere.',
      'Spreadsheets set up for many European languages use a semicolon between arguments and a comma as the decimal mark, and some translate function names. The builder writes English function names; Excel and Google Sheets accept them in English versions, and you can switch the separator here.'
    ]},
    {heading:'Related tools',paragraphs:['Need the data in a spreadsheet first? Convert a CSV file with [CSV to XLSX](/tools/csv-to-xlsx), or turn a photo of a table into a sheet with the [Image to Excel Converter](/image-to-excel). To share a finished sheet, use [XLSX to PDF](/tools/xlsx-to-pdf).']}
  ],
  faqs:[
    ['Does the formula builder calculate my data?','No. It writes the formula; your spreadsheet calculates it with your data. The worked examples show a result for their small sample table, calculated in your browser, so you can see how the function behaves.'],
    ['Why does my formula show #N/A?','For VLOOKUP, XLOOKUP and MATCH, #N/A means the lookup value was not found. Check for extra spaces (TRIM helps), numbers stored as text, or an approximate match on unsorted data. XLOOKUP and IFERROR can show your own message instead.'],
    ['What is the difference between A1 and $A$1?','A1 is a relative reference: it changes when you copy the formula to another cell. $A$1 is absolute and always points to the same cell. Use the $ button to cycle through $A$1, A$1 and $A1.'],
    ['Should I use comma or semicolon separators?','Use whatever your spreadsheet expects. Excel in English settings uses commas; many European settings use semicolons. If a pasted formula is rejected, try the other separator.'],
    ['Do these formulas work in Google Sheets?','Yes, the functions in the builder exist in Google Sheets. A few behave slightly differently, for example DATEDIF and some TEXT format codes, which the function notes mention.'],
    ['Is anything I type sent to Editgoo?','No. The formula is assembled in your browser and nothing you type is uploaded.']
  ],
  related:['image-to-excel','csv-to-xlsx','percentage-calculator'],
  aside:['52 functions, from VLOOKUP to IRR.','Checks references, ranges and sheet names as you type.','Comma or semicolon separators for any regional setting.','Nothing you type leaves your browser.']
};
export default content;
