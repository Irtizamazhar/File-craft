import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import BatchFileRenamer from '@/components/new-tools/batch-file-renamer/BatchFileRenamer';

const slug='batch-file-renamer';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><BatchFileRenamer/></NewToolPage>;
}
