import type {ToolContent} from './types';

const content:ToolContent={
  title:'Broken Link Checker – Find Dead Links and 404s',
  metaDescription:'Scan up to 50 pages of a public website and test every link. See broken links, HTTP status codes, redirects and the page each link is on, then export CSV.',
  h1:'Broken Link Checker',
  applicationCategory:'DeveloperApplication',
  features:['Scans up to 50 pages of one website','Tests up to 500 internal and external links','HTTP status code and error type for every link','Shows the page and link text where each link was found','Filter results and export them as CSV'],
  intro:[
    'Broken links frustrate visitors and waste the attention of search engine crawlers. The Broken Link Checker scans the pages of your website, collects every link on them and tests each one, so you can see which links return 404 Not Found, server errors or time out.',
    'Checks run on the Editgoo server as EditgooBot. Pages of your site are scanned within robots.txt rules; links to other websites are tested with a single lightweight request each.'
  ],
  howToHeading:'How to find broken links on a website',
  steps:[
    'Enter the address of a page or website, for example https://example.com/blog.',
    'Choose how many pages to scan: only that page, or up to 10, 25 or 50 pages of the same site.',
    'Select Check links and wait up to about a minute.',
    'Review the Problems view: broken links first, then links that need a manual check. Each row shows the status code, the details and the page the link was found on.',
    'Fix or remove the broken links, then select Export CSV if you want to share the list.'
  ],
  sections:[
    {heading:'Understanding the results',list:[
      'Broken: the link returned an error such as 404 or 500, or failed because of a DNS, connection, certificate or timeout problem.',
      'Check manually: the server refused the automated request (often 401, 403 or 429). The link may still work in a browser.',
      'Redirect: the link works but goes to a different address. Updating it to the final address saves a step.',
      'Not checked: the link was blocked by robots.txt, points to a private or local network address, or could not be tested before the time limit.'
    ]},
    {heading:'Safety and limits',paragraphs:[
      'The checker contacts only public internet addresses on the standard web ports. Links that point to private, local or reserved networks, directly, through DNS or through a redirect, are reported as not checked and are never requested. Each check is limited to 50 pages, 500 links and about one minute, and each visitor can run a limited number of checks in a short time.',
      'After fixing links, you can rebuild your sitemap with the [Online Sitemap Generator](/sitemap-generator).'
    ]}
  ],
  faqs:[
    ['What counts as a broken link?','A link that returns an HTTP error status such as 404 Not Found, 410 Gone or 500 Internal Server Error, or that cannot be reached at all because the domain does not exist, the connection fails, the certificate is invalid or the server does not answer within 10 seconds.'],
    ['Why are some links marked "Check manually"?','Some websites block automated requests and answer with 401, 403 or 429 even though the page works in a browser. Open those links yourself to confirm.'],
    ['Does it check links to other websites?','Yes. External links found on your pages are tested with a HEAD request, and with a GET request if the HEAD request fails. Other websites are not crawled beyond the linked page.'],
    ['Does the checker follow robots.txt?','Yes, for the pages of your site that it scans and tests. Disallowed pages are reported as not checked. External links are single requests to the linked address.'],
    ['How many links can I check at once?','Up to 50 pages and 500 unique links per check, within about one minute. If there are more, the result says how many were not tested.'],
    ['Can I check an intranet or localhost site?','No. For security, private, local and reserved network addresses are never contacted.']
  ],
  related:['sitemap-generator','internet-speed-test','qr-code-generator'],
  aside:['Up to 50 pages and 500 links per check.','Status codes, error types and where each link was found.','Private and local addresses are never contacted.','Export the results as CSV.']
};
export default content;
