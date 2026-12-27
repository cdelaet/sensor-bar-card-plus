# Examples Guide

**[Try the online playground](https://sbcp-demo.apexone.be/)** without installing Home Assistant. Choose one of four household scenarios or [explore 17 interactive feature destinations](https://sbcp-demo.apexone.be/#explore). The real SBCP Card renders simulated readings and history. Move a slider, then copy the YAML for any of **33 distinct Card configurations**.

Try [Automatic Sorting](https://sbcp-demo.apexone.be/#sorting) and raise the oven above the heat pump. In [Peak & Floor](https://sbcp-demo.apexone.be/#windows), choose **New high**, then lower the temperature and watch the Peak stay put.

Choose **View YAML** for the configuration and its required simulation packages. For the dropdown controls in [Attributes & units](https://sbcp-demo.apexone.be/#dynamic/attributes) and Peak & Floor, download the extra dropdown package linked there. Your slider positions and simulated history stay in the browser.

## Using the examples in Home Assistant

These practical examples show useful Sensor Bar Card Plus combinations rather than every option. Replace the example entity IDs with your own entities and adjust the Scale to match their values. Both the standalone card and Card Feature use the sensor's unit by default; neither converts values between units. The [Configuration Reference](configuration.md) covers all options, defaults, and advanced behavior.

The [native Playground dashboard](../examples/dashboards/sensor-bar-card-plus-playground.yaml) and the **Visual Examples** view in the [layout comparison dashboard](../examples/dashboards/sensor-bar-card-plus-screenshots.yaml) use the [Home Assistant Playground package](../examples/packages/sensor_bar_card_plus_playground_package.yaml) for their live controls. The comparisons below start with `sensor.sbcp_examples_primary` at **7200 W** on a **0–10000 W** Scale. The fixed-Scale cards also work with your own power sensor without those helpers.

Each YAML block is a complete card unless introduced as a replacement or an addition to an existing card. New Bar Paint uses grouped `bar.paint`; examples using flat Bar Paint fields preserve supported compatibility syntax.

## A Day at Home

Download the [complete eight-view dashboard](../examples/dashboards/sensor-bar-card-plus-at-home.yaml) and its [household package](../examples/packages/sensor_bar_card_plus_v112_showcase_package.yaml) from the playground’s **Dashboard YAML** menu or follow the [Home Assistant setup guide](a-day-at-home.md#set-up-the-demo). Install the household package once for all eight views. These examples use the standalone Card.

| Question | Copy a Card | Try it |
|---|---|---|
| Which appliances are running? | [Actual](../examples/recipes/at-home/actual.yaml) · [Proportional](../examples/recipes/at-home/proportional.yaml) · [Bipolar](../examples/recipes/at-home/grid.yaml) | [Compare load, mix and net power](a-day-at-home.md#energy) |
| Is the room inside both comfort bands? | [Full Needle](../examples/recipes/at-home/overlap.yaml) · [Tracking Needle](../examples/recipes/at-home/tracking.yaml) | [Change two live endpoints](a-day-at-home.md#climate) |
| How much power is left at the desk? | [Studio](../examples/recipes/at-home/studio.yaml) | [Watch the total and the split change](a-day-at-home.md#studio) |
| What if you moved the backups? | [Home server](../examples/recipes/at-home/storage.yaml) | [Hide, exclude, reload and restore](a-day-at-home.md#storage) |
| What needs attention first? | [Kitchen and grid power](../examples/recipes/at-home/kitchen-and-grid.yaml) | [Edit all three sorting contexts together](a-day-at-home.md#try-all-three-sorts-in-the-visual-editor) |
| How far did the grid swing? | [Signed and absolute power](../examples/recipes/energy/component-order.yaml) · [Reference Extrema](../examples/recipes/energy/grid-reference-extrema.yaml) | [Compare phase order and net history](a-day-at-home.md#grid) |

[Try the six-day forecast online](https://sbcp-demo.apexone.be/#forecast) or follow the separate [Home Assistant recipe](six-day-forecast.md). One template sensor supplies all six Ranges and today's Needle. Use the [simulated weather package](../examples/packages/sbcp_studio_forecast.yaml) and [forecast Card](../examples/recipes/at-home/forecast.yaml) together.

## Card Feature

The same installed resource provides `custom:sensor-bar-card-plus-feature`. Add it to a Tile's `features` list, using the Visual Editor or YAML. These complete Tile examples use the shared [Configuration Reference](configuration.md#card-feature-configuration); `entities`, standalone Layouts, Hero and card titles do not belong inside a Feature.

### Minimal: inherit the Tile entity

With no Feature `entity`, SBCP inherits `sensor.battery_charge` from the Tile. The inherited entity is not written into Feature YAML. The default Scale is 0–100; choose explicit bounds when your sensor has a different range.

![The most basic card feature](images/examples/feature-battery.png)

```yaml
type: tile
entity: sensor.battery_charge
features:
  - type: custom:sensor-bar-card-plus-feature
```

### Scale and Segments in Inline placement

This battery gauge uses a fixed 0–100 Scale and soft bands. Needle keeps all ranges visible while indicating the current charge.

![A card feature with soft bands with a needle](images/examples/feature-battery-needle.png)

The screenshot shows Bottom placement; the YAML below uses Inline placement.

```yaml
type: tile
entity: sensor.battery_charge
features_position: inline
features:
  - type: custom:sensor-bar-card-plus-feature
    scale:
      min: { fixed: 0 }
      max: { fixed: 100 }
    bar:
      fill_style: soft_bands
      needle: true
      segments:
        - { from: 0%, to: 20%, color: "#ef4444" }
        - { from: 20%, to: 80%, color: "#eab308" }
        - { from: 80%, to: 100%, color: "#22c55e" }
```

`features_position` belongs to the Tile, not the SBCP Feature. Home Assistant supports `bottom` (default) and `inline`; Inline places the first feature beside the Tile's name. See the [Tile documentation](https://www.home-assistant.io/dashboards/tile/) for placement rules. Both placements support SBCP marker labels.

### Baseline and marker context

For import/export power, Baseline starts the fill at zero. Target marks an import limit, Peak and Floor show the maximum and minimum from their configured Recorder history windows, and a Reference Marker identifies an export threshold. Compact labels use the same text/value/unit configuration as the standalone card and adapt to available width.

![A card feature with baseline and several markers](images/examples/feature-grid.png)

```yaml
type: tile
entity: sensor.grid_power
features:
  - type: custom:sensor-bar-card-plus-feature
    scale:
      min: { fixed: -3000 }
      max: { fixed: 3000 }
    baseline:
      at: { fixed: 0 }
      # Legacy side-color shorthand remains supported.
      above: { color: "#22c55e" }
      below: { color: "#3b82f6" }
    target:
      at: { fixed: 2500 }
      label: { show: true, text: Limit, precision: 0 }
    peak: { enabled: true, window: today }
    floor: { enabled: true, window: today }
    markers:
      - at: -1500
        lane: above
        shape: diamond
        color: "#3b82f6"
        label: { show: true, text: Export, precision: 0 }
    formatting: { unit: W, decimal: 0 }
```

Peak/Floor use Home Assistant Recorder history and can recover their values after a dashboard reload when the selected history is available. Baseline takes precedence over a configured Needle while it resolves. See [Baseline](configuration.md#baseline), [Peak and Floor history windows](configuration.md#peak-and-floor-history-windows), [Reference Markers](configuration.md#generic-reference-markers) and [compact labels](configuration.md#compact-card-feature-marker-labels) for details.

### Compact Peak and Floor history example

Peak and Floor can use different windows. This example compares today's local calendar maximum with the minimum over a rolling seven days:

```yaml
type: custom:sensor-bar-card-plus
entity: sensor.grid_power
peak: { enabled: true, window: today }
floor: { enabled: true, window: 7d }
```

Recorder retention, supported statistics and known coverage limits determine whether each result is available. SBCP reports detected history issues in the shared Messages area. A returned Recorder response does not prove that all requested history is complete. See [Recorder, statistics, and coverage](configuration.md#recorder-statistics-and-coverage).

### Choose a different history window

Use `yesterday` for the previous local calendar day, or a rolling duration such as `24h` to look back from the current time:

```yaml
peak:
  enabled: true
  window: yesterday
floor:
  enabled: true
  window: 24h
```

Longer windows use Home Assistant long-term statistics for completed hours. For example, `7d` selects a rolling week and `previous_month` selects the previous local calendar month:

```yaml
peak:
  enabled: true
  window: 7d
floor:
  enabled: true
  window: previous_month
```

Long-term statistics must provide compatible min/max metadata. An entity attribute can be used with short windows backed by raw Recorder history:

```yaml
type: custom:sensor-bar-card-plus
entities:
  - entity: sensor.air_quality
    attribute: co2
    peak: { enabled: true, window: today }
    floor: { enabled: true, window: 24h }
```

Attributes do not have long-term statistics and therefore cannot supply windows longer than 24 hours. See [Recorder, statistics, and coverage](configuration.md#recorder-statistics-and-coverage) for details.

### Change Peak and Floor windows with Dropdown Helpers

Create the two `input_select` Dropdown Helpers in Home Assistant and give each a list of supported window options such as `today`, `yesterday`, `24h`, and `7d`. The current option selects that marker's window; the configured `window` remains its fallback if the helper is unavailable or has an unsupported value.

```yaml
type: custom:sensor-bar-card-plus
entity: sensor.grid_power
peak:
  enabled: true
  window: today
  window_entity: input_select.peak_history_window
floor:
  enabled: true
  window: yesterday
  window_entity: input_select.floor_history_window
```

Peak and Floor can use separate helpers as shown or share one `input_select` when both should follow the same selection. The Visual Editor lists existing Dropdown Helpers separately for each marker. See [Peak and Floor history windows](configuration.md#peak-and-floor-history-windows) for the complete supported window list and fallback behavior.

### Recorder messages and history completeness

Recorder problems appear in the shared **Messages** area with the affected marker/window, severity, explanation, and recovery or fallback where applicable. Messages update when the issue changes and clear after recovery. `partial` means SBCP detected a coverage problem; `available` means no incompleteness is known, not that a raw response proves complete history. Unknown retention gaps may not be detectable. A missing result is never replaced with the current sensor reading. See [Recorder, statistics, and coverage](configuration.md#recorder-statistics-and-coverage).

### Explicit entity override: power beside a switch

The Tile represents a heat-pump switch, whose on/off state is nonnumeric. The Feature overrides its entity to visualize the related power sensor; the Tile retains its normal switch interaction and state.

![A card feature with a gradient](images/examples/feature-heat-pump.png)

The screenshot illustrates the gradient Bar with a numeric Tile reading; the YAML below demonstrates a switch Tile with a separate numeric Feature entity.

```yaml
type: tile
entity: switch.heat_pump
features:
  - type: custom:sensor-bar-card-plus-feature
    entity: sensor.heat_pump_power
    scale:
      min: { fixed: 0 }
      max: { fixed: 100 }
    bar:
      fill_style: gradient
      gradient_stops:
        - { pos: 0, color: "#22c55e" }
        - { pos: 100, color: "#ef4444" }
```

The explicit override is saved inside the Feature. Remove it to return to parent-entity inheritance; this particular nonnumeric parent then produces a Feature status rather than a Bar. No extra JavaScript resource is needed. See the [README Card Feature guide](../README.md#card-feature).

## Label Layouts

| Layout | Use it when… | Tradeoff |
|---|---|---|
| Left | Several named metrics should line up beside their rails. | The label column consumes horizontal space; the reading may move above. |
| Above | Text should stay clear of the fill and references. | The name and reading header adds height. |
| Inside | Compact rows matter more than an unobstructed rail. | Name and reading pills cover some rail detail. |
| Off | A surrounding title already identifies the metric. | No name is displayed; the icon and reading can still provide context. |
| Hero | One prominent reading should be easy to scan. | Larger typography needs room and shrinks to fit. |

These label Layouts apply to the standalone card. **Hero does not display an entity icon.** This is intentional at every width. The other layouts can show an entity icon and may hide it responsively when space is constrained. Use `icon: false` on a row to remove it explicitly.

This comparison repeats the same sensor so only the layout changes. Leave rail height implicit to let responsive density adapt.

![The same power reading in Left, Above, Inside, Off and Hero layouts](images/examples/label-layouts.png)

```yaml
type: custom:sensor-bar-card-plus
title: Five Label Layouts
layout:
  label: { position: left, width: 150 }
scale:
  min: { fixed: 0 }
  max: { fixed: 10000 }
formatting: { decimal: 0 }
bar:
  fill_style: gradient
  gradient_stops:
    - { pos: 0, color: "#00F5D4" }
    - { pos: 70, color: "#FFF200" }
    - { pos: 100, color: "#FF007F" }
entities:
  - entity: sensor.sbcp_examples_primary
    name: House load · Left
  - entity: sensor.sbcp_examples_primary
    name: House load · Above
    layout: { label: { position: above } }
  - entity: sensor.sbcp_examples_primary
    name: House load · Inside
    layout: { label: { position: inside } }
  - entity: sensor.sbcp_examples_primary
    layout: { label: { position: 'off' } }
  - entity: sensor.sbcp_examples_primary
    name: House load · Hero
    layout:
      label: { position: hero }
      hero: { size: small }
```

See [Layout Options and Responsive Behavior](configuration.md#layout-options-and-responsive-behavior) for fitting and sizing details.

## Fill styles

Needle paints the full rail and indicates the current value. This keeps every color region visible, even at a low reading, making the fill styles easier to compare.

The shared palette is cyan **#00F5D4**, yellow **#FFF200**, and magenta **#FF007F**. Gradient stops sit at **0%, 70%, and 100%**. Segment ranges are **0–40%, 40–80%, and 80–100%**.

![Fill styles comparison with animated Needle](images/examples/fill-styles.gif)

```yaml
type: custom:sensor-bar-card-plus
title: Fill Styles
layout: { label: { position: above } }
scale:
  min: { fixed: 0 }
  max: { fixed: 10000 }
formatting: { decimal: 0 }
bar:
  color: "#00F5D4"
  needle: { show: true, color: "#F8FAFC" }
  gradient_stops:
    - { pos: 0, color: "#00F5D4" }
    - { pos: 70, color: "#FFF200" }
    - { pos: 100, color: "#FF007F" }
  segments:
    - { from: 0%, to: 40%, color: "#00F5D4" }
    - { from: 40%, to: 80%, color: "#FFF200" }
    - { from: 80%, to: 100%, color: "#FF007F" }
entities:
  - entity: sensor.sbcp_examples_primary
    name: Solid
    bar: { fill_style: solid }
  - entity: sensor.sbcp_examples_primary
    name: Gradient
    bar: { fill_style: gradient }
  - entity: sensor.sbcp_examples_primary
    name: Bands
    bar: { fill_style: bands }
  - entity: sensor.sbcp_examples_primary
    name: Soft Bands
    bar: { fill_style: soft_bands }
  - entity: sensor.sbcp_examples_primary
    name: Band Gradient
    bar: { fill_style: band_gradient }
  - entity: sensor.sbcp_examples_primary
    name: Band Gradient + Solid Fill
    bar: { fill_style: band_gradient, solid_fill: true }
```

- **Solid** stays cyan regardless of the reading.
- **Gradient** blends between its percentage stops.
- **Bands** keeps hard boundaries between adjacent Segment colors and interpolates across gaps; the first and last colors extend to the rail edges.
- **Soft Bands** blends briefly around a Segment boundary where neighboring ranges have room; the transition width does not follow the authored gap.
- **Band Gradient** turns the Segment color sequence into a continuous gradient.
- **Band Gradient + Solid Fill** samples that gradient at the current value and paints the entire Needle rail with the sampled color. The color changes as the value moves; `solid_fill` is a modifier, not a sixth `fill_style` value.

At 7200 W the Needle sits at 72%. Add `fill_extent: value` to the Needle object to reveal Paint from the selected Bar edge to the Needle. Remove `bar.needle` to use that fill alone. See [Fill Styles Reference](configuration.md#fill-styles-reference) for exact color placement and modifiers.

## Scale and Segment coordinates

The cards above use a fixed **0–10000 W** Scale and percentage Segment boundaries. A plain Segment boundary is a **Scale value**: `2000` means 2000 W here. A `%` boundary is a **semantic position from Scale minimum to maximum**: `75%` means 7500 W on this Scale, and its physical position follows Scale Direction.

This comparison uses value thresholds at 2000/6000 W, then replaces the second threshold with 75%:

![Value-based Segment thresholds at 2000 and 6000 W compared with a mixed 2000 W and 75% threshold](images/examples/segment-coordinates.png)

```yaml
type: custom:sensor-bar-card-plus
title: Value and Mixed Segment Coordinates
layout: { label: { position: above } }
scale:
  min: { fixed: 0 }
  max: { fixed: 10000 }
formatting: { decimal: 0 }
bar:
  fill_style: bands
  segments:
    - { from: 0%, to: 2000, color: "#00F5D4" }
    - { from: 2000, to: 6000, color: "#FFF200" }
    - { from: 6000, to: 100%, color: "#FF007F" }
entities:
  - entity: sensor.sbcp_examples_primary
    name: Values · 2000 / 6000 W
  - entity: sensor.sbcp_examples_primary
    name: Mixed · 2000 W / 75%
    bar:
      segments:
        - { from: 0%, to: 2000, color: "#00F5D4" }
        - { from: 2000, to: 75%, color: "#FFF200" }
        - { from: 75%, to: 100%, color: "#FF007F" }
```

Changing the maximum to 8000 moves the 2000/6000 W thresholds to 25%/75% of the Scale. The mixed row's 75% threshold stays at that semantic fraction and now means 6000 W. **Gradient stops differ:** bare `pos: 70` always means semantic 70%, never 70 W. Reversing Scale Direction projects these Paint coordinates to their opposite physical positions; keep the definitions in the same semantic order.

For live Scale controls, replace the card's `scale` block with the dashboard's paired sources and complete fixed fallback:

```yaml
scale:
  min:
    entity: input_number.sbcp_examples_scale_min
    fixed: 0
  max:
    entity: input_number.sbcp_examples_scale_max
    fixed: 10000
```

The bounds follow the helpers live. If either source is unavailable, this complete fallback supplies 0–10000 W. See [Scale and live sources](configuration.md#scale-and-dynamic-value-sources) and [Segment boundaries](configuration.md#segment-boundaries) for source and range rules.

## Scale and Bar Direction

Scale Direction controls where the values appear; Bar Direction independently chooses whether reveal fill runs from the left or right. For example, this row uses a reversed 0–100 Scale and fills from the physical right edge:

```yaml
type: custom:sensor-bar-card-plus
scale:
  min: { fixed: 0 }
  max: { fixed: 100 }
  direction: reverse
bar:
  direction: reverse
entities:
  - entity: sensor.battery_level
```

![All variations of scale.direction and bar.direction with the same values](images/examples/direction-combinations.png)

For a visual comparison of all four Scale/Bar combinations, plus reversed Scale markers, Needle and bipolar Baseline, open the **Direction Showcase v1.9** view in the [Screenshot dashboard](../examples/dashboards/sensor-bar-card-plus-screenshots.yaml).

## Use an entity attribute as a value

Use `entities[].attribute` to read a scalar attribute directly as a row's value. The attribute's unit is not inferred from the entity domain, so set it explicitly when needed:

```yaml
type: custom:sensor-bar-card-plus
scale:
  min: { fixed: 0 }
  max: { fixed: 40 }
formatting:
  unit: "°C"
  decimal: 1
entities:
  - entity: climate.living_room
    attribute: temperature
    name: Living room
```

Other dynamic sources use the documented `{ id, attribute }` form. For example, a Scale bound can read the same kind of scalar attribute while retaining a fixed fallback:

```yaml
scale:
  min: { fixed: 0 }
  max:
    entity: { id: climate.living_room, attribute: temperature }
    fixed: 40
```

See [Scale and live sources](configuration.md#scale-and-dynamic-value-sources) for source and fallback behavior.

## Compact Needle

This Gradient gauge uses an explicit **24 px rail**. The header makes the complete row taller than 24 px. Needle keeps the full colored rail painted and marks the reading instead of revealing a growing fill.

![Gradient and Bands Needle gauges with 24 px rails](images/examples/compact-needle.png)

```yaml
type: custom:sensor-bar-card-plus
title: Compact Power Gauge
layout:
  height: 24
  label: { position: above }
scale:
  min: { fixed: 0 }
  max: { fixed: 10000 }
formatting: { decimal: 0 }
bar:
  fill_style: gradient
  needle: { show: true, color: "#F8FAFC" }
  gradient_stops:
    - { pos: 0, color: "#00F5D4" }
    - { pos: 70, color: "#FFF200" }
    - { pos: 100, color: "#FF007F" }
entities:
  - entity: sensor.sbcp_examples_primary
    name: Power
```

Needle works with every fill style and `solid_fill`. An active, resolved Baseline suppresses it. See [Needle](configuration.md#needle).

## Baseline origins and side colors

By default, reveal fill starts at the physical edge selected by Bar Direction. With Baseline, fill spans **Baseline to the current value**, extending in either direction. Scale Direction projects Baseline and the value onto the rail; a persistent line marks Baseline even when the reading equals it.

Compare a fixed 0 W origin, the visible midpoint, and a live origin with blue below/green above. On this Scale, 50% is 5000 W; if the minimum becomes −2000 W, the midpoint becomes 4000 W while the fixed origin remains 0 W.

![Fixed, percentage and live Baseline origins, including blue and green side colors](images/examples/baseline.png)

```yaml
type: custom:sensor-bar-card-plus
title: Baseline Origins and Side Colors
layout: { label: { position: above } }
scale:
  min: { fixed: 0 }
  max: { fixed: 10000 }
formatting: { decimal: 0 }
bar:
  fill_style: gradient
  gradient_stops:
    - { pos: 0, color: "#00F5D4" }
    - { pos: 70, color: "#FFF200" }
    - { pos: 100, color: "#FF007F" }
entities:
  - entity: sensor.sbcp_examples_primary
    name: Value · 0 W
    baseline: { at: { fixed: 0 } }
  - entity: sensor.sbcp_examples_primary
    name: Position · 50%
    baseline: { at: 50% }
  - entity: sensor.sbcp_examples_primary
    name: Live Baseline · side colors
    baseline:
      at: { entity: input_number.sbcp_examples_baseline, fixed: 2000 }
      below:
        paint: { fill_style: solid, color: "#60A5FA" }
      above:
        paint: { fill_style: solid, color: "#34D399" }
```

Move the reading below, equal to, and above the live Baseline to see the direction change. These cards use reveal fill; adding Needle would not show it while Baseline resolves. See [Baseline](configuration.md#baseline) for further combinations.

## Universal Paint and presets

*Three named Paint presets applied to the same Grid sensor. The editor displays each preset's resolved Paint while the live preview shows its appearance.*

![Paint Preset 1](images/examples/paint-boombox.png)
![Paint Preset 2](images/examples/paint-milkacow.png)
![Paint Preset 3](images/examples/paint-mutedmint.png)

Universal Paint gives the Bar and its Baseline/Target overlays the same fill controls. Standalone Cards can each define `preset_library.paint`; all contributed libraries are merged by exact name across the current dashboard, including other views. The following valid dashboard fragment intentionally defines `Thermal` twice to demonstrate a conflict. This is a conflict example, not a recommended production configuration:

```yaml
views:
  - title: Paint libraries
    path: paint-libraries
    cards:
      # Intentional duplicate for demonstration: Thermal is defined by both Cards.
      - type: custom:sensor-bar-card-plus
        title: Card A · shared library
        entity: sensor.sbcp_examples_primary
        preset_library:
          paint:
            Thermal: { fill_style: solid, color: '#ef4444' }
            Energy:
              fill_style: gradient
              gradient_stops:
                - { pos: 0, color: '#22c55e' }
                - { pos: 70, color: '#facc15' }
                - { pos: 100, color: '#ef4444' }
              opacity: 90
      - type: custom:sensor-bar-card-plus
        title: Card B · shared library
        entity: sensor.sbcp_examples_primary
        preset_library:
          paint:
            Thermal: { fill_style: solid, color: '#f97316' }
            Sunset: { fill_style: solid, color: '#a855f7' }
      - type: custom:sensor-bar-card-plus
        title: Consumer · unique preset
        entity: sensor.sbcp_examples_primary
        scale:
          min: { fixed: 0 }
          max: { fixed: 10000 }
        bar:
          paint: { preset: Energy }
        baseline:
          at: { fixed: 0 }
          above:
            paint: { preset: Energy }
```

Here `Thermal` is conflicted and unavailable. Each defining Card shows its own duplicate-definition warning; identical definitions under the same name would conflict as well. `Energy` and `Sunset` are unique names and remain available; a Card or Feature can reference them with `preset`. A consumer that references `Thermal` instead receives a separate conflict-resolution warning and uses its established fallback Paint. The duplicate is intentional for this example; in a production dashboard, give presets that should be available unique names. Multiple empty libraries are valid and do not conflict.

The Visual Editor's **Share Paint Presets** control adds or removes a standalone Card's library. Save dashboard changes before expecting other Cards or Features to resolve them. Libraries are shared across views within one dashboard and isolated from other dashboards. With no Card libraries, the legacy `sbcp_fragments.paint_presets` fallback is used; one or more Card libraries take precedence, even when empty. No card identifiers, locations or manual linking are needed.

A selected preset supplies all six Paint properties, using standard defaults for properties it omits; it does not inherit omitted properties from the Card's previous Paint. Add a local property alongside `preset` to override only that property. For example, `paint: { preset: Energy, opacity: 60 }` keeps the Energy style and palettes while setting opacity to 60%. The **Reapply preset** action clears local overrides and returns to the preset definition; it appears beside the selector when an explicitly selected preset has local changes and requires confirmation. The same preset can be reused at multiple destinations, as above. Here, if either Card renames or deletes its `Thermal` definition, existing references are unchanged and resolve against the other Card's saved definition; if no Card defines a referenced name after saved changes, it becomes missing. See [Paint presets and shared libraries](configuration.md#paint-presets-and-shared-libraries).

### Directional Baseline Paint and opacity

This example uses separate Above and Below Paint and makes the Below layer translucent. Opacity affects only that Baseline layer; labels and markers remain fully opaque.

```yaml
type: custom:sensor-bar-card-plus
entity: sensor.grid_power
scale:
  min: { fixed: -3000 }
  max: { fixed: 3000 }
baseline:
  at: { fixed: 0 }
  above:
    paint:
      fill_style: solid
      color: '#22c55e'
  below:
    paint:
      fill_style: solid
      color: '#3b82f6'
      opacity: 55
```

### Above and Below Target Paint

The following comparison demonstrates directional Target Paint
in Fill and Needle modes.

![Directional Target Paint: Above and Below Target in Fill and Needle modes](images/examples/target-directional-paint.png)

The left column demonstrates Above Target Paint, while the
right column demonstrates Below Target Paint.

- **Fill mode (top):** Target Paint affects only the revealed
  portion of the bar beyond the violated threshold.
- **Needle mode (bottom):** The full Paint rail remains visible,
  with directional Target Paint applied between the threshold
  and the current reading.

In both modes, directional Paint activates only when the
reading strictly violates its threshold.

A shared Target threshold can be used for both directions, or each direction can define its own threshold and marker. This example uses independent limits. Paint activates only on strict violation; at equality neither layer is active. In Fill mode, only the occupied/revealed region intersecting the violating side is painted. In Needle mode, only the interval from threshold to current reading is painted.

```yaml
type: custom:sensor-bar-card-plus
entity: sensor.grid_power
scale:
  min: { fixed: -3000 }
  max: { fixed: 3000 }
bar:
  needle: false
target:
  when_above:
    at: { fixed: 2500 }
    marker: { color: '#f97316' }
    paint: { fill_style: solid, color: '#ef4444', opacity: 85 }
  when_below:
    at: { fixed: -2000 }
    marker: { color: '#3b82f6' }
    paint: { fill_style: solid, color: '#3b82f6' }
```

When both thresholds are configured, the lower value must not exceed the upper value. If ordering is invalid, SBCP keeps normally visible markers and suppresses both Target Paint layers, with the issue shown in Messages. Legacy `target.when_exceeded.fill_color` retains its Fill-mode behavior for existing cards; it does not use the canonical Fill activation gate. See [Target behavior](configuration.md#directional-paint-behavior).

## Target, Peak and Floor

Add these settings to a power card with the 0–10000 W Scale, or to one of its entity rows. The live Target has a fixed 6500 W fallback. Its default Diamond sits below the rail; Peak is an above-lane triangle and Floor is a below-lane triangle.

![Target, Peak and Floor with blue exceeded paint, plus Pin, Chevron and label-only references](images/examples/references.png)

```yaml
target:
  at: { entity: input_number.sbcp_examples_target, fixed: 6500 }
  color: "#FDE68A"
  label:
    show: true
    text: Limit
    show_value: false
    show_unit: false
  when_exceeded:
    fill_color: "#00B2FF"
peak:
  enabled: true
  color: "#F8FAFC"
floor:
  enabled: true
  color: "#60A5FA"
```

The revealed portion above Target becomes vivid blue **#00B2FF**, distinct from the magenta palette color. Moving the reading to 3000 W, then 9000 W, then 7200 W adds samples to the configured Recorder windows. Peak and Floor show the highest and lowest values in those windows, which may include earlier samples and are not reset when the card is recreated. Detected partial or stale history is reported in the shared **Messages** area.

Use just `target`, `peak`, or `floor` when only one reference is needed. See [Target](configuration.md#target-marker), [Peak](configuration.md#peak-marker), [Floor](configuration.md#floor-marker), and [history windows](configuration.md#peak-and-floor-history-windows).

## Tracking Needle

Use the same Bar settings on an Entity or a Tile Feature. The gold Needle follows the grey fill without any Ranges.

```yaml
type: custom:sensor-bar-card-plus
entity: sensor.living_room_temperature
scale: {min: 14, max: 30}
bar:
  needle: {show: true, fill_extent: value, color: '#ffce36'}
  paint: {fill_style: solid, color: '#65717e'}
```

## Square or rounded corners

With card-mod installed, set one CSS length on the standalone Card. Zero squares both the track and the exposed fill corners.

```yaml
type: custom:sensor-bar-card-plus
entity: sensor.battery_charge
card_mod:
  style: |
    ha-card {
      --sbcp-bar-radius: 0px;
    }
```

For a native Tile, put `card_mod` on the parent Tile alongside `features`. This example gives the Feature 3px corners.

```yaml
type: tile
entity: sensor.battery_charge
features:
  - type: custom:sensor-bar-card-plus-feature
card_mod:
  style: |
    ha-card {
      --sbcp-bar-radius: 3px;
    }
```

Remove the CSS property to restore the usual Card or Tile appearance. Malformed CSS can disable clipping. See the [supported values and defaults](configuration.md#corner-radius).

## Live energy unit

Read the unit text from a meter while displaying today's energy reading. If the meter stops supplying usable text, the label returns to kWh. This assumes the values already use the displayed unit. For a live source without a fixed fallback, omit `fixed` to return to the primary sensor's unit instead.

```yaml
type: custom:sensor-bar-card-plus
entity: sensor.energy_today
scale: {min: 0, max: 40}
formatting:
  unit:
    entity: {id: sensor.meter, attribute: energy_unit}
    fixed: kWh
```

The [daily energy window recipe](../examples/recipes/energy/daily-window.yaml) combines the same label with two live limits.

## Comfort band

The living room follows a helper and the thermostat's upper setpoint. If the helper fails, 25% of the 14–30 Scale gives a lower limit of 18. If the thermostat fails, the upper limit falls back to 24. The bedroom replaces the shared band with a fixed outline. Change the IDs to match your installation.

```yaml
type: custom:sensor-bar-card-plus
scale: {min: 14, max: 30}
ranges:
  - name: Heating limits
    start: {entity: input_number.heating_low, percent: 25}
    end: {entity: {id: climate.living_room, attribute: target_temp_high}, fixed: 24}
    paint: {color: '#14b8a6', opacity: 40}
entities:
  - sensor.living_room_temperature
  - entity: sensor.bedroom_temperature
    ranges:
      - name: Night comfort
        start: 16
        end: 20
        paint: {color: '#b28cff', opacity: 0}
```

To build this example visually, set the Card Scale to 14–30 and add the two temperature Entities. Open **Ranges** on the Card and choose **Add Range**. The outline starts at 0% Range opacity. Name it **Heating limits**. Select the lower helper as **Start entity** and the thermostat as **End entity**, then choose `target_temp_high` for **End attribute**. Keep **Start value or %** at 25% and change **End value or %** from 75% to 24. In the Range’s **Paint**, enter `#14b8a6` and 40% opacity.

Open the bedroom’s **Overrides → Ranges → Override**. Edit the copied Range, rename it **Night comfort**, clear both Entity pickers with **×**, enter 16 and 20, and change its Paint to `#b28cff` at 0% opacity. The living room still follows the Card.

The Legend shows the live heating limits and a hollow Night comfort swatch. Compare the same limits on a filled bar and a Needle in the [Home Energy & Storage dashboard](../examples/dashboards/sensor-bar-card-plus-v1.12-showcase.md#evaluate-card-ranges).

## Live loads with sliders

The [live loads recipe](../examples/recipes/energy/live-loads.yaml) compares four sensors in watts. Follow the [household setup](a-day-at-home.md#set-up-the-demo) to load the [simulated sensors](../examples/packages/sensor_bar_card_plus_v112_showcase_package.yaml), then paste the recipe into a manual Card. Add this standard Entities card beside it to change the readings.

```yaml
type: entities
title: Simulated loads
entities:
  - input_number.sbcp_v112_heat_pump
  - input_number.sbcp_v112_oven
  - input_number.sbcp_v112_water_heater
  - input_number.sbcp_v112_always_on
```

| Heat pump leads | Oven leads |
|---|---|
| ![Heat pump draws 1,600 W, above the oven at 1,350 W. The subtotal is 3,750 W.](../images/at-home/power-before.png) | ![Oven now draws 2,200 W. The subtotal is 4,600 W and Always on stays last.](../images/at-home/power-after.png) |

To reproduce the pictures, raise Oven alone to 2,200 W, then return it to 1,350 W. [Watch the change](a-day-at-home.md#ranking) or try a tie and a fixed position below.

1. Set Heat pump to 1,600 W, Oven to 1,350 W, Water heater to 800 W and Always on to 250 W. The first three bars appear in that order. The Appliance subtotal Stack reads 3,750 W in row four.
2. Raise Oven to 1,600 W. Oven wins the tie because it precedes Heat pump in the manual list.
3. Raise Water heater to 2,400 W. It moves to the top. Set Always on to 600 W and Heat pump to zero. Always on stays in the last Entity slot because it has `position: last`. The subtotal stays in row four and excludes Always on.

Restore the four starting readings before trying a different recipe. Choose **Sorting → Sort Entities by → Manual** to see the manual order again. Choose **Value** to reactivate the saved reservation. See [Automatic Entity and Stack sorting](configuration.md#automatic-entity-and-stack-sorting) for name and magnitude sorting.

## Rank Stacks by utilization

Paste the [Stack utilization recipe](../examples/recipes/energy/stack-utilization.yaml) into a manual Card after loading the [showcase package](../examples/packages/sensor_bar_card_plus_v112_showcase_package.yaml). All three Stacks use watts. The most heavily loaded direction determines the order, even when a row displays a different quantity. For this single Card, add the controls below. If you are using the full dashboard, follow [Ranking](a-day-at-home.md#ranking) for a sequence that also keeps the adjacent Appliances Stack within its Scale.

```yaml
type: entities
title: Simulated loads
entities:
  - input_number.sbcp_v112_heat_pump
  - input_number.sbcp_v112_oven
  - input_number.sbcp_v112_grid_l3
```

1. At the package defaults, Grid exchange leads at 72.5% because Phase L3 uses 1,450 of the 2,000 W negative capacity. Phases L1 and L2 together use 2,000 of the 4,000 W positive capacity. The signed reading is 550 W. Heating follows at 60% and Kitchen at 50%.
2. Raise Heat pump to 2,800 W. Heating moves first at 90%. Raise Oven to 2,500 W. Kitchen moves above Grid exchange at about 86%.
3. Set Heat pump to zero. Kitchen leads and Heating falls to 20%. Raise Phase L3 to +1,500 W. Grid exchange takes the lead at 87.5%. Its Peak follows the separately recorded net grid meter.

Return Oven to 1,350 W, Heat pump to 1,600 W and Phase L3 to −1,450 W. Choose **Sorting → Sort Stacks by → Manual** or remove `sort.stacks` to restore Kitchen, Heating, Grid exchange. See [automatic sorting](configuration.md#automatic-entity-and-stack-sorting) for exact keys and slot reservations.

## Sort Components on each side of zero

Load the [showcase package](../examples/packages/sensor_bar_card_plus_v112_showcase_package.yaml), paste the [Component order recipe](../examples/recipes/energy/component-order.yaml) into a manual Card and add this Entities card beside it.

```yaml
type: entities
title: Phase controls
entities:
  - input_number.sbcp_v112_grid_l1
  - input_number.sbcp_v112_grid_l2
  - input_number.sbcp_v112_grid_l3
```

1. At the defaults, L1 (+1,100 W) sits closer to zero than L2 (+900 W) in both bars. L3 exports 1,450 W. Both totals read +550 W.
2. Raise L2 to +1,500 W. Its green segment moves next to zero in both bars.
3. Move L2 to −750 W. Follow the negative side from zero to the left. Signed power puts L2 first because −750 is greater than −1,450. Absolute power puts L3 first because 1,450 is larger than 750. Both totals read −1,100 W.
4. Set L2 to zero. Its interval disappears and its Legend entry remains. The grey Available intervals show spare export and import capacity at the outer ends. Peak on the first bar follows the recorded net grid meter.

Return L2 to +900 W before comparing history. See [Component sorting](configuration.md#component-sorting) for reservations and direction choices.

## Recorded grid extrema on an Actual Stack

The [grid exchange recipe](../examples/recipes/energy/grid-reference-extrema.yaml) uses the [showcase package](../examples/packages/sensor_bar_card_plus_v112_showcase_package.yaml). The three phases show the live composition. Both triangles follow the separately recorded net power over the last 15 minutes.

```yaml
peak:
  enabled: true
  entity: sensor.sbcp_v112_grid_net
  window: 15m
  label: {show: true}
floor:
  enabled: true
  entity: sensor.sbcp_v112_grid_net
  window: 15m
  label: {show: true}
```

Place these fields inside the Stack. With the initial phases at 1,100 W, 900 W and −1,450 W, net power is 550 W. Move L1 to −1,500 W, then L3 to 1,500 W. Net power drops to −2,050 W and rises to 900 W. If the window contains only these readings, Floor stays at −2,050 W and Peak reaches 900 W. Reload after Recorder has saved the readings to check the same history.

See [the two recorded markers](a-day-at-home.md#recorded-net-power). Restore L3 first, then L1.

To use a recorded Attribute, put `attribute: load_a` alongside `entity: sensor.sbcp_v112_animation_load` on one marker. The other marker keeps its original source. See [history windows and unit compatibility](configuration.md#peak-and-floor-history-windows).

## Stack actions for solar arrays

The [solar panel recipe](../examples/recipes/energy/stack-actions.yaml) uses the East and West sensors from the [Home Assistant Playground package](../examples/packages/sensor_bar_card_plus_playground_package.yaml). Tap either painted segment for its reading. Hold either segment or the Stack name to open the forecast. Double-tap West to inspect the separate production meter. Holding Available does nothing.

To try inheritance in the Visual Editor, expand **Available → Actions** and change **Hold action** from **None** to **Default**. Holding Available now opens the same forecast. Tap still does nothing there. You can also tab between East and West and press Enter to inspect either sensor with the Legend off. [How actions resolve](configuration.md#stack-and-component-actions)

## Marker-only Legend

Turn on the Legend for a battery gauge without adding a Stack or Range. The charge goal and reserve are fixed on the 0–100 Scale. Peak and Floor use today's Recorder history.

```yaml
type: custom:sensor-bar-card-plus
entities:
  - entity: sensor.battery_charge
    name: Battery charge
    legend: true
    target: {at: 80, label: {text: Charge goal}}
    markers:
      - at: 20
        shape: pin
        lane: above
        label: {text: Reserve}
    peak: {enabled: true, window: today}
    floor: {enabled: true, window: today}
```

Choose **Details** to see the history windows. Select **Reserve** to highlight the pin. Press **Visible** to hide it, fold the Legend and reload. Reopen the Legend in Details. Reserve stays hidden and the selection clears. Press **Hidden** to show the pin again. To start in Details, set `legend: {mode: expanded}` at Card level. You can then omit the Entity's `legend: true`. [Playground recipe](../examples/recipes/markers/battery-charge-guides.yaml) · [All Legend settings](configuration.md#stack-legend-and-in-segment-labels)

## Generic references

Add this `markers` block to a power card or entity row. It separates a live inward Pin above the rail, a 75% outward Chevron below, and a label-only endpoint:

```yaml
markers:
  - at: { entity: input_number.sbcp_examples_reference, fixed: 3500 }
    lane: above
    shape: pin
    direction: inward
    color: "#60A5FA"
    label: { show: true, text: Reference, show_value: false, show_unit: false }
  - at: 75%
    lane: below
    shape: chevron
    direction: outward
    color: "#FDE68A"
    label: { show: true, text: '75%', show_value: false, show_unit: false }
  - at: 100%
    lane: above
    show_marker: false
    color: "#34D399"
    label:
      show: true
      text: Now
      entity: sensor.sbcp_examples_primary
      show_unit: false
      precision: 0
```

The Pin follows the reference helper. The Chevron stays at three-quarters of the Scale. **Now** stays anchored at the right endpoint while its label reads the primary sensor independently; `label.entity` changes label content, not position. Replace both the card's primary entity and that label entity when adapting this example.

Labels can overlap when references are close or the card is narrow. Each lane has four slots shared with built-in markers; a label-only reference still consumes one. See [Generic Reference Markers](configuration.md#generic-reference-markers) for capacity and label options.

For an attribute-backed value source, put the entity ID and one scalar attribute under `entity`. `fixed` can provide a fallback while that dynamic attribute is missing or non-numeric:

```yaml
scale:
  min: { fixed: 0 }
  max: { fixed: 40 }
target:
  at:
    entity: { id: climate.living_room, attribute: temperature }
    fixed: 20
markers:
  - at: { entity: { id: climate.living_room, attribute: temperature } }
    label:
      show: true
      entity: { id: sensor.weather_summary, attribute: condition }
```

The state shorthand `entity: sensor.temperature` remains supported. Do not put `attribute` beside `entity` in a source object.

## Complete practical cards

### Room Temperatures: Seven-Day Rolling Peak/Floor and Humidity

This six-room dashboard uses card-level Peak/Floor settings, so every temperature row inherits the same rolling seven-day Recorder window and shared 15–25 °C Scale. Four rows add humidity as an independent label-only Reference Marker at the top of the Scale. The sensor entity IDs are examples; replace them with entities from your Home Assistant instance.

![Room Temps, 7-day Peak/Floor and Humidity](images/examples/extrema-room-temp.png)

```yaml
type: custom:sensor-bar-card-plus
title: Room Temp + 7 Day Rolling Min/Max + Humidity
entities:
  - entity: sensor.keuken_temperature
    name: Kitchen
  - entity: sensor.bureau_temperature
    name: Office
    markers:
      - at: 100%
        label:
          entity: sensor.bureau_humidity
          show: true
          text: Hum.
        show_marker: false
        color: '#d4fb79'
  - entity: sensor.berging_temperature
    name: Storage
    markers:
      - at: 100%
        label:
          entity: sensor.berging_humidity
          show: true
          text: Hum.
        show_marker: false
        color: '#d4fb79'
  - entity: sensor.nachthal_boven_temperature
    name: Hallway
    markers:
      - at: 100%
        label:
          entity: sensor.nachthal_boven_humidity
          show: true
          text: Hum.
        show_marker: false
        color: '#d4fb79'
  - entity: sensor.zolder_onder_cv_temperature
    name: Attic
  - entity: sensor.garage_onder_pomp_temperature
    name: Garage

scale:
  min: { fixed: 15 }
  max: { fixed: 25 }

layout:
  height: 28
  label:
    position: inside

peak:
  enabled: true
  window: 7d
  label: { show: true, text: Max }
  color: '#8b7cff'

floor:
  enabled: true
  window: 7d
  label: { show: true, text: Min }
  color: '#55c7f3'

bar:
  fill_style: band_gradient
  needle:
    show: true
    color: '#ff2f92'
  segments:
    - { from: 5, to: 10, color: '#3949AB' }
    - { from: 10, to: 15, color: '#1E88E5' }
    - { from: 15, to: 18, color: '#29B6F6' }
    - { from: 18, to: 20, color: '#26C6DA' }
    - { from: 20, to: 22, color: '#26A69A' }
    - { from: 22, to: 24, color: '#66BB6A' }
    - { from: 24, to: 26, color: '#D4E157' }
    - { from: 26, to: 28, color: '#FFCA28' }
    - { from: 28, to: 30, color: '#FFA726' }
    - { from: 30, to: 33, color: '#FB8C00' }
    - { from: 33, to: 36, color: '#E53935' }
    - { from: 36, to: 40, color: '#8E24AA' }
```

The historical extrema come directly from Home Assistant Recorder; no helper package is required. Recorder retention and compatible statistics must cover the requested window. See [Recorder, statistics, and coverage](configuration.md#recorder-statistics-and-coverage) for requirements and limitations. The fixed Scale keeps all six rooms comparable; optional dynamic minimum or maximum sources can be configured separately if the desired range varies.

The example uses `at: 100%` for label-only humidity markers. The label reads the humidity entity while the marker glyph stays hidden. For reusable Home Assistant extrema entities, automation inputs or a historical max-minus-min delta, see the [optional advanced helper-sensor guide](../examples/sbcp_historical_extrema_HOWTO.md). Its [example Entity rows](../examples/recipes/markers/sbcp_historical_extrema_rows.yaml) show how to use those sensors as Min and Max markers.

**Temperature color scale**

The `band_gradient` uses a temperature palette inspired by weather-map colors, progressing from cool blues through greens and yellows to warm oranges, reds and purples. It is not an exact reproduction of an official Met Office palette.

The temperature segments deliberately cover a wider range (5–40 °C) than the visible scale (15–25 °C). They extend beyond the visible scale intentionally, so the same colors support dynamic scale bounds without redefining the temperature bands. Each temperature retains its corresponding color as the displayed minimum and maximum change.

### Daikin: One Entity, Seven Values

![One Daikin climate entity supplying seven displayed values](images/examples/seven-attributes.png)

Four rows read the attributes `min_temp`, `max_temp`, `temperature`, and `current_temperature` from the same `climate.daikin_living_room_temperature` entity. The final row adds three independent label-only Reference Markers: the entity state (operating mode) at 50%, `fan_mode` at 0%, and `swing_horizontal_mode` at 100%. Each uses `show_marker: false`, which hides the shape while leaving its label visible.

The Scale is fixed at 4–36 °C. The temperature-based `band_gradient` segments cover 5–40 °C and keep their temperature colors if the Scale bounds later become dynamic. This example needs only the climate entity and its supported attributes; it does not require template sensors or additional helper entities.

```yaml
type: custom:sensor-bar-card-plus
title: DAIKIN · ONE ENTITY, SEVEN ATTRIBUTES
entities:
  - entity: climate.daikin_living_room_temperature
    name: Min Temp
    icon: false
    markers: []
    attribute: min_temp
  - entity: climate.daikin_living_room_temperature
    name: Max Temp
    icon: false
    markers: []
    attribute: max_temp
  - entity: climate.daikin_living_room_temperature
    name: Set Temp
    icon: false
    markers: []
    attribute: temperature
  - entity: climate.daikin_living_room_temperature
    name: Current Temp
    icon: false
    markers:
      - at: 50%
        label:
          show: true
          entity: climate.daikin_living_room_temperature
          text: 'Mode:'
        show_marker: false
        color: '#c2c2c2'
      - at: 0%
        show_marker: false
        label:
          show: true
          entity:
            id: climate.daikin_living_room_temperature
            attribute: fan_mode
          text: 'Fan:'
      - at: 100%
        label:
          show: true
          entity:
            id: climate.daikin_living_room_temperature
            attribute: swing_horizontal_mode
          text: 'Move:'
        show_marker: false
    attribute: current_temperature
scale:
  min:
    fixed: 4
  max:
    fixed: 36
layout:
  height: 28
  label:
    position: inside
formatting:
  unit: °C
bar:
  fill_style: band_gradient
  needle:
    show: true
    color: '#ff2f92'
  segments:
    - from: 5
      to: 10
      color: '#3949AB'
    - from: 10
      to: 15
      color: '#1E88E5'
    - from: 15
      to: 18
      color: '#29B6F6'
    - from: 18
      to: 20
      color: '#26C6DA'
    - from: 20
      to: 22
      color: '#26A69A'
    - from: 22
      to: 24
      color: '#66BB6A'
    - from: 24
      to: 26
      color: '#D4E157'
    - from: 26
      to: 28
      color: '#FFCA28'
    - from: 28
      to: 30
      color: '#FFA726'
    - from: 30
      to: 33
      color: '#FB8C00'
    - from: 33
      to: 36
      color: '#E53935'
    - from: 36
      to: 40
      color: '#8E24AA'
```

### Battery percentage at a glance

Use Hero for a prominent battery reading, with a simple cyan reveal fill. Choose a sensor already reporting a percentage.

![Hero battery percentage reading with a cyan reveal fill](images/examples/home-battery.png)

```yaml
type: custom:sensor-bar-card-plus
title: Home Battery
layout:
  label: { position: hero }
  hero: { size: small }
scale:
  min: { fixed: 0 }
  max: { fixed: 100 }
formatting: { decimal: 0 }
bar: { fill_style: solid, color: "#00F5D4" }
entities:
  - entity: sensor.battery_percent
    name: Charge
```

### House power with a limit

This uses the same Gradient palette and blue exceeded paint as the comparisons. The fixed Target highlights only the revealed part above 6500 W; it does not recolor the whole bar.

![House power with a Target limit and blue fill above the limit](images/examples/house-power.png)

```yaml
type: custom:sensor-bar-card-plus
title: House Power
layout: { label: { position: above } }
scale:
  min: { fixed: 0 }
  max: { fixed: 10000 }
formatting: { decimal: 0 }
bar:
  fill_style: gradient
  gradient_stops:
    - { pos: 0, color: "#00F5D4" }
    - { pos: 70, color: "#FFF200" }
    - { pos: 100, color: "#FF007F" }
target:
  at: { fixed: 6500 }
  color: "#FDE68A"
  label: { show: true, text: Limit, show_value: false, show_unit: false }
  when_exceeded: { fill_color: "#00B2FF" }
entities:
  - entity: sensor.house_power
    name: House load
```

### Power relative to a live reference

Baseline shows how far the reading lies above or below a live reference, with the same blue/green side colors as the comparison. These side colors use supported compatibility shorthand; new authoring can put each color under its side's `paint`. A Pin labels that origin; an independent **Now** label shows the reading at the rail endpoint. Use a reference source in the same unit as the power sensor.

![Power relative to a live Baseline, with a Reference Pin and an independent Now label](images/examples/power-reference.png)

```yaml
type: custom:sensor-bar-card-plus
title: Power Against Reference
layout: { label: { position: above } }
scale:
  min: { fixed: 0 }
  max: { fixed: 10000 }
formatting: { decimal: 0 }
bar: { fill_style: solid, color: "#00F5D4" }
baseline:
  at: { entity: input_number.power_reference, fixed: 2000 }
  below: { color: "#60A5FA" }
  above: { color: "#34D399" }
markers:
  - at: { entity: input_number.power_reference, fixed: 2000 }
    lane: above
    shape: pin
    direction: inward
    color: "#60A5FA"
    label: { show: true, text: Reference, show_value: false, show_unit: false }
  - at: 100%
    lane: above
    show_marker: false
    color: "#34D399"
    label: { show: true, text: Now, entity: sensor.house_power, show_unit: false, precision: 0 }
entities:
  - entity: sensor.house_power
    name: House load
```

For more combinations, continue with the [Configuration Reference](configuration.md) or the [recipe catalogue](../examples/recipes/README.md).
