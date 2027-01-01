// The six finds on the stairway, in the order you meet them.
export const FRED_EMAIL = 'Fred@vaib.co.za';
// Digits only, with the country code (27821234567). While this is empty the site offers email alone;
// fill it in and every form gets a WhatsApp button as its first choice.
export const WHATSAPP = '27795774877';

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
    kind: 'Culture · Consumer app',
    tagline: 'Paying too many cows?',
    line: 'Paying too many cows?',
    pitch:
      'A friendly lobola calculator. Pick a culture, get an estimate using live cattle prices, and ask Uncle Wisdom, an AI elder, anything you are too shy to ask at home. Share your estimate with one link.',
    feats: ['Live cattle prices', 'Ask Uncle Wisdom, the AI elder', 'Stories, numbers and other ways to pay'],
    url: 'https://my-lobola.vercel.app',
    tryLabel: 'Try it',
  },
  podium: {
    no: '05',
    name: 'Podium',
    kind: 'Speaking coach',
    tagline: 'Speak like you mean it.',
    line: 'Daily training for your voice',
    pitch:
      'A daily speaking trainer. Follow the day\'s plan, warm up with drills, record yourself and get a score, build a pitch, and grow your words, quotes and confidence one day at a time.',
    feats: ['A daily plan with a streak', 'Record yourself and get a score', 'Pitch builder, words and quotes'],
    url: 'https://podium-speaking-trainer.vercel.app',
    tryLabel: 'Try it',
  },
  camcat: {
    no: '06',
    name: 'Camera cat',
    kind: 'Photographer site',
    tagline: 'Photos with a little purr.',
    line: 'Photos with a little purr',
    pitch:
      'A playful site for a young photographer, hosted by Pixel, her white cat. Browse the work, see what a shoot costs and book a session, with Pixel showing you around.',
    feats: ['Portfolio with a cat for a guide', 'Packages and booking', 'Cosy, playful 3D touches'],
    url: 'https://camera-cat.vercel.app',
    tryLabel: 'Try it',
  },
};

// The climb's music. To use your own song, put it at public/music/heaven.mp3
// (it then wins over the placeholder), or change url below.
export const MUSIC = {
  url: '/music/heaven.mp3',
  credit: '',
};

export const ORDER = ['career', 'mayor', 'fsu', 'lobola', 'podium', 'camcat'];

export function mailto(subject, body = '') {
  return `mailto:${FRED_EMAIL}?subject=${encodeURIComponent(subject)}${body ? `&body=${encodeURIComponent(body)}` : ''}`;
}
// for people whose computer has no email app set up
export const gmail = (subject, body = '') => `https://mail.google.com/mail/?view=cm&fs=1&to=${FRED_EMAIL}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
export const whatsapp = (text) => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`;
