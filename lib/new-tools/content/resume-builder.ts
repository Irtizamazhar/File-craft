import type {ToolContent} from './types';

const content:ToolContent={
  title:'Free Resume Builder - Create Your Resume Online',
  metaDescription:"Create a professional resume online with Editgoo's free resume builder. Customize your personal details, education, skills and work experience.",
  h1:'Free Online Resume Builder',
  applicationCategory:'BusinessApplication',
  features:['Import resume text from PDF, DOCX or TXT','112 designs across seven layouts and 16 colors','Editable and reorderable resume sections','Live A4 or US Letter preview','PDF download and JSON import/export','Draft saved in browser storage'],
  intro:['Build a resume around the role you want. Enter the details that matter for that application, choose a layout and check the page-by-page preview as you edit.'],
  howToHeading:'How to create and download a resume',
  steps:['Choose Update existing resume to upload your current resume (PDF, Word or text) and have the fields filled in, or Create custom resume to start from scratch. Add your name, contact details and target job title.','Fill in your experience, education and skills. Add projects, certifications, languages or a custom section when relevant.','Choose one of 112 designs (7 layouts in 16 colours) and adjust the accent colour, font and paper size. Reorder sections to put the strongest evidence first.','Review every preview page for spacing, dates, spelling and contact details. Download the PDF for submitting, or save a JSON copy to import and edit later.'],
  sections:[
    {heading:'Writing a first resume',paragraphs:['If you have limited paid experience, lead with relevant education, coursework, volunteering or projects. Describe what you did and what changed. A bullet such as “Coordinated weekly shifts for six volunteers” gives the reader a concrete responsibility. Use the [Word Counter](/word-counter) to check the length of a summary or bullet.']},
    {heading:'Resume versus CV',paragraphs:['Follow the application instructions. In the US, a resume usually summarises relevant qualifications for a role, while an academic CV can include a fuller record of research, teaching and publications. In the UK and many other countries, CV often means the shorter job application document.']},
    {heading:'Review the PDF before sending',paragraphs:['On smaller screens, the live preview sits above the editing form. Check the exported PDF in your reader, especially line breaks, page breaks and any characters flagged by the font check. If an application asks for one PDF containing your resume and supporting documents, use [Merge PDF](/tools/merge-pdf).']}
  ],
  faqs:[
    ['Is PDF download free?','Yes. You can edit and download a PDF without creating an account.'],
    ['Where is my draft stored?','The editor processes your resume in your browser and saves a draft in local storage when available. On a shared device, clear this site’s browser data when you finish. Keep downloaded PDF and JSON copies private.'],
    ['Which file should I save for later editing?','Save the JSON file. Import JSON restores the editable fields and layout settings.']
  ],
  related:['word-counter','merge-pdf','sign-pdf'],
  aside:['112 designs with a live page preview.','Upload an existing PDF or Word resume to update it.','Download PDF to submit and save JSON to edit later.']
};
export default content;
