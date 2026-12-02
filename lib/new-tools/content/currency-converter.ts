import type {ToolContent} from './types';

const content:ToolContent={
  title:'Currency Converter - Live Rates for PKR, USD, AED and More',
  metaDescription:'Convert between 160+ currencies including PKR, USD, EUR, GBP, AED, SAR and INR with the latest mid-market exchange rates and quick conversion tables.',
  h1:'Currency Converter',
  applicationCategory:'FinanceApplication',
  features:['More than 160 currencies including PKR, AED, SAR, INR, USD, EUR and GBP','Latest mid-market exchange rates with the update time shown','Cross rates for any pair and the inverse rate','Quick conversion tables for common amounts','Rates kept on your device and still available if the service is unreachable'],
  intro:[
    'Convert an amount between Pakistani rupees, US dollars, UAE dirhams, Saudi riyals, euros, pounds and more than 150 other currencies. The result shows the exchange rate both ways and the time the rates were last updated.',
    'Rates are mid-market rates, the midpoint between buying and selling prices that sites such as Google also show. Editgoo fetches them from an exchange-rate provider and keeps a copy for a short time so the converter stays fast.'
  ],
  howToHeading:'How to convert currency',
  steps:[
    'Enter the amount you want to convert.',
    'Choose the currency you have and the currency you want. Popular currencies are at the top of each list; use the swap button to reverse them.',
    'Read the converted amount, the exchange rate both ways and when the rates were updated.',
    'Use the quick tables to see common amounts at a glance, or select Update rates to check for newer rates.'
  ],
  sections:[
    {heading:'About the exchange rates',paragraphs:[
      'Exchange rates move all day while markets are open. The time shown under the result tells you how recent the rate is. Different websites use different data providers and update times, so their rates can differ slightly, usually by a fraction of a percent.',
      'The rate you get from a bank, card or money changer includes their margin or fee, so it is normally a little worse than the mid-market rate shown here.'
    ]}
  ],
  faqs:[
    ['Is the Pakistani rupee (PKR) included?','Yes. PKR is included along with AED, SAR, QAR, INR, BDT and more than 160 currencies in total.'],
    ['How often are rates updated?','Rates are refreshed automatically, and you can select Update rates to check for newer ones.'],
    ['Why is the rate different from Google or my bank?','Google and other sites use their own data providers and update at different moments, so small differences are normal. Banks and money changers also add a margin to the mid-market rate.'],
    ['Where do the rates come from?','From a currency data provider such as Open Exchange Rates or ExchangeRate-API. Editgoo shows the rates as received and does not add a margin.'],
    ['Does it work offline?','If you have used it recently, the last saved rates are shown with a notice when the rate service cannot be reached.']
  ],
  related:['loan-calculator','percentage-calculator','invoice-generator'],
  aside:[
    '160+ currencies including PKR.',
    'Mid-market rates with the update time.',
    'Planning a loan? Try the [Loan Calculator](/loan-calculator).'
  ]
};
export default content;
