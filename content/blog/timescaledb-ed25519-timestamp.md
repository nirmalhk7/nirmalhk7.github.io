---
title: "One Nanosecond Broke an Ed25519 Signature in TimescaleDB"
category: ['Engineering']
tags: ["go", "timescaledb", "postgresql", "ed25519", "testing"]
img: /assets/timescaledb-ed25519-timestamp.webp
description: "How I fixed a timestamp precision mismatch in SoHoLINK's Go API and verified Ed25519 signatures after a round trip through TimescaleDB."
date: "2026-11-30"
draft: false
---

The test sent a timestamp one nanosecond past midnight. SoHoLINK's fee publisher returned `201 Created`. That looked like a successful write until you asked what a reader could do with the declaration it had just published.

SoHoLINK coordinates jobs between machines that supply compute and the people who need it. The coordinator publishes fee declarations so a node or frontend can verify the revenue split and when it takes effect. I worked on the Go handler that publishes those declarations. The fix was a small check before signing. Finding the right place for it meant following the timestamp all the way from the admin request to the public read.

## Follow the bytes through the database

The admin endpoint, `POST /admin/fees`, parses an RFC3339 timestamp into a Go `time.Time`. The protocol builds a deterministic byte sequence from the coordinator ID, both fee shares, the effective time, and a sequence number. The effective time goes in as a signed 64-bit count of Unix nanoseconds. The coordinator signs those bytes with Ed25519, then the repository stores the fields and the signature. [Fee declaration encoding](https://github.com/NTARI-RAND/sohocloud-protocol/blob/b83ed61670820cb2450cf24d4f89b419865dbd22/fees/fees.go) · [Time encoding](https://github.com/NTARI-RAND/sohocloud-protocol/blob/b83ed61670820cb2450cf24d4f89b419865dbd22/canon/canon.go#L118)

The `effective_at` column is a PostgreSQL `TIMESTAMPTZ`. It can represent microseconds. The fixture's `2026-12-01T00:00:00.000000001Z` is a valid instant in Go, but it falls between two values that the database can hold. The row can still store the signature bytes exactly. When `GET /v0/fees` reconstructs the declaration, a verifier encodes the stored instant and ends up checking the signature against different bytes. [PostgreSQL timestamp resolution](https://www.postgresql.org/docs/16/datatype-datetime.html#DATATYPE-DATETIME-TABLE)

A check using pgx's binary timestamp codec isolated the conversion. The one-nanosecond fixture decoded as exactly midnight, and the original signature failed verification over that decoded value. The microsecond-aligned fixture survived the same check. [pgx timestamp codec](https://github.com/jackc/pgx/blob/v5.9.1/pgtype/timestamptz.go)

## Check the instant before signing

I added the check after parsing and validating the protocol's timestamp range, before the handler constructs the declaration. The API can then tell the caller which field to correct before it signs anything or writes a row. [SoHoLINK change](https://github.com/NTARI-RAND/SoHoLINK/pull/34/files)

```go
if !effectiveAt.Equal(effectiveAt.Truncate(time.Microsecond)) {
    writeError(w, http.StatusBadRequest, "effective_at must be at microsecond precision or coarser")
    return
}
```

The truncation is only used for comparison. For instance, `.123456000Z` has nine fractional digits and still lands exactly on a microsecond. An offset like `+01:00` is also fine when it describes a representable instant. Checking the parsed time lets the API accept both spellings without shifting the effective time the operator asked for. The wire format still carries nanoseconds for implementations that can preserve them.

## Make the test read it back

The TimescaleDB integration test first sends the one-nanosecond input. It reproduced the original `201` before the change. With the check in place, it expects `400` and asks the repository to confirm that no declaration was stored.

Next it publishes `2026-12-01T00:00:00.123456Z` and fetches `/v0/fees`. It decodes the returned JSON, checks the exact instant, and verifies the returned signature with the coordinator's public key. That last assertion runs on the declaration a reader actually gets, after the write, read, and JSON encoding. Both cases passed against the protocol release candidate used for the SoHoLINK change. [Round-trip regression](https://github.com/NTARI-RAND/SoHoLINK/blob/53d50abb9d012bc4ac66511e839b9a3f152eca1b/internal/api/governance_integration_test.go)

A test that stops at `201` checks whether the server accepted the write. For a signed record, I want the test to end where the reader can verify it.
