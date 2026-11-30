import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import QrCodeScanner from '@/components/new-tools/qr-code-scanner/QrCodeScanner';

const slug='qr-code-scanner';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><QrCodeScanner/></NewToolPage>;
}
