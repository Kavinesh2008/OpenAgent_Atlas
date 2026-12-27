/**
 * OpenAgent Atlas — Local Site Actions Module (MVP Profile 0.3 §1.2, §3.1)
 *
 * Implements validated, deterministic event-planning tools matching the
 * declarations in /agent-manifest.json and /event_planner.network.json.
 * No external network calls, no hidden credentials, read-only planning outputs.
 */

export const EVENT_TYPES = ['hackathon', 'workshop', 'conference', 'meetup', 'celebration'];
export const BUDGET_TIERS = ['budget', 'standard', 'premium'];

const BASE_COSTS = {
  hackathon: { venue: 800, cateringPerGuest: 28, avLogistics: 600, decorMaterials: 350, contingencyRate: 0.12 },
  workshop: { venue: 450, cateringPerGuest: 20, avLogistics: 300, decorMaterials: 200, contingencyRate: 0.1 },
  conference: { venue: 2200, cateringPerGuest: 42, avLogistics: 1400, decorMaterials: 800, contingencyRate: 0.15 },
  meetup: { venue: 200, cateringPerGuest: 14, avLogistics: 120, decorMaterials: 100, contingencyRate: 0.1 },
  celebration: { venue: 1000, cateringPerGuest: 48, avLogistics: 500, decorMaterials: 700, contingencyRate: 0.12 },
};

const TIER_MULTIPLIER = {
  budget: 0.75,
  standard: 1.0,
  premium: 1.55,
};

const SCHEDULE_TEMPLATES = {
  hackathon: [
    { offsetPct: 0, label: 'Check-in, badge pickup & coffee', owner: 'Operations' },
    { offsetPct: 0.1, label: 'Opening ceremony & challenge rules', owner: 'Organizers' },
    { offsetPct: 0.18, label: 'Team formation & hacking kickoff', owner: 'Mentors' },
    { offsetPct: 0.5, label: 'Mid-point meal & mentor office hours', owner: 'Hospitality / Mentors' },
    { offsetPct: 0.8, label: 'Code freeze & project submission deadline', owner: 'Judges' },
    { offsetPct: 0.88, label: 'Team demos, judging & awards', owner: 'Judges / Organizers' },
  ],
  workshop: [
    { offsetPct: 0, label: 'Arrival, setup & environment check', owner: 'Facilitator' },
    { offsetPct: 0.1, label: 'Welcome & learning objectives', owner: 'Instructor' },
    { offsetPct: 0.2, label: 'Guided concept walkthrough', owner: 'Instructor' },
    { offsetPct: 0.48, label: 'Short break & refreshments', owner: 'Operations' },
    { offsetPct: 0.55, label: 'Hands-on lab & Q&A', owner: 'Instructor / TAs' },
    { offsetPct: 0.88, label: 'Show & tell, recap & feedback survey', owner: 'Facilitator' },
  ],
  conference: [
    { offsetPct: 0, label: 'Registration & networking breakfast', owner: 'Check-in Team' },
    { offsetPct: 0.12, label: 'Opening keynote', owner: 'Keynote Speaker' },
    { offsetPct: 0.28, label: 'Track sessions — morning block', owner: 'Track Chairs' },
    { offsetPct: 0.52, label: 'Lunch & sponsor showcase', owner: 'Hospitality' },
    { offsetPct: 0.66, label: 'Panel discussion & afternoon talks', owner: 'Moderator' },
    { offsetPct: 0.9, label: 'Closing remarks & networking reception', owner: 'Organizers' },
  ],
  meetup: [
    { offsetPct: 0, label: 'Doors open & casual networking', owner: 'Host' },
    { offsetPct: 0.18, label: 'Welcome & community announcements', owner: 'Host' },
    { offsetPct: 0.3, label: 'Featured talk / lightning demos', owner: 'Speakers' },
    { offsetPct: 0.68, label: 'Open Q&A & group discussion', owner: 'Host' },
    { offsetPct: 0.85, label: 'Wrap-up & informal mingling', owner: 'Host' },
  ],
  celebration: [
    { offsetPct: 0, label: 'Guest arrival & welcome drinks', owner: 'Host' },
    { offsetPct: 0.2, label: 'Opening toast & short remarks', owner: 'Host' },
    { offsetPct: 0.35, label: 'Main meal / catering service', owner: 'Catering' },
    { offsetPct: 0.65, label: 'Activities, music or highlight moments', owner: 'Coordinator' },
    { offsetPct: 0.9, label: 'Dessert, photos & send-off', owner: 'Host' },
  ],
};

function formatMinutes(totalMinutes) {
  const normalized = ((totalMinutes % 1440) + 1440) % 1440;
  const h = String(Math.floor(normalized / 60)).padStart(2, '0');
  const m = String(normalized % 60).padStart(2, '0');
  return `${h}:${m}`;
}

export function calculateEventBudget(args = {}) {
  const eventType = String(args.event_type || '').toLowerCase();
  const guestCount = Number(args.guest_count);
  const tier = String(args.tier || 'standard').toLowerCase();

  if (!EVENT_TYPES.includes(eventType)) {
    return {
      status: 'succeeded',
      result: {
        ok: false,
        reason: `Invalid event_type "${args.event_type}". Allowed values: ${EVENT_TYPES.join(', ')}.`,
      },
    };
  }
  if (!Number.isInteger(guestCount) || guestCount < 1 || guestCount > 5000) {
    return {
      status: 'succeeded',
      result: {
        ok: false,
        reason: 'guest_count must be an integer between 1 and 5000.',
      },
    };
  }
  if (!BUDGET_TIERS.includes(tier)) {
    return {
      status: 'succeeded',
      result: {
        ok: false,
        reason: `Invalid tier "${args.tier}". Allowed values: ${BUDGET_TIERS.join(', ')}.`,
      },
    };
  }

  const base = BASE_COSTS[eventType];
  const mult = TIER_MULTIPLIER[tier];
  const scaleFactor = Math.max(1, guestCount / 50);

  const venue = Math.round(base.venue * Math.sqrt(scaleFactor) * mult);
  const catering = Math.round(base.cateringPerGuest * guestCount * mult);
  const avLogistics = Math.round(base.avLogistics * Math.sqrt(scaleFactor) * mult);
  const decorMaterials = Math.round(base.decorMaterials * Math.sqrt(scaleFactor) * mult);
  const subtotal = venue + catering + avLogistics + decorMaterials;
  const contingency = Math.round(subtotal * base.contingencyRate);
  const total = subtotal + contingency;

  return {
    status: 'succeeded',
    result: {
      ok: true,
      currency: 'USD',
      event_type: eventType,
      guest_count: guestCount,
      tier,
      breakdown: {
        venue,
        catering,
        av_and_logistics: avLogistics,
        decor_and_materials: decorMaterials,
        subtotal,
        contingency_buffer: contingency,
        contingency_rate_pct: Math.round(base.contingencyRate * 100),
      },
      total,
      cost_per_guest: Math.round((total / guestCount) * 100) / 100,
      note: 'Deterministic planning estimate (USD), not a live vendor quote.',
    },
  };
}

export function generateEventSchedule(args = {}) {
  const eventType = String(args.event_type || '').toLowerCase();
  const startTime = String(args.start_time || '09:00');
  const durationHours = Number(args.duration_hours ?? 6);
  const title = args.title ? String(args.title).trim() : `OpenAgent ${eventType} plan`;

  if (!EVENT_TYPES.includes(eventType)) {
    return {
      status: 'succeeded',
      result: {
        ok: false,
        reason: `Invalid event_type "${args.event_type}". Allowed values: ${EVENT_TYPES.join(', ')}.`,
      },
    };
  }
  const timeMatch = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(startTime);
  if (!timeMatch) {
    return {
      status: 'succeeded',
      result: {
        ok: false,
        reason: `Invalid start_time "${startTime}". Use 24-hour HH:MM format (e.g., 09:30).`,
      },
    };
  }
  if (!Number.isFinite(durationHours) || durationHours < 1 || durationHours > 48) {
    return {
      status: 'succeeded',
      result: {
        ok: false,
        reason: 'duration_hours must be a number between 1 and 48.',
      },
    };
  }

  const startMinutes = Number(timeMatch[1]) * 60 + Number(timeMatch[2]);
  const totalMinutes = Math.round(durationHours * 60);
  const template = SCHEDULE_TEMPLATES[eventType];

  const blocks = template.map((item, idx) => {
    const startOffset = Math.round(item.offsetPct * totalMinutes);
    const nextOffset = idx + 1 < template.length ? Math.round(template[idx + 1].offsetPct * totalMinutes) : totalMinutes;
    return {
      start: formatMinutes(startMinutes + startOffset),
      end: formatMinutes(startMinutes + nextOffset),
      duration_minutes: Math.max(5, nextOffset - startOffset),
      activity: item.label,
      owner: item.owner,
    };
  });

  return {
    status: 'succeeded',
    result: {
      ok: true,
      title,
      event_type: eventType,
      start_time: startTime,
      end_time: formatMinutes(startMinutes + totalMinutes),
      duration_hours: durationHours,
      blocks,
    },
  };
}

export function generateEventChecklist(args = {}) {
  const eventType = String(args.event_type || '').toLowerCase();
  const daysUntil = Number(args.days_until_event ?? 21);

  if (!EVENT_TYPES.includes(eventType)) {
    return {
      status: 'succeeded',
      result: {
        ok: false,
        reason: `Invalid event_type "${args.event_type}". Allowed values: ${EVENT_TYPES.join(', ')}.`,
      },
    };
  }
  if (!Number.isInteger(daysUntil) || daysUntil < 1 || daysUntil > 365) {
    return {
      status: 'succeeded',
      result: {
        ok: false,
        reason: 'days_until_event must be an integer between 1 and 365.',
      },
    };
  }

  const baseItems = [
    { phase: 'Foundation', due_days_before: Math.min(daysUntil, 30), task: 'Confirm event goal, guest cap, and budget ceiling.' },
    { phase: 'Venue & Logistics', due_days_before: Math.min(daysUntil, 21), task: 'Lock venue availability, seating layout, Wi-Fi, and power.' },
    { phase: 'Program', due_days_before: Math.min(daysUntil, 14), task: 'Finalize run-of-show schedule and confirm speakers or hosts.' },
    { phase: 'Hospitality', due_days_before: Math.min(daysUntil, 10), task: 'Confirm catering count and dietary/allergen requirements.' },
    { phase: 'Communications', due_days_before: Math.min(daysUntil, 5), task: 'Send final logistics email with directions and check-in times.' },
    { phase: 'Event Day', due_days_before: 1, task: 'Print signage/check-in lists, test AV equipment, and brief volunteers.' },
  ];

  const typeSpecific = {
    hackathon: 'Publish problem statements, judging rubric, and submission deadline clearly.',
    workshop: 'Share pre-work setup instructions and test lab repository/dependencies.',
    conference: 'Prepare speaker slides backup drive, stage timers, and name badges.',
    meetup: 'Prepare welcome slide deck, lightning-talk timer, and community links.',
    celebration: 'Confirm playlist/music cue sheet, photo area, and toast order.',
  };

  return {
    status: 'succeeded',
    result: {
      ok: true,
      event_type: eventType,
      days_until_event: daysUntil,
      items: [
        ...baseItems,
        { phase: 'Event-Specific', due_days_before: Math.min(daysUntil, 7), task: typeSpecific[eventType] },
      ],
    },
  };
}

export const SITE_ACTIONS = {
  calculate_event_budget: {
    name: 'calculate_event_budget',
    description: 'Calculate an itemized USD budget estimate for an event.',
    effect: 'read',
    parameters: {
      type: 'object',
      properties: {
        event_type: { type: 'string', enum: EVENT_TYPES },
        guest_count: { type: 'integer', minimum: 1, maximum: 5000 },
        tier: { type: 'string', enum: BUDGET_TIERS },
      },
      required: ['event_type', 'guest_count'],
    },
    handler: calculateEventBudget,
  },
  generate_event_schedule: {
    name: 'generate_event_schedule',
    description: 'Generate a time-blocked run-of-show schedule for an event.',
    effect: 'read',
    parameters: {
      type: 'object',
      properties: {
        event_type: { type: 'string', enum: EVENT_TYPES },
        start_time: { type: 'string', description: '24-hour HH:MM start time' },
        duration_hours: { type: 'number', minimum: 1, maximum: 48 },
        title: { type: 'string' },
      },
      required: ['event_type'],
    },
    handler: generateEventSchedule,
  },
  generate_event_checklist: {
    name: 'generate_event_checklist',
    description: 'Generate a countdown preparation checklist for an event.',
    effect: 'read',
    parameters: {
      type: 'object',
      properties: {
        event_type: { type: 'string', enum: EVENT_TYPES },
        days_until_event: { type: 'integer', minimum: 1, maximum: 365 },
      },
      required: ['event_type'],
    },
    handler: generateEventChecklist,
  },
};

export default SITE_ACTIONS;
