import {serverCard} from '@/lib/mcp-discovery';
export function GET(){
  return Response.json({...serverCard,capabilities:{tools:{}}},{headers:{'Cache-Control':'public, max-age=300'}});
}
