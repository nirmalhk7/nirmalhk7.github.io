---
title: "A DuckDB Backtest for Cutting One Croissant Batch"
category: ['Engineering']
tags: ["duckdb", "motherduck", "sql", "backtesting", "hackathon"]
img: /assets/bakeoff-duckdb-croissant-backtest.webp
description: "I used DuckDB to replay a one-batch croissant cut against sales and bookings, then checked the supplier rebate that could erase the savings."
date: "2026-12-12"
draft: false
---

The café was throwing away croissants. It was also selling out on some days. I wanted to know what would have happened if we took one tray out of the oven on the days we thought were slow.

I was in San Francisco on December 11 for the Great Business Bake Off, a solo AI hackathon run by Theory Ventures with MotherDuck, LanceDB, and Sail. Each entrant took over a simulated bakery with 3.14 years of operating history and had five hours to improve its profit. I called my decision workflow the Bakery Exchange. The agents could query the published records through MotherDuck while I handled the choices in the game. [Event write-up](https://theoryvc.com/blog-posts/we-want-your-agent-to-run-our-bakery) · [MotherDuck event page](https://motherduck.com/events/the-great-business-bake-off-an-ai-agent-hackathon-2026/)

## Replay the tray you could have skipped

A batch was six croissants. Suppose the café made 30 and sold 26. Four went to waste, yet cutting a whole batch would have left only 24 to sell. The two displaced sales have to come out of the estimated savings. This gets hard to see once the weekly report has averaged all the days together.

Each DuckDB replay started at a pinned publication. For a live order, that would be the publication it opened on. Game day describes when something happened. Publication describes when we could first read it, or when a correction arrived. I bounded the recipe, trading, and booking records by publication and took the newest row for each record's business key. Deletions went through the same version check, so a later deletion in the selected snapshot could suppress the old row. [DuckDB `QUALIFY` reference](https://duckdb.org/docs/stable/sql/query_syntax/qualify)

Then I replayed one fewer batch per day. For each day with a complete record, the arithmetic was:

```text
units after cut  = produced units - batch yield
displaced sales  = max(recorded sales - units after cut, 0)
initial delta    = batch ingredient cost - displaced sales × posted price
```

The query also checked whether the smaller batch left enough units for recorded bookings. It returned separate counts for days with observed sales, days it could price, and days with booking data. A missing record could otherwise look a lot like a day with nothing to lose.

## Freeze the weekdays and run them again

The first replay covered 28 simulated days. Cutting one batch every day estimated a loss of $52.80. The same cut limited to Wednesdays and Thursdays estimated a gain of $63.20. Both figures used standard ingredient costs and posted prices, before effects on purchases or rebates.

I kept those two weekdays fixed and replayed the next 28 simulated days. Across eight Wednesdays and Thursdays, the query estimated $23.20 of initial savings, with 11 potentially displaced sales and enough modeled output to cover every recorded booking. I'd already seen some aggregate waste figures from that later period. The second window checked how the fixed rule held up over time, with that prior exposure in mind.

## Check the supplier bill before making the cut

The bakery had an active supplier rebate. Removing six units from a bake plan reduces modeled ingredient use immediately. It only changes cash costs when it affects what the bakery actually buys, and buying less can change whether the bakery meets its contract minimum. The query flagged the active agreement for a separate check. The $23.20 stayed an estimate before those purchasing effects.

That left me with one option to check further. Cut a Wednesday or Thursday batch on days with enough room to fill the bookings. Before changing the schedule, I'd price the purchases the bakery could actually avoid and rerun the supplier threshold for that week.
