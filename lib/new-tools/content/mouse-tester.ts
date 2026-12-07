import type {ToolContent} from './types';

const content:ToolContent={
  title:'Free Online Mouse Tester - Click, Buttons & Scroll',
  metaDescription:'Test mouse buttons, double-click behavior and scroll wheel response in your browser. Check left, right, middle and side buttons with live event counters.',
  h1:'Free Online Mouse Tester',
  applicationCategory:'UtilitiesApplication',
  features:['Left, middle, right, back and forward button counters','Scroll wheel up, down and tilt counters','Left double-click and rapid-repeat feedback','Five-second clicks-per-second test','Live event log and pointer movement trail'],
  intro:[
    'Use this online mouse tester to see which clicks, button presses and wheel events reach your browser. If a button misses clicks or the wheel scrolls unexpectedly, compare the counters and event log while you test one input at a time.',
    'Use a physical mouse or supported touchpad and keep the pointer inside the test area. Touch and pen gestures are not counted as mouse buttons.'
  ],
  howToHeading:'How to test your mouse buttons and scroll wheel',
  steps:[
    'Move your pointer inside the test area. Check that the movement trail follows it.',
    'Press left, right, and middle once each. Check the individual counters. If your mouse has back and forward buttons, test those inside the box too.',
    'Roll the wheel up and down. Try tilting it left and right only if your mouse supports horizontal wheel input.',
    'Double-click the left button to check whether the browser recognises a double-click. Then click slowly and individually to check for unexpectedly fast repeat presses.',
    'Select Reset before trying another mouse, USB port or connection so you can compare fresh counts.'
  ],
  sections:[
    {heading:'What the double-click test can tell you',paragraphs:[
      'The double-click message appears when the browser recognises a left-button double-click. The separate Too fast counter flags a press that arrives less than 80 ms after the previous press of the same button. A fast intentional click can also trigger that counter.',
      'If you see repeat presses while making slow single clicks, try another port, check wireless power and repeat the test in another browser. The result shows the input received by the page and cannot identify a faulty switch on its own.'
    ]},
    {heading:'Troubleshoot missing input',listHeading:'Check the device, browser and settings',list:[
      'If a side button navigates away, your browser or mouse software may intercept it. Go back and test the remaining buttons.',
      'If the wheel does not register, test it in another app and check its mapping. The tester counts wheel events, which can differ from the physical notches on a wheel.',
      'Check a separate screen issue with the [Dead Pixel & Monitor Test](/dead-pixel-test) or compare keyboard input with the [Typing Speed Test](/typing-test).'
    ]}
  ],
  faqs:[
    ['Which mouse buttons can I test?','The test area counts left, middle, right, back and forward presses that reach the browser. Your mouse may have fewer buttons, and system or browser shortcuts may intercept some of them.'],
    ['How do I check for an accidental double-click?','Click slowly once at a time. If the Too fast counter rises, more than one press may be reaching the browser. Repeat the test before drawing a conclusion.'],
    ['Does wheel tilt work on every mouse?','No. Horizontal tilt counters only change when the browser receives horizontal wheel events. A wheel without tilt may register only up and down.'],
    ['Can I use a touchpad?','You can check the clicks and scroll gestures your touchpad sends as mouse or wheel events. Touchscreen taps are not mouse-button tests.'],
    ['Can this test measure hardware DPI or polling rate?','No. It shows browser events. The on-screen report-rate estimate reflects event delivery and is not a direct measurement of the hardware.']
  ],
  related:['dead-pixel-test','typing-test','online-stopwatch'],
  aside:['Checks five mouse buttons where supported.','Shows double-click feedback and rapid repeat presses separately.','The event counters reset when you reload or choose Reset.']
};
export default content;
