import {serverCard} from '@/lib/mcp-discovery';
export function GET(){
  return Response.json(serverCard,{headers:{'Content-Type':'application/mcp-server-card+json','Cache-Control':'public, max-age=300'}});
}
