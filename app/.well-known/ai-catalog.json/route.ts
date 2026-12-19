import {aiCatalog} from '@/lib/mcp-discovery';
export function GET(){
  return Response.json(aiCatalog,{headers:{'Content-Type':'application/ai-catalog+json','Cache-Control':'public, max-age=300'}});
}
