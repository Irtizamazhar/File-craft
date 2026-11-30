import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import ResumeBuilder from '@/components/new-tools/resume-builder/ResumeBuilder';

const slug='resume-builder';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><ResumeBuilder/></NewToolPage>;
}
