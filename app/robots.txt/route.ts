import {sitePublic,siteUrl} from '@/lib/site';

// Match the former metadata route's static generation and cache policy.
export const dynamic='force-static';

const publicRestrictions=['/dashboard/','/admin/','/api/','/login','/register'];
const contentSignal='Content-Signal: search=yes, ai-input=yes, ai-train=no';

export function GET(){
  const lines=['User-Agent: *'];
  if(sitePublic){
    lines.push('Allow: /',...publicRestrictions.map(path=>'Disallow: '+path));
    // Set this flag only after explicit owner approval.
    if(process.env.EDITGOO_CONTENT_SIGNAL_APPROVED==='true')lines.push(contentSignal);
    lines.push('',`Sitemap: ${siteUrl}/sitemap.xml`);
  }else{
    lines.push('Disallow: /','');
  }
  return new Response(lines.join('\n')+'\n',{headers:{
    'Content-Type':'text/plain',
    'Cache-Control':'public, max-age=0, must-revalidate',
  }});
}
