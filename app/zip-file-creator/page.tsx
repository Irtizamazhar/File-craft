import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import ZipFileCreator from '@/components/new-tools/zip-file-creator/ZipFileCreator';

const slug='zip-file-creator';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><ZipFileCreator/></NewToolPage>;
}
