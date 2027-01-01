export const LETTER_RECIPIENTS = [
  'No one',
  'Myself',
  'Someone I lost',
  'Someone who hurt me',
  'Someone I broke',
  'Someone I wish I had told',
  'The void',
] as const;

export type LetterRecipient = (typeof LETTER_RECIPIENTS)[number];

export const PUBLIC_ARCHIVE_FILTERS = [
  'All',
  'Someone I lost',
  'Myself',
  'Someone who hurt me',
  'Someone I broke',
  'No one',
  'Someone I wish I had told',
] as const;

export const CHIP_PLACEHOLDERS: Record<LetterRecipient, string> = {
  'Someone I lost': 'Start with what you miss most. Or just start with today.',
  Myself:
    "Say what you've never let yourself say out loud. No one is watching. Not even you.",
  'Someone who hurt me':
    "You don't have to be fair. You don't have to forgive. Just say what it did to you.",
  'Someone I broke':
    "You don't have to explain yourself. Just say what you wish you could take back — or what you'd say if they'd listen.",
  'No one':
    "Just write. Let out whatever needs to come out. It doesn't have to make sense or go anywhere or be for anyone.",
  'Someone I wish I had told':
    "It's not too late to say it. Not here. Start with what they never got to hear.",
  'The void':
    'This goes nowhere and everywhere. Say the thing that has no address.',
};

export interface GuideItem {
  icon: string;
  title: string;
  summary: string;
  paragraphs: string[];
  sayInsteadLabel: string;
  sayInsteadQuote: string;
  closing: string;
}

export const GUIDE_DATA: GuideItem[] = [
  {
    icon: 'i.',
    title: "You don't need the right words",
    summary:
      'Most people avoid talking about grief because they fear saying the wrong thing.',
    paragraphs: [
      "Most people pull away from someone who is grieving because they're terrified of saying the wrong thing. They rehearse lines, second-guess themselves, and eventually say nothing — leaving the grieving person feeling invisible.",
      "The truth is: there are no perfect words. Grief doesn't need to be solved with language. What it needs is presence. Being there — imperfectly, awkwardly, quietly — is almost always more meaningful than a carefully crafted message.",
    ],
    sayInsteadLabel: 'Instead of silence, try —',
    sayInsteadQuote:
      '"I don\'t know what to say, but I\'m here. And I\'m not going anywhere."',
    closing:
      "That's enough. The admission that you don't have the words is itself an act of honesty and love.",
  },
  {
    icon: 'ii.',
    title: "Don't set a timeline",
    summary:
      "Grief doesn't have a deadline. Let them move at their own pace.",
    paragraphs: [
      "Grief has no expiry date. It doesn't follow a calendar, and it doesn't care about what seems reasonable to an outside observer. What looks like \"too long\" to someone watching is often still raw and immediate to the person living it.",
      'Phrases like "you should be feeling better by now" communicate that the grieving person\'s pain has overstayed its welcome. That\'s a painful thing to hear when you\'re already struggling.',
    ],
    sayInsteadLabel: 'What helps instead —',
    sayInsteadQuote: '"Take all the time you need. I\'m not keeping track."',
    closing:
      "Grief is not linear. Some days will feel like progress. Others like starting over. Both are part of the same process. Your job isn't to monitor the timeline — it's to be steady within it.",
  },
  {
    icon: 'iii.',
    title: 'Say their name',
    summary:
      'People who are grieving often fear that the person they lost will be forgotten.',
    paragraphs: [
      'One of the quietest fears in grief is that the person who was lost will simply be forgotten — that the world will move on as if they never existed. This fear can make the grieving person feel completely alone, even in a room full of people who love them.',
      'Saying the name of the person who died is not a reminder of the loss — the person grieving has not forgotten. It is an acknowledgment that the one they loved was real, mattered, and is still worth speaking about.',
    ],
    sayInsteadLabel: 'Something small that means everything —',
    sayInsteadQuote:
      '"I was thinking about Priya today. I remembered how she used to laugh at her own jokes before she finished them."',
    closing:
      "Sharing a specific memory tells the grieving person that others hold their loved one too — and that they don't have to carry that memory alone.",
  },
  {
    icon: 'iv.',
    title: 'Show up without waiting to be asked',
    summary:
      '"Let me know if you need anything" places the burden back on the grieving person.',
    paragraphs: [
      '"Let me know if you need anything" is said with genuine warmth. But in practice, it places an invisible burden on the grieving person: identify your own needs, reach out, and risk feeling like an inconvenience.',
      "Most people who are grieving will not ask. Not because they don't need help, but because asking feels like too much effort — or too much vulnerability — in an already exhausted state.",
    ],
    sayInsteadLabel: 'Be specific. Be direct —',
    sayInsteadQuote:
      '"I\'m bringing food on Thursday evening. I\'ll leave it at the door — you don\'t have to open it or talk."',
    closing:
      "The specificity is the kindness. You've removed the decision-making. Small, concrete acts — a meal, a check-in text, a quiet presence — matter more than open-ended offers.",
  },
  {
    icon: 'v.',
    title: "Don't try to reframe the pain",
    summary:
      'Phrases like "at least they didn\'t suffer" are meant to comfort but often don\'t land that way.',
    paragraphs: [
      'When we see someone in pain, our instinct is to reduce it — to offer a perspective that makes things feel more bearable. So we reach for phrases like "at least they didn\'t suffer," "they\'re in a better place," or "everything happens for a reason."',
      'These phrases are rarely comforting. They often communicate, unintentionally: your grief is excessive, and here\'s a reason to feel less of it. For someone raw with loss, that lands like a dismissal.',
    ],
    sayInsteadLabel: 'What actually helps —',
    sayInsteadQuote:
      '"This is so hard. I\'m so sorry you\'re going through this."',
    closing:
      "Simple acknowledgment — without reframing, without silver linings — is more powerful than you might expect. It says: I see that this hurts, and I'm not trying to talk you out of it.",
  },
  {
    icon: 'vi.',
    title: 'Stay longer than most people do',
    summary:
      "Support is highest in the first weeks — and drops off just when it's needed most.",
    paragraphs: [
      'In the immediate aftermath of a loss, support flows in. People show up, they call, they check in. But slowly — usually within a few weeks — life resumes for everyone else, and the attention fades.',
      "The problem is that grief often deepens once the initial shock passes. The numbness lifts and the reality sets in. This is exactly when the grieving person needs support the most — and when they're least likely to receive it.",
    ],
    sayInsteadLabel: 'Mark your calendar —',
    sayInsteadQuote:
      '"I\'m setting a reminder to check in with you next month. Not because I expect you to be okay, but because I want you to know I\'m still thinking of you."',
    closing:
      "A message at three months. A call on the anniversary. An unexpected note in the middle of an ordinary week. Grief is long. Presence doesn't have to be constant — but it should be enduring.",
  },
  {
    icon: 'vii.',
    title: "Don't ask them to forgive themselves",
    summary:
      'Telling someone to "let it go" rarely lands the way you mean it. Guilt has its own timeline.',
    paragraphs: [
      'Guilt is one of the loneliest things a person can carry. Unlike grief, which people around you tend to acknowledge, guilt is often invisible — and the people carrying it have usually already told themselves every harsh thing you might think to say.',
      'When you tell someone to "forgive themselves" or "stop blaming themselves", you\'re not wrong to want that for them. But what they often hear is: your guilt is inconvenient, and I\'d like you to be done with it now.',
      "What actually helps is refusing to add your judgment to the weight they're already carrying. You don't have to agree with how they see themselves. You just have to stay.",
    ],
    sayInsteadLabel: 'Instead of a verdict, try —',
    sayInsteadQuote:
      '"I\'m not here to tell you how to feel about it. I\'m just here."',
    closing:
      "Guilt softens over time — not because someone talked a person out of it, but because they felt safe enough to look at it honestly. You can be that safety. You don't have to be the solution.",
  },
  {
    icon: 'viii.',
    title: "Don't wait for them to open up",
    summary:
      'Some people will never say "I\'m struggling." That doesn\'t mean they aren\'t. Show up anyway.',
    paragraphs: [
      "There is a particular kind of person who will never ask for help. Not because they don't need it — but because asking feels like becoming a burden. Because they have spent so long being the one who holds things together that falling apart, even privately, feels like a betrayal of who they are.",
      'These are the people who say "I\'m fine" and mean it as a full stop. Who deflect with humour. Who disappear quietly when things get hard rather than reach out.',
      "Waiting for them to open up means waiting indefinitely. They won't. Not because they don't trust you — but because the door to asking for help has been closed for so long they've forgotten it exists.",
    ],
    sayInsteadLabel: "Don't ask. Just arrive —",
    sayInsteadQuote:
      '"I\'m not checking in because I think something\'s wrong. I\'m checking in because you matter to me and I don\'t need a reason."',
    closing:
      "You don't need permission to show up for someone. The knock itself is the message. It says: I see you, even when you're trying not to be seen.",
  },
];

export type ReflectMood =
  | 'All'
  | 'Presence & Now'
  | 'Grief & Loss'
  | 'Anger & Distance'
  | 'Fear & Unsaid'
  | 'Love & Light';

export const REFLECT_MOODS: readonly ReflectMood[] = [
  'All',
  'Presence & Now',
  'Grief & Loss',
  'Anger & Distance',
  'Fear & Unsaid',
  'Love & Light',
];

export const REFLECT_QUESTION_GROUPS: Array<{
  mood: Exclude<ReflectMood, 'All'>;
  questions: string[];
}> = [
  {
    mood: 'Presence & Now',
    questions: [
      // how have you been, really
      'Describe the last hour of yesterday, only what you did and what was around you.',
      'What have your hands been doing lately when nobody is asking anything of them?',
      'If the past few weeks were a room, what is in it, and where are you standing?',
      "What is the weather inside you right now? Report it to someone who can't see it.",
      'What has been playing in the background of your week: a song, a sound, a silence?',
      'What have you been carrying this week, in your pockets, your bag, or your head?',
      'The last time someone asked how you were, what did you say, and what did you want to say instead?',
      'What do you do to get through the evenings now?',
      // numbness
      "When did you last stand somewhere and realize you had no idea how long you'd been there?",
      'When you check inside yourself right now and find nothing, what does the nothing look like?',
      'What did you do the last time something big happened and you simply kept going?',
      'What has gone grey in your days that used to have color?',
      // the body
      'What shape, weight, and temperature does the thing in the middle of you have right now?',
      "If what you've been carrying had a color, a texture, and a sound, what would they be?",
      'Which part of your body has been holding the week, and what does it want to do?',
      "When someone says a name you've been avoiding, what does your chest do?",
      // seen from the outside
      'If someone watched you for a day without hearing you speak, what would they conclude about you?',
      "What would your closest friend say they've noticed about you lately that you haven't mentioned?",
      'If a stranger sat beside you on a bench, what would they see in how you hold yourself?',
      'If your reflection in the window at night could speak, what would it ask you?',
      // in their own images
      'Lately has been like what? And what kind of that is it?',
      'What is the thing you keep walking around inside you, and what do you see when you finally walk up to it?',
    ],
  },
  {
    mood: 'Grief & Loss',
    questions: [
      // grief
      'What belonging of theirs, or from that time, do you still keep, and where is it right now?',
      'Describe the last ordinary day before everything changed, as far as you can remember it.',
      'What do you still do the way they used to?',
      'Where were you when it became real, and what was in front of your eyes?',
      'What have you almost reached for, a phone, a name, a second cup, before remembering?',
      'What room in your life has been left exactly as it was?',
      'What time of day do you find yourself standing still?',
      // longing and nostalgia
      'What smell, song, or street takes you back, and how far?',
      'What would you walk back into for one afternoon, if you could?',
      'Whose voice from the next room do you still remember?',
      // shame, guilt, regret
      'What do you avoid walking past, looking up, or driving by?',
      'If you could stand in the doorway of one past moment and say a single sentence to the person in the room, which moment, and what sentence?',
      'What have you never told anyone, and where does it sit in your body?',
    ],
  },
  {
    mood: 'Anger & Distance',
    questions: [
      // anger
      'What did you say, or almost say, with your jaw closed?',
      'Which conversation is still running in your head while your body does other things?',
      'What would you say if you knew nothing would come of it, and to whom?',
      'What have you been gripping lately: a wheel, a pen, a sentence?',
      'What did you put down too hard recently?',
      // loneliness
      "Describe the loudest silence you've sat in lately.",
      "Who did you last want to message and didn't, and how did the message read in your head?",
      'What do you do with the empty side of the table, the bed, or the car seat?',
      'When did you last speak out loud to no one, and what did you say?',
      'In a room full of people, where does your gaze go?',
      'What do you hope to see when you pick up your phone?',
      // betrayal
      'Where were you standing when you found out, and what did you do with your hands?',
      'What did you believe about someone that you no longer do, and what was the last thing holding it up?',
      "What do you check, lock, or double-check now that you didn't before?",
      'What would you ask them if they had to answer in one honest breath?',
      'What have you stopped handing over to people?',
    ],
  },
  {
    mood: 'Fear & Unsaid',
    questions: [
      // fear and anxiety
      'What do you check before you sleep?',
      'What does your body do at 3 a.m. while your mind is trying to rest?',
      'What do you picture waiting at the end of the street before you reach it?',
      // sane, insane, and the strange
      "What thought have you had lately that you wouldn't say out loud in case it sounded strange?",
      "What did you do recently that you couldn't explain to someone watching?",
      'What does your head sound like when the house goes silent?',
      'Where does your mind go when it has nowhere to be?',
      "What were you completely certain of a year ago that you now can't picture yourself believing?",
    ],
  },
  {
    mood: 'Love & Light',
    questions: [
      // love
      "Describe a moment with someone when you didn't want time to move. What was in the room?",
      'What do you do for someone that you have never told them about?',
      'Whose handwriting would you know anywhere, and where do you keep it?',
      'What small thing about them can you still see when you close your eyes?',
      'Whose walk, laugh, or footsteps could you pick out of any crowd?',
      'What would you give up without stopping to think, and for whom?',
      // kindness and tenderness
      "What did someone do for you that you didn't know how to receive?",
      'Describe something small a person did that stayed with you longer than it should have.',
      'What have you done for someone that cost you something and that no one noticed?',
      "Who stayed after seeing the worst of you, and what were they doing when you noticed they hadn't left?",
      // wonder
      'Describe the last thing you stopped to look at.',
      'What did you see, hear, or smell recently that took you somewhere else for a second?',
      'What have you seen only once and still think about?',
      'What did you watch for a long time as a child, without anyone telling you to stop?',
      // relief and peace
      'When did you last put something down and notice how light your arms were?',
      'Describe a minute recently when nothing was asked of you.',
      // hope
      'What are you still doing, quietly, as if it will work out?',
      'What did you plant, start, or leave a light on for?',
      // joy
      "Describe the last time you laughed so hard you couldn't finish the sentence.",
      'What were you doing the last time you forgot to check the time?',
      // pride and being seen
      "When did someone last look at you and really see what you'd done?",
      'What have you carried through that no one around you knows about?',
    ],
  },
];

export const REFLECT_QUESTIONS: string[] = REFLECT_QUESTION_GROUPS.flatMap(
  (g) => g.questions
);

export const ADMIN_LOGIN_QUOTES: Array<{ t: string; by: string }> = [
  {
    t: "You're only given a little spark of madness. You mustn't lose it.",
    by: 'Robin Williams',
  },
  {
    t: 'No matter what people tell you, words and ideas can change the world.',
    by: 'Robin Williams · Dead Poets Society',
  },
  {
    t: "I used to think that the worst thing in life was to end up alone. It's not. The worst thing in life is to end up with people who make you feel alone.",
    by: 'Robin Williams',
  },
  {
    t: "You will have bad times, but they will always wake you up to the stuff you weren't paying attention to.",
    by: 'Robin Williams',
  },
  {
    t: "What's right is what's left if you do everything else wrong.",
    by: 'Robin Williams',
  },
  {
    t: "Please, don't worry so much. Because in the end, none of us have very long on this Earth. Life is fleeting. And if you're ever distressed, cast your eyes to the summer sky.",
    by: 'Robin Williams',
  },
  {
    t: 'Make your life spectacular. I know I did.',
    by: 'Robin Williams',
  },
  {
    t: 'There is still a lot to learn and there is always great stuff out there. Even mistakes can be wonderful.',
    by: 'Robin Williams',
  },
];

export const CRISIS_RESOURCES = [
  {
    region: 'United States & Canada',
    service: '988 Suicide & Crisis Lifeline',
    detail: 'Call or text 988 (free, confidential, 24/7)',
    href: 'https://988lifeline.org/',
  },
  {
    region: 'India',
    service: 'Tele-MANAS / KIRAN',
    detail: 'Call 14416 or 1800-891-4416 (24/7) · Vandrevala Foundation: +91 9999 666 555',
    href: 'https://telemanas.mohfw.gov.in/',
  },
  {
    region: 'United Kingdom',
    service: 'Samaritans',
    detail: 'Call 116 123 or email jo@samaritans.org',
    href: 'https://www.samaritans.org/',
  },
  {
    region: 'International',
    service: 'Find A Helpline',
    detail: 'Free, confidential crisis support in over 130 countries',
    href: 'https://findahelpline.com/',
  },
];
