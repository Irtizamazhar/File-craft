// Explicit UTC revisions for meaningful public content changes. Use the verified
// content revision time, not the build or deployment time.
const priorityToolSeo='2026-11-29T08:00:24Z'; // 458e2a7
const guideLinks='2026-11-29T09:32:04Z'; // a447e97

const supportEmailUpdate='2026-11-29T10:20:24Z';

const phaseFiveToolSeo='2026-11-30T16:36:02Z';

const phaseSevenBToolSeo='2026-12-03';
const phaseEightToolSeo='2026-12-04';
const phaseTenAToolSeo='2026-12-07';
const phaseElevenBToolSeo='2026-12-09';
const freeBetaUpdate='2026-12-20';

export const contentRevisions:Readonly<Partial<Record<string,string>>>={
  '/presentation-generator':freeBetaUpdate,
  '/ai-image-upscaler':freeBetaUpdate,
  '/ai-photo-enhancer':freeBetaUpdate,
  '/tools/extract-pdf-pages':'2026-12-10',
  '/tools/remove-blank-pages':'2026-12-10',
  '/tools/pdf-to-text':'2026-12-10',
  '/tools/pdf-to-png':'2026-12-10',
  '/tools/pdf-to-excel':'2026-12-10',
  '/tools/image-to-pdf':'2026-12-10',
  '/tools/png-to-webp':'2026-12-10',
  '/tools/png-to-jpg':'2026-12-10',
  '/tools/rotate-image':'2026-12-10',
  '/pdf-tools':'2026-12-10',
  '/image-tools':'2026-12-10',
  '/document-tools':'2026-12-10',
  '/convert-tools':'2026-12-10',
  '/spell-checker':phaseElevenBToolSeo,
  '/zip-file-creator':phaseElevenBToolSeo,
  '/invoice-generator':phaseElevenBToolSeo,
  '/flowchart-maker':phaseElevenBToolSeo,
  '/website-outage-checker':phaseElevenBToolSeo,
  '/audio-to-text':phaseElevenBToolSeo,
  '/dns-checker':phaseElevenBToolSeo,
  '/dead-pixel-test':phaseElevenBToolSeo,
  '/presentation-maker':phaseElevenBToolSeo,
  '/avatar-maker':phaseElevenBToolSeo,
  '/sign-pdf':phaseTenAToolSeo,
  '/citation-generator':phaseTenAToolSeo,
  '/mouse-tester':phaseTenAToolSeo,
  '/gif-maker':'2026-12-04',
  '/scientific-calculator':phaseEightToolSeo,
  '/online-timer':phaseEightToolSeo,
  '/online-stopwatch':phaseEightToolSeo,
  '/resume-builder':'2026-12-06', // ee7823f
  '/webp-to-png':phaseEightToolSeo,
  '/word-counter':phaseSevenBToolSeo,
  '/tools/split-pdf':phaseSevenBToolSeo,
  '/mp4-to-mp3':phaseSevenBToolSeo,
  '/heic-to-jpg':phaseSevenBToolSeo,
  '/tools/webp-to-jpg':phaseSevenBToolSeo,
  '/qr-code-scanner':'2026-12-03T17:04:27Z',
  '/tools/jpg-to-pdf':phaseFiveToolSeo,
  '/tools/pdf-to-jpg':phaseFiveToolSeo,
  '/tools/docx-to-pdf':phaseFiveToolSeo,
  '/tools/merge-pdf':phaseFiveToolSeo,
  '/tools/resize-image':phaseFiveToolSeo,
  '/contact':supportEmailUpdate,
  '/privacy':supportEmailUpdate,
  '/terms':supportEmailUpdate,
  '/blog':'2026-12-11',
  '/edit-pdf':guideLinks,
  '/image-to-text':guideLinks,
  '/internet-speed-test':guideLinks,
  '/qr-code-generator':guideLinks,
  '/typing-test':guideLinks,
  '/remove-background':priorityToolSeo,
  '/tools/compress-image':priorityToolSeo,
  '/tools/compress-pdf':priorityToolSeo,
  '/tools/pdf-to-word':priorityToolSeo,
  '/video-compressor':priorityToolSeo,
};
