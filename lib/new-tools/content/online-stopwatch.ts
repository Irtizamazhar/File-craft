import type {ToolContent} from './types';

const content:ToolContent={
  title:'Online Stopwatch with Laps and Milliseconds',
  metaDescription:'Free online stopwatch with millisecond display. Start, pause and reset, record lap and split times, see your fastest lap and download the laps as CSV.',
  h1:'Online Stopwatch',
  applicationCategory:'UtilitiesApplication',
  features:['Millisecond display (hh:mm:ss.mmm)','Start, pause, resume and reset','Lap and split times with fastest and slowest highlighted','Keyboard shortcuts: Space, L and R','Copy laps or download them as CSV'],
  intro:[
    'This online stopwatch measures elapsed time to the millisecond. Record laps for running, swimming or cycling intervals, time a speech or a quiz, or check how long a task really takes.',
    'Each lap shows the lap time and the total time at that moment. Once you have two or more laps, the fastest and slowest are highlighted, and you can copy the list or download it as a CSV file for a spreadsheet.'
  ],
  howToHeading:'How to use the stopwatch',
  steps:[
    'Select Start or press the Space bar to begin timing.',
    'Select Lap or press L each time you want to record a split. The current lap time is shown under the main display.',
    'Select Pause (or press Space) to stop the clock, and Resume to carry on from the same time.',
    'Use Copy laps or CSV to keep your lap times.',
    'Select Reset or press R while paused to clear the time and laps.'
  ],
  sections:[
    {heading:'How accurate is it?',paragraphs:[
      'The stopwatch uses your browser’s high-resolution clock, which is not affected by changes to the system time. The display refreshes with your screen, so the last digit changes many times a second. The real limit on accuracy is your reaction time when pressing a button or key, which is usually around 0.2 seconds, so the milliseconds are best used for comparing laps rather than official records.'
    ]},
    {heading:'Lap time and total time',list:[
      'Lap time: how long that lap took, from the previous lap press.',
      'Total time: the time on the clock when you pressed Lap, also called the split time.',
      'Fastest and slowest are only marked when at least two laps have different times.',
      'Counting down instead of up? Use the [Online Timer](/online-timer).'
    ]}
  ],
  faqs:[
    ['Does the stopwatch keep running if I switch tabs?','Yes. Elapsed time is measured from the moment you pressed Start, so it stays correct while the tab is in the background. The display catches up as soon as you return.'],
    ['How many laps can I record?','Up to 999 laps. The newest lap is shown at the top of the list.'],
    ['What is in the CSV file?','One row per lap with the lap number, lap time, total time, and both times in milliseconds, which makes it easy to sort or chart in Excel or Google Sheets.'],
    ['Why do the keyboard shortcuts not work?','They work when the focus is on the page rather than in a text field. If a button is focused, Space presses that button instead. Click an empty part of the page and try again.'],
    ['Are my times saved?','No. Times and laps stay in this browser tab only and are cleared when you reload or close it. Download or copy your laps before leaving the page.']
  ],
  related:['online-timer','mouse-tester','typing-test'],
  aside:[
    'Shortcuts: Space start/pause, L lap, R reset.',
    'Laps can be copied or downloaded as CSV.',
    'Nothing is uploaded or stored.'
  ]
};
export default content;
