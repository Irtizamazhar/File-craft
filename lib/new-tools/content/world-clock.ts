import type {ToolContent} from './types';

const content:ToolContent={
  title:'World Clock - Live Local Time in Cities Worldwide',
  metaDescription:'See the live local time in cities around the world with daylight saving applied. Add the cities you need, compare them with your time and keep your list.',
  h1:'World Clock',
  applicationCategory:'UtilitiesApplication',
  features:['Live time with seconds for every city','Daylight saving time applied automatically','Difference from your own time and UTC offset','Add any city or IANA time zone and reorder the list','12-hour or 24-hour clock, saved in your browser'],
  intro:[
    'Keep an eye on the time where your family, clients or team are. The world clock shows the current local time in each city you choose, with the date, the UTC offset and how far ahead or behind it is compared with you.',
    'Times come from the time zone data built into your browser, so daylight saving changes are applied automatically. Your list of cities is saved on this device.'
  ],
  howToHeading:'How to use the world clock',
  steps:[
    'Your own local time is shown at the top, read from your device.',
    'Type a city, country or time zone in the box and select it to add a clock.',
    'Use the arrows to reorder clocks or the × button to take one off the list.',
    'Switch between the 24-hour and 12-hour formats. Your choice and your cities are kept for your next visit.'
  ],
  sections:[
    {heading:'Reading the clocks',list:[
      'The badge shows the time difference from you, such as +5 h or −9 h 30 min.',
      'Tomorrow or Yesterday appears when the city is already on a different date.',
      'The card colour hints at the time of day: night, morning, day or evening.'
    ]},
    {heading:'Time zones that are not whole hours',paragraphs:[
      'Some places are offset by 30 or 45 minutes, such as India (UTC+05:30), Nepal (UTC+05:45) and parts of Australia. The world clock shows these exactly. To convert a specific meeting time rather than see the current time, use the [Time Zone Converter](/time-zone-converter).'
    ]}
  ],
  faqs:[
    ['Does the world clock handle daylight saving time?','Yes. Each clock uses the rules for its time zone from your browser’s time zone database, so it moves forward or back automatically when that country changes its clocks.'],
    ['Can I add a city that is not in the list?','Yes. If your city is not suggested, type the name of a larger city in the same time zone or the time zone name itself, such as America/Chicago or Asia/Kolkata.'],
    ['Where are my cities saved?','In your browser’s local storage on this device. Nothing is sent to a server.'],
    ['Why might the time be wrong?','The clocks are based on your device’s clock. If your computer or phone shows the wrong time, the world clock will be off by the same amount. Turn on automatic time in your device settings.'],
    ['How many cities can I add?','Up to 24 clocks.']
  ],
  related:['time-zone-converter','online-timer','online-stopwatch'],
  aside:[
    'Live clocks with seconds.',
    'Daylight saving time handled for you.',
    'Planning a meeting? Use the [Time Zone Converter](/time-zone-converter).'
  ]
};
export default content;
