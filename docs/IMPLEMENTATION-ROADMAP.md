# VORTEX AI — implementation roadmap

User preferences:
- Visual direction: Galaxy
- Visual intensity: balanced
- Priority: mobile and desktop bug fixes before feature expansion

## Baseline already present
- Academy: short knowledge quiz in VORTEX Studio
- Avatar: local profile avatar selection
- Habits: local habit list and completion state
- Mind Map: AI prompt flow through the assistant
- Journal: local private notes
- Gamification: daily quest and XP/level progression on the dashboard
- Custom home: dashboard cards can be hidden and reordered
- Profile: profile view and profile settings
- Themes: theme picker, accent color, density, font size, reduced motion
- Widgets: existing dashboard cards and Studio feature cards

These are existing implementations, not yet a claim that every feature has been fully QA-tested.

## Phase 1 — stability (highest priority)
1. Audit every navigation target and interactive control on mobile and desktop.
2. Fix tap targets, safe-area spacing, sticky elements, overflow, modal sizing, and keyboard focus.
3. Add regression checks for settings tabs, navigation targets, theme options, and Studio modules.
4. Keep server-only secrets and bot behavior unchanged.

## Phase 2 — Galaxy visual system
1. Apply the balanced Galaxy palette consistently across views, panels, navigation, and controls.
2. Keep existing user-selected themes intact; use Galaxy as the default for fresh installations.
3. Respect reduced-motion preferences and avoid heavy effects on low-power mobile devices.

## Phase 3 — connect existing personal features
1. Unify avatar and profile identity across sidebar, top bar, and profile view.
2. Connect habits, daily quest, XP, levels, and achievements without duplicate counters.
3. Improve Academy with progress tracking and a clear next-lesson flow.
4. Turn Mind Map responses into a readable, structured result view.
5. Add journal search, date grouping, and safe local export.

## Phase 4 — requested extras
1. Quick search across views, tools, projects, and recent conversations.
2. Custom home with configurable widgets and saved layout.
3. Theme presets and per-device appearance preferences.
4. Subtle optional transitions and micro-animations.

## Acceptance criteria
- No missing data-view targets or orphaned direct event handlers.
- No horizontal page overflow at narrow phone widths.
- All settings tabs and primary actions respond to touch and keyboard.
- Existing local data remains readable after updates.
- JavaScript syntax checks and the repository production checks pass before deployment.
- Desktop layout receives bug fixes only unless a change is required for responsive consistency.
