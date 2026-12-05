# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

People in India looking for a compatible flatmate before signing a long-term lease. Room seekers and people posting rooms also use the listings flow.

## Product Purpose

Help people make a more informed flat-sharing decision by comparing daily living habits before they commit to sharing a home.

## Positioning

NestMate matches on lifestyle habits such as sleep, cleanliness, guests, work routine, food and budget rather than appearance. It surfaces possible friction and guides mutual matches through a gradual introduction.

## Operating Context

NestMate is a responsive website used in a browser on desktop or mobile screens. A member can set up a lifestyle profile, discover and like compatible people, chat after a mutual match, progress through a chat/video-call/public-meet/flat-visit ladder, agree on house rules, and browse or post rooms.

## Capabilities and Constraints

- Firebase Authentication and Cloud Firestore support real-member features when configured and current Firestore rules are published.
- Firebase Storage uploads are not used. Mutual-consent chat photos are compressed and stored with Firestore messages, so Firestore limits and usage costs still apply.
- Embedded Zoom calls are optional and require server-only Zoom credentials. Phone numbers are not automatically shared.
- Identity, selfie and work-verification screens are previews and are not connected to verification providers.
- Payments are not enabled. Habit Wall public sharing/moderation and report submission are not connected.
- `public/prototype/` is a separate sample-only experience using demo data.

## Brand Commitments

- The product name is NestMate.
- The product is a browser-first website, not a native mobile application.
- Preserve the lavender theme and lamp-based light/dark mode switch.
- Be direct about possible lifestyle mismatches and clearly distinguish previews from working services.

## Evidence on Hand

- The Next.js app routes and project README describe the current website flows and limitations.
- The interactive experience under `public/prototype/` is demo-only and is not evidence that a preview service is connected.
- No identity-verification provider, payment processor, Firebase Storage upload flow, or public Habit Wall moderation service is connected.

## Product Principles

1. Match on the routines that affect shared living, not on appearance.
2. Show likely incompatibilities honestly so members can decide for themselves.
3. Make introductions gradual and respect mutual consent and privacy.
4. Label previews and unavailable integrations clearly; do not imply verification or payment has happened.
