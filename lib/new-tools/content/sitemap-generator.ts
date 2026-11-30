import type {ToolContent} from './types';

const content:ToolContent={
  title:'Online XML Sitemap Generator – Crawl Your Website',
  metaDescription:'Generate an XML sitemap by crawling a public website up to 300 pages. Respects robots.txt, skips noindex and duplicate pages, and downloads sitemap.xml.',
  h1:'Online Sitemap Generator',
  applicationCategory:'DeveloperApplication',
  features:['Crawls up to 300 pages of one website','Respects robots.txt and Crawl-delay','Skips noindex, non-canonical, redirected and error pages','Optional lastmod dates from Last-Modified headers','Download sitemap.xml or a plain URL list'],
  intro:[
    'An XML sitemap lists the pages of your website so search engines such as Google and Bing can find them. The Online Sitemap Generator starts at the address you enter, follows the links between your pages and builds a sitemap.xml file from the pages it can index.',
    'The crawler runs on the Editgoo server and identifies itself as EditgooBot. It only visits the website you enter (including its www or non-www version), follows your robots.txt rules and stops after the page or time limit.'
  ],
  howToHeading:'How to create an XML sitemap',
  steps:[
    'Enter your website\'s address, for example https://example.com.',
    'Choose the maximum number of pages to crawl (up to 300) and whether to remove tracking parameters such as utm_source from URLs.',
    'Select Generate sitemap. The crawl takes up to about a minute.',
    'Check the list of skipped pages: pages blocked by robots.txt, marked noindex, pointing to another canonical URL or returning errors are left out on purpose.',
    'Download sitemap.xml, upload it to the root of your website and submit it in Google Search Console and Bing Webmaster Tools.'
  ],
  sections:[
    {heading:'Which pages are included',list:[
      'HTML pages on the same site that return HTTP 200 and are reachable through links from the start page.',
      'Pages with a robots noindex meta tag are left out, and so are pages whose canonical link points to a different URL (the canonical URL is crawled instead).',
      'Redirected URLs are listed once, under the address they redirect to. Pages on other domains or subdomains are not crawled.',
      'Links marked rel="nofollow" are not followed. PDFs, images and other files are not added.',
      'The page limit is 300 and each crawl stops after about one minute. For larger sites, use your content management system\'s sitemap feature.'
    ]},
    {heading:'Safety and fair use',paragraphs:[
      'Only public websites can be crawled. Addresses that point to private, local or reserved networks are refused, including when a domain name resolves to such an address or a page redirects to one. The crawler reads robots.txt first, honours Crawl-delay up to two seconds, fetches at most four pages at a time and limits how often each visitor can start a crawl.',
      'To find links that lead nowhere, run the [Broken Link Checker](/broken-link-checker) on the same site.'
    ]}
  ],
  faqs:[
    ['How many pages can the sitemap generator crawl?','Up to 300 pages per crawl, within about one minute. If the limit is reached, the result says how many URLs were found but not visited.'],
    ['Does the crawler respect robots.txt?','Yes. It reads robots.txt for EditgooBot and the * group and skips disallowed pages. If robots.txt returns a server error or cannot be read, the site is treated as closed to crawlers, as the robots.txt standard (RFC 9309) requires.'],
    ['Why are some of my pages missing?','Pages are left out when robots.txt blocks them, when they are marked noindex, when their canonical link points elsewhere, when they return an error or are not HTML, or when no link leads to them from the pages that were crawled. The skipped list shows the reason for each page that was found.'],
    ['What is the lastmod date?','It is the date a page was last changed. The generator adds it only when your server sends a Last-Modified header; otherwise it is left out rather than guessed.'],
    ['Can I crawl a site on localhost or my company network?','No. For security, the crawler only contacts public internet addresses on the standard web ports. Private, local and reserved network addresses are refused.'],
    ['Where do I put the sitemap file?','Upload sitemap.xml to the root of your website so it is available at https://your-site/sitemap.xml, add a Sitemap: line to robots.txt, and submit the address in Google Search Console and Bing Webmaster Tools.']
  ],
  related:['broken-link-checker','qr-code-generator','word-counter'],
  aside:['Crawls up to 300 pages of one site.','Follows robots.txt and skips noindex pages.','Private and local addresses are never contacted.','Valid sitemaps.org XML, ready to upload.']
};
export default content;
