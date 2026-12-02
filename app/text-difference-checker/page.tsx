import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import TextDifferenceChecker from '@/components/new-tools/text-difference-checker/TextDifferenceChecker';

const slug='text-difference-checker';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><TextDifferenceChecker/></NewToolPage>;
}
