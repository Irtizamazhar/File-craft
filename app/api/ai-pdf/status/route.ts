import {NextRequest,NextResponse} from 'next/server';
import {currentUser} from '@/lib/auth';
import {unexpected} from '@/lib/http';
import {isPro} from '@/lib/plan';
import {aiConfig} from '@/lib/chatbot/server/ai';
export const runtime='nodejs';
export const dynamic='force-dynamic';
/** Whether the signed-in user can use Chat with PDF and the PDF Summarizer, and whether the AI server is set up. */
export async function GET(req:NextRequest){try{
  const user=await currentUser(req);
  if(!user)return NextResponse.json({access:'guest'},{headers:{'Cache-Control':'no-store'}});
  if(!await isPro(user.id))return NextResponse.json({access:'free'},{headers:{'Cache-Control':'no-store'}});
  return NextResponse.json({access:'pro',aiConfigured:!!aiConfig()},{headers:{'Cache-Control':'no-store'}});
}catch(e){return unexpected(e)}}
