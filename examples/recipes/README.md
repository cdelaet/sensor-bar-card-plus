

# Sensor Bar Card Plus Recipes

These recipes demonstrate practical real-world use cases for Sensor Bar Card Plus.

Unlike the playground and showcase dashboards, the recipe collection focuses on reusable dashboard patterns that can be copied and adapted for your own Home Assistant setup.

Many older recipes use demo helpers from the playground package below. The household and forecast recipes have their own setup instructions.

```text
examples/packages/sensor_bar_card_plus_playground_package.yaml
```

To use your own sensors, replace the example IDs, check the Attributes and units, then adjust the Scale and capacity to fit.

The goal of these recipes is not just to show what the card *can* do, but to demonstrate where specific rendering modes and visualization concepts genuinely make sense.

Have fun and build something ridiculously pretty.

---

# Recipe Categories

## A day at home

[Set up the simulated household](../../docs/a-day-at-home.md) once, then use a complete recipe in **Add card → Manual**. The [eight-view dashboard](../dashboards/sensor-bar-card-plus-at-home.yaml) puts the sliders beside the Cards. For real readings, keep the same units across each Stack and check Recorder coverage on the net meter.

| Scene | Complete Card YAML | What to try |
|---|---|---|
| Energy | [Household load](at-home/actual.yaml) · [Energy today](at-home/proportional.yaml) · [Grid exchange](at-home/grid.yaml) | Compare a fixed Scale, a changing mix and import versus export. |
| Climate | [Sunroom](at-home/overlap.yaml) · [Living room](at-home/tracking.yaml) | Compare overlapping Ranges with a heating window driven by live limits. |
| Studio | [Desk power](at-home/studio.yaml) | Move two loads together or redistribute a fixed total. |
| Storage | [Home server](at-home/storage.yaml) | Hide a category, exclude it, reload and restore it from Details. |
| Ranking | [Power now](energy/live-loads.yaml) · [Load by capacity](energy/stack-utilization.yaml) · [Kitchen and grid power](at-home/kitchen-and-grid.yaml) | Rank appliances by watts and Stacks by utilization. [Edit all three sorts](../../docs/a-day-at-home.md#try-all-three-sorts-in-the-visual-editor) on the last Card. |
| Grid | [Phase order](energy/component-order.yaml) · [Recorded net meter](energy/grid-reference-extrema.yaml) | Change a phase's sign and follow the net meter's Peak and Floor. |
| Forecast | [Six days](at-home/forecast.yaml) | Use the separate [simulated weather setup](../../docs/six-day-forecast.md). No household package needed. |

## Energy

Practical energy and power-flow dashboards.

| Recipe | Description |
|---|---|
| `energy/battery-flow.yaml` | Battery charge/discharge telemetry with baseline-centered flows |
| `energy/battery-information-anchors.yaml` | Battery power with independent, label-only energy and charge references |
| [Battery charge guides](markers/battery-charge-guides.yaml) | A marker-only Legend with charge goal, reserve and today's Peak and Floor |
| [Recorded grid extrema](energy/grid-reference-extrema.yaml) | Live phase composition with Peak and Floor from the recorded net meter |
| [Component order](energy/component-order.yaml) | Compare signed and absolute phase power from zero outward, with available import and export capacity |
| [Stack utilization](energy/stack-utilization.yaml) | Rank Heating, Kitchen and Grid exchange by the busiest direction using simulated power sensors |
| [Live loads](energy/live-loads.yaml) | Rank appliances by watts while keeping a subtotal Stack and a pinned Entity in place |
| `energy/grid-import-export.yaml` | Grid import/export visualization with per-phase telemetry |
| `energy/solar-production.yaml` | Solar production monitoring with semantic operating ranges |
| [Solar panel actions](energy/stack-actions.yaml) | Tap either array for its reading, hold for the forecast or double-tap West for the production meter |
| [Daily energy window](energy/daily-window.yaml) | A live Unit Attribute and a Range with percentage and fixed fallbacks |
| `energy/ev-charging.yaml` | EV charging telemetry and household load monitoring |

---

## Telemetry

Dense telemetry dashboards for infrastructure and technical monitoring.

| Recipe | Description |
|---|---|
| `telemetry/server-health.yaml` | Compact server and infrastructure monitoring |
| `telemetry/network-latency.yaml` | WAN latency, jitter, throughput, and network quality telemetry |
| `telemetry/dense-av-telemetry.yaml` | Dense AV and signal-processing style telemetry |

---

## Needle Gauges

Instrumentation-style dashboards using persistent full-scale rendering.

| Recipe | Description |
|---|---|
| `gauges/needle-gauge-basics.yaml` | Basic needle-style gauge rendering |
| `gauges/needle-soft-bands.yaml` | Needle mode combined with semantic soft bands |

---

## Baseline Rendering

Bidirectional telemetry and centered-flow visualization.

| Recipe | Description |
|---|---|
| `baseline/bidirectional-power.yaml` | Generic bidirectional power-flow visualization |
| `baseline/av-calibration.yaml` | AV calibration and centered telemetry metrics |

---

# Choosing The Right Rendering Mode

Sensor Bar Card Plus currently supports three major visualization models.

## Reveal Fill

Traditional bar behavior.

The fill runs from its origin to the current value. By default, the origin is the Scale minimum; an active Baseline supplies a different origin.

Best for:

- temperatures
- percentages
- storage usage
- solar production
- positive-only metrics

See:

- `energy/solar-production.yaml`
- `telemetry/server-health.yaml`

---

## Baseline Rendering

The fill grows away from a neutral reference point.

Best for:

- import/export flows
- charge/discharge power
- balance or offset values
- calibration telemetry
- directional metrics

See:

- `baseline/bidirectional-power.yaml`
- `baseline/av-calibration.yaml`
- `energy/grid-import-export.yaml`

---

## Universal Paint and presets

All five Paint destinations use the same fill controls. A selected named preset supplies all six Paint properties, standard defaults fill any omissions, and local properties override only their matching preset properties. See the [Universal Paint examples](../../docs/examples.md#universal-paint-and-presets) for multiple Cards sharing preset libraries, a consuming Card, and the **Reapply preset** action.

---

## Needle Mode

The full scale remains visible while a needle indicates the current value.

Best for:

- instrumentation dashboards
- operating ranges
- comfort/risk scales
- VU-style telemetry
- persistent context visualization

See:

- `gauges/needle-gauge-basics.yaml`
- `gauges/needle-soft-bands.yaml`

---

# Notes

- Recipes intentionally avoid unnecessary default configuration.
- Unsupported or unrelated features are usually omitted to keep the examples focused.
- The recipe collection is intended to grow over time as new rendering concepts and visualization patterns are added.
- The showcase dashboards remain the best place to explore every feature and edge case.
