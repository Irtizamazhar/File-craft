import Link from 'next/link';
import ToolPage,{toolMetadata} from '@/components/everyday-tools/ToolPage';
import BmiCalculator from '@/components/everyday-tools/BmiCalculator';

const slug='bmi-calculator';
const description='Calculate your body mass index from your weight in kg or lb and height in cm or feet and inches. See your adult BMI category and a healthy weight range.';
export const metadata=toolMetadata(slug,'BMI Calculator - Body Mass Index in Metric or Imperial',description);

const faqs:[string,string][]=[
  ['How is BMI calculated?','BMI is your weight in kilograms divided by the square of your height in metres. In imperial units it is 703 × weight in pounds ÷ height in inches squared. For example, 70 kg and 175 cm give 70 ÷ 1.75² = 22.9.'],
  ['What is a healthy BMI?','For most adults, a BMI from 18.5 to 24.9 is in the healthy weight range. Below 18.5 is classed as underweight, 25 to 29.9 as overweight and 30 or above as obesity. These are the adult categories used by the World Health Organization.'],
  ['Is BMI accurate for athletes and older adults?','Not always. BMI does not distinguish muscle from fat, so very muscular people can have a high BMI without excess body fat, and older adults may have a normal BMI while having lost muscle. It also does not show where fat is stored. A healthcare professional can use other measurements alongside BMI.'],
  ['Can children and teenagers use this calculator?','The categories shown are for adults aged 20 and over. For children and teenagers, BMI is compared with others of the same age and sex using BMI-for-age percentile charts, so ask a doctor or health visitor to interpret it.'],
  ['Why is my category based on a rounded value?','The published ranges use one decimal place, so the calculator rounds your BMI to one decimal before choosing the category. A BMI of 24.96 is shown as 25.0 and falls in the overweight range.'],
  ['Is my information stored?','No. The calculation runs in your browser. Your weight and height are not sent to Editgoo or saved.']
];

export default function Page(){
  return <ToolPage slug={slug} description={description} applicationCategory="HealthApplication"
    features={['Weight in kilograms or pounds','Height in centimetres or feet and inches','BMI to one decimal place','Adult BMI category','Healthy weight range for your height']}
    faqs={faqs} related={['age-calculator','percentage-calculator','password-generator']}
    article={<>
      <h2>What is BMI?</h2>
      <p>Body mass index (BMI) is a simple number that relates your weight to your height. Because it only needs two measurements, it is widely used to screen adults for weight categories that may be linked to health problems. It is a starting point for a conversation with a professional, not a measure of health on its own.</p>
      <h2>How to calculate your BMI</h2>
      <ol>
        <li>Choose kilograms or pounds and enter your weight.</li>
        <li>Choose centimetres or feet and inches and enter your height. Switching units converts the value you entered.</li>
        <li>Read your BMI, its category and the healthy weight range for your height.</li>
      </ol>
      <h2>Adult BMI categories</h2>
      <ul>
        <li><strong>Underweight</strong>: below 18.5</li>
        <li><strong>Healthy weight</strong>: 18.5 to 24.9</li>
        <li><strong>Overweight</strong>: 25.0 to 29.9</li>
        <li><strong>Obesity</strong>: 30.0 or above (class 1: 30 to 34.9, class 2: 35 to 39.9, class 3: 40 or above)</li>
      </ul>
      <p>Some health services use lower cut-off points for people from some ethnic backgrounds, including South Asian, Chinese and Black African or African-Caribbean people, because health risks can begin at a lower BMI.</p>
      <h2>Limitations of BMI</h2>
      <p>BMI cannot tell muscle from fat or show where fat is carried, and it is not used during pregnancy. Two people with the same BMI can have very different health. Waist measurement, blood pressure, blood tests, family history and lifestyle all give a fuller picture.</p>
      <p><strong>BMI is a general screening measure and is not a medical diagnosis. Consult a qualified healthcare professional for individual health advice.</strong></p>
      <p>Need to track a change over time? The <Link href="/percentage-calculator">percentage calculator</Link> shows how much a value has gone up or down.</p>
    </>}
    aside={<>
      <h2>At a glance</h2>
      <p>BMI = kg ÷ m², or 703 × lb ÷ in².</p>
      <p>Healthy adult range: 18.5 to 24.9.</p>
      <p>Not suitable for children, teenagers or pregnancy.</p>
      <Link href="/percentage-calculator">Work out a percentage change →</Link>
    </>}>
    <BmiCalculator/>
  </ToolPage>;
}
