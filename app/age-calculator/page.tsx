import Link from 'next/link';
import ToolPage,{toolMetadata} from '@/components/everyday-tools/ToolPage';
import AgeCalculator from '@/components/everyday-tools/AgeCalculator';

const slug='age-calculator';
const description='Find your exact age in years, months and days from your date of birth, with total months, weeks and days and a countdown to your next birthday.';
export const metadata=toolMetadata(slug,'Age Calculator - Exact Age in Years, Months and Days',description);

const faqs:[string,string][]=[
  ['How is my exact age calculated?','The calculator counts whole years since your birth date, then the whole months since your last birthday, then the remaining days. For example, someone born on 15 March 1990 is 34 years, 8 months and 13 days old on 28 November 2024.'],
  ['I was born on 29 February. When is my birthday?','In leap years, on 29 February. In other years this calculator counts your birthday on 28 February, the last day of the month. Some countries treat 1 March as the legal birthday instead, so check local rules for official purposes.'],
  ['What happens with month ends, such as the 31st?','When your birth day does not exist in a month, the last day of that month is used. Someone born on 31 January is one month older on 28 February (or 29 February in a leap year), and the leftover days are counted from there.'],
  ['Can I calculate my age on a specific date?','Yes. Change “Calculate age on” to any date on or after your date of birth, for example the date of an exam, a trip or a deadline, to see how old you will be or were on that day.'],
  ['Does my time zone affect the result?','No. The calculator works with calendar dates only, so a time zone can never move your birthday by a day. “Today” comes from your own device’s calendar.'],
  ['Is my date of birth stored?','No. The calculation runs in your browser, and your date of birth is not sent to Editgoo or saved.']
];

export default function Page(){
  return <ToolPage slug={slug} description={description} applicationCategory="UtilitiesApplication"
    features={['Exact age in years, months and days','Total months, weeks and days','Next birthday countdown','Age on any chosen date','Correct leap year and month-end handling']}
    faqs={faqs} related={['bmi-calculator','percentage-calculator','password-generator']}
    article={<>
      <h2>How the age calculator works</h2>
      <p>Your age is the time between your date of birth and today, or another date you choose. The calculator first finds the whole months between the two dates, splits them into years and months, and then counts the days left over. Total days are counted on the Gregorian calendar, so every leap day you have lived through is included.</p>
      <h2>How to calculate your age</h2>
      <ol>
        <li>Enter your date of birth.</li>
        <li>Leave “Calculate age on” as today, or choose another date.</li>
        <li>Read your exact age, the totals in months, weeks and days, and your next birthday.</li>
      </ol>
      <h2>Leap years and month ends</h2>
      <p>Months have different lengths, so age calculators need a rule for birth days that do not exist in every month. Editgoo uses the last day of the month in that case. A person born on 31 August turns one month older on 30 September, and someone born on 29 February celebrates on 28 February in years that are not leap years. A year is a leap year when it divides by 4, except for century years that do not divide by 400: 2000 was a leap year, 1900 was not.</p>
      <h2>Ideas for using it</h2>
      <ul>
        <li>Check an age for a form, application or eligibility rule on a specific date.</li>
        <li>Find a milestone, such as your 10,000th day, by trying dates in “Calculate age on”.</li>
        <li>Work out the age gap between two people by entering the older person’s birth date and the younger person’s birth date as the date to calculate on.</li>
      </ul>
      <p>For other everyday maths, try the <Link href="/percentage-calculator">percentage calculator</Link>.</p>
    </>}
    aside={<>
      <h2>At a glance</h2>
      <p>Born on 29 February? Non-leap-year birthdays fall on 28 February here.</p>
      <p>Time zones never change the result.</p>
      <p>Your date of birth is not stored.</p>
      <Link href="/bmi-calculator">Calculate your BMI →</Link>
    </>}>
    <AgeCalculator/>
  </ToolPage>;
}
