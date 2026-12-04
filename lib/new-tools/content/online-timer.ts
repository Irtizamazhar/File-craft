import type {ToolContent} from './types';

const content:ToolContent={
  title:'Online Timer - Free Countdown Timer',
  metaDescription:"Set a countdown in hours, minutes and seconds with Editgoo's free online timer. Use it for studying, cooking, work and everyday tasks.",
  h1:'Free Online Countdown Timer',
  applicationCategory:'UtilitiesApplication',
  features:['Countdown in hours, minutes and seconds','Quick start presets','Pause, resume and reset','Alarm with volume control','Remaining time in the tab title'],
  intro:['Set how much time you want to spend on a task and watch the remaining time count down to zero. Try ten minutes for a kitchen task, twenty-five for uninterrupted reading or five for a break between meetings.'],
  howToHeading:'How to set and start a countdown',
  steps:['Enter hours, minutes and seconds, or choose a quick start preset.','Select Start. The display and tab title show the time left.','Select Pause to hold the remaining time and Resume to continue. Reset clears the current countdown so you can set a new duration.','When time is up, select Stop alarm to silence the sound. Choose Restart to run the same duration again.'],
  sections:[
    {heading:'Timer, stopwatch or clock?',paragraphs:['A timer counts down from a duration you choose. The [Online Stopwatch](/online-stopwatch) starts at zero and measures how long an activity takes. Use the [World Clock](/world-clock) to check the current time in another city.']},
    {heading:'Timing in another tab',paragraphs:['The timer calculates remaining time from its scheduled end. A background tab may refresh less often, and the alarm can be delayed if the browser suspends the page or the device sleeps. Keep the tab open while timing.']}
  ],
  faqs:[
    ['How do I check the alarm volume?','Enable sound, adjust the volume and select Test. Check your device volume and make sure the tab is audible.'],
    ['Can I repeat a study interval?','Choose Restart after the countdown finishes to repeat the same interval. Start a separate countdown for your break.']
  ],
  related:['online-stopwatch','world-clock','typing-test'],
  aside:['Set hours, minutes and seconds.','Use Pause and Resume to take a break without losing the time left.']
};
export default content;