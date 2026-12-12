import {NextRequest,NextResponse} from 'next/server';
import type {RowDataPacket} from 'mysql2';
import {database} from '@/lib/db';
import {currentUser} from '@/lib/auth';
import {unexpected} from '@/lib/http';
import {billingConfig,purchasablePlans} from '@/lib/billing/lemonsqueezy';
import {instantUpgradeEnabled} from '@/lib/billing/instant';
import {getUserPlan} from '@/lib/plan';
export const dynamic='force-dynamic';
export async function GET(req:NextRequest){try{
 const user=await currentUser(req);
 const [plans]=await database().query<RowDataPacket[]>('SELECT id,name,enabled,max_file_bytes,max_task_bytes,max_files FROM subscription_plans ORDER BY max_file_bytes,id');
 let currentPlan='free';
 let proExpiresAt:string|null=null;
 if(user){const plan=await getUserPlan(user.id);currentPlan=plan.plan;proExpiresAt=plan.proExpiresAt}
 return NextResponse.json({plans,currentPlan,proExpiresAt,authenticated:!!user,purchasesEnabled:!!billingConfig(),proPlans:instantUpgradeEnabled()?['pro','pro-3m']:purchasablePlans(),instantUpgrade:instantUpgradeEnabled(),limitsEnforcement:'Browser resource limits; no server document processing or paid usage metering.'},{headers:{'Cache-Control':'no-store'}});
}catch(e){return unexpected(e)}}
