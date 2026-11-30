import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import SitemapGenerator from '@/components/new-tools/sitemap-generator/SitemapGenerator';

const slug='sitemap-generator';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><SitemapGenerator/></NewToolPage>;
}
