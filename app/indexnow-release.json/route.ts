import sitemap from '@/app/sitemap';
import {editgooUrl} from '@/lib/seo';
import {sitePublic,siteUrl} from '@/lib/site';

export const dynamic='force-static';

// Read-only build attestation. No IndexNow request can originate from this route.
export function GET(){
  const release=process.env.EDITGOO_BUILD_SHA;
  if(!sitePublic||siteUrl!==editgooUrl||!release)return new Response(null,{status:404});
  const pages=sitemap().map(({url,lastModified})=>({
    url,
    version:lastModified instanceof Date?lastModified.toISOString():lastModified,
  }));
  return Response.json({release,pages},{headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex'}});
}
