# PhysioGuide — AI Physiotherapy Assistant: Design Spec

**Date:** 2026-12-13
**Status:** Draft for review (rev 2: Gemini, muscle-only V1, muscle repository)

## Problem

A person with muscle pain or discomfort wants exercise suggestions targeted to where it hurts. They should point at the muscle on a 3D body, describe the problem, answer a few targeted follow-up questions, and receive a short, safe exercise plan.

## User flow

1. App opens on a 3D human body. A toggle switches between **male** and **female** body types. The user can rotate/zoom the model.
2. The user clicks a spot on the body. If it lands on one of the V1 major muscles, a marker appears and the app names it (e.g. "Left hamstrings"). If it lands somewhere not selectable in V1 (a joint, hand, head), the app says: "That spot isn't selectable yet — this version covers major muscles. Pick the closest muscle from the list." A grouped dropdown always lets the user pick or correct the muscle and side (left / right / both).
3. A chat panel opens, scoped to that muscle. The user describes the pain in their own words.
4. The AI asks follow-up questions **before** suggesting anything. Questions are dynamic: every muscle shares core questions (onset, severity, pain character, what activity triggered it) and has its own muscle-specific ones (hamstrings → did it start while sprinting or kicking, does sitting hurt; calf → does pushing off or walking on tiptoe hurt; upper trapezius → screen time and stress, headaches). The AI only asks about things the user has **not** already covered. Max 2 questions per turn, max 3 question rounds.
5. When enough context exists (all required items answered, or 3 rounds asked, or the user presses "Skip to exercises"), the AI returns an exercise plan: summary, 2–5 exercises with dosage and rationale, cautions, and "stop if" criteria.
6. If any red-flag symptom appears at any turn (e.g. a "pop" with a visible bulge, calf swelling + warmth, bladder changes with back pain, dark urine after hard exercise), the AI stops and returns a fixed referral message instead of exercises.
7. Changing the selected muscle, side or body type starts a new conversation.

## V1 targets: 19 major muscles

| Group | Muscles (sided unless marked "center") |
|---|---|
| Neck/upper back | upper trapezius |
| Shoulder/chest | deltoid, pectoralis major |
| Back | latissimus dorsi, erector spinae |
| Arm | biceps brachii, triceps brachii, forearm flexors, forearm extensors |
| Core | rectus abdominis (center), obliques |
| Hip | gluteus maximus, gluteus medius, hip flexors |
| Thigh | quadriceps, hamstrings, adductors |
| Lower leg | calf (gastrocnemius + soleus), tibialis anterior |

## Muscle repository

Editable JSON data, validated at server start:

- `muscles.json` — per muscle: name, common pain patterns, typical causes, follow-up question items ("slots", each marked required or optional, with priority), red-flag ids, exercise ids.
- `exercises.json` — per exercise: name, category (stretch / isometric / strengthen / mobility / self-release), muscles it targets, step-by-step instructions, default sets/reps/hold, "avoid if" notes, stage (early / later / any).
- `redFlags.json` — per red flag: label, trigger keywords, which muscles it applies to (or all).

Each target carries a `kind` field (`"muscle"` in V1) so later versions can add tendons, ligaments, joints and smaller muscles without restructuring. At least 4 exercises per muscle, mixing gentle early-stage work with strengthening. Content must be reviewed by a qualified physiotherapist before public launch.

## Decisions

- **Platform:** web app (desktop + mobile browsers). React + TypeScript + Vite; 3D via three.js / @react-three/fiber / drei.
- **Backend:** Node.js + Express + TypeScript. Stateless: the client sends the selection and full chat history on every turn.
- **AI:** Google Gemini via `@google/genai`, JSON-schema structured output. Model set by `GEMINI_MODEL`; default is the cheapest Flash-Lite model (`gemini-3.1-flash-lite`, confirm id at build time). API key server-side only.
- **3D models:** two CC0 GLB models exported from MakeHuman (male, female), A-pose, at `public/models/male.glb` / `female.glb`. Normalised at runtime to 1.8 units tall, feet at y=0, facing +z.
- **Muscle detection:** click hit-point → nearest muscle anchor point (per body type); nothing within 0.12 units → not selectable.
- **Exercises:** the AI selects from the muscle's repository exercises and personalises dosage and rationale; it cannot invent exercises.
- **No accounts, no persistence** in v1.

## Safety and privacy requirements

- Persistent disclaimer: "PhysioGuide offers general exercise suggestions, not a diagnosis or medical advice. Stop any exercise that increases your pain and consult a qualified professional."
- Red-flag detection by two independent means: deterministic keyword matching and AI extraction. Either one triggers referral. Referral message is fixed copy, not AI-generated.
- User text cannot cause exercises outside the repository to be shown.
- Production must use a **paid-tier** Gemini key: on the free tier Google may use prompts to improve its products, and these prompts contain health information.
- Because a small, cheap model does the extraction, a live evaluation against real Gemini calls must pass before release.

## Out of scope (v1) / roadmap

- **V2:** tendons, ligaments, joints and smaller muscles as targets (new `kind` values, their own question slots and exercises).
- Later: accounts, history, progress tracking, video demos, multiple simultaneous targets, languages other than English, native mobile apps.
