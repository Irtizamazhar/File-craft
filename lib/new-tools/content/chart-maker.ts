import type {ToolContent} from './types';

const content:ToolContent={
  title:'Online Chart & Graph Maker - Bar, Line, Pie Charts',
  metaDescription:'Make bar, line, area, pie, doughnut, radar and scatter charts from your own numbers or pasted spreadsheet data. Download a sharp PNG or JPG for free, no sign-up.',
  h1:'Online Chart & Graph Maker',
  applicationCategory:'BusinessApplication',
  features:['Bar, horizontal bar, stacked bar, line, area, pie, doughnut, radar, polar area and scatter charts','Editable data table with up to 8 series and 100 rows','Paste data from Excel, Google Sheets or CSV','Series colours, chart title, axis titles, legend position and value labels','PNG (transparent or white) and JPG export at double resolution','Download the data as CSV'],
  intro:[
    'A chart turns a table of numbers into something people understand at a glance: a trend over time, a comparison between groups or the share of a whole. This chart maker lets you type or paste your data, choose a chart type and download a clean image for a report, slide, post or assignment.',
    'Charts are drawn in your browser with the open-source Chart.js library. Your numbers are not uploaded or stored.'
  ],
  howToHeading:'How to make a chart',
  steps:[
    'Enter your data in the table: labels in the first column and one column per series. Or open Paste data, paste cells from a spreadsheet or CSV and select Import data.',
    'Choose a chart type. The preview updates as you type.',
    'Add a chart title and axis titles, choose where the legend goes and pick colours for each series.',
    'Turn on Show values if you want the numbers printed on the chart.',
    'Download the chart as PNG or JPG. The image is exported at twice the screen resolution, so it stays sharp in documents and slides.'
  ],
  sections:[
    {heading:'Which chart should I use?',list:[
      'Bar and horizontal bar: compare amounts between categories. Horizontal bars suit long labels.',
      'Stacked bar: show how parts add up to a total in each category.',
      'Line and area: show change over time, such as monthly sales or temperatures.',
      'Pie and doughnut: show shares of one whole. Keep to a few slices, and use a bar chart when values are close.',
      'Radar: compare several measures for one or more items, such as skills or product features.',
      'Scatter: show the relationship between two numbers. Put the x values in the first column.'
    ]},
    {heading:'Working with spreadsheet data',paragraphs:['Copy a block of cells in Excel or Google Sheets, with the series names in the first row and the labels in the first column, and paste it into the import box. Numbers with thousands separators, currency symbols or percent signs are understood. Cells that are not numbers are highlighted and left out of the chart. To convert a CSV into a spreadsheet, use [CSV to XLSX](/tools/csv-to-xlsx).']}
  ],
  faqs:[
    ['Can I paste data from Excel or Google Sheets?','Yes. Copy the cells, open Paste data, paste them and select Import data. Tab-separated data from spreadsheets and comma- or semicolon-separated CSV are both supported.'],
    ['Why is a cell highlighted in red?','The cell contains something that is not a number, such as text or two decimal points. It is left out of the chart until you correct it. Empty cells are allowed and show as gaps.'],
    ['Why does a pie chart only show my first series?','A pie or doughnut chart shows how one total is divided, so it draws one series. Each row becomes a slice. To compare several series, choose a bar or line chart.'],
    ['How do I get a transparent background?','Choose Transparent under Image background and download a PNG. JPG files cannot be transparent, so JPG downloads always have a white background.'],
    ['What size are the downloaded images?','The chart is exported 1,200 pixels wide at double resolution, so the file is 2,400 pixels wide, which looks sharp in documents, slides and on high-resolution screens.'],
    ['Is my data saved?','No. The chart is drawn in your browser and nothing is stored. Download the image and the CSV before you close the page.']
  ],
  related:['percentage-calculator','csv-to-xlsx','presentation-maker'],
  aside:['Ten chart types, from bar to scatter.','Paste straight from a spreadsheet.','Exports at 2× resolution for sharp slides.','[Turn a CSV into an Excel file](/tools/csv-to-xlsx) →']
};
export default content;
