import type {ToolContent} from './types';

const content:ToolContent={
  title:'What Is My IP Address - Check Your Public IPv4 or IPv6',
  metaDescription:'See the public IP address your internet connection uses right now, whether it is IPv4 or IPv6, and copy it in one click. Not stored, logged or shared.',
  h1:'What Is My IP Address?',
  applicationCategory:'UtilitiesApplication',
  features:['Shows the public IP address websites see','Detects IPv4 or IPv6','One-click copy','Check again after switching networks or VPN','Not stored or logged by the tool'],
  intro:[
    'Your public IP address is the address the internet sees when you visit a website. You may need it to set up remote access, allow your connection through a firewall, report a problem to your internet provider or check that a VPN is working.',
    'This page reads the address from your request to Editgoo and shows it to you straight away.'
  ],
  howToHeading:'How to find your IP address',
  steps:[
    'Open this page. Your public IP address appears at the top.',
    'Check whether it is IPv4 (four numbers, such as 203.0.113.5) or IPv6 (groups of letters and numbers separated by colons).',
    'Select Copy IP to copy it, or Check again after switching Wi-Fi, mobile data or a VPN.'
  ],
  sections:[
    {heading:'Public and private IP addresses',paragraphs:[
      'Your router gives each device at home a private address, such as 192.168.1.20, that only works inside your network. When you go online, all your devices share the router’s public address. This page shows the public one; your device settings show the private one.'
    ]},
    {heading:'Why your IP address changes',list:[
      'Most internet providers assign addresses dynamically, so the address can change when the router restarts.',
      'Mobile networks often share one address between many customers.',
      'A VPN, proxy or Apple Private Relay replaces your address with theirs.'
    ]}
  ],
  faqs:[
    ['Is my IP address saved?','No. The tool reads the address from your request to show it to you and does not store or log it.'],
    ['Why do I see an IPv6 address?','Your connection supports IPv6 and your browser used it to reach Editgoo. Many connections have both an IPv4 and an IPv6 address at the same time.'],
    ['Can someone find my home address from my IP?','An IP address usually reveals only your internet provider and a rough area, such as a city. Only the provider can link it to a customer, normally with a legal request.'],
    ['How do I hide my IP address?','Use a trusted VPN or a privacy relay. Then websites, including this one, see the VPN’s address instead of yours.'],
    ['Why does it say private or local address?','You are probably reaching the site over a local network or test server, so no public address is involved.']
  ],
  related:['internet-speed-test','dns-checker','website-outage-checker'],
  aside:[
    'Your public IP in one click.',
    'IPv4 or IPv6 detected.',
    'Testing your connection? Run the [Internet Speed Test](/internet-speed-test).'
  ]
};
export default content;
