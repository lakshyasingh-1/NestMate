# NestMate

**A responsive website for finding a flatmate who fits your lifestyle—not just your location.**

## Presentation overview

NestMate helps people in India make a more informed flat-sharing decision before signing a long lease. Instead of matching only on appearance or a list of basic preferences, it compares everyday habits such as sleep, cleanliness, guests, work routine, food, noise and budget. Members can see where they fit, where they may disagree, and get to know one another at a safer pace.

### Short presentation intro (Hindi)

NestMate ek responsive website hai jo logon ko unki lifestyle ke hisaab se flatmates dhoondhne mein madad karti hai. Yeh sleep schedule, cleanliness, guests, work routine aur budget jaise factors compare karti hai, taaki lease sign karne se pehle log apni compatibility aur possible differences samajh saken.

### Website features

- **Lifestyle onboarding:** Create a profile with city, locality, rent budget, sleep schedule, work routine and household preferences. Set up to five dealbreakers.
- **Compatibility-based discovery:** Browse matches with a score, shared preferences, sleep overlap and one honest point of potential friction. Hard dealbreakers filter profiles in both directions.
- **Member profiles:** Edit profile details and photos, and preview how other members see your profile.
- **Dashboard:** See profile progress, recommended matches and rooms, plus active conversations and Compatibility Ladder progress.
- **Chat and safety:** Mutual matches can chat, edit their own text messages or delete their own messages, request mutual photo sharing, and progress through the four-step Compatibility Ladder.
- **Embedded video calls:** Zoom calls can happen inside the website without automatically sharing phone numbers. Zoom credentials are required to enable calls.
- **House Rules Card:** Discuss cleaning, guests, quiet hours and bills; the card can be exported as an image.
- **Room listings:** Browse or post rooms, review rent and amenities, contact owners, and coordinate viewings through private conversations.
- **Trust and privacy controls:** Block or hide profiles, manage privacy, and export or delete account data.
- **Lamp theme switch:** Turn the lamp on for light mode or off for dark mode.
- **Responsive web experience:** Designed for browsers on desktop and mobile screens. NestMate is a website, not a native mobile application.

### Example member journey

1. Sign up and complete the lifestyle profile.
2. Discover compatible people and review the match details and dealbreakers.
3. Like someone; a mutual match opens a chat.
4. Talk through the Compatibility Ladder: **Chat → Video call → Meet in public → Visit the flat**.
5. Agree on House Rules before deciding to share a home.
6. Browse or post room listings and arrange a viewing directly.

## Current project status

The website includes working flows as well as clearly marked previews. Keep these limitations in mind when presenting:

- Firebase Authentication and Firestore power account and real-member features when Firebase is configured and the current Firestore rules are published.
- **No Firebase Storage bucket or file-attachment upload is used.** The existing chat photo-sharing flow is available only after both members agree; it stores a compressed image with the Firestore message and remains subject to Firestore limits and usage costs.
- Zoom video calls need the server-only credentials listed below. Without them, the call flow cannot connect to Zoom.
- Identity, selfie and work-verification screens are previews; they are not connected to verification providers and do not prove a member’s identity.
- Pricing and payment screens are demonstrations. Payments are not enabled, no charge is made, and listing verification is not independently performed.
- Habit Wall posts are a product preview; public sharing and moderation are not connected.
- Report submission is not connected yet. Block, hide and privacy controls are available.
- The interactive pages in `public/prototype/` are a separate sample-only concept and use demo data; they are not the live website.

## Technology

- Next.js 16, React 19 and TypeScript
- Firebase Authentication for email/password accounts and email verification
- Cloud Firestore for member profiles, matching, chats, listings and viewing requests
- Zoom Meeting SDK integration for embedded calls (optional configuration)
- Vercel deployment, pinned to Node.js 24.x

## Main website pages

| Route | Purpose |
| --- | --- |
| `/` | Product introduction, feature overview and live matching preview |
| `/signup`, `/login` | Create an account and sign in |
| `/forgot-password` | Request a password reset email |
| `/account` | Account status, email verification and data controls |
| `/onboarding` | Set up a lifestyle profile |
| `/dashboard` | Profile progress, recommendations and active chats |
| `/discover` | Browse compatible flatmates and review match details |
| `/profile` | View and edit the member profile |
| `/chats` | Chat, video-call flow, Compatibility Ladder and House Rules |
| `/listings` | Browse/post rooms and manage viewing conversations |
| `/wall` | Habit Wall preview |
| `/trust` | Verification previews, safety and privacy controls |

## Run locally

Use Node.js 24.x. Copy the example environment file, add the Firebase web-app values, then start the website:

```bash
cp .env.example .env.local
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Firebase setup for real-member features

1. Create a Firebase project and register a Web app.
2. Add these values from Firebase Project settings to `.env.local` and Vercel:
   - `NEXT_PUBLIC_FIREBASE_API_KEY`
   - `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
   - `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
   - `NEXT_PUBLIC_FIREBASE_APP_ID`
3. In Firebase Authentication, enable **Email/Password** and add your local and deployed domains under authorized domains.
4. Create the default Firestore database and publish `firestore.rules`:

   ```bash
   firebase deploy --only firestore:rules
   ```

5. Enable the Firebase email verification template. The normal signup/account flow uses Firebase email links; it does not need Resend or a Firebase Admin private key.

If Firestore reports a missing index, create it using the link in the error. The `blockedUsers` collection-group index is also recorded in `firestore.indexes.json`; before deploying that file with the Firebase CLI, include any other indexes already used by the project.

For a local demo without Firestore, set `NEXT_PUBLIC_FIRESTORE_ENABLED=false`. Production enables Firestore when the Firebase web configuration is present.

### Optional Zoom setup

Create a Server-to-Server OAuth app and a Meeting SDK app in Zoom App Marketplace. Add these credentials as **server-only** environment variables in `.env.local` and Vercel, then redeploy:

- `ZOOM_S2S_ACCOUNT_ID`
- `ZOOM_S2S_CLIENT_ID`
- `ZOOM_S2S_CLIENT_SECRET`
- `ZOOM_HOST_USER_ID` (defaults to `me`)
- `ZOOM_MEETING_SDK_CLIENT_ID`
- `ZOOM_MEETING_SDK_CLIENT_SECRET`

Never expose Zoom secrets with a `NEXT_PUBLIC_` prefix or commit them to source control.

## Deployment

Connect the repository to Vercel, add the required Firebase variables, and deploy. Publish the current Firestore rules to the same Firebase project. Add Zoom variables only if embedded video calls should be enabled.

## Validation

```bash
npm run build
npm run test:firebase-emulator
```

The Firebase emulator test uses the local Auth and Firestore emulators with the demo project `demo-nestmate`; it does not access your production Firebase project. The test requires Java and the Firebase CLI.

## Project map

- `app/` — website routes and page experiences
- `components/` — shared navigation and UI components
- `lib/store.tsx` — app state, Firebase chat and account workflows
- `lib/nestmate-data.ts` — shared data types, demo data and compatibility helpers
- `firestore.rules` — Firestore access and validation rules
- `public/prototype/` — separate interactive prototype
- `.env.example` — environment-variable names; never commit `.env.local`
