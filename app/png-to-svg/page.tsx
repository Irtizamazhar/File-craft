import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import PngToSvg from '@/components/new-tools/png-to-svg/PngToSvg';

const slug='png-to-svg';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><PngToSvg/></NewToolPage>;
}
