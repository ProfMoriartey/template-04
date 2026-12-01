/**
 * Every word, number, link and media slot on the page lives here.
 * Swap this file per client; components read from it and nothing else.
 */

/** Built-in lit room drawings (see src/lib/scenes.ts). No asset needed. */
export type SceneName = "living" | "kitchen" | "stair" | "bath" | "facade" | "bedroom";

export type Media =
  | { type: "scene"; scene: SceneName; alt: string }
  | { type: "image"; src: string; alt: string };

/** Highlighter colours. The values live in globals.css (--mark-coral, --mark-blue, --mark-butter). */
export type MarkColour = "coral" | "blue" | "butter";

/**
 * Rich text: plain strings, or a highlighted phrase with an optional note number.
 * Example: ["Rooms drawn around ", { mark: "the way you live.", colour: "coral", note: 1 }]
 */
export type Rich = (string | { mark: string; colour: MarkColour; note?: number })[];

export type Link = { label: string; href: string };

export const site = {
  name: "VidaKai Interiors",
  shortName: "VidaKai",
  tagline: "Architecture and interior design",
  description:
    "VidaKai Interiors is a small architecture and interior design studio. We survey, draw and build homes and workplaces with one team from first visit to handover.",
  email: "studio@vidakai.example",
  phone: "+44 117 000 0000",
  address: ["Studio 4, Kiln Yard", "18 Pottery Lane", "Bristol BS1 6XX"],

  /** Labels on the little cursors that build the page. They take turns: "architect 01", "interiors 02"… */
  crewLabels: ["architect", "interiors", "site lead", "joinery", "surveyor"],

  header: {
    cta: { label: "Book a site visit", href: "#contact" },
  },

  hero: {
    pills: {
      book: { label: "Book a site visit", href: "#contact" },
      copy: { label: "Copy our email", value: "studio@vidakai.example", done: "Email copied" },
    },
    tocLabel: "Contents",
    toc: [
      { label: "Start", href: "#start" },
      { label: "The team", href: "#team" },
      { label: "Project", href: "#project" },
      { label: "Fees", href: "#fees" },
      { label: "Questions", href: "#questions" },
      { label: "Journal", href: "#journal" },
    ] as Link[],
    title: ["Homes and workplaces, drawn around ", { mark: "the way you live.", colour: "coral", note: 1 }] as Rich,
    /** After the hero builds, one cursor revises a word in the title, like a drawing revision. */
    revision: { from: "live", to: "host", cursor: "architect", note: "rev. C · after your brief" },
  },

  statement: {
    text: [
      "Measured surveys, ",
      { mark: "drawn plans,", colour: "blue", note: 2 },
      " ",
      { mark: "built rooms", colour: "butter", note: 3 },
      " and ",
      { mark: "one team", colour: "coral", note: 4 },
      " from first visit to final snag.",
    ] as Rich,
    notes: [
      {
        n: 1,
        lead: "Surveyed, not guessed",
        body: "We measure every room by laser and photograph it before we draw a line. Your plans start from the building you have, with its real wall thicknesses and slopes.",
        read: { label: "Measuring a crooked Victorian terrace", href: "#journal", note: 0 },
        see: { label: "See a survey", href: "#project" },
      },
      {
        n: 2,
        lead: "Drawn in the open",
        body: "From week two you get a shared drawing set. Every revision is dated and says what changed and why, so nobody builds from an old sheet.",
        read: { label: "How we number drawing revisions", href: "#journal", note: 1 },
        see: { label: "See a drawing set", href: "#project" },
      },
      {
        n: 3,
        lead: "Detailed to the millimetre",
        body: "Joinery, lighting and finishes are drawn at 1:20, so builders price what you approved and not a guess. Fewer surprises on the final account.",
        read: { label: "Why 1:20 joinery drawings save money", href: "#journal", note: 2 },
        see: { label: "See the fees", href: "#fees" },
      },
      {
        n: 4,
        lead: "Built with the same people",
        body: "The architect who drew your home visits site every week. Snags are logged with photos and closed before handover, not after.",
        read: { label: "What a weekly site visit covers", href: "#journal", note: 0 },
        see: { label: "Meet the team", href: "#team" },
      },
    ],
  },

  start: {
    id: "start",
    title: "Start a project",
    intro: "Book a visit and we come to you within ten working days. The first hour is free.",
    table: {
      caption: "Stages and typical lengths",
      head: ["Stage", "Typical length"],
      rows: [
        ["Brief and survey", "2 weeks"],
        ["Concept", "3–4 weeks"],
        ["Planning", "8–10 weeks"],
        ["Technical design", "4–6 weeks"],
        ["Tender", "3 weeks"],
        ["Build", "12–40 weeks"],
      ],
    },
  },

  team: {
    id: "team",
    members: [
      {
        key: "a",
        title: "Architect.",
        /** ASCII face. Each "●" is an eye; the code turns both into eyes that follow the pointer. */
        art: [
          "     _______        ",
          "    /       \\       ",
          "   | (●) (●) |  ← round glasses",
          "    \\   ‿   /       ",
          "   __|_____|__      ",
          "  |  #  #  #  |  ← plans, 1:50",
          "  |___________|     ",
        ],
        caption: "ARCHITECT",
        sub: "surveys · plans · planning",
      },
      {
        key: "i",
        title: "Designer.",
        art: [
          "      ~~~~~         ",
          "    (  ●  ● )  ← reading the light",
          "     \\  ◡  /       ",
          "   ___|___|___      ",
          "  [##][==][::]   ← finishes board",
          "  oak lime clay     ",
          "                    ",
        ],
        caption: "INTERIOR DESIGNER",
        sub: "lighting · joinery · finishes",
      },
      {
        key: "s",
        title: "Site lead.",
        art: [
          "     ________       ",
          "    /________\\  ← hard hat",
          "    ( ●   ● )       ",
          "     \\  ‿  /       ",
          "   +---------+      ",
          "   | x x x . |  ← snag list",
          "   +---------+      ",
        ],
        caption: "SITE LEAD",
        sub: "weekly visits · cost · snagging",
      },
    ],
  },

  services: {
    columns: [
      {
        items: [
          { lead: "Measured survey", body: "Laser-measured plans, sections and elevations of the existing building, with photos of every room." },
          { lead: "Planning drawings", body: "We prepare and submit the application, answer the council's questions and track it to a decision." },
          { lead: "Structure with engineers", body: "We brief the structural engineer and coordinate their beams and footings into our drawings." },
        ],
        phrases: [
          [{ mark: "Survey", colour: "coral" }, " first."],
          [{ mark: "Plans", colour: "blue" }, " approved."],
          [{ mark: "Drawn", colour: "butter" }, " by the architect."],
        ] as Rich[],
        small: [
          [{ mark: "Three layouts", colour: "blue" }, " before we pick one."],
          [{ mark: "Permission", colour: "butter" }, " handled for you."],
        ] as Rich[],
      },
      {
        items: [
          { lead: "Lighting plans", body: "Every fitting placed on a ceiling plan with switching and dimming, so the electrician wires what you saw in the drawings." },
          { lead: "Joinery", body: "Kitchens, wardrobes and shelving drawn at 1:20, priced by our makers and checked against the walls on site." },
          { lead: "Finishes and sourcing", body: "A physical sample board for each room. We order, track and receive every item, down to the door handles." },
        ],
        phrases: [
          [{ mark: "Light", colour: "butter" }, " planned."],
          [{ mark: "Joinery", colour: "coral" }, " drawn."],
          [{ mark: "Chosen", colour: "blue" }, " with the designer."],
        ] as Rich[],
        small: [
          [{ mark: "Samples", colour: "coral" }, " you can hold."],
          [{ mark: "Orders", colour: "butter" }, " tracked to the door."],
        ] as Rich[],
      },
      {
        items: [
          { lead: "Weekly site visits", body: "One visit a week, with a short written report and photos sent the same day." },
          { lead: "Cost control", body: "We check every valuation against the contract and flag extras before they are built, not after." },
          { lead: "Snagging and handover", body: "Snags are logged with photos and closed before handover. You get a folder of manuals, guarantees and as-built drawings." },
        ],
        phrases: [
          [{ mark: "Visits", colour: "blue" }, " weekly."],
          [{ mark: "Costs", colour: "coral" }, " checked."],
          [{ mark: "Built", colour: "butter" }, " with the site lead."],
        ] as Rich[],
        small: [
          [{ mark: "A report", colour: "butter" }, " after every visit."],
          [{ mark: "No snags", colour: "blue" }, " left at handover."],
        ] as Rich[],
      },
    ],
    together: [{ mark: "How", colour: "coral" }, " the three of us work on one project."] as Rich,
    togetherHref: "#journal",
  },

  project: {
    id: "project",
    eyebrow: "Featured project",
    name: "Kiln House",
    facts: [
      ["Place", "Bristol"],
      ["Type", "Victorian terrace, rear extension"],
      ["Area", "142 m²"],
      ["Completed", "March 2026"],
    ],
    media: { type: "scene", scene: "living", alt: "Living room with tall window light falling across an oak floor" } as Media,
    side: [
      { type: "scene", scene: "kitchen", alt: "Kitchen with a long island lit from a roof light" },
      { type: "scene", scene: "stair", alt: "Timber stair beside a whitewashed wall" },
    ] as Media[],
    /** Simplified ground floor plan, drawn in code. Units are metres; the sheet scales to fit. */
    plan: {
      width: 6.2,
      depth: 15.4,
      rooms: [
        { name: "Front room", x: 0, y: 0, w: 6.2, h: 4.2 },
        { name: "Hall", x: 0, y: 4.2, w: 1.4, h: 4.6 },
        { name: "Stair", x: 1.4, y: 4.2, w: 1.6, h: 2.8 },
        { name: "WC", x: 1.4, y: 7.0, w: 1.6, h: 1.8 },
        { name: "Snug", x: 3.0, y: 4.2, w: 3.2, h: 4.6 },
        { name: "Kitchen", x: 0, y: 8.8, w: 3.4, h: 6.6 },
        { name: "Dining", x: 3.4, y: 8.8, w: 2.8, h: 6.6 },
      ],
      scaleNote: "Ground floor · 1:100",
    },
    caption: "Drawn and built by VidaKai Interiors. Placeholder images are drawn in code; replace them with your photos.",
  },

  fees: {
    id: "fees",
    title: "Fees",
    eyebrow: "What it costs",
    table: {
      caption: "Fees",
      head: ["Service", "Fee", "What you get"],
      rows: [
        ["Survey and concept", "£2,400 fixed", "Measured survey, three layout options and two rounds of changes. Yours to keep."],
        ["Full service", "11–14% of build cost", "Every stage from brief to handover, with weekly site visits and snagging."],
        ["Interiors only", "£85 per hour", "Lighting, joinery, finishes and sourcing for a home that needs no building work."],
        ["Site visits", "£320 per visit", "Weekly visits and reports for a project drawn by someone else."],
      ],
    },
    cta: { label: "Get a fee estimate", href: "#contact" },
    note: "Prices exclude VAT. Build cost is the builder's final account.",
  },

  faq: {
    id: "questions",
    title: "Questions",
    aside: "Short answers to what clients ask us at the first visit.",
    asideMore: "Anything else, ask at the site visit. The first hour is free.",
    items: [
      { q: "Do you work outside Bristol?", a: "Yes, within about two hours by train. Further away we work with a local site lead and visit at key stages." },
      { q: "How much will my build cost?", a: "For a rear extension, plan on £2,800–£3,600 per square metre including finishes, before VAT. We give a firmer figure after the concept stage." },
      { q: "Do I need planning permission?", a: "Many extensions fit permitted development rules. We check at the first visit and handle the application if one is needed." },
      { q: "Can we live at home during the build?", a: "Often for the first half, rarely for the second. We plan the phasing with the builder so you know which weeks to be away." },
      { q: "Do you choose the builder?", a: "We tender the drawings to three or four builders we trust, compare the prices line by line and help you choose." },
      { q: "Can you do just the interiors?", a: "Yes. Interiors-only projects are billed by the hour and start with a sample board for each room." },
      { q: "Who owns the drawings?", a: "You do, once fees are paid. You can take them to any builder or architect." },
    ],
    /** After the list builds, one cursor moves a question up, like a client reshuffling priorities. */
    moved: "↑ asked more often",
    more: "Ask another",
    moreHref: "#contact",
  },

  materials: {
    title: "Materials we keep coming back to",
    chips: ["Oiled oak", "Lime plaster", "Terrazzo", "Brushed brass", "Clay tile"],
    table: {
      caption: "Materials and where we use them",
      head: ["Material", "Where we use it"],
      rows: [
        ["Oiled oak", "floors, stairs, joinery"],
        ["Lime plaster", "old walls that need to breathe"],
        ["Terrazzo", "kitchen tops, thresholds"],
        ["Brushed brass", "handles, taps, light fittings"],
        ["Clay tile", "bathrooms, garden rooms"],
        ["Cork", "kitchen floors, pinboards"],
      ],
    },
  },

  journal: {
    id: "journal",
    eyebrow: "Journal",
    items: [
      {
        date: "12 Nov 2026",
        kind: "Notes",
        title: "Measuring a crooked Victorian terrace",
        summary: "No wall in a 140-year-old house is straight. How we survey one so the new kitchen still fits on the day.",
        tags: ["Survey", "Old houses"],
        media: { type: "scene", scene: "facade", alt: "Brick terrace front in low evening sun" } as Media,
        href: "#journal",
      },
      {
        date: "28 Oct 2026",
        kind: "Guides",
        title: "How we number drawing revisions",
        summary: "Every sheet carries a letter and a date. A short guide to reading a drawing set so you always know which one is current.",
        tags: ["Drawings", "Process"],
        media: { type: "scene", scene: "bedroom", alt: "Bedroom with morning light on a plaster wall" } as Media,
        href: "#journal",
      },
      {
        date: "3 Oct 2026",
        kind: "Ideas",
        title: "Why 1:20 joinery drawings save money",
        summary: "A wardrobe drawn at 1:50 is a box. At 1:20 it has hinges, shadow gaps and a price a maker can stand behind.",
        tags: ["Joinery", "Cost"],
        media: { type: "scene", scene: "bath", alt: "Bathroom with clay tiles and a skylight" } as Media,
        href: "#journal",
      },
    ],
    all: { label: "Read all (14)", href: "#journal" },
  },

  footer: {
    columns: [
      { title: "Studio", links: [{ label: "Start a project", href: "#start" }, { label: "The team", href: "#team" }, { label: "Kiln House", href: "#project" }, { label: "Fees", href: "#fees" }] },
      { title: "Read", links: [{ label: "Journal", href: "#journal" }, { label: "Questions", href: "#questions" }, { label: "Materials", href: "#materials" }] },
      { title: "Follow", links: [{ label: "Instagram", href: "https://instagram.com" }, { label: "Pinterest", href: "https://pinterest.com" }, { label: "LinkedIn", href: "https://linkedin.com" }] },
    ] as { title: string; links: Link[] }[],
    contactTitle: "Contact",
    legal: "© 2026 VidaKai Interiors Ltd. Registered in England, company no. 00000000.",
    wordmark: "VidaKai",
  },
};

export type Site = typeof site;
