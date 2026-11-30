import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import FaviconGenerator from '@/components/new-tools/favicon-generator/FaviconGenerator';

const slug='favicon-generator';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><FaviconGenerator/></NewToolPage>;
}
