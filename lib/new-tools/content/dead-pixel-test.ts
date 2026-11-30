import type {ToolContent} from './types';

const content:ToolContent={
  title:'Dead Pixel Test - Full-Screen Monitor and Stuck Pixel Check',
  metaDescription:'Check a monitor, laptop or phone screen for dead, stuck and hot pixels with full-screen colours, plus gradient, sharpness and backlight uniformity screens.',
  h1:'Dead Pixel & Monitor Test',
  applicationCategory:'UtilitiesApplication',
  features:['Full-screen black, white, red, green, blue, cyan, magenta, yellow and grey screens','Gradient screen for banding','1-pixel checkerboard for sharpness and scaling','Grid for geometry and dark screen for backlight bleed','Keyboard, click and tap controls with optional automatic advance','Optional stuck pixel exerciser with a photosensitivity warning'],
  intro:[
    'Dead and stuck pixels are easiest to see when the whole screen shows one colour. This test fills your display with solid colours and a few diagnostic patterns so you can check a new monitor, a second-hand laptop or a phone before the return period ends.',
    'The test runs in your browser and draws each screen at your display’s full pixel resolution. Nothing is downloaded or installed.'
  ],
  howToHeading:'How to check a screen for dead pixels',
  steps:[
    'Wipe the screen so dust is not mistaken for a pixel fault, and set the brightness to your usual level.',
    'Select Start full-screen test. The page switches to full screen and shows black first.',
    'Look over the whole screen, edge to edge. Press → or click for the next colour, ← or right-click for the previous one. On a touch screen, tap to go forward and tap the left edge to go back.',
    'Note the position and colour of any dot that does not match. Check it on the black, white and red, green and blue screens to tell what kind of fault it is.',
    'Press Esc or select Exit test to finish.'
  ],
  sections:[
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
      'The optional exerciser flashes a small square through red, green, blue, white and black every frame. Placing it over a stuck pixel for a few minutes sometimes frees a stuck sub-pixel. It cannot repair a dead pixel, and results are not guaranteed. Because it flashes rapidly, it is off by default and starts only after you confirm the photosensitivity warning.'
    ]}
  ],
  faqs:[
    ['How do I exit the full-screen test?','Press Esc, or move the mouse or wait for a new screen to show the Exit test button in the top corner. Going past the last screen also ends the test.'],
    ['Does the test work on phones and tablets?','Yes. Android browsers switch to full screen. iPhone browsers do not allow web pages to go full screen, so the test fills the browser window instead; hide the address bar by rotating the phone or scrolling first if you need to see the edges.'],
    ['Can a stuck pixel be fixed?','Sometimes. A stuck pixel is partly working, and flashing colours over it for a while can free it. Gentle pressure is sometimes suggested too, but it can damage the panel, so we do not recommend it. A dead pixel usually cannot be fixed.'],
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
