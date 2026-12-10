import {guides} from '../lib/guides';

const editorialPaths=new Set(['/blog',...guides.map(guide=>'/guides/'+guide.slug)]);

const adDocument=`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Advertisement</title>
  <script>var infolinks_pid = 3450475; var infolinks_wsid = 0;</script>
  <script defer referrerpolicy="no-referrer" src="https://resources.infolinks.com/js/infolinks_main.js"></script>
</head>
<body></body>
</html>`;

// Mount once in the approved editorial page after a CMP grants advertising consent.
// The existing analytics preference is not an advertising consent signal.
export default function InfolinksAds({path,advertisingConsent}:{path:string;advertisingConsent:boolean}){
  if(process.env.EDITGOO_INFOLINKS_ENABLED!=='true'||advertisingConsent!==true||!editorialPaths.has(path))return null;

  return <iframe
    title="Advertisement"
    sandbox="allow-scripts"
    referrerPolicy="no-referrer"
    loading="lazy"
    srcDoc={adDocument}
  />;
}
