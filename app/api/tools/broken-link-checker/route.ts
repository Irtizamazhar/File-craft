import type {NextRequest} from 'next/server';
import {handleCrawl} from '@/lib/new-tools/server/crawl-route';

// Broken Link Checker: crawls pages of one public site and checks every link found (SSRF checks, robots.txt, caps).
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=75;

export function POST(req:NextRequest){return handleCrawl(req,'links')}
