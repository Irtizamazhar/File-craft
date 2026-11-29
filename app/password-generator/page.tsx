import Link from 'next/link';
import ToolPage,{toolMetadata} from '@/components/everyday-tools/ToolPage';
import PasswordGenerator from '@/components/everyday-tools/PasswordGenerator';

const slug='password-generator';
const description='Generate strong, random passwords in your browser. Choose the length, letters, numbers and symbols, skip look-alike characters and copy with one click.';
export const metadata=toolMetadata(slug,'Password Generator - Create Strong, Random Passwords',description);

const faqs:[string,string][]=[
  ['Is this password generator safe to use?','Yes. Passwords are created in your browser with the Web Crypto API, the cryptographically secure random number generator built into modern browsers. They are not sent to Editgoo, saved or logged, so we never see them. As with any password, generate it on a device you trust.'],
  ['How long should my password be?','For accounts you keep in a password manager, 16 to 20 random characters is a strong choice, and many security guides recommend at least 12. Longer is always stronger: every extra character multiplies the number of possible passwords.'],
  ['What does “avoid look-alike characters” do?','It removes I, l, 1, O, 0 and o, which are easy to confuse in many fonts. This helps when you need to read a password aloud or type it by hand. The pool of characters becomes slightly smaller, so add a character or two to keep the same strength.'],
  ['Why are some symbols not included?','Quotes, the backslash, the backtick, the vertical bar and spaces are left out because some websites and command lines reject or misread them. The generator uses !@#$%^&*()-_=+[]{}<>?/.,:;~. You can remove more symbols with the “Exclude these characters” field.'],
  ['What does the strength rating mean?','It is the entropy of a randomly generated password: the length multiplied by log2 of the number of possible characters. For example, 16 characters drawn from 89 possible characters give about 103 bits. The rating only applies to random passwords like these; a password a person makes up with the same characters is usually far easier to guess.'],
  ['Can I create a password without symbols?','Yes. Untick Symbols and make the password a little longer. A 20-character password of letters and numbers still has about 119 bits of entropy, which is very strong.']
];

export default function Page(){
  return <ToolPage slug={slug} description={description} applicationCategory="SecurityApplication"
    features={['Cryptographically secure randomness from the Web Crypto API','Length from 4 to 128 characters','Uppercase letters, lowercase letters, numbers and symbols','Exclude characters and avoid look-alike characters','Strength estimate in bits of entropy','One-click copy']}
    faqs={faqs} related={['qr-code-generator','word-counter','age-calculator']}
    article={<>
      <h2>What makes a password strong?</h2>
      <p>A strong password is long and unpredictable. Attackers do not guess passwords one at a time by hand; they use software that tries common words, leaked passwords and every short combination. A random password defeats this because there is no pattern to exploit, and each extra character multiplies the number of possibilities. That is why a long random password is stronger than a short one full of clever substitutions such as “P@ssw0rd”.</p>
      <h2>How to use the password generator</h2>
      <ol>
        <li>Choose a length with the slider or type a number from 4 to 128.</li>
        <li>Select the character types to include: uppercase letters, lowercase letters, numbers and symbols.</li>
        <li>Optionally avoid look-alike characters, or list characters to exclude if a website does not accept them.</li>
        <li>A new password appears whenever you change a setting. Select <strong>Generate new password</strong> for another one.</li>
        <li>Select <strong>Copy password</strong> and paste it into the sign-up form or your password manager.</li>
      </ol>
      <h2>How Editgoo generates passwords</h2>
      <p>The generator uses <code>crypto.getRandomValues</code>, the secure random source browsers provide for cryptography. Each character is picked with rejection sampling, so every allowed character is equally likely and there is no bias towards the start of the alphabet. When “Use at least one of each selected type” is on, the password contains at least one character from every type you selected, and the characters are then shuffled so those guaranteed characters are not always in the same places. If your browser does not provide the Web Crypto API, the tool tells you and does not fall back to a weaker method.</p>
      <h2>Strength ratings explained</h2>
      <ul>
        <li><strong>Very weak</strong>: below 28 bits. Can be guessed quickly.</li>
        <li><strong>Weak</strong>: 28 to 35 bits.</li>
        <li><strong>Fair</strong>: 36 to 59 bits. Acceptable only where guessing is heavily rate-limited.</li>
        <li><strong>Strong</strong>: 60 to 79 bits.</li>
        <li><strong>Very strong</strong>: 80 bits or more, such as 13 or more characters using all four types.</li>
      </ul>
      <h2>Tips for using passwords safely</h2>
      <ul>
        <li>Use a different password for every account, so one leak cannot unlock the others.</li>
        <li>Keep passwords in a reputable password manager instead of a note or spreadsheet.</li>
        <li>Turn on two-factor authentication wherever it is offered.</li>
        <li>Never send a password in an ordinary email or chat message. To share Wi-Fi access, a <Link href="/qr-code-generator">Wi-Fi QR code</Link> lets guests join without typing.</li>
      </ul>
    </>}
    aside={<>
      <h2>At a glance</h2>
      <p>16 random characters using all four types give about 103 bits of entropy.</p>
      <p>Use one password per account and store them in a password manager.</p>
      <p>Nothing you generate here leaves your browser.</p>
      <Link href="/qr-code-generator">Share Wi-Fi with a QR code →</Link>
    </>}>
    <PasswordGenerator/>
  </ToolPage>;
}
