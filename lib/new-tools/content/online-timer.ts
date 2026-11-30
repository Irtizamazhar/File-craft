import type {ToolContent} from './types';

const content:ToolContent={
  title:'Online Timer - Free Countdown Timer with Alarm',
  metaDescription:'Free online countdown timer. Set hours, minutes and seconds or pick a preset, pause and resume, add a minute, and hear an alarm when time is up.',
  h1:'Online Timer',
  applicationCategory:'UtilitiesApplication',
  features:['Countdown in hours, minutes and seconds','Quick presets from 1 minute to 1 hour','Pause, resume, reset and add one minute','Alarm sound with volume control','Optional browser notification','Remaining time shown in the browser tab'],
  intro:[
    'This online timer counts down from any time you set, up to 99 hours, and sounds an alarm when it reaches zero. Use it for cooking, study sessions, workouts, presentations, short breaks or any task you want to keep to a fixed length.',
    'The countdown is worked out from the exact time it should finish, not by counting ticks, so it stays accurate when you switch to another tab or app. The remaining time also appears in the tab title, so you can keep an eye on it while you work elsewhere.'
  ],
  howToHeading:'How to set a countdown timer',
  steps:[
    'Type the hours, minutes and seconds, or select a quick start preset such as 5 or 25 minutes.',
    'Select Start, or press the Space bar. The ring and the tab title show the time left.',
    'Pause and resume whenever you need to, or select +1 min to add a minute.',
    'When time is up, the alarm sounds and a message appears. Select Stop alarm (or press Space) to silence it.',
    'Select Restart to run the same timer again, or Reset to set a new time.'
  ],
  sections:[
    {heading:'Alarm and notifications',paragraphs:[
      'The alarm is a short beep pattern played by your browser. Choose the volume and select Test to hear it before you start. It repeats until you stop it, for up to five minutes, so you do not miss it if you are away from the screen.',
      'If you tick Also show a browser notification, your browser asks for permission once. The notification appears even when the timer tab is in the background. If notifications are blocked for the site, the timer still uses the sound and the on-page alert.'
    ]},
    {heading:'Tips for reliable timing',list:[
      'Keep the tab open: closing it or the browser stops the timer.',
      'Phones and laptops can pause web pages to save battery when the screen locks. For something critical, such as medication, also use your device’s built-in alarm.',
      'Turn your device volume up and check that the tab is not muted.',
      'Need to time something that is already happening instead? Use the [Online Stopwatch](/online-stopwatch).'
    ]}
  ],
  faqs:[
    ['Does the timer keep running in a background tab?','Yes. It stores the exact finishing time and checks it, so switching tabs does not slow it down. The display may update less often while the tab is hidden, but the alarm is due at the right time. Some phones pause web pages when the screen is locked, so the alarm can be delayed until you unlock the phone.'],
    ['Why can’t I hear the alarm?','Check that the sound option is ticked, the volume slider is up, your device is not muted and the browser tab is not muted. Browsers only allow web pages to play sound after you click or press a key, so start the timer from the page rather than with a browser extension.'],
    ['What is the longest timer I can set?','You can set up to 99 hours, 59 minutes and 59 seconds. Minutes and seconds above 59 are accepted, so typing 90 minutes is the same as 1 hour 30 minutes.'],
    ['Can I use it as a Pomodoro timer?','Yes. Select the 25 min preset for a focus session, then a 5 min preset for the break. The timer does not switch between work and break periods automatically.'],
    ['Is anything sent to Editgoo?','No. The timer runs entirely in your browser. Your settings are not uploaded, and notification permission is handled by your browser.'],
    ['What happens if I close the page?','The timer stops and the alarm will not sound. Reloading the page starts with a fresh, empty timer.']
  ],
  related:['online-stopwatch','time-zone-converter','typing-test'],
  aside:[
    'Accurate in background tabs: timing uses the finishing time, not a tick counter.',
    'Press Space to start, pause or resume, and to stop the alarm.',
    'Remaining time is shown in the browser tab title.',
    'Runs entirely in your browser.'
  ]
};
export default content;
