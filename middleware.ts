import {NextResponse,type NextRequest} from 'next/server';
import {adminRewrite} from './lib/admin/path';
import {prefersMarkdown} from './lib/markdown-accept';
import {publicMarkdownResponse} from './lib/public-markdown';
import {directoryTools} from './lib/directory';
import {guides} from './lib/guides';
import {catalogSections,contentPages} from './lib/site-pages';

const markdownPaths=new Set([
  '/','/tools','/blog','/pricing',
  ...Object.keys(contentPages).map(key=>'/'+key),
  ...Object.keys(catalogSections).map(key=>'/'+key),
  ...directoryTools.map(tool=>tool.path),
  ...guides.map(guide=>'/guides/'+guide.slug),
]);

// Vulnerability scanners probe these paths constantly. Answer with a cheap 404 before they reach
// the dynamic [section] route, so they never trigger page rendering or fill the ISR cache.
const PROBE_PREFIX=/^\/(?:wp-admin|wp-login|wp-content|wp-includes|wp-json|wordpress|wp|xmlrpc|phpmyadmin|pma|myadmin|cgi-bin|vendor\/phpunit|\.env|\.git|\.svn|\.hg|\.aws|\.ssh|\.vscode|\.idea|\.DS_Store|server-status|actuator|boaform|HNAP1)(?:[/.]|$)/i;
const PROBE_EXTENSION=/\.(?:php\d?|phtml|asp|aspx|jsp|cgi|pl|sql|bak|old|swp|ini|env|log)$/i;

export function middleware(request:NextRequest){
  const path=request.nextUrl.pathname;
  if(path==='/admin'||path.startsWith('/admin/')||PROBE_PREFIX.test(path)||PROBE_EXTENSION.test(path)){
    return new NextResponse('Not found',{status:404,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','X-Robots-Tag':'noindex'}});
  }
  const admin=adminRewrite(path);
  if(admin)return NextResponse.rewrite(new URL(admin,request.url));
  if(!markdownPaths.has(path))return NextResponse.next();
  const flightRequest=request.headers.has('x-editgoo-flight')||request.nextUrl.searchParams.has('_rsc')||
    request.headers.has('rsc')||request.headers.has('next-router-state-tree');
  if(request.method==='GET'&&!flightRequest&&prefersMarkdown(request.headers.get('accept'))){
    // Return the selected representation without forwarding the path through a proxy rewrite.
    return publicMarkdownResponse(path);
  }
  return NextResponse.next({headers:{'X-Editgoo-Negotiated':'1'}});
}

export const config={
  // Skip framework assets, API routes and the large static model/engine files.
  matcher:['/((?!_next/static|_next/image|api/|engines/|models/|licenses/|brand/).*)'],
};
