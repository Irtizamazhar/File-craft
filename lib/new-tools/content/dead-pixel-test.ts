import type {ToolContent} from './types';

const content:ToolContent={
  title:"Dead Pixel Test - Online Screen & Pixel Checker",
  metaDescription:"Inspect your monitor, laptop or phone for dead or stuck pixels using solid colors and test patterns. Use fullscreen when your browser supports it.",
  h1:"Online Dead Pixel Test",
  applicationCategory:'UtilitiesApplication',
  features:['Full-screen black, white, red, green, blue, cyan, magenta, yellow and grey screens','Gradient screen for banding','1-pixel checkerboard for sharpness and scaling','Grid for geometry and dark screen for backlight bleed','Keyboard, click and tap controls with optional automatic advance','Optional stuck pixel exerciser with a photosensitivity warning'],
  intro:[
    'Dead and stuck pixels are easiest to see when the whole screen shows one colour. Use this online dead pixel test to inspect a monitor, laptop or phone with solid colors and patterns. It works as a visual check on LCD and OLED displays.',
    'The test runs in your browser and draws each screen at your display’s full pixel resolution. Nothing is downloaded or installed.'
  ],
  howToHeading:'How to check a screen for dead pixels',
  steps:[
    'Wipe the screen so dust is not mistaken for a pixel fault, and set the brightness to your usual level.',
    'Select Start full-screen test. The test starts on black and uses fullscreen when supported; otherwise the test fills the browser viewport.',
    'Look over the whole screen, edge to edge. Press → or click for the next colour, ← or right-click for the previous one. On a touch screen, tap to go forward and tap the left edge to go back.',
    'Note the position and colour of any dot that does not match. Check it on the black, white and red, green and blue screens to tell what kind of fault it is.',
    'Press Esc or select Exit test to finish.'
  ],
  sections:[
    {heading:"Example: identify a dot on a new display",paragraphs:["Start on white, then check the same spot with black and each primary color. A dot that stays dark on bright screens may be dead; a colored dot in the same position across backgrounds may be stuck. Clean the surface and inspect again before drawing a conclusion."]},
    {heading:"Check another part of your setup",paragraphs:["Use the [Mouse Tester](/mouse-tester) to check button and wheel events or the [Typing Speed Test](/typing-test) to try input from a keyboard."]},
    {heading:'Dead, stuck and hot pixels',list:[
      'A dead pixel stays black on every screen. It shows up best on white.',
      'A stuck pixel stays one colour, often red, green or blue, because one of its sub-pixels is always on or off.',
      'A hot pixel is always lit and looks white or bright on the black screen.',
      'Dust or a scratch looks soft and may move when you change the viewing angle; a faulty pixel stays sharp and in place.'
    ]},
    {heading:'The other test screens',paragraphs:[
      'The gradient screen reveals banding, where a smooth ramp breaks into steps. The checkerboard alternates single pixels: at the screen’s native resolution it looks like an even grey texture, while moiré or blur means the picture is being scaled. The grid checks that lines run straight to the edges, and the dark grey screen, viewed in a dark room, shows backlight bleed and clouding on LCD panels.',
      'Manufacturers allow a small number of faulty pixels on many displays. If you find one, compare it with the pixel policy in your warranty before you contact the seller.'
    ]},
    {heading:'The stuck pixel exerciser',paragraphs:[
      'The optional exerciser flashes a small square through red, green, blue, white and black every frame. This optional mode does not guarantee repair of a stuck pixel and cannot repair a dead pixel. Because it flashes rapidly, it is off by default and starts only after you confirm the photosensitivity warning.'
    ]}
  ],
  faqs:[
    ["Can the tool detect pixels automatically?","No. It displays colors and patterns for you to inspect. It does not read your display hardware or diagnose or repair faults."],
    ['How do I exit the full-screen test?','Press Esc, or move the mouse or wait for a new screen to show the Exit test button in the top corner. Going past the last screen also ends the test.'],
    ['Does the test work on phones and tablets?','Yes. Where the browser allows fullscreen, the test fills the display. Otherwise it fills the browser viewport.'],
    ['Can a stuck pixel be fixed?','The visual test can help you locate a suspect pixel. It cannot confirm a hardware fault or guarantee repair. Check the display maker’s guidance if the issue persists.'],
    ['Why does the checkerboard flicker or show patterns?','Your display or operating system is scaling the image, for example at 125% or 150% display scaling, so single pixels no longer line up with the screen’s pixels. That is normal at those settings and does not mean the panel is faulty.'],
    ['Is the flashing exerciser safe?','It flashes quickly and could affect people with photosensitive epilepsy. Do not use it if you or anyone nearby may be affected, and look away while it runs. It stops by itself after the time you choose, or when you press any key.'],
    ['Does this test send any information?','No. The colours are drawn in your browser and nothing about your screen is uploaded.']
  ],
  related:['mouse-tester','internet-speed-test','typing-test'],
  aside:[
    '13 full-screen test screens at native resolution.',
    'Dead = always black; stuck = one colour; hot = always lit.',
    'Esc or Exit test ends the test at any time.',
    'Testing new hardware? Try the [Mouse Tester](/mouse-tester) too.'
  ]
};
export default content;
