import Link from 'next/link';
import ToolPage,{toolMetadata} from '@/components/everyday-tools/ToolPage';
import PercentageCalculator from '@/components/everyday-tools/PercentageCalculator';

const slug='percentage-calculator';
const description='Calculate X% of a number, what percent one number is of another, percentage increase or decrease and the percentage difference, with each step explained.';
export const metadata=toolMetadata(slug,'Percentage Calculator - Percent Change and Difference',description);

const faqs:[string,string][]=[
  ['How do I calculate a percentage of a number?','Multiply the number by the percentage and divide by 100. For example, 15% of 200 is 200 × 15 ÷ 100 = 30. A quick check: 10% of a number is the number divided by 10, so 15% is that amount plus half of it again.'],
  ['How do I work out a percentage increase?','Subtract the original value from the new value, divide by the original value and multiply by 100. From 80 to 100 is (100 − 80) ÷ 80 × 100 = 25%. If the result is negative, the value went down, and the calculator tells you it is a decrease.'],
  ['Why does a 20% increase not undo a 20% decrease?','Because each percentage is taken from a different starting value. Reducing 100 by 20% gives 80, but 20% of 80 is only 16, so increasing 80 by 20% gives 96. To get back to 100 you need an increase of 25%.'],
  ['What is the difference between percentage change and percentage difference?','Percentage change compares a new value with an original one, so the direction matters. Percentage difference compares two values with equal standing, such as two prices or two measurements, by dividing the gap between them by their average. It is the same whichever value you enter first.'],
  ['What happens if the starting value is zero?','A percentage change from zero, or a percentage of a total of zero, is undefined because it would mean dividing by zero. The calculator explains this instead of showing a misleading number.'],
  ['Can I use decimals and negative numbers?','Yes. Use a dot for decimals, and commas for thousands if you like (1,250.5). Percentage change uses the size of the original value, so a change from −50 to −25 is shown as a 50% increase. Results are rounded to six decimal places.']
];

export default function Page(){
  return <ToolPage slug={slug} description={description} applicationCategory="UtilitiesApplication"
    features={['What is X% of a number','X is what percent of Y','Percentage increase','Percentage decrease','Percentage difference','Step-by-step explanation for every result']}
    faqs={faqs} related={['bmi-calculator','age-calculator','word-counter']}
    article={<>
      <h2>Percentage formulas</h2>
      <h3>X% of a number</h3>
      <p>Number × X ÷ 100. Example: 15% of 200 = 200 × 15 ÷ 100 = <strong>30</strong>.</p>
      <h3>X is what percent of Y</h3>
      <p>X ÷ Y × 100. Example: 30 is 30 ÷ 200 × 100 = <strong>15%</strong> of 200.</p>
      <h3>Percentage increase</h3>
      <p>(New − Original) ÷ Original × 100. Example: from 80 to 100 is (100 − 80) ÷ 80 × 100 = <strong>25%</strong>.</p>
      <h3>Percentage decrease</h3>
      <p>(Original − New) ÷ Original × 100. Example: from 100 to 80 is (100 − 80) ÷ 100 × 100 = <strong>20%</strong>.</p>
      <h3>Percentage difference</h3>
      <p>|A − B| ÷ ((|A| + |B|) ÷ 2) × 100. Example: between 90 and 110 the gap is 20 and the average is 100, so the difference is <strong>20%</strong>.</p>
      <h2>How to use the percentage calculator</h2>
      <ol>
        <li>Find the calculator that matches your question.</li>
        <li>Enter the two values. The answer appears as soon as both are valid.</li>
        <li>Read the explanation under the answer to see the formula with your numbers.</li>
        <li>Select <strong>Clear</strong> on a calculator, or <strong>Clear all calculators</strong>, to start again.</li>
      </ol>
      <h2>Percent or percentage points?</h2>
      <p>When a rate moves from 2% to 3%, it has risen by one percentage point, but by 50% in relative terms, because 1 is half of 2. News reports and financial documents often mix the two. Use the percentage increase calculator for the relative change and simple subtraction for the change in percentage points.</p>
      <h2>Accurate decimal results</h2>
      <p>Computers store decimals in binary, which can turn 0.1 + 0.2 into 0.30000000000000004. The calculator rounds every result to 15 significant digits to remove that noise, then displays up to six decimal places, so 15% of 19.99 shows as 2.9985 rather than a long string of digits.</p>
      <p>Working with body measurements? The <Link href="/bmi-calculator">BMI calculator</Link> does the arithmetic for weight and height in metric or imperial units.</p>
    </>}
    aside={<>
      <h2>Quick formulas</h2>
      <p>X% of N = N × X ÷ 100</p>
      <p>Change = (new − old) ÷ old × 100</p>
      <p>Difference = gap ÷ average × 100</p>
      <Link href="/age-calculator">Calculate an exact age →</Link>
    </>}>
    <PercentageCalculator/>
  </ToolPage>;
}
