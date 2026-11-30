import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import ZipRarExtractor from '@/components/new-tools/zip-rar-extractor/ZipRarExtractor';

const slug='zip-rar-extractor';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><ZipRarExtractor/></NewToolPage>;
}
