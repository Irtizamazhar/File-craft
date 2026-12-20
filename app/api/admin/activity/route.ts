import {NextRequest,NextResponse} from 'next/server';import type {RowDataPacket} from 'mysql2';
import {adminDenied,adminUser} from '@/lib/admin/session';import {database} from '@/lib/db';import {unexpected} from '@/lib/http';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(req:NextRequest){try{if(!await adminUser(req))return adminDenied();const [rows]=await database().query<RowDataPacket[]>('SELECT id,tool,status,created_at AS createdAt FROM activity ORDER BY created_at DESC LIMIT 40');return NextResponse.json({jobs:rows},{headers:{'Cache-Control':'private, no-store','X-Robots-Tag':'noindex'}})}catch(e){return unexpected(e)}}
