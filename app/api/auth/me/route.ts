import {NextRequest,NextResponse} from 'next/server';
import type {RowDataPacket} from 'mysql2';
import {currentUser} from '@/lib/auth';
import {database} from '@/lib/db';
import {unexpected} from '@/lib/http';
import {getUserPlan} from '@/lib/plan';
export const runtime='nodejs';
export const dynamic='force-dynamic';
// `user` keeps its original shape; `account` adds the plan and the member-since date for the signed-in header and
// dashboard (null when signed out, or if those details cannot be read).
async function accountOf(userId:string){
 try{
  const [rows]=await database().execute<RowDataPacket[]>('SELECT created_at AS createdAt FROM users WHERE id=? LIMIT 1',[userId]);
  const row=rows[0];if(!row)return null;
  // Plan comes from the central helper (lib/plan.ts): Pro only while the membership has not expired.
  const plan=await getUserPlan(userId);
  return {plan:plan.plan,planName:plan.planName,proExpiresAt:plan.proExpiresAt,memberSince:row.createdAt?new Date(row.createdAt).toISOString():null};
 }catch{return null}
}
export async function GET(req:NextRequest){try{const user=await currentUser(req);return NextResponse.json({user,account:user?await accountOf(user.id):null},{headers:{'Cache-Control':'no-store'}})}catch(e){return unexpected(e)}}
