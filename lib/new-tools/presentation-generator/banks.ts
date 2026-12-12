/**
 * Phrase banks of the Presentation Generator: per-category outlines (roles), bullet templates and speaker notes.
 * Everything here is a template filled with the user's own words. Nothing states a fact, a statistic or a quote:
 * where a real number belongs the text says {data}, shown as "[Add your data here]".
 *
 * Tokens: {topic} the topic (or "this topic" when it is long), {Topic} the same capitalised, {kw} a keyword from the
 * description, {aud} the audience (lines with it are skipped when no audience is given), {phrase}/{Phrase} the key
 * phrase of a focus slide, {data} the data placeholder. Templates avoid verbs that must agree with a token, so they
 * read correctly whether the topic is singular or plural.
 */
export type ToneKey='professional'|'simple'|'persuasive';
export type CategoryKey='business'|'education'|'marketing'|'technology'|'general';
/** A line of text; an object gives tone variants: p professional (the default), s simple, x persuasive. */
export type Line=string|{p:string;s?:string;x?:string};
export type RoleDef={id:string;sec:0|1|2;p:number;titles:Line[];bullets?:Line[];cols?:[{h:Line;b:Line[]},{h:Line;b:Line[]}];notes:[string,string];take:Line};
export type CategoryDef={label:string;sections:[string,string,string];subtitles:Line[];introTitles:Line[];intro:Line[];introNotes:[string,string];closingTitles:Line[];closingSubtitles:Line[];roles:RoleDef[]};

export const DATA_PLACEHOLDER='[Add your data here]';
export const TONES:readonly {id:ToneKey;label:string}[]=[{id:'professional',label:'Professional'},{id:'simple',label:'Simple'},{id:'persuasive',label:'Persuasive'}];

const business:CategoryDef={
  label:'Business',
  sections:['The opportunity','The plan','Making it happen'],
  subtitles:[{p:'Overview, plan and next steps',s:'What it is, why it matters and what comes next',x:'Why now is the time to act'},{p:'A proposal for {aud}',s:'A short guide for {aud}',x:'A plan for {aud} to get behind'},{p:'Priorities, approach and decisions',s:'Goals, plan and next steps',x:'The case for moving forward'}],
  introTitles:['Introduction',{p:'Why we are here',s:'What this is about',x:'Why this matters now'},'Purpose of this presentation'],
  intro:[{p:'The purpose of this presentation',s:'Why we are talking about this today',x:'Why this deserves your attention today'},'The question we want to answer about {topic}','What we need from {aud} by the end',{p:'Links between {topic} and our goals',s:'The link to what we want to achieve',x:'How {topic} can move our goals forward'},'Scope: what is included and what is not','How the decision will be made'],
  introNotes:['Explain why you are giving this presentation and what you want the audience to take away.','State the question or decision at the heart of this talk.'],
  closingTitles:[{p:'Thank you',s:'Thank you',x:'Let’s make it happen'},'Questions?','Thank you for listening'],
  closingSubtitles:[{p:'Questions and discussion',s:'Any questions?',x:'Questions, ideas and next steps'},'Let’s discuss the next steps'],
  roles:[
    {id:'context',sec:0,p:3,titles:['Background','Where we stand today','The current situation'],
      bullets:['The place of {topic} among current priorities','What has changed recently','Current results: {data}','Who is involved today and in what role','Lessons from earlier efforts','Figures for {kw}: {data}'],
      notes:['Set the scene so everyone starts from the same understanding.','Keep it short: the audience needs context, not the full history.'],take:'We share a clear picture of where things stand'},
    {id:'problem',sec:0,p:1,titles:['The challenge','The problem to solve','Why act on {topic}'],
      bullets:['The core problem in one sentence','Who is affected and how','What it costs today: {data}','Why current approaches fall short','Risks of leaving it unsolved','Early warning signs to watch','The role of {kw} in the challenge'],
      notes:['Describe the problem in plain words before talking about solutions.','Use one real example from your own work to make it concrete.'],take:'The problem is clear and worth solving'},
    {id:'opportunity',sec:0,p:3,titles:['The opportunity','What we stand to gain'],
      bullets:['Where {topic} can create the most value','Size of the opportunity: {data}','Why the timing is right','Strengths we can build on','Quick wins within reach','New possibilities with {kw}'],
      notes:['Shift from the problem to what becomes possible.','Avoid overpromising; point to the figures you will confirm.'],take:'There is a real opportunity, and the timing is right'},
    {id:'goals',sec:0,p:2,titles:['Goals and objectives','What we want to achieve','Defining success'],
      bullets:['The main goal in one sentence','Measurable targets: {data}','What success looks like','How the goals support the wider strategy','Priorities if we have to choose','Target for {kw}: {data}'],
      notes:['Make the goals specific so the audience can judge the plan against them.','Fill in the targets with figures you can stand behind.'],take:'The goals are specific and measurable'},
    {id:'solution',sec:1,p:1,titles:['Our approach','The proposed solution','How we will tackle {topic}'],
      bullets:['The approach in one sentence','Why this approach fits our situation','Main steps from start to finish','What makes it different from past attempts','Existing resources we can reuse','Where {kw} can fit into the plan','Options considered and set aside'],
      notes:['Walk through the approach step by step and link it back to the problem.','Mention the alternatives you considered so the audience sees the reasoning.'],take:'The proposed approach answers the core need'},
    {id:'how',sec:1,p:3,titles:['How it works','The approach in practice'],
      bullets:['Inputs we start with','The main stages of the process','Who does what at each stage','Tools and systems involved','How we check quality along the way','What the end result looks like'],
      notes:['Explain the process in the order it happens.','A simple diagram on this slide can help; add one if you have it.'],take:'The process is simple to follow and easy to check'},
    {id:'benefits',sec:1,p:2,titles:['Benefits','What we gain','The value of {topic}'],
      bullets:['Benefits for customers','Benefits for the team','Expected savings or revenue: {data}','Clearer information for better decisions','Lower risk and fewer surprises','What it means for {aud}','Value that lasts beyond the first year'],
      notes:['Connect each benefit to someone in the room.','Replace estimates with confirmed numbers before you present.'],take:'The benefits reach customers, the team and the business'},
    {id:'people',sec:1,p:4,titles:['Who is involved','Roles and responsibilities'],
      bullets:['Decision makers and sponsors','The team that delivers the work','People affected by the change','Partners and suppliers','How we keep everyone informed','What we need from {aud}'],
      notes:['Name the people or teams behind each role if you can.','Make clear who to contact with questions.'],take:'Everyone involved knows their role'},
    {id:'costs',sec:1,p:3,titles:['Costs and resources','What it will take'],
      bullets:['Budget required: {data}','People and skills needed','Tools and systems','Time needed from each team','Expected return: {data}','Costs we can avoid or delay'],
      notes:['Be open about the costs; surprises later damage trust.','Show the expected return next to the cost so the audience can compare.'],take:'The resources needed are known and planned'},
    {id:'risks',sec:2,p:2,titles:['Risks and mitigation','Risks and how we manage them'],
      cols:[{h:'Risks',b:['Delays in key steps','Budget pressure','Low adoption','Dependence on outside partners','Changing priorities']},{h:'How we reduce them',b:['Clear milestones with owners','Regular budget reviews','Early involvement of users','Backup options for key partners','Regular check-ins with sponsors']}],
      notes:['Show that you have thought about what could go wrong.','For each risk, point to the action on the right that reduces it.'],take:'Risks are known and each one has an owner'},
    {id:'timeline',sec:2,p:2,titles:['Timeline','Roadmap','Key milestones'],
      bullets:['Preparation and planning','A pilot with a small group','Full rollout','Review points after each phase','Key dates: {data}','Dependencies between phases'],
      notes:['Walk through the phases in order and stress the review points.','Add real dates once they are agreed.'],take:'A phased timeline keeps progress visible'},
    {id:'metrics',sec:2,p:3,titles:['Measuring success','Key metrics'],
      bullets:['The main metric we will track','Current baseline: {data}','Target: {data}','How often we review results','Who owns each metric','Early signs we are on track','How we will measure {kw}'],
      notes:['Explain how everyone will know whether this is working.','Use your own baseline figures rather than estimates.'],take:'Clear metrics will show whether it works'},
    {id:'next',sec:2,p:2,titles:['Next steps','What happens next','The way forward'],
      bullets:[{p:'Decision needed today',s:'What we need to decide',x:'Approve the plan today'},'Owners for the first actions','First milestone: {data}','How we will report progress','Where to send questions and ideas',{p:'Resources to confirm',s:'What we still need',x:'Commit the resources to start now'}],
      notes:['End with clear actions so the meeting leads somewhere.','Ask for the decision or support you need.'],take:'Clear next steps turn the plan into action'}
  ]
};

const education:CategoryDef={
  label:'Education',
  sections:['Foundations','Going deeper','Practice and review'],
  subtitles:[{p:'Key ideas, examples and review',s:'Learn the basics step by step',x:'Why it matters and how to master it'},{p:'A lesson for {aud}',s:'A lesson for {aud}',x:'A lesson for {aud}'},'An introduction to the main ideas'],
  introTitles:['Introduction','What we will learn',{p:'Learning objectives',s:'What you will learn today',x:'Why this topic matters'}],
  intro:['An overview of {topic}','Why learn about {topic}','What you should be able to do by the end','Words and ideas we will use','How this lesson connects to earlier topics','How we will check understanding'],
  introNotes:['Tell learners what they will be able to do by the end of the lesson.','Ask what they already know about the topic to connect with their experience.'],
  closingTitles:['Thank you','Questions?',{p:'Any questions?',s:'Any questions?',x:'Keep exploring'}],
  closingSubtitles:[{p:'Questions and discussion',s:'Ask anything you are not sure about',x:'Questions, ideas and what to explore next'},'Thank you for learning with us'],
  roles:[
    {id:'definition',sec:0,p:1,titles:['Defining {topic}','Key definition','The basics of {topic}'],
      bullets:['A simple definition in one sentence','The main parts or elements','Where to see {topic} in everyday life','Common words linked to {topic}','Differences from similar ideas','A quick example to make it concrete'],
      notes:['Start with a simple definition and check that everyone follows.','Write the key terms on the board or repeat them slowly.'],take:'A clear definition is the starting point'},
    {id:'background',sec:0,p:3,titles:['Background','How it started','Where it comes from'],
      bullets:['Where the idea comes from','Key moments in its development: {data}','People who shaped it','How thinking has changed over time','Why the history still matters'],
      notes:['Give just enough history to explain why things are the way they are.','Check names and dates in your sources before presenting.'],take:'Knowing the background explains the present'},
    {id:'terms',sec:0,p:3,titles:['Key terms','Important vocabulary'],
      bullets:['The most important term and its meaning','Terms that are easy to confuse','Everyday words versus technical words','Examples that show each term in use','Terms linked to {kw}'],
      notes:['Introduce each term with an example rather than a dictionary definition.','Invite learners to use the new words in a sentence.'],take:'Shared vocabulary makes the topic easier'},
    {id:'why',sec:0,p:2,titles:['Why it matters','Why learn about {topic}'],
      bullets:['Effects on everyday life','Where these skills are useful','Links to other subjects','Questions {topic} can help answer','What could go wrong without this knowledge','Why {aud} will find it useful'],
      notes:['Give learners a reason to care about this topic.','Ask them where they have seen it in their own lives.'],take:'The topic matters beyond the classroom'},
    {id:'concepts',sec:1,p:1,titles:['Key concepts','Main ideas','Core principles'],
      bullets:['The core principle behind {topic}','How the main parts work together','Cause and effect','Patterns to look out for','Rules and exceptions','Where {kw} can fit in'],
      notes:['Explain one idea at a time and pause after each.','Use a diagram or a simple drawing if it helps.'],take:'A few core ideas explain most of the topic'},
    {id:'process',sec:1,p:2,titles:['How it works','Step by step','The process'],
      bullets:['The starting point','The main stages in order','What happens at each stage','What changes from start to finish','The end result','Where things can go wrong'],
      notes:['Go through the stages in order; number them if you can.','Ask a learner to explain the steps back in their own words.'],take:'Breaking it into steps makes it easier to learn'},
    {id:'examples',sec:1,p:2,titles:['Examples','Real-world examples','{Topic} in action'],
      bullets:['An everyday example','An example from local life','A surprising example','A counter-example that shows the limits','How the examples connect to the key ideas'],
      notes:['Choose examples your audience will recognise.','After each example, link it back to the main idea.'],take:'Examples connect ideas to real life'},
    {id:'mistakes',sec:1,p:3,titles:['Common mistakes','Mistakes and how to avoid them'],
      cols:[{h:'Common mistakes',b:['Mixing up similar terms','Skipping steps in the process','Memorising rules without understanding them','Applying an idea where it does not fit','Rushing through examples']},{h:'Better approach',b:['Compare the terms side by side','Follow each step in order','Explain the reason behind each rule','Check the conditions first','Work through one example slowly']}],
      notes:['Present mistakes as a normal part of learning.','Ask learners which mistake they find easiest to make.'],take:'Knowing common mistakes helps to avoid them'},
    {id:'deeper',sec:1,p:4,titles:['Going deeper','A closer look'],
      bullets:['Questions experts still discuss','Links between {topic} and {kw}','Different points of view','Limits of what we know','Where to find reliable sources'],
      notes:['This slide is for learners who are ready for more.','Point to reliable sources rather than giving opinions as facts.'],take:'There is always more to explore'},
    {id:'practice',sec:2,p:2,titles:['Practice activity','Try it yourself','Activity'],
      bullets:['Work in pairs on a short task','Apply one key idea to a new example','Explain the process to a partner','Spot the mistake in a worked example','Share answers with the group'],
      notes:['Give clear instructions and a time limit for the activity.','Walk around and listen; note common questions to discuss afterwards.'],take:'Practice turns ideas into skills'},
    {id:'check',sec:2,p:2,titles:['Check your understanding','Quick quiz','Review questions'],
      bullets:['What is the main idea in one sentence?','Which step comes first, and why?','Can you give your own example?','Which mistake should we avoid?','How does this link to {kw}?'],
      notes:['Ask the questions aloud and give learners time to think.','Use the answers to see what needs more practice.'],take:'Questions show what has been learned'},
    {id:'apply',sec:2,p:3,titles:['Applying what we learned','Using it in real life'],
      bullets:['Where to use this outside class','A small task to try this week','How it helps in future lessons','Skills that transfer to other subjects'],
      notes:['Help learners see how to use the lesson after today.','Suggest one simple action they can take.'],take:'What we learned can be used every day'},
    {id:'resources',sec:2,p:4,titles:['Further learning','Resources'],
      bullets:['Books or articles to read next','Websites and videos to explore','Practice exercises','Where to ask questions','Topics to study next'],
      notes:['Share only sources you have checked yourself.','Add the titles or links to this slide before presenting.'],take:'Good resources support further learning'},
    {id:'homework',sec:2,p:4,titles:['Homework','Before next lesson'],
      bullets:['Task to complete before next time','What to read or watch','Questions to think about','What we will cover next'],
      notes:['Explain the task clearly and say when it is due.','Remind learners where to find help if they get stuck.'],take:'Preparation makes the next lesson easier'}
  ]
};

const marketing:CategoryDef={
  label:'Marketing',
  sections:['Market and audience','Strategy','Execution and results'],
  subtitles:[{p:'Strategy, audience and channels',s:'Who we reach and how',x:'How we will win attention'},{p:'Marketing plan for {aud}',s:'A marketing plan for {aud}',x:'Reaching {aud} with impact'},'Campaign overview and next steps'],
  introTitles:['Introduction','Campaign overview','The big picture'],
  intro:['What we want to achieve with {topic}','Who we want to reach','The main message in one sentence','How this supports business goals','What we need from {aud}','Timeline at a glance'],
  introNotes:['Summarise the campaign in a few sentences before the details.','Make the main goal clear from the start.'],
  closingTitles:[{p:'Thank you',s:'Thank you',x:'Let’s launch'},'Questions?','Thank you'],
  closingSubtitles:[{p:'Questions and discussion',s:'Any questions?',x:'Ready when you are'},'Feedback and next steps'],
  roles:[
    {id:'market',sec:0,p:3,titles:['Market overview','The market today'],
      bullets:['Size of the market: {data}','Main trends to watch','Changes in customer behaviour','Key players in the space','The place of {topic} in the market','Growth rate: {data}'],
      notes:['Give a short picture of the market using your own research.','Every number on this slide should come from a source you can name.'],take:'We understand the market we are entering'},
    {id:'audience',sec:0,p:1,titles:['Target audience','Who we want to reach','Our customers'],
      bullets:['Main customer group','Their needs and goals','Problems they want solved','Where they spend time online and offline','How they make buying decisions','Their view of {topic} today'],
      notes:['Describe the audience as real people with real needs.','If you have customer research, bring it in here.'],take:'Everything starts with a clear audience'},
    {id:'competition',sec:0,p:3,titles:['Competition','Competitive landscape'],
      bullets:['Main competitors','What they do well','Where they fall short','How customers compare options','Our chance to stand out','Market share: {data}'],
      notes:['Be fair about competitors; the audience will trust you more.','Focus on where we can be different.'],take:'We know where we can stand out'},
    {id:'swot',sec:0,p:3,titles:['Strengths and weaknesses','Where we stand'],
      cols:[{h:'Strengths',b:['What customers value most','Skills in our team','Existing relationships','Brand reputation']},{h:'Weaknesses',b:['Gaps in our offer','Limited budget or reach','Slow processes','Low awareness in new markets']}],
      notes:['Be honest about weaknesses; it makes the plan more believable.','Show how the strategy uses the strengths and covers the weaknesses.'],take:'An honest view of strengths and weaknesses shapes the plan'},
    {id:'positioning',sec:1,p:1,titles:['Positioning','Our message','Why choose us'],
      bullets:['The main promise in one sentence','What makes {topic} different','Proof points that support the promise','Tone of voice','Key words for every message'],
      notes:['Read the main message aloud; it should sound clear and simple.','Check that every claim can be backed up.'],take:'A clear message sets us apart'},
    {id:'goals',sec:1,p:2,titles:['Marketing goals','Objectives'],
      bullets:['Awareness target: {data}','Leads or sign-ups target: {data}','Sales goal: {data}','How the goals support business plans','Timeframe for each goal'],
      notes:['Make each goal measurable so progress can be tracked.','Fill in the targets with figures agreed with your team.'],take:'Measurable goals keep the campaign focused'},
    {id:'channels',sec:1,p:1,titles:['Channels','Where we will reach people','Marketing channels'],
      bullets:['Social media','Email marketing','Search and website content','Partnerships and referrals','Events and community','Paid advertising'],
      notes:['Explain why each channel suits the audience.','Mention which channels get most of the budget.'],take:'The right channels reach the right people'},
    {id:'content',sec:1,p:2,titles:['Content plan','What we will publish'],
      bullets:['Main content themes','Formats: posts, videos, articles and more','How often we publish','Who creates and approves content','How content supports {kw}'],
      notes:['Show how content keeps the message consistent across channels.','An example post or headline can help here.'],take:'A steady content plan keeps the message alive'},
    {id:'budget',sec:2,p:3,titles:['Budget','Budget and resources'],
      bullets:['Total budget: {data}','Split by channel: {data}','Team and tools needed','Expected return: {data}','How we will adjust spending'],
      notes:['Show where the money goes and why.','Use the figures from your plan, not estimates made on the day.'],take:'The budget matches the goals'},
    {id:'timeline',sec:2,p:2,titles:['Campaign timeline','Launch plan'],
      bullets:['Preparation and research','Launch phase','Main campaign period','Review and adjust','Key dates: {data}'],
      notes:['Walk through the phases in the order they happen.','Point out the dates that depend on other teams.'],take:'A clear timeline keeps everyone aligned'},
    {id:'metrics',sec:2,p:2,titles:['Measuring results','Key metrics'],
      bullets:['Reach and impressions','Engagement rate','Leads and conversions','Cost per result: {data}','How often we report results','Tools to track {kw}'],
      notes:['Explain how you will know the campaign is working.','Agree reporting dates with the team.'],take:'Clear metrics show what works'},
    {id:'next',sec:2,p:2,titles:['Next steps','Call to action'],
      bullets:[{p:'Approval needed',s:'What we need to agree',x:'Approve the plan and launch'},'First tasks and owners','Launch date: {data}','How to share feedback'],
      notes:['Finish with the decision or support you need.','Make sure every first task has an owner.'],take:'We are ready to start'}
  ]
};

const technology:CategoryDef={
  label:'Technology',
  sections:['The basics','How it works','Adoption'],
  subtitles:[{p:'How it works, why it matters and how to start',s:'A simple guide to how it works',x:'Why it is worth adopting now'},{p:'An overview for {aud}',s:'A simple guide for {aud}',x:'What it can do for {aud}'},'A practical introduction'],
  introTitles:['Introduction','Overview','What we will cover'],
  intro:['{Topic} in simple terms','The problem it solves','Who uses it today','What this presentation covers','What to know beforehand','Why {aud} should care'],
  introNotes:['Set expectations: say how technical this presentation will be.','Explain any abbreviation the first time you use it.'],
  closingTitles:['Thank you','Questions?',{p:'Questions and answers',s:'Any questions?',x:'Let’s get started'}],
  closingSubtitles:[{p:'Questions and discussion',s:'Ask anything',x:'Questions, ideas and first steps'},'Thank you for your time'],
  roles:[
    {id:'what',sec:0,p:1,titles:['Defining {topic}','What it is','The basics'],
      bullets:['A simple definition','The main components','How it differs from older approaches','Common terms and abbreviations','Where you might already see it'],
      notes:['Explain it as you would to a smart friend outside the field.','Avoid jargon, or explain each term as it comes up.'],take:'A simple definition sets the scene'},
    {id:'problem',sec:0,p:2,titles:['The problem it solves','Why it exists'],
      bullets:['The pain point before {topic}','Who feels it most','The cost of the old way: {data}','Why earlier tools fell short','What changes with {topic}'],
      notes:['Start from the problem, not the technology.','Use an example the audience has experienced themselves.'],take:'It solves a real problem'},
    {id:'history',sec:0,p:4,titles:['How it developed','Background'],
      bullets:['Where the technology comes from','Key milestones: {data}','What made it practical','How it has changed recently'],
      notes:['Keep the history short and focused on what explains today.','Check dates and names in your sources.'],take:'It builds on earlier work'},
    {id:'landscape',sec:0,p:3,titles:['The landscape','Tools and options'],
      bullets:['Main tools or providers','Open-source and commercial options','Standards to know about','How to compare options','What {kw} can add'],
      notes:['Give a neutral overview of the options.','Explain the criteria you would use to choose.'],take:'There are several options to choose from'},
    {id:'architecture',sec:1,p:1,titles:['How it works','Under the hood','Architecture'],
      bullets:['Main building blocks','How data or work flows through the system','What happens at each step','Inputs and outputs','Where {kw} can fit in','What runs where'],
      notes:['Walk through the flow from input to output.','A simple diagram works better than a long explanation here.'],take:'Understanding the parts makes it less mysterious'},
    {id:'features',sec:1,p:1,titles:['Key features','What it can do','Capabilities'],
      bullets:['Core features','Features that save the most time','Integrations with existing tools','Security and privacy features','Features to watch in future versions'],
      notes:['Link each feature to a need the audience has.','Show a quick demo or screenshot if you can.'],take:'The features match real needs'},
    {id:'tradeoffs',sec:1,p:2,titles:['Benefits and limitations','Strengths and limits'],
      cols:[{h:'Benefits',b:['Saves time on repeated work','Fewer manual errors','Scales as needs grow','Better access to information']},{h:'Limitations',b:['Learning curve for new users','Setup and running costs','Depends on good quality data','Not right for every task']}],
      notes:['A balanced view builds trust with the audience.','Say how the limitations can be managed.'],take:'The benefits are clear, and the limits are known'},
    {id:'usecases',sec:1,p:2,titles:['Use cases','Where it is used','{Topic} in practice'],
      bullets:['Use case for small teams','Use case for large organisations','Everyday consumer uses','Industry-specific uses','A use case for {aud}'],
      notes:['Pick the use cases closest to the audience’s work.','Describe each one in terms of the result it delivers.'],take:'It is useful in many settings'},
    {id:'security',sec:1,p:3,titles:['Security and privacy','Risks to manage'],
      bullets:['Data protection basics','Access control','Common security mistakes','Compliance requirements to check','How to stay up to date'],
      notes:['Treat security as part of the plan, not an afterthought.','Name who is responsible for each area.'],take:'Security must be planned from the start'},
    {id:'adoption',sec:2,p:2,titles:['Getting started','How to adopt it','Implementation plan'],
      bullets:['Start with a small pilot','Skills the team needs','Tools and setup','Measure results early','Scale up step by step'],
      notes:['Show that adoption can start small and low risk.','Explain what support people will get.'],take:'A small start leads to a safe rollout'},
    {id:'costs',sec:2,p:3,titles:['Costs and requirements','What it takes'],
      bullets:['Licence or service costs: {data}','Hardware and hosting needs','Training time','Ongoing maintenance','Expected savings: {data}'],
      notes:['Give the full picture of costs, including the ongoing ones.','Compare costs with the expected savings.'],take:'Costs and requirements are clear'},
    {id:'future',sec:2,p:3,titles:['The future','What comes next','Trends to watch'],
      bullets:['Developments to watch','How {topic} may change our work','Skills that will matter','Open questions','How to stay informed'],
      notes:['Separate what is happening now from what might happen.','Avoid predictions you cannot support.'],take:'It will keep evolving'},
    {id:'next',sec:2,p:2,titles:['Next steps','Recommendations'],
      bullets:['Pick one use case to try first','Set up a small test','Choose owners and a timeline','Review results: {data}','Decide on wider use'],
      notes:['End with a concrete first step.','Offer to help whoever takes it on.'],take:'Clear next steps make adoption easier'}
  ]
};

const general:CategoryDef={
  label:'General',
  sections:['Background','Main points','Looking ahead'],
  subtitles:[{p:'An overview of the key points',s:'The main ideas, simply explained',x:'Why it matters to all of us'},{p:'A presentation for {aud}',s:'A short talk for {aud}',x:'What {aud} should know'},'Key points and takeaways'],
  introTitles:['Introduction','Overview','What this is about'],
  intro:['An overview of {topic}','Why it is worth discussing','What we will cover','What you will take away','Questions to keep in mind','Why it matters to {aud}'],
  introNotes:['Introduce the topic and say why you chose it.','Tell the audience what they will take away.'],
  closingTitles:['Thank you','Questions?',{p:'Thank you for listening',s:'Thanks for listening',x:'Thank you'}],
  closingSubtitles:[{p:'Questions and discussion',s:'Any questions?',x:'Your questions and ideas are welcome'},'Let’s talk'],
  roles:[
    {id:'background',sec:0,p:2,titles:['Background','Some context','How it started'],
      bullets:['Where the topic comes from','What has changed over time','Key facts to share: {data}','Why it is in focus now','People and groups involved'],
      notes:['Give the context the audience needs to follow the rest.','Keep dates and names accurate; check them before presenting.'],take:'Context helps everyone understand the topic'},
    {id:'why',sec:0,p:1,titles:['Why it matters','The importance of {topic}'],
      bullets:['Who it affects','Effects on daily life','What happens if it is ignored','Opportunities it creates','The role of {kw}'],
      notes:['Connect the topic to the audience’s own lives.','One personal story can make this slide memorable.'],take:'The topic affects us all'},
    {id:'facts',sec:0,p:3,titles:['Key facts and figures','By the numbers'],
      bullets:['Main figure: {data}','Recent change: {data}','Comparison: {data}','Where these numbers come from','What the numbers tell us'],
      notes:['Use figures from sources you trust and name them.','Explain what each number means in plain words.'],take:'The numbers support the story'},
    {id:'basics',sec:0,p:2,titles:['The basics','What you need to know'],
      bullets:['A simple explanation','The main parts','Common terms','A quick example','Common misunderstandings'],
      notes:['Make sure everyone shares the same starting point.','Check for questions before moving on.'],take:'The basics make the rest easy to follow'},
    {id:'points',sec:1,p:1,titles:['Main points','Key ideas'],
      bullets:['The central idea','Supporting points','An example that shows it','Questions people often ask','Where {kw} can fit in'],
      notes:['Spend most of your time on this slide.','Give one example for each main point.'],take:'A few key ideas carry the message'},
    {id:'procon',sec:1,p:2,titles:['Pros and cons','Two sides'],
      cols:[{h:'Advantages',b:['Benefits for the people involved','Possible savings of time or money','New opportunities','Positive long-term effects']},{h:'Disadvantages',b:['Costs and effort required','Risks and side effects','Who may lose out','Open questions']}],
      notes:['Present both sides fairly.','Ask the audience which side they find stronger.'],take:'Weighing both sides leads to better choices'},
    {id:'examples',sec:1,p:2,titles:['Examples','Real-life examples','{Topic} in practice'],
      bullets:['A familiar everyday example','An example from a different place','A success story to share','A lesson from something that went wrong','What the examples have in common'],
      notes:['Pick examples the audience can relate to.','Link each example back to the main point.'],take:'Examples make the ideas real'},
    {id:'challenges',sec:1,p:3,titles:['Challenges','Common challenges'],
      bullets:['The biggest challenge','Why it is hard to solve','Who is working on it','Ideas that could help','What we can do ourselves'],
      notes:['Be honest about what is difficult.','Move on to solutions so the slide does not end on a low note.'],take:'Challenges can be understood and tackled'},
    {id:'solutions',sec:2,p:2,titles:['Solutions and ideas','What can be done'],
      bullets:['Small steps anyone can take','Changes at a larger scale','Tools and resources that help','How to measure progress','Who to work with'],
      notes:['Focus on practical ideas the audience can use.','Say which idea you would start with.'],take:'There are practical ways forward'},
    {id:'future',sec:2,p:3,titles:['Looking ahead','The future'],
      bullets:['Trends to watch','Possible changes in the coming years','Questions still to answer','How to stay informed','What it could mean for {aud}'],
      notes:['Separate what is known from what is uncertain.','Invite the audience to share their own expectations.'],take:'The topic will keep developing'},
    {id:'action',sec:2,p:2,titles:['What you can do','Call to action','Next steps'],
      bullets:[{p:'One action to take this week',s:'One small thing to try this week',x:'Start with one action this week'},'Where to learn more','How to share these ideas','Who to contact for help'],
      notes:['Give the audience one clear action to remember.','Make it small enough to start today.'],take:'Small actions make a difference'},
    {id:'discussion',sec:2,p:4,titles:['Discussion','Questions to discuss'],
      bullets:['What surprised you most?','Where have you seen this in your life?','What would you do differently?','What questions remain?'],
      notes:['Give the audience time to think before answering.','Thank people for every contribution.'],take:'Discussion deepens understanding'}
  ]
};

export const CATEGORIES:Record<CategoryKey,CategoryDef>={business,education,marketing,technology,general};
export const CATEGORY_KEYS=Object.keys(CATEGORIES) as CategoryKey[];

/** Slides built from the key phrases of the description (shared by every category). */
export const FOCUS={
  titles:['{Phrase}','{Phrase}: key points','A closer look at {phrase}','Focus: {phrase}'] as Line[],
  bullets:['Defining {phrase}','The role of {phrase} in {topic}','{Phrase} in practice','Common challenges with {phrase}','Good practices for {phrase}','A real example of {phrase}','Questions to ask about {phrase}','Where {phrase} can make the biggest difference','Figures for {phrase}: {data}','Mistakes to avoid with {phrase}','First steps to improve {phrase}','Links between {phrase} and {kw}'] as Line[],
  notes:['Explain the meaning of {phrase} here and why it is part of this presentation.','Share one example of {phrase} from your own experience or research.','Connect {phrase} back to the main topic before moving on.'],
  take:'{Phrase}: a key area to act on' as Line
};

export const AGENDA_TITLES:Line[]=['Agenda','What we will cover','Today’s agenda'];
export const CONCLUSION_TITLES:Line[]=[{p:'Key takeaways',s:'What to remember',x:'Key takeaways'},'Summary','Conclusion'];
/** Extra takeaways when a short deck has fewer than three content slides to summarise. */
export const EXTRA_TAKEAWAYS:Line[]=[{p:'We know what to focus on next',s:'We know what to do next',x:'Now is the time to act'},'Questions and ideas are welcome','Small steps lead to real progress'];

export const NOTES={
  title:{p:'Welcome the audience and introduce yourself. Explain in one sentence what this presentation about {topic} will cover.',s:'Say hello and tell the audience your name. Explain simply that today is about {topic}.',x:'Open with energy and introduce yourself. Tell the audience why {topic} should have their full attention today.'} as Line,
  agenda:['Walk through the agenda so the audience knows what to expect.','Mention how long the presentation will take and when you will take questions.'],
  conclusion:['Summarise the main points in a few sentences.','Repeat the one message you want the audience to remember.'],
  closing:{p:'Thank the audience and invite questions. If there are none, repeat the key next step.',s:'Say thank you and ask if anyone has questions. Keep your answers short and simple.',x:'Thank the audience and ask for their support. Restate the action you want them to take.'} as Line,
  section:['This slide opens the part of the presentation about {section}.','Pause briefly so the audience knows a new part is starting.'],
  data:'Replace each [Add your data here] with a figure from your own sources.',
  tone:{
    professional:['Keep this part brief and focused on the main point.','Pause here and invite questions before moving on.','Link this slide back to the overall goal.'],
    simple:['Use simple words and one everyday example.','Check that everyone is following before you move on.','Keep each point short and clear.'],
    persuasive:['Stress what the audience gains from this point.','Speak with confidence and keep the energy up.','Ask the audience to picture the result.']
  } as Record<ToneKey,string[]>
};
