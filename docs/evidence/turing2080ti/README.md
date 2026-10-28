# RTX 2080 Ti 10de:1e07 evidence

These four rows are a **transcription**, not a raw machine log from this repository's
own hardware. The measuring was done upstream:

- Source: <https://github.com/nlzy/turing-unlock> (README, "FP16 with FP32 accumulate"
  table)
- Card: RTX 2080 Ti, 22 GB board, TU102, 68 SMs
- Driver: 575.51.03
- Power limit: 250 W
- Unit: TFLOP/s, cuBLAS FP16 in / FP32 accumulate per matrix size (M.N.K)

`rows.tsv` holds the four published values verbatim. The site's
[benchmarks table](../../../site/src/data/benchmarks.ts) is generated from those same
four lines, and the derived ceiling below is recomputed from the chip's own
configuration rather than copied.

## Why this file exists

The method page states that every number on the site is one line of a file in this
repository. That was not true for this card: it had four published rows while
`docs/evidence/` contained no directory for it, so a reader following the claim to a
source found nothing. Either the rows got a local file that says what they are, or the
card had to stop being labelled `measured`. This is that file.

## What it does and does not support

**Supports:** the stock and unlocked rates for the four matrix sizes, and the ratio
between them, as published upstream. The ratio is reproducible from the two columns.

**Does not support:** an independent run on this project's hardware. Unlike
[rtx4090](../rtx4090/README.md) and [ada2705](../ada2705/README.md), there is no
baseline stdout, no register excerpt and no telemetry here — only the upstream table.
The RTX 2080 Ti is therefore the weakest of the three measured cards, and a repeat on
owned hardware would strengthen it.

## Ceiling derivation

The published rows carry percentages of peak, and the ceiling those percentages imply
is not stated upstream. It derives exactly from the chip configuration:

```
68 SMs × 512 FLOP/cycle/SM (Turing tensor core, FP16 in → FP32 accumulate)
       × 1.635 GHz = 56.92 TFLOP/s
```

Every percentage in the upstream notes reproduces from this divisor to one decimal
(e.g. 68.3 / 56.92 = 120.0%), which is why the derived figure is used. It is marked
`ceilingKind: "derived"`, never `"spec"`: it is scaled from published clock and lane
counts, not quoted from a vendor table.

Unlocked rates above 100% of this ceiling are real and are reported as such. The
ceiling is the *stock* configuration's spec rate; exceeding it is the finding, not a
measurement error to be trimmed away.

## Scope limits

This is one board, one driver, one harness. Turing is a separate module from the
GA10x/AD10x build, so nothing here transfers to Ampere or Ada. The rest of the TU102 ID
list carries no measurement at all.
