import type {ToolContent} from './types';

const content:ToolContent={
  title:'GPA & CGPA Calculator - Semester and Cumulative GPA',
  metaDescription:'Calculate semester GPA and cumulative CGPA from credit hours and grades. Choose a 4.0, 5.0, 10-point or Pakistani HEC-style scale, or enter your own grade points.',
  h1:'GPA & CGPA Calculator',
  applicationCategory:'EducationalApplication',
  features:['Semester GPA weighted by credit hours','Cumulative CGPA across several semesters','4.0 (with or without + and −), 5.0, 10-point and Pakistani HEC-style scales','Editable custom grading scale','Start from an earlier CGPA and its credits','Entries saved in this browser and a copyable summary'],
  intro:[
    'Your grade point average (GPA) is the average of your course grades, with each course counted according to its credit hours. Your cumulative GPA (CGPA) does the same over every semester so far.',
    'Grading scales differ between countries and universities, so choose the scale your institution uses or edit the grade points to match your handbook. The calculator shows each semester’s GPA, your overall CGPA and the working behind it.'
  ],
  howToHeading:'How to calculate your GPA and CGPA',
  steps:[
    'Choose your grading scale. Open “Show grade points” to check the values, or select Custom scale to enter your own.',
    'For each course, enter the name (optional), its credit hours and the grade you received.',
    'Add more courses or semesters as needed. Each semester shows its own GPA as you type.',
    'If you already have a CGPA from earlier semesters, tick “Include an earlier CGPA” and enter it with the credits it covers.',
    'Read your CGPA in the results panel and select Copy summary to keep a record.'
  ],
  sections:[
    {heading:'The formula',paragraphs:['For each course, multiply the grade points by the credit hours to get its quality points. GPA is the total quality points divided by the total credit hours. For example, an A (4.0) in a 3-credit course and a B (3.0) in a 4-credit course give (12 + 12) ÷ 7 = 3.43.','CGPA uses the same formula across all semesters. It is not the average of your semester GPAs, because semesters with more credit hours count for more.']},
    {heading:'Grading scales included',list:[
      '4.0 scale with + and −, as used by many universities in the United States (A− = 3.7, B+ = 3.3).',
      '4.0 scale with whole letters only (A = 4, B = 3, C = 2, D = 1, F = 0).',
      '4.0 scale with the percentage bands used by many Pakistani universities following HEC guidance (A = 85% and above).',
      '5.0 scale used by many universities in Nigeria and elsewhere.',
      '10-point scale from India’s Choice Based Credit System (O = 10, A+ = 9).'
    ]},
    {heading:'Check against your official transcript',paragraphs:['Universities have their own rules for repeated courses, pass/fail courses, transfer credits and rounding, so your official CGPA can differ. To work out a percentage first, use the [Grade Calculator](/grade-calculator) or the [Percentage Calculator](/percentage-calculator).']}
  ],
  faqs:[
    ['What is the difference between GPA and CGPA?','GPA usually means the grade point average for one semester or term. CGPA (cumulative GPA) covers all the semesters you have completed so far, weighted by credit hours.'],
    ['Is CGPA the average of my semester GPAs?','Not usually. A semester with 18 credit hours counts for more than one with 12, so CGPA is total quality points divided by total credit hours. Averaging semester GPAs only gives the same answer when every semester has the same credits.'],
    ['My university gives A+ 4.3. Can I use that?','Yes. Choose “Customise this scale” under the grade points, change A+ to 4.3 and set the highest grade point to 4.3.'],
    ['Can I convert my CGPA to a percentage?','There is no universal formula. Some universities publish their own conversion, such as multiplying a 10-point CGPA by 9.5. Use the method your institution states on its transcript or website.'],
    ['How are courses with 0 credits handled?','They are accepted but add nothing to the total, so they do not change your GPA. This matches how most universities treat non-credit and pass/fail courses.'],
    ['Are my grades saved?','Your entries are saved in this browser’s local storage so they are still there when you come back. They are not sent to Editgoo. Select Start again to clear them.']
  ],
  related:['grade-calculator','percentage-calculator','scientific-calculator'],
  aside:['GPA = quality points ÷ credit hours.','Five built-in scales plus your own.','Entries stay in this browser only.','[Work out your course grade](/grade-calculator) →']
};
export default content;
