type InsultTone = "sarcastic" | "witty" | "brutal";

interface GeneratorOptions {
  tone?: InsultTone;
  topic?: string;
  target?: string;
}

const TEMPLATES: Record<InsultTone, string[]> = {
  sarcastic: [
    "Oh, how wonderful it must be to be so absolutely clueless—oh wait, you're proving my point.",
    "I'd compliment your intelligence, but then I'd have to lie.",
    "You have the charisma of a wet sock and the intellect of a bread box.",
    "Oh, what a pleasant surprise to see you trying. How did that work out for you?",
    "Your confidence is truly inspiring—almost as inspiring as your complete lack of self-awareness.",
    "Well, well, well... if it isn't the human equivalent of a participation trophy.",
    "You know, most people work hard to achieve mediocrity—you've made it look effortless.",
    "I'd explain it to you, but based on your face, you wouldn't understand anyway.",
    "You're like a software update that somehow made things worse.",
    "Ah yes, the sound of absolute certainty from someone who's never been right about anything.",
    "You're proof that evolution can go both forwards and backwards.",
    "It's impressive how you manage to make everything about yourself while adding nothing of value.",
  ],
  witty: [
    "You're the reason the gene pool needs a chemical upgrade.",
    "I'm not saying you're boring, but time takes a nap whenever you start talking.",
    "Your mind is like a parachute—functioning only when open, and not for long.",
    "You're about as useful as a screen door on a submarine—technically interesting, practically hollow.",
    "If ignorance is bliss, you must be the happiest person on the planet.",
    "I'd call you a thinking cap, but nature beat me to it.",
    "You're like a dictionary—full of information, but nobody wants to read you.",
    "If you were any more average, you'd be a statistical anomaly.",
    "You're the reason the middle child syndrome was invented.",
    "You bring everyone so much joy... when you leave.",
    "I'd explain it with a metaphor, but you'd probably take it literally.",
    "Your personality is like an empty WiFi signal—all potential, no substance.",
  ],
  brutal: [
    "You're so profoundly mediocre that you've actually lowered the average.",
    "I'd agree with you, but then we'd both be wrong—and I have standards.",
    "You're not stupid; you just have bad luck thinking.",
    "If your DNA were any more recessive, you'd be a suggestion.",
    "The world would be better off if you took up sky-diving—without a parachute.",
    "You're not a complete failure—you could always serve as a bad example.",
    "I'd call you an idiot, but that would be an insult to idiots everywhere.",
    "You're so dense that light bends around you.",
    "If you were any less intelligent, you'd qualify as a plant.",
    "The垃圾桶 would be an upgrade for you—it's used to holding things together.",
    "You're proof that natural selection can be postponed indefinitely.",
    "I've seen better arguments in fortune cookies.",
  ],
};

const SUBJECTS = [
  "you", "your existence", "your very presence", "your personality", 
  "your charm", "your intellect", "your decision-making", "your character",
  "everything you touch", "your aura", "your vibe", "your very essence",
];

const OBSERVATIONS: Record<InsultTone, string[]> = {
  sarcastic: [
    "which is truly remarkable",
    "and honestly, it's exhausting to witness",
    "yet somehow you remain unashamed",
    "which takes a special kind of talent",
    "and somehow the universe allows it",
    "which must be exhausting for your ego",
    "yet here we are",
    "and I'm expected to take you seriously",
  ],
  witty: [
    "in ways that defy explanation",
    "with the elegance of a dumpster fire",
    "like a plot twist nobody asked for",
    "that Shakespeare would call predictable",
    "with the subtlety of a sledgehammer",
    "in the most disappointing way possible",
    "that defies all known laws of comedy",
    "like a punchline missing its setup",
  ],
  brutal: [
    "and it's genuinely impressive in the worst way",
    "in ways that should be studied",
    "with an expertise usually reserved for professionals",
    "that's frankly concerning for your species",
    "in a manner that should embarrass you",
    "that makes me question everything",
    "in ways that hurt to witness",
    "that the universe clearly made a mistake",
  ],
};

const VERBS = [
  "achieve", "manage", "accomplish", "represent", "embody", "personify",
  " epitomize", "demonstrate", "exhibit", "manifest",
];

const ADVERBS = [
  "utterly", "absolutely", "genuinely", "truly", "remarkably",
  "profoundly", "staggeringly", "breathtakingly", "devastatingly",
];

const PIVOTS: Record<InsultTone, string[]> = {
  sarcastic: [
    "Not that you'd notice, of course.",
    "But please, go on—I'm fascinated.",
    "The applause is deafening.",
    "Please, tell me more about your hobbies.",
    "I'm sure your mother is very proud.",
    "And the award goes to...",
    "Your fan club is breathlessly waiting.",
    "How do you manage it all?",
  ],
  witty: [
    "It's almost artistic, really.",
    "One might even call it... memorable.",
    "The universe works in mysterious ways.",
    "There's probably a moral in there somewhere.",
    "Life finds a way—usually to disappoint.",
    "And they say truth is stranger than fiction.",
    "Plot twist of the century.",
    "Now that's what I call entertainment.",
  ],
  brutal: [
    "And yet you wake up every morning.",
    "The real tragedy is you don't see it.",
    "It's honestly a wonder you function.",
    "Some of us are concerned.",
    "A truly remarkable failure.",
    "The world weeps.",
    "Rest in mediocrity.",
    "And the plot thickens.",
  ],
};

function random<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function generateTemplateInsult(tone: InsultTone): string {
  return random(TEMPLATES[tone]);
}

function generateCompositeInsult(tone: InsultTone): string {
  const templates = [
    () => {
      const pivot = random(PIVOTS[tone]);
      const subject = random(SUBJECTS);
      const observation = random(OBSERVATIONS[tone]);
      return `Oh, wonderful. ${capitalize(subject)} ${random(VERBS)} ${random(ADVERBS)} ${random(ADVERBS)} ${observation}. ${pivot}`;
    },
    () => {
      const obs = random(OBSERVATIONS[tone]);
      const pivot = random(PIVOTS[tone]);
      return `${capitalize(random(SUBJECTS))} ${random(VERBS)} ${random(ADVERBS)} ${random(ADVERBS)} ${obs}—${pivot}`;
    },
    () => {
      const subject = random(SUBJECTS);
      const obs = random(OBSERVATIONS[tone]);
      const pivot = random(PIVOTS[tone]);
      return `${capitalize(subject)} ${random(VERBS)} ${random(ADVERBS)} ${obs}. ${pivot}`;
    },
    () => {
      const obs = random(OBSERVATIONS[tone]);
      const subject = random(SUBJECTS);
      const pivot = random(PIVOTS[tone]);
      return `${capitalize(subject)} ${random(VERBS)} ${random(ADVERBS)} ${obs}—${pivot} And you call yourself ${random(["a person", "a human", "a functioning adult", "an intellectual", "a contribution to society"])}.`;
    },
  ];
  
  return random(templates)();
}

function generateTopicInsult(tone: InsultTone, topic: string): string {
  const topicTemplates: Record<InsultTone, (t: string) => string[]> = {
    sarcastic: (t) => [
      `Ah yes, ${t}—your favorite subject. Too bad you're failing at it with flying colors.`,
      `Talking about ${t} with you is like discussing art with a broken printer—mostly frustrating, occasionally confusing.`,
      `I see you've chosen ${t} as your area of expertise. Bold move for someone so consistently wrong.`,
      `The fact that you have opinions about ${t} is the real tragedy here.`,
    ],
    witty: (t) => [
      `Your takes on ${t} are like a lighthouse in a fog—completely useless and somehow still disappointing.`,
      `Discussing ${t} with you is like reading a book written by an algorithm with no soul.`,
      `You've really mastered ${t}—mastered being the operative word in "mastered the art of missing the point."`,
      `If ${t} were a crime, you'd be serving multiple life sentences.`,
    ],
    brutal: (t) => [
      `Your knowledge of ${t} is like a museum exhibit—outdated and nobody visits.`,
      `You've contributed nothing to ${t}, yet here you are, opinions blazing like a dying star.`,
      `If ${t} were a competition, you'd be the cautionary tale they warn others about.`,
      `You don't know ${t}—you merely share space with people who do.`,
    ],
  };
  
  return random(topicTemplates[tone](topic));
}

function generateTargetInsult(tone: InsultTone, target: string): string {
  const pivot = random(PIVOTS[tone]);
  const obs = random(OBSERVATIONS[tone]);
  
  const templates: Record<InsultTone, string[]> = {
    sarcastic: [
      `Someone who ${target} while somehow believing they're doing well is truly a sight to behold. ${pivot}`,
      `The audacity to ${target} while maintaining that composure is... honestly, I'm impressed in the worst way.`,
    ],
    witty: [
      `The fact that someone who ${target} still gets invited places is one of life's great mysteries.`,
      `Your talent for ${target} while remaining oblivious to the damage is almost admirable.`,
    ],
    brutal: [
      `People who ${target} typically have the self-awareness to hide it—you, however, do not.`,
      `Your ability to ${target} while functioning in society is concerning for everyone involved.`,
    ],
  };
  
  return random(templates[tone]);
}

export function generateCustomInsult(options: GeneratorOptions = {}): string {
  const tone = options.tone || random(["sarcastic", "witty", "brutal"] as InsultTone[]);
  
  if (options.topic) {
    return generateTopicInsult(tone, options.topic);
  }
  
  if (options.target) {
    return generateTargetInsult(tone, options.target);
  }
  
  if (Math.random() > 0.5) {
    return generateTemplateInsult(tone);
  }
  
  return generateCompositeInsult(tone);
}

export function generateBattleInsult(): string {
  const tone = random(["sarcastic", "witty", "brutal"] as InsultTone[]);
  
  if (Math.random() > 0.3) {
    return generateTemplateInsult(tone);
  }
  
  return generateCompositeInsult(tone);
}

export function determineWinner(userInsult: string, aiInsult: string): "user" | "ai" | "tie" {
  const uLen = userInsult.length;
  const aLen = aiInsult.length;
  const uWords = userInsult.split(/\s+/).length;
  const aWords = aiInsult.split(/\s+/).length;
  
  const uScore = uLen * 0.3 + uWords * 1.5;
  const aScore = aLen * 0.3 + aWords * 1.5;
  
  const diff = Math.abs(uScore - aScore);
  
  if (diff < 5) {
    return Math.random() > 0.5 ? "user" : "ai";
  }
  
  return uScore > aScore ? "user" : "ai";
}
