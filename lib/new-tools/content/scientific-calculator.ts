import type {ToolContent} from './types';

const content:ToolContent={
  title:'Scientific Calculator - Trig, Logs, Powers and Roots',
  metaDescription:'Free online scientific calculator with sin, cos, tan, logarithms, powers, roots, factorials, brackets, degree and radian modes, memory and answer history.',
  h1:'Scientific Calculator',
  applicationCategory:'UtilitiesApplication',
  features:['Trigonometric, inverse and hyperbolic functions','Degree and radian modes','Logarithms (base 10, natural, base 2 and any base)','Powers, square, cube and nth roots, factorials and percentages','Brackets, implicit multiplication and the previous answer (Ans)','Memory keys and a calculation history','Keyboard input'],
  intro:[
    'This scientific calculator handles everything from everyday sums to trigonometry, logarithms, powers and roots. Type a whole calculation such as 2sin(30)+√16 or (1.5+2)^3, check it on the screen, then press = to see the answer.',
    'Results show up to 12 significant digits, with the tiny rounding errors of computer arithmetic tidied away, so 0.1 + 0.2 gives 0.3 and sin 180° gives 0. Every answer goes into the history, where you can select it to edit the calculation again.'
  ],
  howToHeading:'How to use the scientific calculator',
  steps:[
    'Choose Degrees (DEG) or Radians (RAD) for trigonometric functions.',
    'Enter a calculation with the on-screen keys or your keyboard. Function keys such as sin or log open a bracket for you.',
    'Press = or Enter to work it out. While you type, a preview of the answer appears under the calculation.',
    'Continue from the answer by pressing an operator such as + or ×, or start a new calculation by typing a number.',
    'Use Ans for the last answer, the memory keys (M+, M−, MR, MC) for a running total, and the history to reuse earlier results.'
  ],
  sections:[
    {heading:'What you can type',list:[
      'Operators: + − × ÷ and ^ for powers. You can also type * and / on your keyboard.',
      'Order of operations: brackets, then powers, then multiplication and division, then addition and subtraction. Powers are worked out right to left, so 2^3^2 is 2^9 = 512, and −2^2 is −4.',
      'Implicit multiplication: 2π, 3(4+1) and (1+2)(3+4) multiply without a × sign.',
      'Functions: sin, cos, tan, asin, acos, atan, sinh, cosh, tanh, log, ln, log2, √ (sqrt), ∛ (cbrt), exp and abs.',
      'Roots and logarithms with two inputs: root(27, 3) is the cube root of 27, and log(8, 2) is the logarithm of 8 to base 2.',
      'x! is the factorial of a whole number from 0 to 170, and % divides by 100, so 200×15% is 30.',
      'Scientific notation: 3E8 means 3 × 10⁸. Very large or small answers are shown the same way.'
    ]},
    {heading:'Errors explained',paragraphs:[
      'Instead of a wrong number, the calculator tells you what went wrong: division by zero, unbalanced brackets, the square root or logarithm of a negative number, tan of 90°, or a value outside the range of asin and acos. Fix the calculation and press = again.',
      'For percentage changes and differences, the [Percentage Calculator](/percentage-calculator) explains each step. To convert between units, use the [Unit Converter](/unit-converter).'
    ]}
  ],
  faqs:[
    ['Should I use degrees or radians?','Use degrees for most school geometry and everyday angles, where a full turn is 360°. Use radians for calculus, physics formulas and anything written with π, where a full turn is 2π. The mode only affects sin, cos, tan and their inverses.'],
    ['Why is −2^2 equal to −4?','Powers are worked out before the minus sign, the same as in standard maths notation and most scientific calculators. Write (−2)^2 to square negative two, which gives 4.'],
    ['How do I find a cube root or other root?','Use ∛ for a cube root, or root(x, n) for any whole-number root, such as root(32, 5) = 2. root also works for odd roots of negative numbers: root(−8, 3) = −2. You can also raise to a fractional power, such as 16^(1/4).'],
    ['How precise are the answers?','Calculations use standard double-precision numbers, about 15 to 17 significant digits, and answers are rounded to 12 significant digits for display. This is more than enough for school, university and most professional work, but it is not an arbitrary-precision calculator.'],
    ['How does the percent key work?','% divides the number before it by 100, so 50% is 0.5 and 200×15% is 30. It does not add a percentage to a running total the way some basic calculators do; write 80×(1+15%) to add 15% to 80.'],
    ['Is my history saved?','Your history and angle mode are saved in this browser only, so they are still there when you come back on the same device. They are not sent to Editgoo. Select Clear history to delete them.']
  ],
  related:['percentage-calculator','unit-converter','grade-calculator'],
  aside:[
    'Press Enter for the answer and Esc to clear.',
    'Ans inserts the previous answer.',
    'History stays in your browser only.',
    'No eval: calculations are parsed safely in the page.'
  ]
};
export default content;
