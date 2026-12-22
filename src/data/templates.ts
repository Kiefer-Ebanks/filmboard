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
    id: "story-circle",
    name: "Story Circle",
    description: "Dan Harmon's eight steps: a hero goes out, pays a price, comes back changed.",
    acts: [
      {
        name: "Order",
        beats: [
          { title: "You", prompt: "A character in their zone of comfort." },
          { title: "Need", prompt: "But they want something." },
        ],
      },
      {
        name: "Into the unknown",
        beats: [
          { title: "Go", prompt: "They enter an unfamiliar situation." },
          { title: "Search", prompt: "They adapt to it, and struggle." },
          { title: "Find", prompt: "They get what they wanted." },
        ],
      },
      {
        name: "Return",
        beats: [
          { title: "Take", prompt: "They pay a heavy price for it." },
          { title: "Return", prompt: "They go back to where they started." },
          { title: "Change", prompt: "Having changed." },
        ],
      },
    ],
  },
  {
    id: "seven-point",
    name: "Seven-point structure",
    description: "Dan Wells's method: plan the ending first, then the hooks between.",
    acts: [
      {
        name: "Beginning",
        beats: [
          { title: "Hook", prompt: "The starting state, the opposite of the resolution." },
          { title: "Plot turn 1", prompt: "The call that sets the story moving." },
          { title: "Pinch 1", prompt: "Pressure from the antagonist forces action." },
        ],
      },
      { name: "Middle", beats: [{ title: "Midpoint", prompt: "The hero stops reacting and starts acting." }] },
      {
        name: "End",
        beats: [
          { title: "Pinch 2", prompt: "Everything goes wrong; the hero seems beaten." },
          { title: "Plot turn 2", prompt: "The hero finds the last piece they need." },
          { title: "Resolution", prompt: "The climax, and the end state." },
        ],
      },
    ],
  },
  {
    id: "freytag",
    name: "Freytag's Pyramid",
    description: "The classic five-part rise and fall of a drama.",
    acts: [
      { name: "Exposition", beats: [{ title: "Exposition", prompt: "Who, where, when, and what's at stake." }] },
      {
        name: "Rising action",
        beats: [
          { title: "Inciting incident", prompt: "The spark that starts the conflict." },
          { title: "Rising action", prompt: "Complications build tension." },
        ],
      },
      { name: "Climax", beats: [{ title: "Climax", prompt: "The turning point, the peak of the pyramid." }] },
      { name: "Falling action", beats: [{ title: "Falling action", prompt: "The consequences unfold." }] },
      { name: "Denouement", beats: [{ title: "Denouement", prompt: "Loose ends are tied; a new normal." }] },
    ],
  },
  {
    id: "fichtean",
    name: "Fichtean Curve",
    description: "Start in trouble and keep escalating: crisis after crisis.",
    acts: [
      {
        name: "Rising action",
        beats: [
          { title: "First crisis", prompt: "Open in the middle of trouble; backstory comes later." },
          { title: "Second crisis", prompt: "A bigger problem, revealing more about the character." },
          { title: "Third crisis", prompt: "The stakes climb again." },
        ],
      },
      { name: "Climax", beats: [{ title: "Climax", prompt: "The biggest crisis of all." }] },
      { name: "Falling action", beats: [{ title: "Falling action", prompt: "A short wind-down after the climax." }] },
    ],
  },
  {
    id: "eight-sequence",
    name: "Eight-sequence structure",
    description: "A feature film as eight 10 to 15 minute mini-movies.",
    acts: [
      {
        name: "Act 1",
        beats: [
          { title: "A: Status quo and inciting incident", prompt: "The world, the hero, and what disrupts it." },
          { title: "B: Predicament and lock-in", prompt: "The hero commits to the goal; no way back." },
        ],
      },
      {
        name: "Act 2",
        beats: [
          { title: "C: First obstacle", prompt: "The first real attempt, and what goes wrong." },
          { title: "D: Midpoint", prompt: "A big reveal or reversal raises the stakes." },
          { title: "E: Subplot and rising action", prompt: "Subplots tie in; pressure builds." },
          { title: "F: Main culmination", prompt: "The lowest point, or a false victory." },
        ],
      },
      {
        name: "Act 3",
        beats: [
          { title: "G: New tension and twist", prompt: "A new plan, a final twist." },
          { title: "H: Resolution", prompt: "The final confrontation and its aftermath." },
        ],
      },
    ],
  },
  {
    id: "story-spine",
    name: "Story Spine",
    description: "Kenn Adams's fill-in-the-blanks outline, great for short stories.",
    acts: [
      {
        name: "Story",
        beats: [
          { title: "Once upon a time", prompt: "Once upon a time there was..." },
          { title: "Every day", prompt: "Every day, they..." },
          { title: "One day", prompt: "One day..." },
          { title: "Because of that (1)", prompt: "Because of that..." },
          { title: "Because of that (2)", prompt: "Because of that..." },
          { title: "Because of that (3)", prompt: "Because of that..." },
          { title: "Until finally", prompt: "Until finally..." },
          { title: "And ever since", prompt: "And ever since then..." },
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
