import type {ToolContent} from './types';

const content:ToolContent={
  title:'Loan Calculator - EMI, Total Interest and Amortization',
  metaDescription:'Calculate your loan EMI, total interest and total payment, see a month-by-month or yearly amortization schedule, and find out how much extra payments save.',
  h1:'Loan EMI Calculator',
  applicationCategory:'FinanceApplication',
  features:['Monthly instalment (EMI) for any amount, rate and term','Total interest and total amount paid','Monthly and yearly amortization schedule','Extra monthly payments with interest and time saved','Schedule download as CSV'],
  intro:[
    'Enter the loan amount, the yearly interest rate and the term to see your fixed monthly payment (EMI), the total interest you will pay and the full repayment schedule. It works for home loans, car loans, personal loans and mortgages with a fixed rate.',
    'Add an extra monthly payment to see how much sooner the loan is paid off and how much interest you save. All calculations run in your browser.'
  ],
  howToHeading:'How to calculate a loan EMI',
  steps:[
    'Enter the loan amount and the yearly interest rate offered by your lender.',
    'Enter the loan term in years or months, and choose your currency.',
    'Read the monthly payment, total interest and total payment. The bar shows how much of the total is interest.',
    'Open the schedule by year or by month to see how each payment splits between principal and interest, and download it as CSV.'
  ],
  sections:[
    {heading:'The EMI formula',paragraphs:[
      'EMI = P × r × (1 + r)^n ÷ ((1 + r)^n − 1), where P is the loan amount, r is the monthly interest rate (the yearly rate ÷ 12 ÷ 100) and n is the number of monthly payments. At 0% interest the EMI is simply the amount divided by the number of months.',
      'Early payments are mostly interest, because interest is charged on the full balance. As the balance falls, more of each payment goes to the principal.'
    ]},
    {heading:'Before you sign',list:[
      'Ask whether the rate is fixed or variable; this calculator assumes a fixed rate.',
      'Check processing fees, insurance and penalties for paying early, which are not included here.',
      'Compare offers by total payment, not only by the monthly instalment.'
    ]}
  ],
  faqs:[
    ['What is EMI?','EMI (equated monthly instalment) is the fixed amount you pay every month. Each payment covers that month’s interest and repays part of the loan, so the loan is fully repaid at the end of the term.'],
    ['How do extra payments help?','Extra money goes straight to the principal, so less interest is charged in later months. The calculator shows how many months earlier you finish and how much interest you save.'],
    ['Why does the last payment differ slightly?','Amounts are rounded to the cent each month, so the final payment is adjusted to clear the exact remaining balance.'],
    ['Does it work for mortgages?','Yes, for fixed-rate loans with monthly payments. Property taxes, insurance and fees are not included.'],
    ['Is my information saved or sent anywhere?','No. The numbers you enter stay in your browser.']
  ],
  related:['percentage-calculator','scientific-calculator','currency-converter'],
  aside:[
    'EMI, total interest and full schedule.',
    'See the effect of extra payments.',
    'Download the schedule as CSV for Excel or Google Sheets.'
  ]
};
export default content;
