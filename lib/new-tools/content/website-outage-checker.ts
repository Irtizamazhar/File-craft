import type {ToolContent} from './types';

const content:ToolContent={
  title:'Website Outage Checker - Is the Site Down or Just Me?',
  metaDescription:'Check whether a website is up or down right now. See the HTTP status code, response time and redirects from our server to tell an outage from a local problem.',
  h1:'Website Outage Checker',
  applicationCategory:'UtilitiesApplication',
  features:['Up or down check from Editgoo’s server','HTTP status code with plain-English meaning','Response time in milliseconds','Redirects followed and the final address shown','Private and local network addresses blocked'],
  intro:[
    'When a website will not load, the problem can be the site itself or something on your side, such as your Wi-Fi, DNS or a browser extension. This checker requests the site from Editgoo’s server, so you can tell an outage from a local problem.',
    'You see whether the site answered, the HTTP status code, how long the server took to respond and where any redirects led.'
  ],
  howToHeading:'How to check if a website is down',
  steps:[
    'Enter the website address, such as example.com or a full link to a page.',
    'Select Check. The server requests the page once, waiting up to 10 seconds.',
    'Read the result: Up, Up but returned an error, or Down, with the status code and response time.',
    'If the site is up here but not for you, restart your router, try another browser or network, or check your DNS.'
  ],
  sections:[
    {heading:'What the status codes mean',list:[
      '2xx (such as 200 OK): the page loaded normally.',
      '3xx: a redirect to another address; the checker follows up to five.',
      '4xx (such as 403 or 404): the server is online but refused the request or the page does not exist.',
      '5xx (such as 500, 502 or 503): a server error; the site is down or overloaded.',
      'No answer: the domain does not exist, the server did not respond in time, or the connection failed.'
    ]},
    {heading:'Safe by design',paragraphs:[
      'The checker only connects to public websites on the standard ports. Addresses on private, local or reserved networks are refused, every redirect is checked the same way, and the page content is not downloaded or stored.'
    ]}
  ],
  faqs:[
    ['Why does a site say up here but will not load for me?','The problem is probably on your side: your connection, router, DNS, firewall, browser extension or a regional block. Try another network or browser, or look up the domain with the [DNS Checker](/dns-checker).'],
    ['What does “Up, but returned an error” mean?','The server answered, but with a 4xx code. Many sites block automated checks with 403 or 429 even though they work in a browser; 404 means the page address does not exist.'],
    ['What counts as a good response time?','Under half a second is fast. One to two seconds is normal for many sites. Several seconds or a timeout suggests the server is overloaded.'],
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
