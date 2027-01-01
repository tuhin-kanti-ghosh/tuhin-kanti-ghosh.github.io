// Central parameters for both interactive effects. No portfolio content lives here.
export const ANIMATION_CONFIG = {
  entrance: {
    duration: 1250,          // total choreography, ms
    stagger: 45,             // per-card stagger, ms (30-70 range)
    startDelay: 0,           // begins with the existing layout pass, no artificial wait
    particlesPerCard: 110,   // desktop target; scaled down adaptively
    mobileParticlesPerCard: 56,
    particleRadius: [0.5, 1.5],
    colors: ['#111111', '#555555', '#aaaaaa'],
    edgeInset: 28,           // start just outside the left/right viewport edges
    curve: 46,               // curved path amplitude, px
    surfaceStart: .42,       // fraction of a card's timeline where its surface begins resolving
    surfaceEnd: .92,         // fraction where the card is fully solid
    dissolveStart: .78       // fraction where particle traces merge into the card
  },
  ascii: {
    palette: '.,:;-=+*#%@01/\\|<>[]{}!?$&~^',
    coreGlyphs: '#%@*&',
    midGlyphs: '=+*01<>[]',
    outerGlyphs: '.,:;-/\\|~^',
    cell: 11,                // grid pitch in CSS px (desktop)
    mobileCell: 14,
    radius: { desktop: 155, tablet: 112, mobile: 78 },
    core: .30,               // 0-30% radius
    middle: .65,             // 30-65% radius
    smoothing: 80,           // pointer inertia, ms
    appear: 150,             // appearance duration, ms
    trail: 230,              // trail persistence, ms
    dissolve: 400,           // dissolution duration, ms
    glyphHz: 8,              // deterministic glyph refresh rate
    exclusionPadding: 12,    // breathing space around protected elements
    maxTrailSamples: 4,
    dprCap: 2,
    mobileDprCap: 1.5
  }
};
