import {publicMarkdown} from '@/lib/public-markdown';
import {prefersMarkdown} from '@/lib/markdown-accept';

export function GET(request:Request){
  const path=new URL(request.url).searchParams.get('path');
  const body=path&&path.length<=180&&prefersMarkdown(request.headers.get('accept'))?publicMarkdown(path):undefined;
  if(!body)return new Response(null,{status:404,headers:{'Cache-Control':'no-store','Vary':'Accept'}});
  return new Response(body+'\n',{headers:{
    'Content-Type':'text/markdown; charset=utf-8','Cache-Control':'no-store','Vary':'Accept',
    'X-Robots-Tag':'noindex',
  }});
}
