// The five finds on the stairway, in the order you meet them.
export const FRED_EMAIL = 'Fred@vaib.co.za';

export const APPS = {
  career: {
    no: '01',
    name: 'Career Compass',
    clip: '/media/compass-spin.mp4',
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
    clip: '/media/scales-spin.mp4',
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
    clip: '/media/tablet-spin.mp4',
    kind: 'Print & branding tool',
    tagline: 'Display units, designed in minutes.',
    line: 'Display units, designed in minutes',
    pitch:
      'A studio app for a branding company: design free-standing display units for screens, phones and more. Start from a ready-made type or describe a custom one, with no training needed.',
    feats: ['Ready-made FSU types', 'Custom designs from a description or a photo', 'Runs in-house, light on AI costs'],
    url: null,
    tryLabel: 'Ask for a demo',
    note: 'FSU Studio runs in-house, so we give the demo ourselves.',
  },
  lobola: {
    no: '04',
    name: 'My Lobola',
    clip: '/media/calf-spin.mp4',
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
    clip: '/media/scroll-spin.mp4',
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

// The climb's music. To use your own song, put it at public/music/heaven.mp3
// (it then wins over the placeholder), or change url below.
export const MUSIC = {
  url: '/music/heaven.mp3',
  credit: '',
};

export const ORDER = ['career', 'mayor', 'fsu', 'lobola', 'sharp'];

export function mailto(subject, body = '') {
  return `mailto:${FRED_EMAIL}?subject=${encodeURIComponent(subject)}${body ? `&body=${encodeURIComponent(body)}` : ''}`;
}
