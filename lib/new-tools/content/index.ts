import type {ToolContent} from './types';
import c_ai_chatbot_builder from './ai-chatbot-builder';
import c_chat_with_pdf from './chat-with-pdf';
import c_pdf_summarizer from './pdf-summarizer';
import c_presentation_generator from './presentation-generator';
import c_online_timer from './online-timer';
import c_online_stopwatch from './online-stopwatch';
import c_scientific_calculator from './scientific-calculator';
import c_unit_converter from './unit-converter';
import c_binary_to_text from './binary-to-text';
import c_morse_code_translator from './morse-code-translator';
import c_base64_encoder_decoder from './base64-encoder-decoder';
import c_gpa_calculator from './gpa-calculator';
import c_grade_calculator from './grade-calculator';
import c_mouse_tester from './mouse-tester';
import c_dead_pixel_test from './dead-pixel-test';
import c_add_text_to_image from './add-text-to-image';
import c_youtube_thumbnail_maker from './youtube-thumbnail-maker';
import c_certificate_designer from './certificate-designer';
import c_chart_maker from './chart-maker';
import c_favicon_generator from './favicon-generator';
import c_text_to_gif from './text-to-gif';
import c_barcode_generator from './barcode-generator';
import c_qr_code_scanner from './qr-code-scanner';
import c_zip_file_creator from './zip-file-creator';
import c_zip_rar_extractor from './zip-rar-extractor';
import c_batch_file_renamer from './batch-file-renamer';
import c_epub_to_pdf from './epub-to-pdf';
import c_png_to_svg from './png-to-svg';
import c_3d_model_viewer from './3d-model-viewer';
import c_image_to_excel from './image-to-excel';
import c_resume_builder from './resume-builder';
import c_flowchart_maker from './flowchart-maker';
import c_presentation_maker from './presentation-maker';
import c_excel_formula_builder from './excel-formula-builder';
import c_citation_generator from './citation-generator';
import c_time_zone_converter from './time-zone-converter';
import c_ai_object_remover from './ai-object-remover';
import c_product_photo_maker from './product-photo-maker';
import c_photo_to_sticker from './photo-to-sticker';
import c_sitemap_generator from './sitemap-generator';
import c_broken_link_checker from './broken-link-checker';
import c_font_generator from './font-generator';
import c_spell_checker from './spell-checker';
import c_world_clock from './world-clock';
import c_text_difference_checker from './text-difference-checker';
import c_loan_calculator from './loan-calculator';
import c_avatar_maker from './avatar-maker';
import c_online_ruler from './online-ruler';
import c_currency_converter from './currency-converter';
import c_what_is_my_ip from './what-is-my-ip';
import c_website_outage_checker from './website-outage-checker';
import c_dns_checker from './dns-checker';

/** Page content for every new tool, keyed by slug (one file per tool in this folder). */
export const newToolContent:Readonly<Record<string,ToolContent>>={
  'online-timer':c_online_timer,
  'online-stopwatch':c_online_stopwatch,
  'scientific-calculator':c_scientific_calculator,
  'unit-converter':c_unit_converter,
  'binary-to-text':c_binary_to_text,
  'morse-code-translator':c_morse_code_translator,
  'base64-encoder-decoder':c_base64_encoder_decoder,
  'gpa-calculator':c_gpa_calculator,
  'grade-calculator':c_grade_calculator,
  'mouse-tester':c_mouse_tester,
  'dead-pixel-test':c_dead_pixel_test,
  'add-text-to-image':c_add_text_to_image,
  'youtube-thumbnail-maker':c_youtube_thumbnail_maker,
  'certificate-designer':c_certificate_designer,
  'chart-maker':c_chart_maker,
  'favicon-generator':c_favicon_generator,
  'text-to-gif':c_text_to_gif,
  'barcode-generator':c_barcode_generator,
  'qr-code-scanner':c_qr_code_scanner,
  'zip-file-creator':c_zip_file_creator,
  'zip-rar-extractor':c_zip_rar_extractor,
  'batch-file-renamer':c_batch_file_renamer,
  'epub-to-pdf':c_epub_to_pdf,
  'png-to-svg':c_png_to_svg,
  '3d-model-viewer':c_3d_model_viewer,
  'image-to-excel':c_image_to_excel,
  'resume-builder':c_resume_builder,
  'flowchart-maker':c_flowchart_maker,
  'presentation-maker':c_presentation_maker,
  'excel-formula-builder':c_excel_formula_builder,
  'citation-generator':c_citation_generator,
  'time-zone-converter':c_time_zone_converter,
  'ai-object-remover':c_ai_object_remover,
  'product-photo-maker':c_product_photo_maker,
  'photo-to-sticker':c_photo_to_sticker,
  'sitemap-generator':c_sitemap_generator,
  'broken-link-checker':c_broken_link_checker,
  'font-generator':c_font_generator,
  'spell-checker':c_spell_checker,
  'world-clock':c_world_clock,
  'text-difference-checker':c_text_difference_checker,
  'loan-calculator':c_loan_calculator,
  'avatar-maker':c_avatar_maker,
  'online-ruler':c_online_ruler,
  'currency-converter':c_currency_converter,
  'what-is-my-ip':c_what_is_my_ip,
  'website-outage-checker':c_website_outage_checker,
  'dns-checker':c_dns_checker,
  'ai-chatbot-builder':c_ai_chatbot_builder,
  'chat-with-pdf':c_chat_with_pdf,
  'pdf-summarizer':c_pdf_summarizer,
  'presentation-generator':c_presentation_generator
};

export function contentFor(slug:string){
  const content=newToolContent[slug];
  if(!content)throw Error('No page content for new tool '+slug);
  return content;
}
