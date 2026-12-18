// The default landing page copy.
//
// The live copy is the Contentful pageCopy entry "landing" (lib/landing-copy.ts).
// The site shows this file only when Contentful fails, or when its JSON is invalid.
// This file is not kept in sync with Contentful. See docs/adr/0001-contentful-content.md.
//
// Copy rules: see AGENTS.md "Copy rules" and CONTEXT.md. They apply in Contentful and here.

import type { LandingCopy } from "./landing-copy";
import { FEEDBACK_EMAIL } from "./site";

export const DEFAULT_LANDING_COPY: LandingCopy = {
  meta: {
    title: "Tend: a calmer way to pay off debt",
    description:
      "Tend helps you plan your debt payoff, keep up with payments and see your progress, with Pippy, a little helper at your side. The beta is coming soon.",
  },

  nav: [
    { label: "How it works", href: "/#how-it-works" },
    { label: "Meet Pippy", href: "/#meet-pippy" },
    { label: "FAQ", href: "/#faq" },
  ],

  hero: {
    eyebrow: "Beta coming soon on Android and iPhone",
    headline: "Your debts are weeds. Pippy helps you tend them.",
    subhead:
      "Tending represents keeping up with your payments. Tend plans which debt to pay first, checks in when a payment is due and shows your progress.",
    mediaLabel: "Pippy, content and calm",
  },

  howItWorks: {
    heading: "How Tend helps",
    steps: [
      {
        title: "Know where to start",
        body: "You set one total amount for each month. Tend plans how much of it goes to each debt, by the payoff method you pick. You pay as usual, in your bank or card app.",
      },
      {
        title: "Keep up without the stress",
        body: "When a payment is due, Tend asks if you made it. Log it in one tap, even from the widget. In a tight month, Tend plans minimums only.",
      },
      {
        title: "Stay with it",
        body: "Pippy's mood follows your payments, and Pippy is always glad to see you, even after a break. Your weeds shrink as you go.",
      },
      {
        title: "See how far you've come",
        body: "See what you've paid, what's left and when you could be debt-free. Most weeds regrow a little over time. That regrowth is interest. Tend shows what each debt adds each week.",
      },
    ],
  },

  meetPippy: {
    heading: "Meet Pippy",
    intro:
      "Pippy lives in your garden. Your garden represents all of your debts. Pippy's mood follows your payments. Pippy is never sad or disappointed in you.",
    moods: [
      {
        key: "content",
        name: "Content",
        body: "You just paid or paid extra. Pippy hums and waters its plant.",
      },
      {
        key: "idle",
        name: "Idle",
        body: "A due date is coming up. Pippy yawns and watches clouds.",
      },
      {
        key: "bored",
        name: "Bored",
        body: "A payment is due soon, and nothing is logged yet. Pippy rolls a pebble.",
      },
      {
        key: "dozing",
        name: "Dozing",
        body: "A payment is past due. Pippy naps until you come back, then perks right up.",
      },
    ],
    quote: "Pippy can't pay your debt for you. But it'll sit with you through every payment.",
  },

  insideTheApp: {
    heading: "Inside the app",
    screens: [
      {
        key: "garden",
        title: "Your garden",
        body: "Every debt, its balance and your progress, in one place.",
        alt: "The Tend home screen. Pippy is content. Three weeds stand for a credit card, a student loan and a car loan.",
      },
      {
        key: "widget",
        title: "Home screen widget",
        body: "Pippy's mood, your progress and one tap to log a payment, without opening the app.",
        alt: "A phone home screen with a Tend notification and two Tend widgets that show Pippy and progress.",
      },
      {
        key: "calendar",
        title: "Pippy's month",
        body: "Your month at a glance: Pippy's mood each day, with on-time payments and extra payments.",
        alt: "A month calendar with Pippy's mood on each day and totals for the month.",
      },
      {
        key: "check-in",
        title: "Check-in",
        body: "One question, with answers that never judge.",
        alt: "A check-in that asks whether a Visa payment got paid. One answer is “It's a tight month”.",
      },
    ],
    note: "The screens show sample data. Tend is in development, so the app can change.",
  },

  whoFor: {
    heading: "Tend is for you if",
    points: [
      "You have more than one debt and aren't sure which to pay first.",
      "You can make your minimum payments and want to pay extra when you can.",
      "You find it hard to stick with a payoff plan.",
      "You want to see your progress and when you'll be debt-free.",
    ],
  },

  beta: {
    heading: "The beta is coming soon",
    body: "We're building Tend now, and the beta opens soon on Android and iPhone. Join the waitlist and we'll email you when it opens. The app can change during the beta, and your feedback shapes it. We won't spam you, and you can unsubscribe at any time.",
    feedback: "Questions or ideas? Email us at",
    comingSoonNotice:
      "The beta is not open yet. We will add the install links on this page soon.",
  },

  faq: {
    heading: "Questions",
    items: [
      {
        question: "When can I try Tend?",
        answer:
          "The beta opens soon on Android and iPhone. Join the waitlist and we will email you when your platform opens.",
      },
      {
        question: "Does Tend make my payments?",
        answer:
          "No. You pay each debt as you do now, in your bank or card app. Tend plans your payments and tracks them.",
      },
      {
        question: "What does Tend cost?",
        answer:
          "Tend will have a free version and a paid subscription. We have not set the price yet.",
      },
      {
        question: "Is Tend financial advice?",
        answer:
          "No. Tend is a tool to plan and track your debt payments. It does not give financial advice.",
      },
      {
        question: "How do I send feedback?",
        answer: `Email us at ${FEEDBACK_EMAIL}. We read every message.`,
      },
    ],
  },

  footer: {
    toolsHeading: "Tools",
    disclaimer: "Tend does not give financial advice.",
  },
};
