import type {ToolContent} from './types';

const content:ToolContent={
  title:'Online Stopwatch - Free Stopwatch with Lap Timer',
  metaDescription:'Use a free online stopwatch to measure elapsed time, record lap times and track everyday activities directly in your browser.',
  h1:'Free Online Stopwatch',
  applicationCategory:'UtilitiesApplication',
  features:['Millisecond display','Start, pause, resume and reset','Lap and cumulative split times','Space, L and R shortcuts','CSV export'],
  intro:['Start the stopwatch at zero to see how long a practice drill, a study question or a daily task takes. Mark laps to compare repeated efforts or time individual parts of a presentation rehearsal.'],
  howToHeading:'How to measure elapsed time',
  steps:['Select Start to begin timing.','Select Lap while running to record the current interval and the total elapsed time.','Select Pause to stop counting. Select Resume to continue from the displayed time.','Copy laps or download the CSV before leaving. Select Reset while paused to clear elapsed time and laps.'],
  sections:[
    {heading:'How to read laps and splits',paragraphs:['The lap is the time since you last pressed Lap, or since the start for the first lap. The total, also called a split, is the cumulative time recorded at that point. Paused time is excluded.']},
    {heading:'Timing resolution in your browser',paragraphs:['The display shows milliseconds and refreshes when the browser draws a frame. The stopwatch measures elapsed time using a monotonic clock. Browser timer precision, background throttling, device sleep and how quickly you press the controls can affect what you see or record.']},
    {heading:'Choose the right timing tool',paragraphs:['To finish a task within a fixed duration, set an [Online Timer](/online-timer). To check the local time before an event in another city, open the [World Clock](/world-clock).']}
  ],
  faqs:[
    ['How many laps can I record?','You can record up to 999 laps in a session. The newest lap appears first.'],
    ['Can I use the keyboard?','When focus is on the page, use Space to start or pause, L to record a lap and R to reset while paused. Space activates the focused button when one is selected.'],
    ['What happens when I reload the page?','Reloading clears the stopwatch and lap list. Copy the laps or download a CSV to keep a record.']
  ],
  related:['online-timer','world-clock','typing-test'],
  aside:['Lap records both the interval and the running total.','Use CSV to compare laps in a spreadsheet.']
};
export default content;