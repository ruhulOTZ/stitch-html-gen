---
version: alpha
name: Power and Pryse Brand
description: Navy + coral orthodontics brand. Warm, family-friendly, professional.
colors:
  primary: "#1B3A5C"
  secondary: "#F26B7A"
  tertiary: "#F5A623"
  neutral: "#FBF6EE"
  surface: "#FFFFFF"
  on-surface: "#1B3A5C"
  error: "#BA1A1A"
typography:
  h1:
    fontFamily: DM Sans
    fontSize: 56px
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: -0.02em
  h2:
    fontFamily: DM Sans
    fontSize: 40px
    fontWeight: 700
    lineHeight: 1.15
  body-md:
    fontFamily: DM Sans
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.6
  label-caps:
    fontFamily: DM Sans
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1
    letterSpacing: 0.12em
rounded:
  sm: 8px
  md: 16px
  lg: 24px
  full: 9999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 32px
  xl: 64px
components:
  button-primary:
    backgroundColor: "{colors.secondary}"
    textColor: "#FFFFFF"
    rounded: "{rounded.full}"
    padding: 16px
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.primary}"
    rounded: "{rounded.full}"
    padding: 16px
---

# Power and Pryse Orthodontics Design System

## Overview

A warm, family-oriented orthodontics brand built on a dual-tone palette of
deep navy and coral pink. The aesthetic is "approachable expertise": the navy
conveys clinical trust and stability, while the coral and warm orange accents
inject the friendliness needed to soothe anxious children, teens, and adults.

The site should feel premium and modern — closer to a boutique wellness brand
than a traditional dental office. Generous whitespace, oversized photography
of real patients smiling, and confident typography are the core ingredients.

## Colors

- **Primary (#1B3A5C):** Deep navy. Used for the utility bar background,
  section headings, body text, the testimonials strip, and the footer.
  Communicates trust and professionalism.
- **Secondary (#F26B7A):** Coral pink. Used exclusively for primary CTA buttons
  ("Schedule Free Consult", "Book Free Consultation", "Request Appointment"),
  numbered step badges, and review stars. Use sparingly — one CTA per
  section maximum.
- **Tertiary (#F5A623):** Warm orange. Used as a full-width section background
  for the "Your Smile's Journey" and "Smiles for Everyone" sections. Never
  use as text color.
- **Neutral (#FBF6EE):** Pale cream. Hero right-half background, soft section
  dividers, card hover tints.
- **Surface (#FFFFFF):** Default card and page background.

## Typography

- **Headlines (h1, h2):** DM Sans Bold. Tight tracking, large display sizes.
  Two-line headlines are common — keep line heights tight (1.1–1.15).
- **Body:** DM Sans Regular at 16px. Generous line height (1.6) for
  readability in long marketing copy.
- **Eyebrows / Labels:** DM Sans SemiBold at 12px, uppercase, wide letter
  spacing. Always paired with a navy or white headline below.

## Layout

Fixed grid with a max content width of 1200px. Section vertical padding is
generous (96–120px on desktop) to give each block breathing room. Full-bleed
sections (hero, orange highlights, testimonials, footer) extend to viewport
edges; inner content stays within the 1200px frame.

## Elevation & Depth

Depth comes from tonal layering, not shadows. White cards sit on cream or
pale-blue tinted backgrounds; dark sections sit directly on a navy field with
a subtle 1px lighter-navy border between cards.

## Shapes

Generous corner radii throughout. Buttons are pill-shaped (9999px). Cards
and photo frames use 16–24px corners. No sharp 90° corners anywhere on
interactive elements.

## Components

- **Button (primary):** Coral pink fill, white text, pill-shaped, 16px
  vertical padding, uppercase label, optional right-arrow icon. Subtle
  shadow on hover.
- **Button (outline):** Transparent fill, navy 1.5px border, navy text,
  pill-shaped. Used for secondary actions and the "View All Services" type.
- **Card:** White background, 16px radius, no shadow at rest, 1px hairline
  border in #E2E8F0. Hover adds a soft drop shadow.
- **Step badge:** Large coral filled circle (~80px diameter) containing a
  bold white two-digit number. Used in the "Upgrading Your Smile is Easy"
  flow.
- **Eyebrow label:** Uppercase 12px navy text with wide tracking, sitting
  above every section headline. No background pill.

## Do's and Don'ts

- **Do** reserve coral for the single most important action per section.
- **Do** use the orange tertiary as a full-bleed background, never as text.
- **Do** use real photography of patients — children, teens, adults —
  to reinforce the "smiles for everyone" positioning.
- **Don't** mix more than two text weights per section.
- **Don't** add drop shadows under hero photos or large rounded images;
  rely on the radius alone.
- **Don't** use navy as a CTA fill — CTAs are always coral.
