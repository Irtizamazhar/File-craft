import {
  Timer,Watch,Calculator,Ruler,Binary,Radio,Code,GraduationCap,Percent,Mouse,MonitorCheck,Type,Youtube,Award,ChartColumn,
  Barcode,ScanQrCode,FolderArchive,PackageOpen,FilePenLine,BookOpen,PenTool,Box,FileSpreadsheet,FileUser,Workflow,Presentation,
  SquareFunction,Quote,Globe,Eraser,ShoppingBag,Sticker,Network,Unlink,Film,ImagePlus,type LucideIcon
} from 'lucide-react';

/** Directory icons for the new tools (lib/new-tools/registry.ts). */
export const newToolIcons:Readonly<Record<string,LucideIcon>>={
  'online-timer':Timer,'online-stopwatch':Watch,'scientific-calculator':Calculator,'unit-converter':Ruler,'binary-to-text':Binary,
  'morse-code-translator':Radio,'base64-encoder-decoder':Code,'gpa-calculator':GraduationCap,'grade-calculator':Percent,
  'mouse-tester':Mouse,'dead-pixel-test':MonitorCheck,'add-text-to-image':Type,'youtube-thumbnail-maker':Youtube,
  'certificate-designer':Award,'chart-maker':ChartColumn,'favicon-generator':ImagePlus,'text-to-gif':Film,'barcode-generator':Barcode,
  'qr-code-scanner':ScanQrCode,'zip-file-creator':FolderArchive,'zip-rar-extractor':PackageOpen,'batch-file-renamer':FilePenLine,
  'epub-to-pdf':BookOpen,'png-to-svg':PenTool,'3d-model-viewer':Box,'image-to-excel':FileSpreadsheet,'resume-builder':FileUser,
  'flowchart-maker':Workflow,'presentation-maker':Presentation,'excel-formula-builder':SquareFunction,'citation-generator':Quote,
  'time-zone-converter':Globe,'ai-object-remover':Eraser,'product-photo-maker':ShoppingBag,
  'photo-to-sticker':Sticker,'sitemap-generator':Network,'broken-link-checker':Unlink
};
