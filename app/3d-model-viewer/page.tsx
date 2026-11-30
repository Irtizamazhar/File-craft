import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import ModelViewer from '@/components/new-tools/3d-model-viewer/ModelViewer';

const slug='3d-model-viewer';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><ModelViewer/></NewToolPage>;
}
