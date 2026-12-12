/**
 * The Pro memberships on sale (client-safe). Each is one payment that adds its months to the user's Pro
 * (lib/plan.ts extendPro); nothing renews by itself. Prices are in USD and must match the Lemon Squeezy variants.
 */
export type ProPlanId='pro'|'pro-3m';
export type ProPlan={id:ProPlanId;months:number;price:string;label:string};

export const PRO_PLANS:Record<ProPlanId,ProPlan>={
  pro:{id:'pro',months:1,price:'3.99',label:'1 month'},
  'pro-3m':{id:'pro-3m',months:3,price:'9.99',label:'3 months'},
};
export const PRO_PLAN_IDS=Object.keys(PRO_PLANS) as ProPlanId[];

/** The plan for an id from a request or a stored row; anything unknown is the one-month plan. */
export const proPlan=(id:unknown):ProPlan=>PRO_PLANS[id==='pro-3m'?'pro-3m':'pro'];

/** "$3.99 / month" or "$9.99 / 3 months". */
export const priceLine=(plan:ProPlan)=>`$${plan.price} / ${plan.months===1?'month':plan.months+' months'}`;

/** Whole-percent saving of a longer plan against buying single months. */
export function savingPercent(plan:ProPlan){
  const monthly=Number(PRO_PLANS.pro.price)*plan.months;
  return Math.floor((1-Number(plan.price)/monthly)*100);
}
