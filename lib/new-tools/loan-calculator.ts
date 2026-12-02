/**
 * Loan Calculator: fixed-rate instalment (EMI) loans with monthly payments and an amortization schedule.
 * Amounts are kept to the cent at every step, so the schedule adds up exactly and the last payment clears the balance.
 * Pure functions, no I/O.
 */
export type LoanInput={principal:number;annualRate:number;months:number;extraMonthly?:number};
export type ScheduleRow={month:number;payment:number;principal:number;interest:number;extra:number;balance:number};
export type LoanResult={emi:number;totalInterest:number;totalPayment:number;months:number;rows:ScheduleRow[];interestSaved:number;monthsSaved:number};

export const LIMITS={maxPrincipal:1e12,maxRate:100,maxMonths:600};
const cents=(value:number)=>Math.round(value*100)/100;

/** The fixed monthly instalment: P·r·(1+r)^n / ((1+r)^n − 1), or P/n at 0 %. Not rounded. */
export function monthlyPayment(principal:number,annualRate:number,months:number){
  const r=annualRate/12/100;
  if(r===0)return principal/months;
  const f=Math.pow(1+r,months);
  return principal*r*f/(f-1);
}

export function validateLoan(input:LoanInput):string|null{
  const {principal,annualRate,months,extraMonthly=0}=input;
  if(!Number.isFinite(principal)||principal<=0)return 'Enter a loan amount greater than 0.';
  if(principal>LIMITS.maxPrincipal)return 'The loan amount is too large.';
  if(!Number.isFinite(annualRate)||annualRate<0)return 'Enter an interest rate of 0 or more.';
  if(annualRate>LIMITS.maxRate)return `Enter an interest rate up to ${LIMITS.maxRate}%.`;
  if(!Number.isInteger(months)||months<1)return 'Enter a loan term of at least 1 month.';
  if(months>LIMITS.maxMonths)return `Enter a loan term up to ${LIMITS.maxMonths/12} years.`;
  if(!Number.isFinite(extraMonthly)||extraMonthly<0)return 'Enter an extra payment of 0 or more.';
  return null;
}

function amortize(principal:number,annualRate:number,months:number,emi:number,extra:number){
  const r=annualRate/12/100;
  const rows:ScheduleRow[]=[];
  let balance=cents(principal);
  for(let month=1;balance>0&&month<=months;month++){
    const interest=cents(balance*r);
    let toPrincipal=cents(emi-interest);
    let extraPaid=cents(Math.min(extra,Math.max(0,balance-toPrincipal)));
    if(month===months||toPrincipal+extraPaid>=balance){toPrincipal=balance;extraPaid=0}
    balance=cents(balance-toPrincipal-extraPaid);
    rows.push({month,payment:cents(toPrincipal+interest),principal:toPrincipal,interest,extra:extraPaid,balance});
  }
  return rows;
}

export function calculateLoan(input:LoanInput):LoanResult{
  const {principal,annualRate,months,extraMonthly=0}=input;
  const emi=cents(monthlyPayment(principal,annualRate,months));
  const rows=amortize(principal,annualRate,months,emi,extraMonthly);
  const totalInterest=cents(rows.reduce((sum,row)=>sum+row.interest,0));
  const totalPayment=cents(rows.reduce((sum,row)=>sum+row.payment+row.extra,0));
  let interestSaved=0,monthsSaved=0;
  if(extraMonthly>0){
    const base=amortize(principal,annualRate,months,emi,0);
    interestSaved=cents(base.reduce((sum,row)=>sum+row.interest,0)-totalInterest);
    monthsSaved=base.length-rows.length;
  }
  return {emi,totalInterest,totalPayment,months:rows.length,rows,interestSaved,monthsSaved};
}

export type YearRow={year:number;payment:number;principal:number;interest:number;balance:number};
/** Totals per loan year (months 1-12 = year 1, and so on). */
export function yearlySummary(rows:readonly ScheduleRow[]):YearRow[]{
  const out:YearRow[]=[];
  for(const row of rows){
    const year=Math.ceil(row.month/12);
    let item=out[year-1];
    if(!item){item={year,payment:0,principal:0,interest:0,balance:0};out.push(item)}
    item.payment=cents(item.payment+row.payment+row.extra);
    item.principal=cents(item.principal+row.principal+row.extra);
    item.interest=cents(item.interest+row.interest);
    item.balance=row.balance;
  }
  return out;
}

/** "Month, Payment, ..." CSV of the schedule. Values are numbers only, so no spreadsheet formula can be injected. */
export function scheduleCsv(rows:readonly ScheduleRow[]){
  const lines=['Month,Payment,Principal,Interest,Extra payment,Balance'];
  for(const row of rows)lines.push([row.month,row.payment,row.principal,row.interest,row.extra,row.balance].map((n,i)=>i===0?String(n):n.toFixed(2)).join(','));
  return lines.join('\r\n')+'\r\n';
}
