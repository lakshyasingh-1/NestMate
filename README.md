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
Phir browser me http://localhost:3000 kholo.

## Keys
`.env.example` ko `.env.local` naam se copy karo aur apni keys bharo. `.env.local` kabhi GitHub par mat daalo.

## Online karna
GitHub repo ko Vercel se jodo (Import Project). Environment variables Vercel settings me daalo.

## Production limitations
- Vercel deployments are pinned to Node.js **24.x** for the server-side Firebase dependencies.
- Real-user matching, chat, block/unblock enforcement, listings, and viewing requests require Firestore to be enabled and the current `firestore.rules` to be published.
- Embedded Zoom calls require Zoom Server-to-Server OAuth and Meeting SDK credentials in server-only environment variables. Configure `ZOOM_S2S_ACCOUNT_ID`, `ZOOM_S2S_CLIENT_ID`, `ZOOM_S2S_CLIENT_SECRET`, `ZOOM_HOST_USER_ID`, `ZOOM_MEETING_SDK_CLIENT_ID`, and `ZOOM_MEETING_SDK_CLIENT_SECRET` in `.env.local` and Vercel. Never expose or paste the secrets into chat.
- Viewing requests are private to the room owner and seeker; rent/deposit payment happens outside NestMate.
- Listing verification and payment processing are not integrated. Do not treat listing badges or demo checkout as independent verification or a real payment.
- `public/prototype/` is sample-only and is separate from the Next.js website.

### Zoom credentials
In Zoom App Marketplace, create a **Server-to-Server OAuth** app with meeting create/read permissions and a **Meeting SDK** app. Activate each app and copy its credentials into the matching server-only variables listed above. `ZOOM_HOST_USER_ID` should identify the Zoom user who hosts meetings (the default `me` uses the authenticated Server-to-Server OAuth user). Add the same variables to Vercel's server environment and redeploy. Calls cannot start until Zoom credentials and the required app permissions are configured.

## Website aur login (Firebase, email + password)
Website light theme me hai. Login Firebase se hota hai (sirf email, phone nahi).
1. console.firebase.google.com par project banao ("Add project").
2. Project settings > "Your apps" > Web (`</>`) app jodo. Jo config dikhe usse `.env.local` me daalo (`NEXT_PUBLIC_FIREBASE_*`, `.env.example` dekho).
3. Authentication > Get started > Sign-in method > **Email/Password** ko Enable karo.
4. Authentication > Settings > Authorized domains me `localhost` pehle se hota hai. Vercel par daalne ke baad uska domain bhi jodo.
5. Account state cloud par sync, real-user matching/chat, block/unblock enforcement, shared room listings aur viewing requests chalu karne ke liye Firebase Console > **Firestore Database** me default database create karo aur latest `firestore.rules` ko Firestore Rules tab me publish karo. Blocking is enforced by Firebase for both chat messages and listing-request conversations. Firebase web config present hone par Firestore automatically enable hota hai; local demo ke liye `.env.local` mein `NEXT_PUBLIC_FIRESTORE_ENABLED=false` set karke disable kar sakte ho. Viewing request messages sirf requester aur room owner ko dikhte hain.
6. Firebase email verification link setup ke liye neeche ke steps follow karo.
7. `npm install`, phir `npm run dev`, phir http://localhost:3000 kholo.

### Account email verification link (Firebase)
Signup aur account page Firebase Authentication ka built-in email verification link use karte hain. Is flow ke liye Resend, Supabase OTP table, ya Firebase Admin private key ki zaroorat nahi hai.
1. Firebase Console > Authentication > Sign-in method me **Email/Password** enable karo.
2. Authentication > Templates me **Email address verification** template enabled rakho.
3. Authentication > Settings > Authorized domains me `localhost`, `127.0.0.1`, aur deployed website ka domain add karo.
4. Link na aaye to Inbox ke saath Spam/Promotions bhi check karo. Account page par resend karne par Firebase error code aur uske mutabik setup hint dikhega. `auth/too-many-requests` aaye to kuch minute wait karo.

### Firebase emulator checks

The multi-account isolation and live-chat integration check uses only local Auth and Firestore emulators (project `demo-nestmate`, not your configured Firebase project). Install Java and the Firebase CLI, then run `npm run test:firebase-emulator`.

`.env.example` ke Resend/Firebase Admin values optional OTP API ke liye hain; current signup/account link flow unka use nahi karta.

Pages: `/` (website), `/signup`, `/login`, `/forgot-password`, `/account`. App demo `/prototype/index.html` par hai (abhi sample data).
Supabase database abhi Firebase login se jura nahi hai. Wo agla kaam hai.
