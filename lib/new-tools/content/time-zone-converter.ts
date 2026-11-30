import type {ToolContent} from './types';

const content:ToolContent={
  title:'Time Zone Converter - Convert Times with Daylight Saving',
  metaDescription:'Convert a date and time between time zones worldwide with daylight saving time applied, compare several cities at once and plan meetings across working hours.',
  h1:'Time Zone Converter',
  applicationCategory:'UtilitiesApplication',
  features:['Every IANA time zone your browser supports','Daylight saving time applied for the chosen date','Several target time zones at once','UTC offset, zone abbreviation and day change for each result','Detection of skipped and repeated times when clocks change','24-hour meeting planner with working hours highlighted'],
  intro:[
    'Scheduling a call between Karachi, London and New York means working out offsets that change during the year. This converter takes a date and time in one place and shows the matching local time everywhere else, with daylight saving time applied for that exact date.',
    'It uses the time zone database built into your browser, the same data your computer’s clock uses, so it follows the official rules for each region. The conversion happens on your device.'
  ],
  howToHeading:'How to convert a time between time zones',
  steps:[
    'Enter the date and time, or select Now for the current time.',
    'Choose the time zone you are converting from. It starts as your device’s zone; type a city such as Dubai or a zone name such as Europe/Paris.',
    'Add the time zones you want to compare, or select the popular cities. Each result shows the local time, date, UTC offset and whether daylight saving time is in effect.',
    'Use the meeting planner to find an hour that falls inside working hours in every zone, then copy the summary to share it.'
  ],
  sections:[
    {heading:'Daylight saving time and changing offsets',paragraphs:[
      'Many countries move their clocks forward in spring and back in autumn, and they do not all change on the same day. The United States changes in March and November, while the UK and European Union change on the last Sunday of March and October, so for a few weeks the gap between New York and London is four hours instead of five. Because the converter calculates every result for your chosen date, these weeks are handled correctly.',
      'When the clocks go forward, one hour of local time does not exist; the converter tells you and uses the time just after the change. When the clocks go back, one hour happens twice; you can choose the first or second occurrence.'
    ]},
    {heading:'Tips for scheduling across time zones',list:[
      'Share times with the city or zone name, not only an abbreviation: “IST” can mean India, Ireland or Israel.',
      'Check the day as well as the hour. A 9 pm call in New York is already the next morning in Tokyo.',
      'For recurring meetings, check a date after the next clock change, because the offset between two cities can shift.'
    ]}
  ],
  faqs:[
    ['Does the converter account for daylight saving time?','Yes. Each result uses the rules in force in that zone on the date you entered, so summer and winter times are both correct. The result shows whether daylight saving time applies.'],
    ['Why does a time show a warning about clocks changing?','On the day clocks go forward, times in the skipped hour do not exist, so the converter moves the time forward by the length of the gap. On the day clocks go back, an hour repeats; choose whether you mean the first or the second time.'],
    ['How up to date are the time zone rules?','The converter uses the time zone database built into your browser, which is updated with browser and operating system updates. Keep your browser up to date for the latest rule changes made by governments.'],
    ['What is the difference between UTC and GMT?','For everyday use they show the same time. UTC is the international time standard with no daylight saving time. GMT is also a time zone name used in winter by the UK and some other countries.'],
    ['Why do some zones show an offset instead of an abbreviation?','Many regions have no widely used English abbreviation, so the browser gives the UTC offset instead. The offset is always shown and is the most reliable way to compare times.'],
    ['Are my times or locations sent anywhere?','No. Your device’s time zone is read by the browser to set the starting zone, and all conversions run in the page. The list of zones you add is saved only in this browser.']
  ],
  related:['online-timer','age-calculator','unit-converter'],
  aside:[
    'Handles daylight saving time for any date.',
    'Compare up to 12 time zones at once.',
    'The planner highlights hours that suit everyone.',
    'Counting down to the meeting? Use the [Online Timer](/online-timer).'
  ]
};
export default content;
