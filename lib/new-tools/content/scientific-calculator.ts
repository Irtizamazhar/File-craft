import type {ToolContent} from './types';

const content:ToolContent={
  title:'Scientific Calculator Online - Free Math Calculator',
  metaDescription:'Use a free online scientific calculator for trigonometry, logarithms, powers, roots and advanced math. Supports degrees, radians and calculation history.',
  h1:'Free Online Scientific Calculator',
  applicationCategory:'UtilitiesApplication',
  features:['Trigonometric and inverse functions','Degree and radian modes','Logarithms and exponentials','Powers, roots and factorials','Memory, Ans and calculation history','Keyboard input'],
  intro:['Enter an entire expression to check the order of operations before evaluating it. Use parentheses to group terms, switch angle modes for trigonometry and open Advanced for additional functions.'],
  howToHeading:'How to enter and evaluate a calculation',
  steps:['Choose Degrees or Radians if your expression uses trigonometry.','Enter the expression using the keypad or type it into the input. On a keyboard, use * to multiply, / to divide and ^ for powers.','Press Enter or = to evaluate. Use Escape in the expression field to clear it.','Select a history entry to reuse an earlier expression.'],
  sections:[
    {heading:'Trigonometry in degrees and radians',paragraphs:['Use sin, cos and tan for angles and their inverse functions when solving for an angle. A full turn is 360 degrees or 2π radians. In DEG, sin(30) = 0.5. In RAD, sin(π/6) gives the same result.']},
    {heading:'Worked examples for logs, powers and roots',list:['Enter log(100) for the base-10 logarithm of 100. The result is 2. Use ln for the natural logarithm and exp(x) for e raised to x.','Enter 2^5 to raise 2 to the fifth power. The result is 32.','Enter sqrt(144) to get 12. For an nth root, enter root(27, 3) to get 3.','Enter 5! to multiply 5 × 4 × 3 × 2 × 1. The result is 120.']},
    {heading:'Reuse answers and store values',paragraphs:['Ans inserts the most recent answer. Use M+ and M− to add to or subtract from memory, MR to recall the stored value and MC to clear it. The history keeps earlier expressions and results.']},
    {heading:'Calculators for related tasks',paragraphs:['Check your units with the [Unit Converter](/unit-converter) before entering a formula. To work with course scores or credits, use the [Grade Calculator](/grade-calculator) or [GPA Calculator](/gpa-calculator).']}
  ],
  faqs:[
    ['Why does the same trigonometric input give two answers?','Angle mode determines the units used by trigonometric functions. Check the DEG or RAD setting against the units in your problem.'],
    ['Where is my calculation history stored?','History and angle mode are saved in this browser when storage is available. Select Clear history to remove past calculations.']
  ],
  related:['unit-converter','gpa-calculator','grade-calculator'],
  aside:['Check the angle mode before using trig functions.','Press Enter in the expression field to evaluate.']
};
export default content;