import {publicMarkdownResponse} from '@/lib/public-markdown';
import {prefersMarkdown} from '@/lib/markdown-accept';

export function GET(request:Request){
  return publicMarkdownResponse(prefersMarkdown(request.headers.get('accept'))?new URL(request.url).searchParams.get('path'):null);
}
