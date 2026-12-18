# Week 1 Day 3: the Accountable MVP

I followed the process and instructions from Week1 Day 3 with two primary differences:
- used IntelliJ IDEA with JetBrains [AIR agentic coding](https://www.jetbrains.com/air/) 
- backend implemented using Kotlin following Hexagonal architecture principles

Documents changes and added:

- `intent.md`: what to build and why, updated from the interview (modified)
- `spec.md`: requirements, screens, design tokens, API, security and tests (generated)
- `plan.md`: the files, eight phases of work, risks, and the tests that prove each part (generated)
- `REVIEW.md`: the review policy each change is checked against (created manually)
- `TECH_STACK.md`: Python backend replaced with Kotlin and reference to Kotlin Guidelines (modified)
- `KOTLIN_GUIDELINES.md`: guidelines and instructions on creating Kotlin artefacts and code (new)

The build: React, Vite and TypeScript front-end. Spring Boot, MVC, Data JPA and H2 databse for backend.

**Model usage:**
- started IntelliJ Agent Session using Claude Sonnet 5.5 (XHigh effort). 
  However towards the end of the Build stage (Build the MVP) the agent managed to consume 100% of the JetBrains AI Pro monthly subscription.
  Thereafter switched to Free Junie Lite model to complete the Build and subsequent stages (Test, Deploy, Maintain).

**IntelliJ IDEA 2026.3:**

This all-time favourite IDEA is in a heavy state of flux and transition (and has been so over the course of 2026).
As of this version (2026.3), the original Junie AI tooling has been disabled in favour of the new AIR plugin (including a free Junie Lite model).
JetBrains is refocusing all its AI tooling into a general new umbrella product called [AIR](https://www.jetbrains.com/air/). 

Watch this space! It is moving very fast ...

**16 December 2026 update!**

This space is moving so fast ... a few days after my initial contribution JetBrains announced their new tooling strategy:
[Redefining the IDE: Intelligence, Delivered Everywhere](https://blog.jetbrains.com/blog/2026/12/15/redefining-the-ide-intelligence-delivered-everywhere/)

**Code:** [colljos/accountable-kotlin](https://github.com/colljos/accountable-kotlin)
