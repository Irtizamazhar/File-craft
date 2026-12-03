import Link from 'next/link';
import ToolPage,{toolMetadata} from '@/components/everyday-tools/ToolPage';
import WordCounter from '@/components/everyday-tools/WordCounter';

const slug='word-counter';
const description='Count words and characters as you type or paste. Check essay and article length, compare counts with and without spaces, and estimate reading time.';
export const metadata=toolMetadata(slug,'Free Online Word Counter - Count Words & Characters',description);

const faqs:[string,string][]=[
  ['How does the word counter count words?','A word is a run of letters or numbers. Words joined by an apostrophe, hyphen or dot count once, so “don’t”, “well-known” and “3.14” are each one word. Punctuation and emoji on their own are not words. In Chinese and Japanese text, which has no spaces between words, each character counts as one word.'],
  ['Do spaces count as characters?','“Characters” counts everything you typed, including spaces and line breaks, which matches how most character limits work. “Characters without spaces” leaves out spaces, tabs and line breaks. On browsers with grapheme segmentation, a combined accent or emoji sequence counts as one visible character. Older browsers can count the parts separately.'],
  ['How is the reading time calculated?','The word count is divided by 238 words per minute, an average silent reading speed for adults reading English non-fiction. Technical or unfamiliar text takes longer to read, and speaking a text aloud is slower still, so treat the estimate as a guide.'],
  ['Why might the sentence count differ from what I expect?','A sentence ends at a full stop, question mark, exclamation mark or ellipsis followed by a space or the end of the text. Abbreviations such as “e.g.” or “Dr.” also end with a full stop, so they can add an extra sentence. Decimal numbers and web addresses are not split.'],
  ['How are paragraphs counted?','Each line that contains text counts as a paragraph, as in a word processor where pressing Enter starts a new paragraph. Empty lines are ignored, so separating paragraphs with a blank line does not change the count.'],
  ['Does punctuation or blank input affect the count?','Punctuation on its own adds no words. Empty input shows zero for every count. Spaces and blank lines still contribute to the character count that includes spaces.'],
  ['Is my text saved or uploaded?','No. The counting happens in your browser tab. Your text is not sent to Editgoo or stored, and it is gone when you close or reload the page, so copy anything you want to keep.']
];

export default function Page(){
  return <ToolPage slug={slug} heading="Free Online Word Counter" description={description} applicationCategory="UtilitiesApplication"
    features={['Live word count','Character count with and without spaces','Sentence and paragraph count','Estimated reading time','Copy and clear text, with undo']}
    faqs={faqs} related={['image-to-text','pdf-to-text','docx-to-txt']}
    article={<>
      <h2>Why count words and characters?</h2>
      <p>Many kinds of writing come with a length limit. Essays and articles usually set a word count, while form fields, social posts, text messages and search snippets usually limit characters. A word counter tells you at a glance whether you are within the limit and how much room is left, so you can trim or expand before you submit.</p>
      <h2>How to use the word counter</h2>
      <ol>
        <li>Type in the box or paste text from a document, email or web page.</li>
        <li>Read the counts beside the text. They update as you write.</li>
        <li>Edit the text until it fits your limit, then select <strong>Copy text</strong>.</li>
        <li>Select <strong>Clear text</strong> to start again. If you clear by mistake, select <strong>Undo clear</strong>.</li>
      </ol>
      <p>For example, <q>Well-known writers edit.</q> has three words. If an essay limit excludes references, paste only the main text to check it. For a form with a character limit, use the count that includes spaces unless the form says otherwise. Use the <Link href="/text-difference-checker">Text Difference Checker</Link> if you also want to see what changed between drafts.</p>
      <h2>How Editgoo counts</h2>
      <ul>
        <li><strong>Words</strong>: runs of letters or numbers. Hyphenated words and contractions count once.</li>
        <li><strong>Characters</strong>: every character, including spaces and line breaks.</li>
        <li><strong>Characters without spaces</strong>: everything except spaces, tabs and line breaks.</li>
        <li><strong>Sentences</strong>: text ending in . ! ? or … followed by a space or the end of the text.</li>
        <li><strong>Paragraphs</strong>: lines that contain text.</li>
        <li><strong>Reading time</strong>: words divided by 238 words per minute.</li>
      </ul>
      <h2>Counting text from files and images</h2>
      <p>To count the words in a document, extract its text first. Use <Link href="/tools/pdf-to-text">PDF to Text</Link> for PDFs or <Link href="/tools/docx-to-txt">DOCX to TXT</Link> for Word files, then paste the result here. For a photo or screenshot of text, use <Link href="/image-to-text">Image to Text (OCR)</Link>.</p>
      <p>Always check the exact rule of the platform or institution you are writing for. Some count only the main text and exclude titles, references or footnotes, and a few count characters differently, for example treating a line break or an emoji as two characters.</p>
    </>}
    aside={<>
      <h2>At a glance</h2>
      <p>Counts update live as you type or paste.</p>
      <p>“Characters” includes spaces; the second count does not.</p>
      <p>Reading time uses 238 words per minute.</p>
      <Link href="/image-to-text">Get text from an image →</Link>
    </>}>
    <WordCounter/>
  </ToolPage>;
}
