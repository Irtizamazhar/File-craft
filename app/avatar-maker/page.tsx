import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import AvatarMaker from '@/components/new-tools/avatar-maker/AvatarMaker';

const slug='avatar-maker';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><AvatarMaker/></NewToolPage>;
}
