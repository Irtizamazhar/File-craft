import type {ToolContent} from './types';

const content:ToolContent={
  title:'Grade Calculator - Weighted Grade and Final Exam Score',
  metaDescription:'Work out your weighted course grade and letter grade, find the final exam score you need for your target, and turn marks into a percentage. Free and private.',
  h1:'Grade Calculator',
  applicationCategory:'EducationalApplication',
  features:['Weighted course grade from categories and their weights','Scores as percentages or points earned out of points possible','Letter grade from an editable scale','Final exam score needed for a target grade','Marks to percentage conversion','Entries saved in this browser'],
  intro:[
    'Most courses combine several kinds of work, such as assignments, quizzes and exams, and each counts for a different share of the final grade. This calculator weights your scores the way your syllabus does and shows your current grade and letter.',
    'It also answers the question students ask before every exam: what do I need on the final to get the grade I want? And it converts marks such as 45 out of 60 into a percentage.'
  ],
  howToHeading:'How to calculate your grade',
  steps:[
    'Enter each part of the course with its weight from the syllabus, for example Assignments 20% and Final exam 40%.',
    'Enter your score for each part as a percentage, or select “use points” to enter points earned out of points possible. Leave work that is not marked yet empty.',
    'Read your current weighted average and letter grade. A note appears if your weights do not add up to 100%.',
    'Under “What do I need on the final?”, enter your current grade, the final exam weight and your target to see the score you need.',
    'Use “Marks to percentage” to convert any mark into a percentage and letter.'
  ],
  sections:[
    {heading:'How weighted grades work',paragraphs:['Each score is multiplied by its weight, the results are added up and the total is divided by the sum of the weights that have scores. For example, 90% in assignments worth 20% and 80% in a midterm worth 30% give (90 × 20 + 80 × 30) ÷ 50 = 84%.','Because only marked work is counted, your current grade is an average of what has been graded so far. The calculator also shows how many percentage points of the whole course you have already earned.']},
    {heading:'The final exam formula',paragraphs:['If your current grade is C, the final is worth W% and you want a course grade of T, the score you need is (T − C × (100 − W)%) ÷ W%. A result above 100% means the target cannot be reached without extra credit; a result of 0% or less means you have already secured it.']},
    {heading:'Letter grades',paragraphs:['The default scale is A from 90%, B from 80%, C from 70%, D from 60% and F below that. Open “Letter grade scale” to match your school, for example by adding A− or changing the cut-offs. For grade point averages across courses, use the [GPA & CGPA Calculator](/gpa-calculator).']}
  ],
  faqs:[
    ['What if my weights do not add up to 100%?','The calculator still works: it averages your scores using the weights you entered and shows a note. Check the syllabus, because a missing category or a typo in a weight changes the result.'],
    ['How do I enter a score like 18 out of 20?','Select “use points” in that row and enter 18 and 20. The row then counts as 90%.'],
    ['Can I include extra credit?','Yes. Scores above 100% are accepted (up to 200%), and points earned can be higher than points possible, up to twice as much.'],
    ['Why does it say my target is not possible?','The final exam would need a score above 100%. With the current grade and the final’s weight, even a perfect final would not lift your grade to the target.'],
    ['What does “already secured” mean?','Your current grade is high enough that you reach the target even with 0% on the final. Most courses still require you to sit the exam, so check your course rules.'],
    ['Is anything uploaded or stored?','The calculations run in your browser. Your rows and letter scale are saved in this browser’s local storage so they are there next time; they are not sent to Editgoo.']
  ],
  related:['gpa-calculator','percentage-calculator','scientific-calculator'],
  aside:['Only marked work counts towards your current grade.','Scores can be percentages or points.','Edit the letter scale to match your school.','[Calculate your GPA and CGPA](/gpa-calculator) →']
};
export default content;
