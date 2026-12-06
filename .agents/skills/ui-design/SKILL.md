---
name: ui-design
description: Mandatory design rules for every Benchcrate UI component, page, layout or visual interaction. Read before any UI work and run its review checklist before marking UI complete.
---

# Benchcrate UI Design Skill

Read this file before **every** UI task. When an interface looks like a generic AI-generated dashboard, redesign it.

## A. Design philosophy

- Minimalist, clean, functional. Strong visual hierarchy, consistent spacing/alignment, intentional whitespace.
- Avoid unnecessary decoration. Usability over visual gimmicks. One clear primary action per view.

## B. Avoid AI-generated patterns (hard avoid list)

No excessive gradients, no random glowing elements, no unnecessary glassmorphism, no excessive rounded cards, no decorative icons everywhere, no arbitrary colorful borders, no repetitive dashboard card layouts, no oversized headings without purpose, no unnecessary animations, no generic landing-page aesthetics (hero sections, stock 3-column feature grids).

## C. Professional principles

- Consistent 4px spacing scale; restrained palette (neutral zinc + one accent); typography intentional (13–14px UI, 11px labels uppercase-tracking, mono for data).
- Consistent control dimensions (h-8 inputs/buttons, 6px radius, 1px subtle borders).
- Meaningful empty, loading and error states. Clear interaction feedback (hover, focus ring, active). Visual consistency across modules.

## D. Developer-tool aesthetics

Reference: Linear, Raycast, VS Code, Sublime Text, Vercel Dashboard, GitHub. Study their restraint, density and keyboard-first feel — but do not copy. Benchcrate identity: flat surfaces, hairline borders, compact density, mono data, single accent (`#2563eb`-family blue / restrained green for success).

## E. Components

Reusable primitives, no monoliths, presentation separated from logic, consistent patterns (label+control+hint+error), accessibility + keyboard navigation always.

## F. Responsive

Desktop-first; tablet/mobile adapt (sidebar collapses to top bar / icon rail, panels stack). No horizontal overflow. Controls remain usable at 360px.

## G. Mandatory design review (before "complete")

Check and fix: visual consistency □ unnecessary decoration □ spacing □ typography □ accessibility (focus, labels, contrast, keyboard) □ responsive □ interaction completeness (every control works, states covered) □. If it looks like a generic generated dashboard, redesign before committing.
