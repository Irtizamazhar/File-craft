import {NextRequest,NextResponse} from 'next/server';
import type {RowDataPacket} from 'mysql2';
import {currentUser} from '@/lib/auth';
import {database} from '@/lib/db';
import {failJson,unexpected} from '@/lib/http';
import {chatbotsEnabled} from '@/lib/chatbot/server/ai';
import {dailyReplyLimit} from '@/lib/chatbot/server/usage';

export const runtime='nodejs';
export const dynamic='force-dynamic';

const DAYS="BETWEEN UTC_DATE()-INTERVAL 29 DAY AND UTC_DATE()";

/** A report from tables added later; null until sql/schema.sql has been applied, so the older reports still load. */
async function optional<T>(report:()=>Promise<T>):Promise<T|null>{
  try{return await report()}
  catch(error){if((error as {code?:string}).code==='ER_NO_SUCH_TABLE')return null;throw error}
}
const rowsOf=async(sql:string,values:(string|number)[]=[])=>(await database().execute<RowDataPacket[]>(sql,values))[0];

const failureReport=()=>optional(async()=>(await rowsOf(`SELECT tool,SUM(failures) AS count FROM tool_failure_days WHERE day ${DAYS} GROUP BY tool ORDER BY count DESC,tool LIMIT 10`))
  .map(row=>({tool:String(row.tool),count:Number(row.count)})));

const extensionReport=()=>optional(async()=>{
  const activations=await rowsOf('SELECT slug,COUNT(*) AS count FROM extension_activations GROUP BY slug');
  const used=await rowsOf(`SELECT slug,COUNT(DISTINCT user_id) AS accounts,COUNT(*) AS days FROM extension_usage_days WHERE day ${DAYS} GROUP BY slug`);
  const bySlug=new Map<string,{slug:string;activations:number;accounts:number;days:number}>();
  const entry=(slug:string)=>bySlug.get(slug)??bySlug.set(slug,{slug,activations:0,accounts:0,days:0}).get(slug)!;
  for(const row of activations)entry(String(row.slug)).activations=Number(row.count);
  for(const row of used)Object.assign(entry(String(row.slug)),{accounts:Number(row.accounts),days:Number(row.days)});
  return [...bySlug.values()].sort((a,b)=>b.days-a.days||b.activations-a.activations||a.slug.localeCompare(b.slug)).slice(0,10);
});

const chatbotReport=()=>optional(async()=>{
  const limit=dailyReplyLimit();
  const [bots]=await rowsOf("SELECT COUNT(*) AS total,COALESCE(SUM(status='published'),0) AS published,COALESCE(SUM(created_at>=UTC_DATE()-INTERVAL 29 DAY),0) AS created FROM chatbots");
  const [today]=await rowsOf("SELECT COUNT(*) AS accounts,COALESCE(SUM(used>=?),0) AS reached FROM (SELECT COUNT(*) AS used FROM chatbot_replies WHERE day=UTC_DATE() AND status='done' GROUP BY user_id) t",[limit]);
  const replies=await rowsOf(`SELECT DATE_FORMAT(day,'%Y-%m-%d') AS d,COUNT(*) AS count,COUNT(DISTINCT user_id) AS accounts FROM chatbot_replies WHERE day ${DAYS} AND status='done' GROUP BY d ORDER BY d DESC`);
  return {available:chatbotsEnabled(),limit,total:Number(bots.total),published:Number(bots.published),created:Number(bots.created),accountsToday:Number(today.accounts),atLimitToday:Number(today.reached),
    replies:replies.map(row=>({day:String(row.d),count:Number(row.count),accounts:Number(row.accounts)}))};
});

export async function GET(req:NextRequest){
  try{
    const user=await currentUser(req);
    if(user?.role!=='admin')return failJson('Admin access required.',403);
    const db=database();
    const [[totals]]=await db.query<RowDataPacket[]>(`SELECT
      (SELECT COUNT(*) FROM users) AS users,
      (SELECT COUNT(*) FROM activity) AS activities,
      (SELECT COUNT(*) FROM contact_messages) AS messages`);
    const [[active]]=await db.query<RowDataPacket[]>(`SELECT
      COUNT(DISTINCT CASE WHEN created_at>=UTC_DATE() THEN user_id END) AS daily,
      COUNT(DISTINCT user_id) AS monthly
      FROM activity WHERE created_at>=UTC_DATE()-INTERVAL 29 DAY AND created_at<UTC_DATE()+INTERVAL 1 DAY`);
    const [tools]=await db.query<RowDataPacket[]>(`SELECT tool,COUNT(*) AS count FROM activity
      WHERE created_at>=UTC_DATE()-INTERVAL 29 DAY AND created_at<UTC_DATE()+INTERVAL 1 DAY
      GROUP BY tool ORDER BY count DESC,tool ASC LIMIT 10`);
    const [trend]=await db.query<RowDataPacket[]>(`SELECT DATE_FORMAT(created_at,'%Y-%m-%d') AS day,COUNT(*) AS count
      FROM activity WHERE created_at>=UTC_DATE()-INTERVAL 29 DAY AND created_at<UTC_DATE()+INTERVAL 1 DAY
      GROUP BY day ORDER BY day DESC`);
    const [failures,extensions,chatbots]=await Promise.all([failureReport(),extensionReport(),chatbotReport()]);
    return NextResponse.json({
      failures,extensions,chatbots,
      users:Number(totals.users),activities:Number(totals.activities),messages:Number(totals.messages),
      dailyActive:Number(active.daily),monthlyActive:Number(active.monthly),
      popular:tools.map(row=>({tool:String(row.tool),count:Number(row.count)})),
      trend:trend.map(row=>({day:String(row.day),count:Number(row.count)})),
    },{headers:{'Cache-Control':'private, no-store'}});
  }catch(error){return unexpected(error)}
}
