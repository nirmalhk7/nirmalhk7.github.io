---
title: "What Happens to Your WebSocket Cursor When the Server Restarts?"
category: ['Engineering']
tags: ["python", "websocket", "sqlite", "streaming", "reliability"]
img: /assets/space-race-websocket-recovery.webp
description: "At Durable Intelligence’s Space Race, our Python recorder used SQLite, stream epochs, and HTTP backfill to recover WebSocket telemetry after disconnects."
date: "2026-12-12"
draft: false
---

Around tick 2,000, our telemetry recorder ran into a page it couldn't read. The HTTP backfill response had left out `stream_epoch`. The WebSocket handshake still included it, but our Python code looked for it in both places. The connection could come back and the recorder could fail again as soon as it tried to catch up.

This was December 12 in Mountain View, at the Swarm Engineering Hackathon from Durable Intelligence, Anthropic, and Microsoft. My team built BnL Corp., a space company run by agents inside Durable's shared simulation. We had spacecraft to track and actions that came back as receipts. Our Python ground software kept a local copy of those events so the rest of the team could tell what the simulator had actually reported. [Swarm Engineering Hackathon](https://luma.com/FrontierSwarms) · [BnL project](https://github.com/nirmalhk7/msfthackathon)

## A sequence number needs an epoch

A sequence number tells us where a packet belongs in one stream. When the simulator starts a new epoch, the numbers can start over. Packet 1 in epoch 2 has a separate identity from packet 1 in epoch 1. We used `(epoch, seq)` as the SQLite primary key and saved both values in the cursor.

The store inserts a batch and advances the cursor inside the same transaction. If the process stops before the commit, it can ask for those packets again. If live delivery and backfill overlap, `INSERT OR IGNORE` keeps the existing row for each packet. On a new epoch, the recorder resets the cursor to zero and keeps the old packets available for inspection. [SQLite store](https://github.com/nirmalhk7/msfthackathon/blob/3414aede3d50accc1238bb7bf103aa9ec88de9ef/ground/store.py)

## Use the handshake to recover the missing field

The recorder asks the WebSocket to resume after its saved sequence. When the `hello` frame arrives, it checks the epoch and pages the HTTP history to catch up. A lag notification or a jump in sequence also triggers backfill.

The original backfill code indexed `page["stream_epoch"]` directly. Our fix used the epoch already established by the handshake when the page omitted it. A page with an explicit new epoch still resets the cursor. The reconnect loop also logs unexpected ingest errors and tries again with backoff, giving the recorder another chance to catch up. [Ingestor patch](https://github.com/nirmalhk7/msfthackathon/commit/3414aede3d50accc1238bb7bf103aa9ec88de9ef)

The regression starts with epoch 8 and an empty cursor. The first retained packet is 5, and the response omits the epoch. The test checks for a cursor at `(8, 6)` and a gap covering packets 1 through 4. Another test mixes a duplicate WebSocket packet with HTTP replay, then sends a new epoch with sequence 1. Both periods stay queryable. [Ground-segment tests](https://github.com/nirmalhk7/msfthackathon/blob/3414aede3d50accc1238bb7bf103aa9ec88de9ef/tests/test_ground.py)

## Keep the holes visible

A reconnect can recover whatever the server still retains. If the oldest available packet is already ahead of the cursor, the recorder writes the missing range to a separate table. That gave us something concrete to check before using a quiet stretch of telemetry to explain an incident.

I'd keep that gap record in any similar recorder. When you're trying to find the moment a spacecraft stopped reporting, knowing which part of the timeline you actually captured saves a lot of staring at a chart.
