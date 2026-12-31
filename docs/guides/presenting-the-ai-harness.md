# Presenting the AI harness to your manager

What to say, what to show and what to leave out. The facts behind it are in [AI harness](ai-harness.md); your wider story is in
[professionalDevelopment.md](../../professionalDevelopment.md). TableTune is your own project outside work: say so at the start, and speak about what
the company could take from it.

## The message in three sentences

> AI writes code quickly, but it also makes mistakes quickly, and with full confidence. So I built a system around it: clear instructions before it
> works, automatic checks after it. People then spend their time on decisions, not on finding careless mistakes.

If your manager remembers only one thing: **the value is not the AI, it is the system that lets you trust what the AI delivers.** Models change every few
months; the system stays.

## Say it with a picture

A new cook in a restaurant kitchen. You give them the recipes (**instructions**). Someone locks the safe (**barrier**). Every plate is checked at the pass
before it goes out (**checks**). And the chef still decides the menu (**people**). You would not skip the pass because the cook is fast.

## Ten minutes, six steps

| Minutes | Step | What you say |
|---|---|---|
| 1 | The problem | AI output looks right even when it is wrong. Reviewing everything by hand eats up the time that was won |
| 2 | The idea | Instructions before, checks after. Every mistake that repeats becomes a new check |
| 2 | What I built | The four crucial parts below, one sentence each |
| 3 | **Live demo** | The AI, or you, breaks a rule, and the system catches it in seconds |
| 1 | An honest result | The story below, and what the system cannot do |
| 1 | The proposal | One small trial in one team |

## The four crucial parts

1. **Instructions the AI really reads.** One short main file, and ten skills that load only when a task needs them. Too much text is ignored, as with people.
2. **A lock on secrets.** The AI cannot open password files, even if it is told to. This is what managers worry about most, so do not leave it out.
3. **Automatic checks at three moments:** after each piece of work in seconds, on GitHub in minutes, and an extra review for login and permissions.
4. **A person decides.** The AI may not commit, publish or change the live database without you. Be exact if somebody asks: this is a written rule
   that the AI follows, not a technical lock like the one on secrets.

## The demo

Prepare it, try it once the day before, and keep screenshots in case something fails.

1. Create `src/utils/demo.ts` with these two lines. They break the architecture on purpose:

   ```ts
   import {store} from '@redux/store';
   export const demo: number = store;
   ```

2. Run `npm run check:changes`. After about three seconds it names three problems: a wrong type, a forbidden import and a file that nobody uses. For the import it also says why.
3. Delete the file and run it again: everything passes.
4. Say: "The AI gets exactly this message, automatically, before it may say that it is finished."

## A true story worth telling

On 29 December 2026 two AI tools made the start of the app faster. Types, lint and 1,430 selected unit tests all passed. Then the browser tests found what
those had missed: the light theme had lost its background, and people who were already signed in were sent the login form for a moment. Both were fixed the
same evening, before anybody used that version.

It works because it shows both sides: the AI made real mistakes, one layer of checks was not enough, and the next layer caught them.

## Numbers you can defend

| Number | Where it comes from (30 December 2026) |
|---|---|
| 5,724 unit tests, 109 browser tests | The full local run of 30 December, see `docs/performance/phase-7-results.md`. About 90 more, which need a test database, run on GitHub |
| 10 skills, 8 files of lessons from past mistakes | `.ai/skills/`, `.ai/memory/lessons/` |
| About 3 seconds until a broken rule is reported | Measured with the demo above |
| Over 90% of changed executable lines per instrumented file must be tested | Enforced on GitHub |

**Do not claim:** "twice as fast", "saves X hours" or "no more bugs". You never measured a before and after, and one question would show it. "I have not
measured that yet, a trial would" is a strong answer.

## Pros and cons

| Pros | Cons |
|---|---|
| The same quality rules for people and for every AI tool | Setting it up takes time, and it needs care like any other code |
| Mistakes come back in seconds instead of in review | Checks sometimes stop something harmless; the lock on secrets does that now and then |
| Knowledge stands in files, not in one person's head | Outdated instructions mislead the AI, so they need checks too |
| Secrets and releases stay under control | It cannot tell whether a feature is the right one |
| Not tied to one AI vendor: most checks are ordinary tools | Weak tests give false safety, however many there are |

## Why it matters to the company

- **Risk:** AI is probably being used already, with or without rules. This makes it visible and safe.
- **Quality:** the rules are the same on Friday evening as on Monday morning.
- **Onboarding:** what guides an AI also helps a new colleague.
- **Independence:** another model can be plugged in; the checks stay.

## Questions to expect

| Question | Answer |
|---|---|
| Does it replace developers? | No. It moves their time from typing and finding small mistakes to decisions and review |
| What does it cost? | AI subscriptions, which I would list for the trial, and time to maintain. The checks themselves are ordinary developer tools |
| Is our code safe? | Secrets are blocked technically. Which code may go to which vendor is a company decision, and must be made **before** a trial |
| What if the AI is wrong? | It will be. That is why there are several layers, and a person releases |
| Did you build this alone? | I designed it and made the decisions, and AI tools helped me write it. That is the point: the system checks its own builders too |
| Would it work on our old project? | In steps. Existing problems are listed and frozen first, and only new ones are refused |

## What to ask for

Go in with one small request, not a revolution:

> "I would like to try this in one team and one repository for four weeks: one instruction file, the lock on secrets, and three automatic checks. Before we
> start we write down three numbers: how long a review takes, how many errors reach testing, and how often work comes back. After four weeks we compare."

## Leave out

File names, the names of tools and models, and how prompts work, unless somebody asks. Do not show the whole list of rules either. A manager buys less risk
and more predictability, not a folder structure.
