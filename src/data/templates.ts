// File: templates.ts
// Ready-made story shapes for the roadmap. Picking one fills an empty roadmap
// with its beats; each beat's prompt shows as a hint until you write your own
// summary. Add a template by adding an entry to ROADMAP_TEMPLATES.

export type RoadmapTemplate = {
  id: string;
  name: string;
  description: string; // one line shown on the picker
  acts: { name: string; beats: { title: string; prompt: string }[] }[];
};

export const ROADMAP_TEMPLATES: RoadmapTemplate[] = [
  {
    id: "three-act",
    name: "Three-act structure",
    description: "The classic setup, confrontation and resolution.",
    acts: [
      {
        name: "Act 1",
        beats: [
          { title: "Setup", prompt: "Who is your hero, and what's their normal world?" },
          { title: "Inciting incident", prompt: "What happens that knocks their world off balance?" },
          { title: "Turning point 1", prompt: "What choice commits them to the story?" },
        ],
      },
      {
        name: "Act 2",
        beats: [
          { title: "Rising complications", prompt: "What gets in the way, and how do they push back?" },
          { title: "Midpoint", prompt: "What changes everything halfway through?" },
          { title: "Things fall apart", prompt: "How do the stakes and pressure grow?" },
          { title: "Crisis", prompt: "What is the lowest point, the hardest choice?" },
        ],
      },
      {
        name: "Act 3",
        beats: [
          { title: "Climax", prompt: "How does the final confrontation play out?" },
          { title: "Resolution", prompt: "What has changed, in them and in their world?" },
        ],
      },
    ],
  },
  {
    id: "save-the-cat",
    name: "Save the Cat",
    description: "Blake Snyder's 15 beats, popular for feature films.",
    acts: [
      {
        name: "Act 1",
        beats: [
          { title: "Opening image", prompt: "A snapshot of the hero's world before the story." },
          { title: "Theme stated", prompt: "Someone hints at the lesson the hero must learn." },
          { title: "Set-up", prompt: "The hero's life, flaws and what's missing." },
          { title: "Catalyst", prompt: "The event that changes everything." },
          { title: "Debate", prompt: "The hero hesitates: should they go?" },
        ],
      },
      {
        name: "Act 2",
        beats: [
          { title: "Break into two", prompt: "The hero chooses to enter the new world." },
          { title: "B story", prompt: "A new relationship that carries the theme." },
          { title: "Fun and games", prompt: "The promise of the premise: what the audience came for." },
          { title: "Midpoint", prompt: "A false victory or false defeat; the stakes rise." },
          { title: "Bad guys close in", prompt: "Doubt, jealousy and enemies tighten the grip." },
          { title: "All is lost", prompt: "The opposite of the midpoint; something dies." },
          { title: "Dark night of the soul", prompt: "The hero sits with the loss." },
        ],
      },
      {
        name: "Act 3",
        beats: [
          { title: "Break into three", prompt: "The answer arrives, often through the B story." },
          { title: "Finale", prompt: "The hero puts the lesson into action." },
          { title: "Final image", prompt: "The mirror of the opening image: proof of change." },
        ],
      },
    ],
  },
  {
    id: "heros-journey",
    name: "Hero's Journey",
    description: "Twelve stages of departure, ordeal and return.",
    acts: [
      {
        name: "Departure",
        beats: [
          { title: "Ordinary world", prompt: "The hero's everyday life." },
          { title: "Call to adventure", prompt: "A problem or offer appears." },
          { title: "Refusal of the call", prompt: "Fear or duty holds them back." },
          { title: "Meeting the mentor", prompt: "Someone gives advice, a gift or courage." },
          { title: "Crossing the threshold", prompt: "They leave the familiar behind." },
        ],
      },
      {
        name: "Initiation",
        beats: [
          { title: "Tests, allies, enemies", prompt: "They learn the rules of the new world." },
          { title: "Approach", prompt: "Preparing for the central ordeal." },
          { title: "Ordeal", prompt: "The biggest test so far; a brush with death." },
          { title: "Reward", prompt: "What they win by surviving." },
        ],
      },
      {
        name: "Return",
        beats: [
          { title: "The road back", prompt: "Heading home, chased by consequences." },
          { title: "Resurrection", prompt: "A final test where everything they learned is used." },
          { title: "Return with the elixir", prompt: "They come home changed, bringing something back." },
        ],
      },
    ],
  },
  {
    id: "kishotenketsu",
    name: "Kishōtenketsu",
    description: "Four parts built on a twist rather than a conflict.",
    acts: [
      { name: "Ki (introduction)", beats: [{ title: "Introduction", prompt: "Introduce the characters and their world." }] },
      { name: "Shō (development)", beats: [{ title: "Development", prompt: "Deepen what we know, without big changes." }] },
      { name: "Ten (twist)", beats: [{ title: "Twist", prompt: "Something unexpected that recasts everything." }] },
      { name: "Ketsu (conclusion)", beats: [{ title: "Conclusion", prompt: "Bring the parts together in a new light." }] },
    ],
  },
  {
    id: "short-story",
    name: "Short story shape",
    description: "Situation, complication, turn and resolution.",
    acts: [
      {
        name: "Story",
        beats: [
          { title: "Situation", prompt: "Who, where, and what they want." },
          { title: "Complication", prompt: "What stands in the way." },
          { title: "Turn", prompt: "The moment that changes the character or the situation." },
          { title: "Resolution", prompt: "Where it leaves them, and what it means." },
        ],
      },
    ],
  },
];
