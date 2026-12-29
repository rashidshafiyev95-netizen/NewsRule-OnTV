import kidsSpaceImg from '../assets/images/kids_space_explorers_1798451553241.jpg';
import kidsOceanImg from '../assets/images/kids_ocean_friends_1798451553715.jpg';
import kidsSportsImg from '../assets/images/kids_sports_park_1798451553513.jpg';
import kidsArtMusicImg from '../assets/images/kids_art_music_1798451553568.jpg';

export type KidsCategory = 'All' | 'Science' | 'Weather' | 'Sports' | 'Entertainment';

export interface KidsStory {
  id: string;
  title: string;
  category: Exclude<KidsCategory, 'All' | 'Weather'>;
  readTime: string;
  ageRange: string;
  summary: string;
  paragraphs: string[];
  funFact: string;
  imageUrl: string;
  imageAlt: string;
  accent: 'sky' | 'teal' | 'amber' | 'coral';
}

export const KIDS_CATEGORIES: KidsCategory[] = [
  'All',
  'Science',
  'Weather',
  'Sports',
  'Entertainment',
];

export const KIDS_STORIES: KidsStory[] = [
  {
    id: 'kids-rover-stars',
    title: 'How Tiny Space Rovers Explore Faraway Worlds',
    category: 'Science',
    readTime: '3 min read',
    ageRange: 'Ages 6–10',
    summary:
      'Meet the clever rolling robots that take photos, scoop dust, and look up at shimmering planets millions of miles away.',
    paragraphs: [
      'Far beyond the clouds, robot explorers called rovers roll slowly over rocky hills and sandy valleys. They carry tiny cameras where their eyes would be, helping scientists back on Earth see what alien landscapes look like up close.',
      'Because radio messages travel so far through space, engineers plan each rover trip a whole day ahead. The rover drives a short distance, pauses to check for big rocks, and beams colorful postcards home when the sky lines up just right.',
      'Every pebble and trail mark teaches researchers something new about how planets grow, change, and weather over millions of years. One day, human astronauts will follow the maps these little rovers helped draw.',
    ],
    funFact:
      'A single day on Mars is only about 40 minutes longer than a day on Earth—so rover teams call it a "sol"!',
    imageUrl: kidsSpaceImg,
    imageAlt: 'Friendly space rover looking at ringed planets and twinkling stars',
    accent: 'sky',
  },
  {
    id: 'kids-coral-garden',
    title: 'Inside the Underwater Cities of Coral Reefs',
    category: 'Science',
    readTime: '3 min read',
    ageRange: 'Ages 5–10',
    summary:
      'Sea turtles, dolphins, and glowing jellyfish share busy ocean neighborhoods filled with bright living reefs.',
    paragraphs: [
      'Even though coral looks like colorful rocks shaped like fans and trees, it is actually made by millions of tiny living animals working side by side. Together they build sturdy underwater homes that shelter fish of every stripe and polka dot.',
      'Sea turtles glide right over these reefs looking for tasty snacks, while playful dolphins click and whistle to talk with their family pods. Deeper down, drifting jellyfish gently glow with their own natural light called bioluminescence.',
      'Scientists around the world are planting baby coral gardens to help reefs stay healthy and cool. Clean beaches and reusable bottles help protect ocean friends for everyone.',
    ],
    funFact:
      'Coral reefs cover less than 1% of the ocean floor, yet they are home to about one out of every four sea creatures!',
    imageUrl: kidsOceanImg,
    imageAlt: 'Sea turtle swimming past bright coral reefs, dolphins, and glowing jellyfish',
    accent: 'teal',
  },
  {
    id: 'kids-kite-soccer',
    title: 'Sunny Park Games: Kites, Soccer, and Teamwork',
    category: 'Sports',
    readTime: '2 min read',
    ageRange: 'Ages 4–9',
    summary:
      'Running, passing, and flying colorful kites in the breeze build strong muscles, quick thinking, and lasting friendships.',
    paragraphs: [
      'When the afternoon breeze picks up across the park, it is the perfect moment to head outdoors. A friendly game of soccer does not need a giant stadium—just a ball, two jackets for goalposts, and teammates ready to cheer each other on.',
      'Passing the ball teaches players to look up, listen, and trust their friends. Meanwhile, kite flyers learn how wind pushes against light paper wings, tugging the string higher and higher into the sky.',
      'Even ten minutes of active play helps your brain feel bright and ready for stories, puzzles, and learning afterward.',
    ],
    funFact:
      'The world’s oldest kites were flown more than 2,500 years ago using bamboo frames and woven silk.',
    imageUrl: kidsSportsImg,
    imageAlt: 'Kids playing soccer and flying colorful kites in a sunny green park',
    accent: 'amber',
  },
  {
    id: 'kids-maker-table',
    title: 'Fold, Paint, Strum: Rainy Day Studio Ideas',
    category: 'Entertainment',
    readTime: '2 min read',
    ageRange: 'Ages 4–10',
    summary:
      'Turn a quiet afternoon into a mini art studio with paper origami animals, wooden towers, watercolors, and simple songs.',
    paragraphs: [
      'You do not need a screen to put on a great show. A single square sheet of paper can be folded step by step into a clever fox, a tiny elephant, or a hopping bunny ready for a tabletop adventure.',
      'Next, grab a few watercolor paints to dream up rainbow skies or cardboard backdrops for your paper characters. Adding a gentle rhythm on a small ukulele—or tapping a wooden spoon on an empty box—gives your story its own soundtrack.',
      'Best of all, there are no wrong notes or messy mistakes when you make art for fun. Every bright experiment sparks the next big idea.',
    ],
    funFact:
      'The word "origami" comes from two Japanese words: "ori" meaning folding, and "kami" meaning paper!',
    imageUrl: kidsArtMusicImg,
    imageAlt: 'Sunlit craft table with origami animals, wooden blocks, watercolors, and a ukulele',
    accent: 'coral',
  },
  {
    id: 'kids-night-sky',
    title: 'Stargazing Bingo: Spot Three Shapes Tonight',
    category: 'Science',
    readTime: '3 min read',
    ageRange: 'Ages 6–12',
    summary:
      'Learn how to spot twinkling constellations, follow the changing Moon, and tell a glowing planet apart from a star.',
    paragraphs: [
      'Long before maps or phones existed, travelers looked up at the night sky like a giant storybook. By connecting bright stars with imaginary lines, they named pictures like dippers, swans, and brave hunters.',
      'An easy way to start is to check the Moon first. Watch how it shifts from a thin silver banana shape to a full glowing lantern over about four weeks. Then spot a bright light that does not twinkle—that is usually a planet like Venus or Jupiter!',
      'Bring a blanket outside with a grown-up after sunset and give your eyes ten quiet minutes to adjust. You will be amazed how many extra stars peek out.',
    ],
    funFact:
      'Because planets are much closer to Earth than stars, their steady light almost never twinkles in the night sky.',
    imageUrl: kidsSpaceImg,
    imageAlt: 'Sparkling night sky with crescent moon and ringed planet over soft hills',
    accent: 'sky',
  },
  {
    id: 'kids-dolphin-songs',
    title: 'How Dolphins Say Hello Under the Waves',
    category: 'Entertainment',
    readTime: '2 min read',
    ageRange: 'Ages 5–10',
    summary:
      'Every dolphin has its own special whistle—almost like a musical name tag that echoes through the blue sea.',
    paragraphs: [
      'Sound travels much farther underwater than it does in the air, so ocean animals rely on songs, clicks, and whistles to stay in touch. Dolphins are some of the chatty stars of the sea!',
      'Each young dolphin invents a unique "signature whistle" when it is still small. Friends and parents recognize that exact tune and whistle it back to say, "I hear you, I am right over here!"',
      'Some dolphins also use quick echoing clicks to sense fish hiding in the sand—like having super-hearing headphones built right in.',
    ],
    funFact:
      'Sound moves more than four times faster underwater than it does through the air!',
    imageUrl: kidsOceanImg,
    imageAlt: 'Playful dolphins whistling near glowing jellyfish and a friendly sea turtle',
    accent: 'teal',
  },
  {
    id: 'kids-windmill-breeze',
    title: 'Chasing the Wind: How Breezes Power Playtime',
    category: 'Sports',
    readTime: '2 min read',
    ageRange: 'Ages 5–9',
    summary:
      'Pinwheels, sailboats, and soaring kites all use the same invisible helper—gentle wind rushing across open fields.',
    paragraphs: [
      'You cannot see the wind with your eyes, yet you can watch its clues everywhere: swaying tree branches, dancing dandelion seeds, and billowing park kites. Wind starts when warm sunlight heats parts of the land faster than others.',
      'Kids can test wind speed right in the yard with a simple paper pinwheel. Hold it up while walking slowly, then jog carefully to watch the blades spin faster and faster!',
      'Big coastal wind turbines work the exact same way, spinning gently to send clean electricity into homes, schools, and lamps.',
    ],
    funFact:
      'A single gentle gust can lift a lightweight diamond kite higher than a ten-story building.',
    imageUrl: kidsSportsImg,
    imageAlt: 'Colorful kites soaring high over children playing in a breezy sunny park',
    accent: 'amber',
  },
  {
    id: 'kids-block-builders',
    title: 'Big Bridges from Tiny Wooden Blocks',
    category: 'Entertainment',
    readTime: '2 min read',
    ageRange: 'Ages 4–9',
    summary:
      'Why triangles and wide bottoms help toy castles stand tall—and how real architects test their biggest ideas.',
    paragraphs: [
      'Have you ever built a super-tall tower only to watch it wobble sideways? Real builders and engineers solve that exact puzzle every single day before putting up bridges or skyscrapers.',
      'Try starting with a wide, flat base like a sturdy square, then stack lighter pieces near the top. Arches and triangular roofs spread weight evenly down to the table so your castle resists bumps.',
      'Once your town is built, give it names, tiny paper trees, and a story about who lives inside!',
    ],
    funFact:
      'Triangles are the strongest shape in building because pushing on one side does not squish the corners flat.',
    imageUrl: kidsArtMusicImg,
    imageAlt: 'Colorful wooden block castle beside paints and paper origami animals',
    accent: 'coral',
  },
];
