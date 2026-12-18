// The street, in order. Each stop is a camera mark on the set.
export const FRED_EMAIL = 'Fred@vaib.co.za';

export const APPS = {
  career: {
    no: '01',
    name: 'Career Compass',
    kind: 'Education · Non-profit',
    tagline: 'Careers for the age of AI.',
    line: 'Careers for the age of AI',
    pitch:
      'The Career Compass Foundation helps young South Africans find their way into work. Its site is home to the Career Compass Expo 2027, "The Future of Work: Careers in an Age of AI", with daily resources and campaigns for learners.',
    feats: ['Expo 2027 hub for visitors and exhibitors', 'Daily career and AI resources', 'Campaigns that help schools and learners'],
    url: 'https://thecareercompass.co.za',
    tryLabel: 'Visit the site',
  },
  mayor: {
    no: '02',
    name: 'Mayor Meter',
    kind: 'Civic tech',
    tagline: 'Is he delivering?',
    line: "Tracking Joburg's mayor, day by day",
    pitch:
      "A daily tracker of Johannesburg mayor Herman Mashaba's promises. Every promise is scored as waiting, started, delivered or missed, with a short log every evening and the latest news gathered in one place.",
    feats: ['Every promise scored, with sources', 'A daily log and phone alerts', 'Independent of any party'],
    url: 'https://mayormeter.vercel.app',
    tryLabel: 'Try it',
  },
  fsu: {
    no: '03',
    name: 'FSU Studio',
    kind: 'Print & branding tool',
    tagline: 'Display units, designed in minutes.',
    line: 'Display units, designed in minutes',
    pitch:
      'A studio app for a branding company: design free-standing display units for screens, phones and more. Start from a ready-made type or describe a custom one, with no training needed.',
    feats: ['Ready-made FSU types', 'Custom designs from a description or a photo', 'Runs in-house, light on AI costs'],
    url: null,
    tryLabel: 'Ask for a demo',
    note: 'FSU Studio runs in-house, so the demo is shown by Fred.',
  },
  lobola: {
    no: '04',
    name: 'My Lobola',
    kind: 'Culture · Consumer app',
    tagline: 'Paying too many cows?',
    line: 'Paying too many cows?',
    pitch:
      'A friendly lobola calculator. Pick a culture, get an estimate using live cattle prices, and ask Uncle Wisdom, an AI elder, anything you are too shy to ask at home. Share your estimate with one link.',
    feats: ['Live cattle prices', 'Ask Uncle Wisdom, the AI elder', 'Stories, numbers and other ways to pay'],
    url: 'https://my-lobola.vercel.app',
    tryLabel: 'Try it',
  },
  sharp: {
    no: '05',
    name: 'SharpPost',
    kind: 'AI marketing',
    tagline: 'Your posts, written and posted.',
    line: 'Your posts, written and posted',
    pitch:
      'An AI marketing assistant that writes posts in your brand voice, makes the pictures, and posts them for you on Facebook, Instagram and LinkedIn. A fresh news post is ready every morning.',
    feats: ['Writes in your brand voice', 'An AI picture for every post', 'You approve, it posts'],
    url: null,
    tryLabel: 'Book a demo',
    note: 'SharpPost is in private testing, so demos are by request.',
  },
};

// Camera marks. x is where along the street the stop sits.
export const STOPS = [
  { id: 'open', x: -4, label: 'The street', line: 'Swipe up to walk' },
  { id: 'career', x: 0 },
  { id: 'mayor', x: 13 },
  { id: 'fsu', x: 26 },
  { id: 'plotA', x: 37, label: 'Your idea here', line: 'An empty plot, ready to build', idea: true },
  { id: 'lobola', x: 49 },
  { id: 'sharp', x: 61 },
  { id: 'plotB', x: 72, label: 'Your idea here', line: 'An empty plot, ready to build', idea: true },
  { id: 'reveal', x: 36, label: 'The Set', line: 'Every building started as an idea' },
];

export function mailto(subject, body = '') {
  return `mailto:${FRED_EMAIL}?subject=${encodeURIComponent(subject)}${body ? `&body=${encodeURIComponent(body)}` : ''}`;
}
