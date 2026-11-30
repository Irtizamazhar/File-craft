import type {NextRequest} from 'next/server';
import {handleCrawl} from '@/lib/new-tools/server/crawl-route';

// Online Sitemap Generator: crawls one public site within safe limits (SSRF checks, robots.txt, page and time caps).
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=75;

export function POST(req:NextRequest){return handleCrawl(req,'sitemap')}
