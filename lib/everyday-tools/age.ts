/**
 * Calendar age maths on plain year/month/day numbers. No Date objects or time zones are involved, so a birth date
 * never shifts by a day. Day counts use the proleptic Gregorian calendar (days-from-civil algorithm).
 * When the birth day does not exist in a month (the 31st, or 29 February), that month's last day is used.
 */
export type CalendarDate={y:number;m:number;d:number};
export type AgeResult={
  ok:true;years:number;months:number;days:number;totalMonths:number;totalWeeks:number;totalDays:number;
  birthdayToday:boolean;nextBirthday:CalendarDate;daysToBirthday:number;untilBirthday:{months:number;days:number};turning:number;bornWeekday:string;nextWeekday:string;
}|{ok:false;error:string};

const WEEKDAYS=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
export const isLeapYear=(y:number)=>(y%4===0&&y%100!==0)||y%400===0;
export function daysInMonth(y:number,m:number){return m===2?(isLeapYear(y)?29:28):[4,6,9,11].includes(m)?30:31}

/** Days since 1970-01-01. */
export function dayNumber({y,m,d}:CalendarDate){
  const year=m<=2?y-1:y;
  const era=Math.floor(year/400);
  const yoe=year-era*400;
  const doy=Math.floor((153*(m>2?m-3:m+9)+2)/5)+d-1;
  const doe=yoe*365+Math.floor(yoe/4)-Math.floor(yoe/100)+doy;
  return era*146097+doe-719468;
}
export const weekday=(date:CalendarDate)=>WEEKDAYS[((dayNumber(date)%7)+11)%7];
export const compareDates=(a:CalendarDate,b:CalendarDate)=>dayNumber(a)-dayNumber(b);

/** Parses the YYYY-MM-DD value of an <input type="date">. */
export function parseIsoDate(value:string):CalendarDate|null{
  const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if(!match)return null;
  const [y,m,d]=match.slice(1).map(Number);
  if(y<1000||m<1||m>12||d<1||d>daysInMonth(y,m))return null;
  return {y,m,d};
}
export const toIsoDate=({y,m,d}:CalendarDate)=>`${String(y).padStart(4,'0')}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;

/** Adds whole months, clamping the day to the end of the target month (31 January + 1 month = 28 or 29 February). */
export function addMonths(date:CalendarDate,count:number):CalendarDate{
  const index=date.y*12+(date.m-1)+count;
  const y=Math.floor(index/12),m=index-y*12+1;
  return {y,m,d:Math.min(date.d,daysInMonth(y,m))};
}

/** Whole months from `from` to `to` (to >= from) and the days left over. */
export function monthsAndDays(from:CalendarDate,to:CalendarDate){
  let months=(to.y-from.y)*12+(to.m-from.m);
  if(compareDates(addMonths(from,months),to)>0)months--;
  return {months,days:dayNumber(to)-dayNumber(addMonths(from,months))};
}

export function calculateAge(birth:CalendarDate,on:CalendarDate):AgeResult{
  if(compareDates(birth,on)>0)return {ok:false,error:'The date of birth is after the date you are calculating the age on.'};
  const {months:totalMonths,days}=monthsAndDays(birth,on);
  const years=Math.floor(totalMonths/12);
  const totalDays=dayNumber(on)-dayNumber(birth);
  const birthdayToday=totalMonths%12===0&&days===0&&totalDays>0;
  const turning=birthdayToday?years:years+1;
  const nextBirthday=birthdayToday?on:addMonths(birth,12*(years+1));
  const until=monthsAndDays(on,nextBirthday);
  return {
    ok:true,years,months:totalMonths%12,days,totalMonths,totalWeeks:Math.floor(totalDays/7),totalDays,
    birthdayToday,nextBirthday,daysToBirthday:dayNumber(nextBirthday)-dayNumber(on),untilBirthday:until,turning,
    bornWeekday:weekday(birth),nextWeekday:weekday(nextBirthday)
  };
}

export function formatCalendarDate(date:CalendarDate){
  const month=['January','February','March','April','May','June','July','August','September','October','November','December'][date.m-1];
  return `${date.d} ${month} ${date.y}`;
}
