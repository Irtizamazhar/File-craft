import type {ToolContent} from './types';

const content:ToolContent={
  title:'Mouse Tester - Check Buttons, Scroll Wheel and Double-Click',
  metaDescription:'Free online mouse tester. Check left, right, middle and side buttons, the scroll wheel, accidental double-clicks, clicks per second and pointer report rate.',
  h1:'Mouse Tester',
  applicationCategory:'UtilitiesApplication',
  features:['Left, middle, right, back and forward button test','Scroll wheel up, down and tilt counters','Accidental double-click (switch chatter) detection','5-second clicks-per-second test','Estimated pointer report rate','Live event log and movement trail'],
  intro:[
    'A mouse that double-clicks on its own, ignores a button or skips while scrolling is hard to diagnose inside ordinary apps. This tester shows every press, release and wheel step as it happens, so you can see exactly which part works and which does not.',
    'Everything runs in your browser. Nothing is installed and no input is sent anywhere.'
  ],
  howToHeading:'How to test your mouse',
  steps:[
    'Move the pointer into the test area. A trail follows it so you can check for jumps or stutter.',
    'Press each button once: left, right, the wheel (middle) and the two side buttons if your mouse has them. The matching part of the diagram lights up while it is held, and the table counts each press.',
    'Roll the wheel up and down, and tilt it left and right if it supports that. The counters show every step.',
    'Click the left button slowly a few times. If “Too fast” goes up although you clicked once each time, the switch may be registering extra clicks.',
    'Select Start 5-second click test and click as fast as you can to measure your clicks per second.'
  ],
  sections:[
    {heading:'Finding a double-click fault',paragraphs:[
      'Mouse switches wear out. A worn switch can “bounce”, sending two presses for one click a few milliseconds apart, which opens files you meant to select or drops items while dragging. The tester flags any press that arrives less than 80 ms after the previous press of the same button, because people almost never click that quickly on purpose. Repeated flags during slow, single clicks point to a hardware problem rather than a settings issue.',
      'If a button never lights up, check the batteries or cable, try another USB port and look at the mouse software, which can remap buttons. Side buttons on some mice only work after their driver is installed.'
    ]},
    {heading:'About the report rate estimate',paragraphs:[
      'Gaming mice report their position up to 1000 times per second or more. Browsers do not expose that number directly, so the tester estimates it from the timing of pointer events. Chrome and Edge provide raw pointer updates that come close to the hardware rate; other browsers may cap the events at the screen refresh rate, so the real rate can be higher than the estimate.'
    ]}
  ],
  faqs:[
    ['Why does my browser go back when I press a side button?','The back and forward side buttons normally move through your browser history. The tester blocks this inside the test area where the browser allows it, but some browsers still act on the button. If that happens, return to this page and test the other buttons.'],
    ['Does the tester work on a laptop touchpad?','A touchpad click registers as a left click and a two-finger click usually as a right click, so you can check those. Touchpads have no middle or side buttons, and scrolling with two fingers sends many small wheel steps instead of the separate notches a wheel makes.'],
    ['What is a normal number of clicks per second?','Most people manage about 5 to 8 clicks per second with one finger in a 5-second test. Fast clickers reach 10 or more. The result depends on technique as much as on the mouse.'],
    ['Is the report rate result exact?','No. It is an estimate from the times the browser delivers pointer events. Move the mouse quickly in circles for the steadiest reading. A wired 1000 Hz mouse in Chrome usually reads close to 1000 Hz, but browser limits can make any mouse look slower than it is.'],
    ['Why is the context menu disabled?','So that a right-click can be counted without the menu covering the test area. It is only disabled inside the box; the rest of the page works normally.'],
    ['Is anything recorded or uploaded?','No. Clicks and movements are handled in this page only and are cleared when you select Reset or leave the page.']
  ],
  related:['dead-pixel-test','typing-test','online-stopwatch'],
  aside:[
    'Tests five buttons, the wheel and wheel tilt.',
    'Flags presses less than 80 ms apart, the sign of a worn switch.',
    'Report rate is an estimate from browser events.',
    'Check your screen next with the [Dead Pixel & Monitor Test](/dead-pixel-test).'
  ]
};
export default content;
