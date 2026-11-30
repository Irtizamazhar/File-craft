import type {ToolContent} from './types';

const content:ToolContent={
  title:'Free Resume Builder - Templates, Live Preview & PDF',
  metaDescription:'Write your resume or CV with three professional templates, see every page update as you type and download a PDF with real, selectable text. No sign-up needed.',
  h1:'Resume Builder',
  applicationCategory:'BusinessApplication',
  features:['Classic, Modern and Compact two-column templates','Experience, education, skills, projects, certifications, languages and custom sections','Add, remove and reorder sections and entries','Live page-by-page preview with A4 or US Letter paper','PDF download with selectable text','Save and import your resume as JSON','Draft saved in your browser'],
  intro:[
    'A good resume is clear, consistent and easy to scan. The Resume Builder takes care of the layout so you can concentrate on the content: fill in your details, choose a template and accent colour, and the preview shows exactly how each page will look, including where lines wrap and where a new page starts.',
    'When you are happy, download a PDF. The text in the PDF is real text, not a picture, so recruiters can search and copy it and applicant tracking systems can read it. The builder runs in your browser and nothing you type is uploaded.'
  ],
  howToHeading:'How to make a resume',
  steps:[
    'Start from the example or select Start blank, then enter your name, job title and contact details.',
    'Fill in each section. Write one achievement per line in the experience boxes; each line becomes a bullet point.',
    'Use the arrows to put sections and entries in the order that suits you, remove what you do not need and add sections such as Projects or Certifications.',
    'Choose a template, accent colour, font and paper size, and check every page in the preview.',
    'Select Download PDF. Use Save as JSON if you want to come back and edit the resume later.'
  ],
  sections:[
    {heading:'Which template should I choose?',list:[
      'Classic: a single column with a centred header. It is the safest choice when you apply through online job portals, because applicant tracking systems read it in the right order.',
      'Modern: a single column with a coloured header band, for a little more personality while keeping the same reading order.',
      'Compact: two columns, with contact details, skills, languages and certifications in a side column. It fits more on a page, but some older tracking systems read columns less reliably.'
    ]},
    {heading:'Tips for a stronger resume',list:[
      'Lead each bullet with an action and a result, for example “Cut report preparation time by 40% by automating the monthly export”.',
      'Keep it to one or two pages for most roles, and put the most relevant experience first.',
      'Match the job title and the skills to the wording in the job advert where it is true for you.',
      'Use a professional email address and check spelling, dates and phone number before you send it.'
    ]},
    {heading:'Fonts and special characters',paragraphs:['The PDF uses the standard Helvetica and Times fonts, which every PDF reader has, so the file is small and looks the same everywhere. These fonts cover English and most Western European letters. If you type characters they cannot show, such as Chinese, Arabic or some Eastern European letters, the builder lists them: accented letters lose the accent and other characters appear as “?”. Need a different document? Try the [Invoice Generator](/invoice-generator), or check your text length with the [Word Counter](/word-counter).']}
  ],
  faqs:[
    ['Is the Resume Builder really free?','Yes. You can create, download and re-edit as many resumes as you like without an account or a watermark.'],
    ['Is my information private?','Your resume is built in your browser. Nothing you type is sent to Editgoo. A draft is saved in this browser’s local storage so it is still there when you come back; use Start blank to replace it, or clear your browser’s site data to remove it.'],
    ['Will applicant tracking systems read my PDF?','The PDF contains real text in standard fonts, which tracking systems can read. The single-column Classic and Modern templates keep the reading order simplest. No tool can guarantee how every tracking system scores a resume.'],
    ['How do I edit my resume later?','Your draft stays in this browser automatically. To edit on another device or keep a backup, select Save as JSON, then use Import JSON on the other device.'],
    ['Can I add a photo?','Not at the moment. Many employers, especially in the UK and US, prefer resumes without photos to reduce bias.'],
    ['What is the difference between a resume and a CV?','In the US, a resume is a short summary of your experience and a CV is a long academic record. In the UK and much of Europe, “CV” means the short document. The builder works for both.']
  ],
  related:['invoice-generator','word-counter','sign-pdf'],
  aside:['Three professional templates with live preview.','PDF with real, selectable text.','A4 or US Letter paper.','Your draft stays in your browser.']
};
export default content;
