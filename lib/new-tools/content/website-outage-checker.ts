import type {ToolContent} from './types';

const content:ToolContent={
  title:"Website Down Checker - Is This Website Down?",
  metaDescription:"Check whether a public website responds from Editgoo’s server. See its HTTP status, response time and redirects to help troubleshoot access.",
  h1:"Website Down Checker",
  applicationCategory:'UtilitiesApplication',
  features:['Up or down check from Editgoo’s server','HTTP status code with plain-English meaning','Response time in milliseconds','Redirects followed and the final address shown','Private and local network addresses blocked'],
  intro:[
    'When a website will not load, the problem can be the site itself or something on your side, such as your Wi-Fi, DNS or a browser extension. The website down checker requests the public address from Editgoo’s server, giving you a second vantage point when troubleshooting.',
    'You see whether the site answered, the HTTP status code, how long the server took to respond and where any redirects led.'
  ],
  howToHeading:'How to check if a website is down',
  steps:[
    'Enter the website address, such as example.com or a full link to a page.',
    'Select Check. Editgoo requests the public address with a 10-second timeout per HTTP request and checks up to five redirects.',
    'Read the result: Up, Up but returned an error, or Down, with the status code and response time.',
    'If the site is up here but not for you, restart your router, try another browser or network, or check your DNS.'
  ],
  sections:[
    {heading:"Example: a site opens but a page returns 404",paragraphs:["Check the exact address first, then the site’s homepage. A 404 for the page and a 200 for the homepage indicate that the server answered both requests, but the page may have moved or the link may be wrong. Check the final address if a redirect took place."]},
    {heading:"Compare DNS and local connectivity",paragraphs:["Use the [DNS Checker](/dns-checker) if the domain fails to resolve. If several unrelated sites are slow on your device, use the [Internet Speed Test](/internet-speed-test) to check your connection."]},
    {heading:'What the status codes mean',list:[
      '2xx (such as 200 OK): the page loaded normally.',
      '3xx: a redirect to another address; the checker follows up to five.',
      '4xx (such as 403 or 404): the server is online but refused the request or the page does not exist.',
      '5xx (such as 500, 502 or 503): a server error for this request; other pages may still work.',
      'No answer: the domain does not exist, the server did not respond in time, or the connection failed.'
    ]},
    {heading:'Safe by design',paragraphs:[
      'The checker only connects to public websites on the standard ports. Addresses on private, local or reserved networks are refused, every redirect is checked the same way, and the page content is not downloaded or stored.'
    ]}
  ],
  faqs:[
    ["Does a Down result prove an outage for everyone?","No. The result comes from one server location and one check. A timeout, DNS error, TLS failure or server error can affect this check even while some other visitors can still reach the site."],
    ['Why does a site say up here but will not load for me?','Your connection, DNS, browser or a regional access rule may explain the difference. Try another network or browser, or look up the domain with the [DNS Checker](/dns-checker).'],
    ['What does “Up, but returned an error” mean?','The server answered, but with a 4xx code. Many sites block automated checks with 403 or 429 even though they work in a browser; 404 means the page address does not exist.'],
    ['What counts as a good response time?','The time measures this check from Editgoo’s server, including redirects. It does not measure how long the full page takes to load on your device.'],
    ['Can I check a site on my local network?','No. For safety the checker refuses private and local addresses such as 192.168.x.x or localhost.'],
    ['How many checks can I run?','Up to 20 checks every 10 minutes from one connection.']
  ],
  related:['broken-link-checker','dns-checker','what-is-my-ip'],
  aside:[
    'Up or down in seconds.',
    'Status code and response time.',
    'Find broken pages on a site with the [Broken Link Checker](/broken-link-checker).'
  ]
};
export default content;
