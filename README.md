# MathMaster - Progressive Math Learning PWA

A responsive Progressive Web App for mastering multiplication tables (2-20) using spaced repetition based on the Ebbinghaus forgetting curve.

## Features

- **Times Table Practice**: Infinite questions with instant feedback
- **Multiple Choice & Input Modes**: Choose your preferred answering style
- **Adaptive Distractors**: Intelligent wrong answers based on common mistakes
- **Forgetting Curve Tracking**: Ebbinghaus review schedule (Day 0, 1, 3, 7, 14, 30, 60, 90)
- **Learning Log**: Track progress per table with review history
- **Review Notifications**: Browser notifications when reviews are due
- **Forgetting Curve Graphs**: Visualize retention over time with Recharts
- **Dashboard**: Overview of all tables with color-coded status
- **Customizable Timer**: Optional timed questions with configurable limits
- **Practice Settings**: Sound, vibration, auto-advance delay, dark mode
- **PWA**: Installable, offline-capable, responsive

## Tech Stack

- Next.js 14 (App Router)
- React 18 + TypeScript
- Tailwind CSS
- Recharts (graphs)
- Lucide React (icons)
- next-pwa (service worker)
- Local Storage (no backend)

## Getting Started

```bash
npm install
npm run dev
```

## Build for Production

```bash
npm run build
```

## Deploy to Vercel

```bash
npm i -g vercel
vercel --prod
```

## Project Structure

```
app/
  layout.tsx          # Root layout with PWA meta tags
  page.tsx            # Main app component (all pages)
  globals.css         # Tailwind + custom styles
components/
  TableGrid.tsx       # Table selection grid
  StatsCard.tsx       # Stat display card
  TimerBar.tsx        # Countdown timer bar
  Toast.tsx           # Notification toast
  Badge.tsx           # Status badge
  StageIndicator.tsx  # Review stage dots
  ForgettingCurveChart.tsx  # Recharts line chart
hooks/
  useAppState.ts      # Global state management
  usePractice.ts      # Practice session logic
lib/
  constants.ts        # App constants
  storage.ts          # LocalStorage helpers
  utils.ts            # Utility functions
types/
  index.ts            # TypeScript types
public/
  manifest.json       # PWA manifest
  icon.svg            # App icon source
```

## Data Model

Each table (2-20) stores:
- `learnedDate`: When first started
- `reviewHistory`: Array of review dates
- `nextReview`: Next scheduled review
- `currentStage`: Current forgetting curve stage (0-7)
- `correctAnswers`, `wrongAnswers`, `totalQuestions`, `accuracy`
- `bestStreak`: Highest consecutive correct answers

## License

MIT
