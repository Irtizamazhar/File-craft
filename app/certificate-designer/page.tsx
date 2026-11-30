import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import CertificateDesigner from '@/components/new-tools/certificate-designer/CertificateDesigner';

const slug='certificate-designer';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><CertificateDesigner/></NewToolPage>;
}
