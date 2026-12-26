---
title: "Lean Said the Addition Fit. Which Revision Did It Check?"
category: ['Engineering']
tags: ["lean", "javascript", "vercel", "factory", "agents", "formal-verification"]
img: /assets/permit-claus-lean-revisions.webp
description: "A one-inch design change in Permit Claus shows how to run Lean 4 in Vercel Sandbox and reject a verdict tied to the wrong proposal revision."
date: "2026-12-13"
draft: false
---

The first version of the addition was 121 inches deep. The brief allowed 120. Lean returned `CONFLICT`, a Factory Droid took an inch off the design, and the revised version passed. The subtraction was easy. A `PASS` by itself would have given my app no way to tell which version it belonged to.

I built **Permit Claus** at Sleigh the Backlog, a December 13 hackathon in San Francisco from Vercel, Factory, and Orion. The challenge was to build a software factory around work that keeps piling up. I picked the research a homeowner has to do before paying someone to draw an addition. In Permit Claus, you pick a parcel on a map and ask about its zoning or permit history. A Next.js app pulls parcel data from DataSF, Vercel Board tracks the workshop tasks, and Factory Droids research the question and review the findings. [Event page](https://luma.com/sleigh) · [Permit Claus repository](https://github.com/nirmalhk7/permitclaus)

The one-inch example came from a separate live test of the design workflow. I gave it a rectangular, single-story addition called **Rear A**, fixed the width at 144 inches, and set a 120-inch cap in the test brief. The test used a real parcel for context. The cap came from the brief, so the result tells us exactly how the workflow handled two sets of measurements. [Live test harness](https://github.com/nirmalhk7/permitclaus/blob/eb1cc72ef7e8dedfa48154a20a42b7c0b73a8e32/workshop/lean/live.mjs)

## What Lean checked

The worker sends depth and limit as whole inches. This is the Lean 4 function the compiled checker calls, along with the theorem about its return value.

```lean
def verdict (depthIn availableIn : Nat) : String :=
  if depthIn ≤ availableIn then "PASS" else "CONFLICT"

theorem pass_implies_fits (depthIn availableIn : Nat)
    (h : verdict depthIn availableIn = "PASS") : depthIn ≤ availableIn := by
  unfold verdict at h
  split at h
  · assumption
  · contradiction
```

The success branch of `verdict` already has a proof that the depth is at most the limit. In the other branch, the hypothesis would require `"CONFLICT"` to equal `"PASS"`. When a design changes, the worker runs the same executable with new inputs. The theorem stays the same. [Lean source](https://github.com/nirmalhk7/permitclaus/blob/eb1cc72ef7e8dedfa48154a20a42b7c0b73a8e32/workshop/lean/Depth.lean)

The worker checks the compiled binary’s SHA-256 before copying it into an ephemeral amd64 Vercel Sandbox with networking disabled. It runs one command per option and stops the sandbox in a `finally` block. The checker prints the verdict and the two parsed measurements, followed by a JSON string the worker supplied. Lean echoes that string unchanged. The server handles the identity check. [Checker adapter](https://github.com/nirmalhk7/permitclaus/blob/eb1cc72ef7e8dedfa48154a20a42b7c0b73a8e32/workshop/lib/run.mjs)

## The verdict has to match the design

The workshop builds its expected result from the current request before it calls the verifier. The comparison covers the parcel, option name, floor area, revision, rule URL and version, both measurements, and the expected verdict. A valid `PASS` for an earlier revision fails that comparison even if the option name and dimensions are unchanged. Missing output or a mismatch sends the case to human review before Frost, the audit Droid, sees the calculations. A matching `CONFLICT` can reach Frost so it can request a revision. The workshop still blocks release if a conflict remains after review. [Review implementation](https://github.com/nirmalhk7/permitclaus/blob/eb1cc72ef7e8dedfa48154a20a42b7c0b73a8e32/app/workshop/flow.mjs)

The live test used a local Vercel Board backend and fixed the initial inputs and routing. It called the real Sandbox checker and let Factory handle the audit and repair.

- At revision 0, Lean returned `CONFLICT` for 121 inches and Frost requested `REVISE`.
- At revision 1, Lean returned `PASS` for 120 inches and Frost approved the revised design.

Tinker, the design Droid, kept the width at 144 inches. At the revised depth, the footprint came to 120 square feet, down from 121. That made the revision matter downstream as well. The workflow reruns dependent estimates when a design changes, so a price calculated from the old area doesn’t follow the new drawing.

The live run covered the repair path. For the stale-result case, a regression test changes the revision in the returned evidence while preserving the verdict. The test asserts that the case goes to human review and that neither Frost nor synthesis runs. A separate test has Frost approve a 144-inch design against the 120-inch cap and checks that the numerical conflict still blocks release. [Workshop regression tests](https://github.com/nirmalhk7/permitclaus/blob/eb1cc72ef7e8dedfa48154a20a42b7c0b73a8e32/workshop.check.mjs)

## Where the guarantee ends

The theorem proves one comparison using the numbers the worker supplied. The survey, the choice of zoning rule, and the price estimate each need their own evidence. The same goes for the final prose. Permit Claus adds application checks for contradictory dimension claims because a proof about a structured option doesn’t certify every sentence an agent might write about it.

I’d use the same pattern for a cost estimate or any other result that can outlive its inputs. For Rear A, the name stayed put while the depth and area changed. The revision was the piece that told the workshop to start those checks again.
