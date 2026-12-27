# Configuration Reference

This is the shared, exhaustive YAML reference for the standalone Sensor Bar Card Plus card and native Home Assistant Card Feature. For the practical guide and feature concepts, start with the [README](../README.md). This document describes the supported fields, defaults, scope, compatibility forms, and behavior details.

For focused, copyable configurations and visual comparisons, see the [Examples Guide](examples.md).

## Contents

- [Card Feature Configuration](#card-feature-configuration)
- [Scope, inheritance, and replacement](#scope-inheritance-and-replacement)
- [Configuration hierarchy](#configuration-tree)
- [Property overview](#configuration-overview)
- [Stacks and Components](#stacks-and-components)
- [Automatic Entity and Stack sorting](#automatic-entity-and-stack-sorting)
- [Component sorting](#component-sorting)
- [Universal Legend and Stack labels](#stack-legend-and-in-segment-labels)
- [Card Ranges](#card-ranges)
- [Universal Paint](#universal-paint)
- [Paint presets and shared libraries](#paint-presets-and-shared-libraries)
- [Card-level options](#top-level-card-options)
- [Entity-level options](#top-level-entity-options)
- [Layout](#layout-options-and-responsive-behavior)
- [Scale and live sources](#scale-and-dynamic-value-sources)
- [Scale and Bar Direction](#scale-and-bar-direction)
- [Complete example](#complete-example)
- [Fill styles](#fill-styles-reference)
- [Needle](#needle)
- [Baseline](#baseline)
- [Target](#target-marker)
- [Peak](#peak-marker)
- [Floor](#floor-marker)
- [Generic reference markers](#generic-reference-markers)
- [Formatting](#formatting)
- [Interaction and error behavior](#interaction-and-error-behavior)
- [Universal Messages](#universal-messages)
- [Peak and Floor history windows](#peak-and-floor-history-windows)
- [Invalid and unsupported configuration](#invalid-and-unsupported-configuration)
- [Compatibility and migration](#legacy-compatibility-and-migration)

## Card Feature Configuration

The standalone card uses `type: custom:sensor-bar-card-plus`. To put a compact Bar in a Home Assistant Tile, add `type: custom:sensor-bar-card-plus-feature` under the Tile's `features` list. Both use the same installed `sensor-bar-card-plus.js` Module resource and have a Visual Editor. Keep its matching `sensor-bar-card-plus-editor.js` and `sensor-bar-card-plus-seasonal.js` companions in the same directory; the Visual Editor loads when opened, and the third companion loads only when needed.

Omit the Feature's `entity` to inherit the parent Tile entity, or set a singular `entity` inside the Feature to override it. Inheritance is transient: the parent entity is not saved into Feature YAML. The Feature accepts a single Entity. Stacks, Ranges, the Legend and automatic sorting belong to the standalone Card. A Tile Feature reports unsupported `ranges` in **Messages**.

Use the existing `scale`, `bar`, `baseline`, `target`, `peak`, `floor`, `markers` and `formatting` syntax below. The Feature renders the Bar and compact marker labels. Card title, entity-row name/icon content, Layout modes, Hero and standalone primary-value placement do not become Feature content. Home Assistant controls feature size and Bottom/Inline placement.

The **Card Feature** column declares applicability: **Yes** means supported, **—** means standalone-only, and brief qualifications identify presentation differences. Public option tables use this convention for each option, including compatibility aliases. Root options apply directly to a Feature; `entities[]` overrides and the row-inheritance rules below belong to the standalone card. Most complete-card examples in this reference illustrate standalone use; see [Card Feature examples](examples.md#card-feature) for complete Tile YAML.

## Scope, inheritance, and replacement

Standalone card configuration supplies defaults for the supported per-row settings: `layout`, `scale`, `bar`, `baseline`, `target`, `peak`, `floor`, `markers`, `ranges`, and `formatting`. Entity rows can override these groups for their own row. `title` is a card-level control; `name` and `icon` are row-specific values. The `entities` list accepts entity ID strings or entity objects.

An omitted entity-level setting generally inherits the corresponding card-level setting, but inheritance is field-specific. Lists replace rather than merge: this applies to `markers`, `ranges`, `bar.segments`, and `bar.gradient_stops`. Generic markers are inherited from the card by default; an entity-level `markers` list replaces that list, and `markers: []` explicitly clears it. A supplied source object can replace the inherited source as a whole rather than merge its members. Where a dynamic source supports a fallback, include both values explicitly, for example `{ entity: sensor.example, fixed: 10 }`. Legacy flat aliases listed in the entity options table are also accepted at entity scope where listed.

Standalone Entities and Stacks inherit each gesture separately from the Card. [Component actions](#stack-and-component-actions) inherit from the Stack first. An explicit `action: none` disables that gesture.

## Configuration Tree

Settings are grouped by purpose. Applicable root settings also configure the Card Feature. In the standalone card, card-level settings supply row defaults; fields inside an `entities[]` entry override settings for that row.

```text
title
entity (standalone single-row shorthand / Card Feature parent override)
legend.mode (standalone Card)
sort.entities.by / direction (standalone Card)
sort.stacks.by / direction (standalone Card)
stacks[].name / icon / mode / order (standalone Card)
stacks[].scale / layout / formatting / segment_labels
stacks[].capacity.positive / negative
stacks[].display.quantity
stacks[].paint / components[].paint
stacks[].components[].name / value / available / side
stacks[].target / peak / floor / markers / ranges (Actual)
stacks[].position (within Stack slots)
stacks[].sort.by / direction (within each side)
stacks[].components[].position (within the current side)
stacks[].legend (optional boolean)
stacks[].tap_action / hold_action / double_tap_action
stacks[].components[].tap_action / hold_action / double_tap_action
layout
├── height
├── label
│   ├── position
│   └── width
└── hero
    ├── size
    └── value_size

scale
├── direction
├── min
│   ├── fixed
│   └── entity
└── max
    ├── fixed
    └── entity

bar
├── direction
├── paint
│   ├── preset
│   ├── fill_style
│   ├── color
│   ├── solid_fill
│   ├── segments[]
│   ├── gradient_stops[]
│   └── opacity
├── animated
├── needle
│   ├── show
│   └── color
├── segments[]
│   ├── from
│   ├── to
│   └── color
└── gradient_stops[]
    ├── pos
    └── color

bar compatibility aliases
├── fill_style
├── color
├── solid_fill
├── segments[]
├── gradient_stops[]
├── animated
├── color_mode
└── severity[]

tap_action
hold_action
double_tap_action

preset_library
└── paint
    └── <exact, case-sensitive name>
        └── Paint definition

entities[]
├── entity, attribute, name, icon
├── order, position
├── legend (optional boolean)
├── layout, scale, bar
├── baseline
│   ├── at
│   ├── above
│   │   ├── color (legacy)
│   │   └── paint
│   └── below
│       ├── color (legacy)
│       └── paint
├── target
│   ├── at
│   ├── when_above
│   │   ├── at
│   │   ├── marker
│   │   └── paint
│   └── when_below
│       ├── at
│       ├── marker
│       └── paint
├── peak, floor
├── markers[]
├── formatting
├── tap_action
├── hold_action
└── double_tap_action

target
├── enabled
├── at (shared number, percentage string, or source object)
│   ├── fixed
│   ├── entity
│   └── percent
├── color (shared marker)
├── shape (shared marker)
├── direction (shared marker)
├── label (shared marker)
├── when_above
│   ├── at (optional directional source)
│   ├── marker
│   └── paint
├── when_below
│   ├── at (optional directional source)
│   ├── marker
│   └── paint
└── when_exceeded (legacy upper-fill input)
    └── fill_color

baseline
├── enabled
├── at (number, percentage string, or source object)
│   ├── fixed
│   ├── entity
│   └── percent
├── above
│   ├── color (legacy)
│   └── paint
└── below
    ├── color (legacy)
    └── paint

peak
├── entity, attribute (Actual Stack only)
├── enabled
├── color
├── direction
├── window
├── window_entity
├── reset (compatibility alias for window)
└── label
    ├── show
    ├── text
    ├── show_value
    ├── show_unit
    ├── precision
    └── decimal (compatibility alias)

floor
├── entity, attribute (Actual Stack only)
├── enabled
├── color
├── direction
├── window
├── window_entity
├── reset (compatibility alias for window)
└── label
    ├── show
    ├── text
    ├── show_value
    ├── show_unit
    ├── precision
    └── decimal (compatibility alias)

ranges[] (standalone Entity bars and actual Stacks)
├── name
├── start
├── end
└── paint

markers[]
├── at (number, percentage string, or source object)
│   ├── fixed
│   └── entity
├── show_marker
├── lane
├── shape
├── direction
├── color
└── label
    ├── show
    ├── text
    ├── entity
    ├── show_value
    ├── show_unit
    ├── precision
    └── decimal (compatibility alias)

formatting
├── decimal
└── unit
```

The Configuration Tree shows the card-level groups and their per-row counterparts; entity rows can override the groups listed under `entities[]`. Canonical v1.11 paths appear alongside the retained compatibility paths called out below. Paint destinations are available in standalone Cards, entity overrides, and the Card Feature where applicable. Legacy flat aliases are listed in the overview and [compatibility section](#legacy-compatibility-and-migration).

## Configuration Overview

Use this overview to find a field by YAML path. Exact scope and behavior are described in the sections below; see [compact Card Feature labels](#compact-card-feature-marker-labels) for their presentation rules.

### Layout

| Path | Default | Values | Description | Card Feature |
|---|---:|---|---|---|
| `layout.height` | `38` | number | Requested rail height in pixels; values below `24` are clamped. When omitted, narrow layouts may use `28` or `24`. Complete rows can be taller. | — |
| `layout.label.position` | `left` | `left`, `above`, `inside`, `off`, `hero` | Label placement mode. | — |
| `layout.label.width` | `100` | number | Responsive width/cap for the label in `left` mode; available card width can make the rendered column narrower. | — |
| `layout.hero.size` | `medium` | `small`, `medium`, `large` | Built-in Hero typography preset. Applies only when `layout.label.position: hero`. | — |
| `layout.hero.value_size` | preset size | `12–112` | Optional preferred maximum Hero value size in pixels. Overrides `layout.hero.size` while retaining responsive fitting. Applies only to Hero. | — |

### Scale

| Path | Default | Values | Description | Card Feature |
|---|---:|---|---|---|
| `scale.min.fixed` | `0` for an unspecified bound | number | Fixed lower bound or explicitly configured fallback. With two dynamic bounds, configure both fixed fallbacks together. | Yes |
| `scale.min.entity` | absent | entity ID or `{ id, attribute }` | Live lower-bound source, using the entity state or one top-level scalar attribute. | Yes |
| `scale.max.fixed` | `100` for an unspecified bound | number | Fixed upper bound or explicitly configured fallback. With two dynamic bounds, configure both fixed fallbacks together. | Yes |
| `scale.max.entity` | absent | entity ID or `{ id, attribute }` | Live upper-bound source, using the entity state or one top-level scalar attribute. | Yes |
| `scale.direction` | `normal` | `normal`, `reverse` | Places Scale minimum at the left and maximum at the right (`normal`), or maximum at the left and minimum at the right (`reverse`). Bounds keep their numeric meanings; Scale Direction does not swap them. | Yes |

The Scale must have a minimum below its maximum. Two dynamic bounds are resolved as a pair, rather than mixing one live bound with a fallback. See [Scale and live sources](#scale-and-dynamic-value-sources) for fallback and temporary invalid-pair behavior. Values outside the effective Scale are drawn at the nearest rail endpoint; their displayed numeric value is unchanged.

### Bar and fill

| Path | Default | Values | Description | Card Feature |
|---|---:|---|---|---|
| `bar.direction` | `normal` | `normal`, `reverse` | Chooses whether reveal fill starts at the left or right physical edge. It does not move Scale values or Paint. An active Baseline supplies the fill origin. A full-extent Needle has no reveal origin. | Yes |
| `bar.paint.fill_style` | `bands` | `solid`, `gradient`, `bands`, `soft_bands`, `band_gradient` | Canonical Paint style. | Yes |
| `bar.paint.color` | `#4a9eff` | CSS color | Base or fallback Paint color. | Yes |
| `bar.paint.solid_fill` | `false` | boolean | Samples the current-value color uniformly across the revealed fill. | Yes |
| `bar.paint.segments` | default bands | list | Canonical Paint segment palette. | Yes |
| `bar.paint.gradient_stops` | `null` | list | Canonical gradient palette. | Yes |
| `bar.paint.opacity` | `100` | number, 0–100 | Opacity of this Paint layer only; zero is valid. | Yes |
| `bar.paint.preset` | absent | exact, case-sensitive name or `null` | Selects a dashboard Paint definition; a named preset replaces all six Paint properties before local overrides. | Yes |
| `bar.paint` | default Bar Paint | object | Canonical grouped Paint configuration. It must be an object; `null` is invalid and does not disable Bar Paint. | Yes |
| `bar.fill_style` | `bands` | `solid`, `gradient`, `bands`, `soft_bands`, `band_gradient` | Appearance of the visible fill. | Yes |
| `bar.color` | `#4a9eff` | CSS color | Solid or fallback fill color. A color configured alone selects a solid bar unless an explicit fill style or palette is inherited. | Yes |
| `bar.solid_fill` | `false` | boolean | Samples the active color and renders the revealed fill as one solid color. | Yes |
| `bar.animated` | `true` | boolean | Enables or disables value-change animations for the revealed fill and related visual elements. | Yes |
| `bar.needle` | `false` | boolean or object | Use `true` for a white Needle with full Paint or configure `{ show, color, fill_extent }`. | Yes |
| `bar.needle.show` | `false` | boolean | Explicitly enables or disables needle mode in expanded configuration. | Yes |
| `bar.needle.fill_extent` | `full` | `full`, `value` | Paints the entire Scale or tracks the current value while the Needle is visible. | Yes |
| `bar.needle.color` | `#ffffff` | CSS color | Needle body and glow color; a light or dark edge is added based on that color. | Yes |
| `bar.segments` | default bands | list | Segment definitions for `bands`, `soft_bands`, and `band_gradient`. Each item has `from`, optional `to`, and `color`; boundaries use value or percentage coordinates independently. | Yes |
| `bar.segments[].from` / `bar.segments[].to` | — | number or percentage string | Start/end boundary. A number is an active-scale value; a `%` string is a semantic percentage from Scale minimum (`0%`) to maximum (`100%`). Scale Direction determines the physical placement of both forms. `to` may be omitted to end at the next segment start or the end of the scale. | Yes |
| `bar.segments[].color` | — | CSS color | Color assigned to the segment. | Yes |
| `bar.gradient_stops` | `null` | list | Gradient stop definitions for `gradient`. Each item has `pos` and `color`. | Yes |
| `bar.gradient_stops[].pos` | required | number or percentage string | Semantic percentage from Scale minimum (`0`) to maximum (`100`): `50` and `50%` both mean the midpoint. Unlike Segment boundaries, bare numbers are not Scale values. Scale Direction determines physical placement. | Yes |
| `bar.gradient_stops[].color` | — | hex color | Color at the gradient stop; interpolation requires supported hex colors. | Yes |

### Stacks and Components

Use `stacks` for one or more bars made up of Components. A Card can have only Stacks or mix them with Entities. A Stack needs a `mode` and a list of `components`. Try this complete Card without any helpers.

```yaml
type: custom:sensor-bar-card-plus
legend: {mode: expanded}
stacks:
  - name: Studio power
    mode: actual
    scale: {min: 0, max: 1000}
    capacity: {positive: 1000}
    formatting: {unit: W, decimal: 0}
    components:
      - {name: Computer, value: 360, paint: {color: '#629BFF'}}
      - {name: Lights, value: 240, paint: {color: '#37D5AB'}}
      - {name: Spare, available: true, paint: {color: '#94A4BF', opacity: 38}}
```

This shows **600 / 1,000 W** with 400 W spare. [The live version](../examples/recipes/at-home/studio.yaml) takes both readings from Attributes on one sensor.

| Field inside a Stack | Meaning |
|---|---|
| `name`, `icon`, `order` | Row title, icon and positive whole-number manual order. Use `position` for a reservation during sorting. |
| `mode: actual` | Draw each contribution in Scale units from zero outwards. A Scale such as `{min: -2000, max: 4000}` puts negative and positive loads on opposite sides. |
| `mode: proportional` | Divide the width by the sum of participating positive sizes, including participating positive Available space. Hidden Components keep their share. A negative contribution is invalid. Use Actual for signed data. |
| `components[].value` | Choose one source. Use a fixed number, an Entity ID, `{entity: {id: sensor.desk, attribute: watts}}` or a percentage such as `'25%'` of the capacity on that side. A negative percentage uses the negative side. |
| `components[].available` | Set to `true` instead of supplying a value. The Card computes unused capacity on `side: positive` (default) or `side: negative`. One per side, always outermost. Proportional draws only the positive side. Available adds no consumption. |
| `paint`, `components[].paint` | Set the Stack Paint or override an individual Component. See [Universal Paint](#universal-paint). |
| `capacity.positive`, `capacity.negative` | Nonnegative limits. Each defaults to the distance from zero to the Scale limit on that side, or zero when that side is absent. Use a fixed number, an Entity or Attribute, or a percentage of that default. An unavailable live limit leaves that capacity unknown. |
| `display.quantity` | Choose the primary reading independently of segment widths and ordering. Omit for Automatic. |

Keep values in one unit. A Stack requires a complete numeric reading, so `12 kWh` in a sensor's state is invalid. Supply `12` and use the unit metadata. Conflicting inferred units prevent a reliable composition. Setting `formatting.unit` declares a shared unit without converting the data. Use **Messages** to identify missing readings or invalid sources.

For a live capacity, the Card compares the source Entity's unit with the inferred Stack unit, even if the reading comes from an Attribute. If both units are known and differ, that side's capacity stays unknown until the mismatch clears. The other side remains independent. An explicit Stack unit tells the Card you have already made the numbers compatible.

Choose a single source per Component or capacity. If several appear together, `entity` takes precedence over `fixed`, then `percent`. They do not form a fallback chain. An invalid fixed capacity, such as a negative limit, warns and uses the Scale default. A valid live source that becomes unavailable stays unresolved. For example, on a 4,000 W positive Scale, `capacity: {positive: '75%'}` sets a 3,000 W limit. A Component with `value: '50%'` then contributes 1,500 W.

#### Displayed quantities

| `display.quantity` | Reading |
|---|---|
| `value`, `abs_value`, `magnitude` | Signed total, absolute value of that total, or sum of the absolute contributions. |
| `capacity`, `available` | Sum of both capacities, or sum of the remaining amounts. Remaining capacity on each side stops at zero. |
| `utilization` | Higher of the two percentages used. A nonzero load against zero capacity has no defined percentage. The combined Legend percentage uses total magnitude and combined capacity. |
| `capacity.positive`, `available.positive`, `utilization.positive` | Reading for the positive side only. Replace `.positive` with `.negative` for the other side. |
| `value_capacity` | Signed total and capacity together. Uses positive capacity for Proportional, the applicable side for a one-sided Actual Scale, or combined capacity for a bipolar Scale. |

For a one-sided Actual Stack or a Proportional Stack, Automatic uses `value_capacity` when you configure a valid capacity override on the applicable side. Otherwise it uses `value`. For examples, compare [energy mix, load and grid exchange](a-day-at-home.md#energy).

Actual Stacks support [Ranges](#card-ranges), Targets and Reference Markers. For [Peak and Floor](#peak-and-floor-history-windows), supply the recorded source locally on each marker. A Stack has no single primary Entity to use for history. Proportional Stacks show Components without those overlays. See [Reference Extrema on a net meter](a-day-at-home.md#grid).

#### Editing and motion

In the Visual Editor’s **Bars** section, choose **+ Add entity bar** or **+ Add stacked bar**. The new bar opens with focus on its Entity or Stack name. For Stack **Displayed quantity**, the Automatic option shows the reading the Stack would choose with no override, such as **Automatic (Value / capacity)**. The caption follows changes to the Scale, mode and capacity settings.

With `bar.animated: true`, actual and proportional Stacks animate compatible compositions from rest. If a Component appears, disappears, changes side or moves in the composition, or a new update interrupts a transition, the Stack applies the complete new composition immediately. Changes to Paint or cues tied to the composition can also make an update immediate.

Stack runtime warnings in Messages identify the Stack by name. When an actual Stack exceeds capacity and the same limit clips its Components, one warning describes both effects. Independent capacity and Scale conditions have separate messages. Capacity compares readings with the configured capacity, while the Scale controls the visible intervals.

When the Scale lies entirely above zero, the default negative capacity is zero. When it lies entirely below zero, the default positive capacity is zero. You can override either side independently. If a chosen color is transparent or unreadable, automatic Component colors use the next available palette source.

### Automatic Entity and Stack sorting

The standalone Card starts in manual order. In the Visual Editor, open **Sorting** below **Bars**. Set **Sort Entities by** and **Sort Stacks by** independently. The preview and dashboard show live order while **Bars** keeps the manual order used for ties. Changes in rank never write to your configuration.

Choose **Default (Ascending)** or **Default (Descending)** to let the key determine the direction. An explicit **Ascending** or **Descending** stays selected when you change keys. Returning to **Default** removes only `direction`. Choosing **Manual** removes only the selected collection’s sorting definition. Any positions you set remain saved and become active again when you re-enable sorting.

```yaml
sort:
  entities: {by: name}
  stacks: {by: utilization, direction: desc}
```

| Key | Entity | Whole Stack | Default direction |
|---|---|---|---|
| `name` | Configured name, then Home Assistant friendly name, then Entity ID | Configured name, otherwise Stack | `asc` |
| `value` | State or selected Attribute | Signed total | `desc` |
| `abs_value` | Absolute reading | Absolute value of the signed total | `desc` |
| `magnitude` | — | Sum of the absolute contributions | `desc` |
| `utilization` | — | Higher of the positive and negative capacity percentages | `desc` |

For example, +20 W and −60 W give a signed total of −40 W, an absolute total of 40 W and a magnitude of 80 W. With 100 W of capacity on each side, the sorting utilization is 60%. The Legend shows 40% overall because it combines both capacities. Changing `display.quantity` leaves sorting unchanged. Hidden Components still count. Excluded Components and Available do not contribute to consumption.

Both directions (`asc` and `desc`) work with every supported key. Names follow the Home Assistant language, ignore case and sort Room 2 before Room 10 in ascending order. Compare like units. Numbers are unrounded and there is no unit conversion. Unknown numeric results, including incompatible aggregates and undefined utilization under load at zero capacity, come last among unpinned bars in both directions. Equal keys keep manual order even after earlier updates put them in a different order.

Expand a bar to set **Entity position** or **Stack position**. Choose **First**, **Last** or **Specific position**. A specific position starts at 1 and accepts positive whole numbers. Clear the number or choose **Unreserved** to remove the reservation.

Manual `order` determines where Entity and Stack slots appear. Each collection reserves its own positions. In **Entity, Stack, Entity, Stack**, `position: 2` reserves row three for an Entity or row four for a Stack. Use `first`, `last` or a positive whole number starting at 1. Only rendered Stacks count. Reservations apply before sorting, even if a pinned reading is unavailable. The remaining bars fill the free slots of their own kind. With sorting off for a collection, its positions have no effect.

An invalid mapping, missing or unsupported `by`, or invalid `direction` warns and keeps manual order in the affected collection. Invalid and out-of-range positions warn and leave that bar unpinned. When multiple bars claim one slot in the same collection, all claimants receive a warning and sort normally. For example, `first` and `1` conflict. See [live loads with sliders](examples.md#live-loads-with-sliders) and [rank Stacks by utilization](examples.md#rank-stacks-by-utilization).

#### Keyboard navigation and position editing

- On a page with smooth scrolling, a live rank change during Tab navigation can stop scrolling before the focused item is visible. In WebKit this can also affect End while focus is in the Card. Scroll to the focused control or navigate again before activating it.
- If you clear a **Specific position**, enter an invalid number such as zero and leave the field, the position becomes **Unreserved**. Selecting **Specific position** again can temporarily show the discarded zero or an empty field while the preview uses position 1. Focus the field and Tab out, or reopen the Editor to check the saved value.

### Component sorting

[Compare the two orders on the same live phases](a-day-at-home.md#two-ways-to-rank-exports) or [try all three sorting controls in the Visual Editor](a-day-at-home.md#try-all-three-sorts-in-the-visual-editor).

Expand a Stack in **Bars** and choose **Sort Components by** under **Components**, or put `sort` inside the Stack in YAML. Each side fills independently from zero outward. This works independently of Entity and whole-Stack sorting. Reversing the Scale mirrors the result. Proportional Stacks rank their positive contributions.

Expand a Component to set **Component position on current side**. **First** keeps it nearest zero on whichever side it occupies. **Last** keeps it after the other contributing Components. Computed Available always stays outermost and has no position control. **Manual** on this Stack leaves other Stacks and both Card sorting choices unchanged.

```yaml
stacks:
  - mode: actual
    scale: {min: -20, max: 20}
    sort: {by: abs_value}
    components:
      - {name: Workshop, value: 2, position: first}
      - {name: Heating, value: 10}
      - {name: Solar, value: -10}
      - {name: Battery, value: -2}
      - {available: true, side: negative}
```

| Key | Default | Positive order from zero before reservations | Negative order from zero |
|---|---|---|---|
| `name` | `asc` | Heating, Workshop | Battery, Solar |
| `value` | `desc` | +10, +2 | −2, −10 |
| `abs_value` | `desc` | +10, +2 | −10, −2 |

Use `direction: asc` or `direction: desc` to choose either direction. Name sorting uses the Legend label, falling back to the Entity ID or the numbered Component. Natural ordering, stable ties and unknown numeric keys last apply here too. Invalid settings warn and leave that Stack in declaration order.

In this example Workshop stays first on the positive side. A Component reserves `first`, `last` or a one-based number on its **current side**. Hidden intervals count. Excluded, zero, unavailable and invalid contributions occupy no interval. If the side gets shorter or two claims coincide, the affected Components sort normally and a warning identifies the conflict. A reservation can become valid again on the next reading. Without `sort`, positions have no effect.

Computed Available stays beyond the final consumption interval. The Legend keeps declaration order and each Component retains its color and actions. A rank or side exchange takes effect immediately, while compatible changes in size can animate. Try [signed and absolute power with sliders](examples.md#sort-components-on-each-side-of-zero).

### Stack Legend and in-segment labels

The standalone Card shares one Legend across all participating bars. Choose **Layout → Legend** for the Card and **Bars → [bar] → Legend** for an Entity or Stack. Automatic removes the corresponding setting from YAML. The caption shows the choice that would then apply, such as **Automatic (Compact)** or **Automatic (Off)**. An individual bar’s Automatic caption reflects whether it would participate with the other settings unchanged.

| Card `legend.mode` | Starting presentation |
|---|---|
| Omitted (Automatic) | Open Compact for a participating Stack, a participating bar with Ranges, or any bar set to On. Marker-only Cards keep their previous appearance by default. |
| `'off'` | Suppress the Legend, even if a bar is set to On. |
| `collapsed` | Show a single line of complete symbols and names, a `+N` count for those that do not fit, and the disclosure arrow. |
| `compact` | Show symbols, names, live values and units, including any selection or visibility changes. |
| `expanded` | Open with interaction controls, Marker details and Stack quantity summaries. |

| `entities[].legend` or `stacks[].legend` | Effect |
|---|---|
| Omitted (Automatic) | Join the Legend whenever it opens. |
| `true` (On) | Join and request activation, including for a bar with only Markers. |
| `false` (Off) | Leave this bar out of the Legend. Its readings, Paint, labels, Ranges and Markers stay in place. |

The three explicit display modes work on marker-only Cards. With no eligible entries, the disclosure disappears. A bar never acquires an entry just because it is set to On. Use the `entities` list to set participation for a single Entity. The root `legend` mapping always belongs to the Card.

Groups follow bar order. Identical bars remain independent and a single group needs no heading. Each group lists Components, Ranges, then the applicable Target, Peak, Floor and Reference Markers. Inherited definitions use each bar's Scale, units and Marker slots. Equal directional Targets share one entry. A Reference Marker shows its anchor value, with independent label content in Details. Peak and Floor include their history window in Details. Actual Stacks can include Peak and Floor when each has its own recorded source. Hiding a marker keeps its history active. Proportional Stacks list Components only.

**Using the Legend.** Open **Details** to interact with entries. Hover or focus to highlight a painted item. Select its name to keep the highlight, then select it again to clear it. A highlighted Range brings its outline forward without reordering fills. Selection leaves the calculations intact. Use the status button beside the entry to change its visibility.

| Entry | Status cycle |
|---|---|
| Component | **Visible → Hidden → Excluded → Visible**. Hidden leaves a gap and keeps the contribution in the calculation. Excluded closes the gap and removes the contribution. |
| Range or Marker | **Visible → Hidden → Visible**. A hidden Marker still tracks its source. Hiding a Target leaves its Paint active. |

The Expanded Legend shows capacity, remaining capacity (**Available**) and utilization. On a bipolar Stack, **Overall** utilization divides the sum of the positive and negative load magnitudes by the combined capacity. Loads in opposite directions both count. With 4,500 W of capacity on each side and 1,850 W of positive load, Overall shows 21%, Positive 41% and Negative 0%. The configurable `display.quantity: utilization` reading uses the higher side percentage, 41% in this example.

Each side still shows its own utilization and can exceed capacity even when Overall is below 100%. Percentages are uncapped. An unresolved reading shows `?`. Zero capacity with no load gives 0%, and zero capacity with a load gives `overflow`.

Excluding an Available Component changes its representation and any proportional share allocation. It leaves consumption, capacity, calculated availability and utilization unchanged. Negative-side Available stays calculable on a proportional Stack and is marked **Not applicable** to its geometry.

Use **Compact** to return to the short list. Press **Enter** or **Space** on a focused button to activate it and **Escape** inside the open Legend to collapse it. Readings keep updating in every presentation. On mouse or trackpad desktops a single-line Details entry uses about 28 px. Touchscreens, including laptops with touch, retain 44 px controls. Longer labels and values can wrap. [Marker-only example](examples.md#marker-only-legend)

#### Legend preferences

The browser remembers whether each Legend is open or folded and which view to show when you reopen it. It also remembers Hidden and Excluded entries across navigation, reloads and later sessions. **An excluded Component still changes the Stack when you return.** To include it again, open **Details** and press **Excluded**. To show a hidden Component, press **Hidden**, then **Excluded**. A hidden Range or Marker needs just one press.

Preferences stay in this browser for this Home Assistant site, dashboard view, Card position and user when available. They do not change YAML or sync between browsers. Selections, highlights and Editor preview interactions stay temporary. A different configured `legend.mode` sets the starting presentation. Card Off and per-bar Off still take precedence.

Moving a Card, reordering entries or changing their sources can reset the choices. Identical Cards are distinguished by position. If the saved definitions no longer match, the Card starts with its configured presentation and all entries Visible. If browser storage is blocked, the controls still work for the current Card.

#### Stack labels

Configure `segment_labels` at Card scope in **Layout → Stack presentation**, or per Stack in **In-segment labels**. Each field inherits independently. Defaults are `show_value: true`, `show_name: false` and `show_unit: false`.

```yaml
legend:
  mode: collapsed
segment_labels:
  show_name: true
  show_unit: true
```

A segment displays the first fitting label in this order, using only enabled fields. Try name + value + unit, then value + unit, then value. A name can also appear on its own. If the label cannot fit, the Legend still carries the reading. Labels stay centred in their Component. Markers draw over them and can move without hiding them. Labels yield to an Inside primary label and hide during Stack clip animation. The Legend remains current while the clips move.

### Card Ranges

Use `ranges` on the standalone Card, on an `entities[]` row or on an actual `stacks[]` entry. Omit the list to inherit the Card list. A local list replaces it completely, including its Paints. Use `ranges: []` to clear it. A malformed local list produces a warning and leaves that bar without Ranges. Proportional Stacks and Tile Features do not support Ranges.

**Visual Editor.** Open **Ranges** on the Card, under an Entity’s **Overrides**, or in an actual Stack. **Add Range** starts at 25% and ends at 75% of the Scale. Each new Range has an explicit `paint.opacity: 0` so only its outline shows. Raise Opacity to fill it. An omitted opacity in YAML still defaults to 100% without a preset. Enter a number or a percentage including the `%` sign for each limit. Choosing or changing an Entity or Attribute keeps that field as the fallback. Use **×** to remove the Entity and its Attribute while keeping the fallback. Editing or clearing the fallback leaves the live source in place. Opening a live-only Range adds no fallback. Open **Paint** inside the Range to choose a preset, adjust opacity or edit colours, Segments and Gradient Stops independently of Bar Paint. Use the arrows to change the drawing order.

On an Entity or actual Stack, **Override** copies the Card list for local editing. **Add Range** while inheriting also copies that list before appending the new interval. **Clear** or removing the last local Range leaves an empty list. **Inherit** discards the local list and follows the Card again.

When you add a Range to an Entity with no local or inherited Needle setting, the editor enables the default white Needle with **Fill extent → To value**. The fill tracks the reading and keeps its existing Bar Paint. The same applies to Card-level Add when the Card contains only one Entity and that Entity inherits its Ranges. An explicit `bar.needle: false` or any existing Needle object takes precedence.

Removing a Range keeps the Needle setting. Loading YAML, copying a list with **Override**, adding a Range to a Stack or adding a shared Range to a multi-bar Card leaves Needle settings alone.

Each item has an optional `name`, required `start` and `end`, and optional `paint`. Each endpoint accepts one number or Scale percentage, one live source, or a live source with one of those fallbacks. Start and End resolve independently.

| Source | Examples |
| --- | --- |
| Fixed Scale value | `18`, `{fixed: 18}`, `{value: 18}` |
| Percentage of the entire resolved Scale, 0 to 100 inclusive | `'25%'`, `{percent: 25}` |
| Entity state | `input_number.lower`, `{entity: input_number.lower}` |
| Attribute | `{entity: {id: climate.hall, attribute: target_temp_high}}` |
| State with fixed fallback | `{entity: input_number.lower, fixed: 0}` |
| Attribute with Scale fallback | `{entity: {id: climate.hall, attribute: target_temp_high}, percent: 75}` |

A finite reading, including zero or a negative number, takes priority even outside the Scale. If the Entity is missing, unknown or unavailable, the Attribute is missing, the value is nonnumeric or a known unit conflicts with the bar, the endpoint uses its fallback. A percentage follows the entire current Scale. A source that recovers takes priority again. Existing live-only limits have no implicit fallback.

Entity and Attribute readings use their source's `unit_of_measurement`. Known units must match the bar's effective unit after trimming, including case. Missing metadata is allowed. When the bar has no known unit and the two live readings disagree, the Card reports incompatible units. The Card performs no conversion. A missing or invalid endpoint, incompatible pair or resolved Start greater than or equal to End hides just that Range and produces a warning. The Card never swaps the endpoints.

Each interval follows Scale Direction, clips at the Scale edges and crosses zero continuously. Bar Direction and the primary reading do not move it. An unavailable reading keeps its track, while an absent primary entity still uses the missing-entity placeholder. Intervals entirely outside the Scale draw nothing.

Range Paint defaults to the solid accent colour at 100% opacity. Gradients use the whole Scale. Range fills paint over the Bar, including Target Paint, or the actual Stack. All opaque Range outlines draw above the fills. Labels, the Needle and Reference Markers stay in front. At runtime, the Needle follows the Bar settings. Use translucent Range Paint to keep the underlying reading visible. Set `paint.opacity` to `0` for an outline alone. Later entries draw over earlier entries, including coincident outlines. Ranges consume no marker slots and have no actions.

The Legend lists each Range separately, including coincident intervals. It shows the resolved start and end in the bar’s number format, even when part or all of the interval falls outside the Scale. An outline-only Range has a hollow swatch. If resolution fails, the entry shows a status such as **Unavailable**, **Invalid order** or **Incompatible units** until the source recovers. [Example](examples.md#comfort-band)

### Corner radius

The inherited CSS property `--sbcp-bar-radius` sets the track and rounded fill corners together. Use **one nonnegative CSS length**, such as `3px`, `0` or `0px`. The Baseline-facing ends and internal Stack joins stay square. Smaller fills can clamp the radius to fit.

With the property unset, the standalone track and rounded fills use 6px. The Tile track follows `--feature-border-radius` with a 12px fallback. Its fill keeps the 6px default. Remove the declaration to restore these defaults.

Set the property with card-mod on the standalone Card's `ha-card` or `:host`. For a Feature, apply it on the **parent Tile**, alongside `features`, on the Tile's `ha-card` or `:host`. The Feature inherits the property. See [both examples](examples.md#square-or-rounded-corners). SBCP has no YAML field or Visual Editor control for this property.

**Invalid CSS is unsupported.** Negative lengths, percentages, multiple radii, slash syntax and malformed values are outside this contract. A malformed override can invalidate clipping, allowing a fill or a Component to paint outside its interval. Remove the override if this happens.

### Universal Paint

Paint describes fill appearance independently of the region that uses it. The canonical six-property contract is `fill_style`, `color`, `solid_fill`, `segments`, `gradient_stops`, and `opacity`. A Paint object can also contain the `preset` reference described below; `preset` selects a definition and is not a seventh fill property.

The standalone Card also supports `ranges[].paint` independently of Bar Paint. The five destinations shared with the Tile Feature are `bar.paint`, `baseline.above.paint`, `baseline.below.paint`, `target.when_above.paint`, and `target.when_below.paint`. Card Feature supports the applicable destinations with the same syntax. Each destination inherits only from the same destination at card scope. Baseline and Target Paint do not inherit from ordinary Bar Paint or from the opposite direction.

```yaml
bar:
  paint:
    fill_style: gradient
    color: '#22c55e'
    opacity: 85
```

The existing flat Bar properties (`bar.fill_style`, `bar.color`, `bar.solid_fill`, `bar.segments`, and `bar.gradient_stops`, including their released aliases) remain supported. At one scope, canonical grouped properties take precedence over equivalent legacy properties; legacy properties can supply omitted canonical properties. Local configuration takes precedence over inherited configuration. New YAML should use `bar.paint` for a full Paint definition.

| Paint state | Result |
|---|---|
| Paint omitted | Inherit the same destination when available. Baseline/Target stay inactive when no same-destination paint is available. Bar retains its existing default. |
| `bar.paint: null` | Invalid for ordinary Bar Paint. It produces a configuration diagnostic and follows Bar fallback handling; it does not disable the fill. |
| `baseline.*.paint: null`, `target.*.paint: null` | Explicitly disable that Baseline or Target overlay destination, including equivalent local legacy fields. |
| `paint: {}` | Explicitly enable the destination using inherited same-destination properties or standard Paint defaults. |
| `paint.preset: null` | Opt out of an inherited preset while retaining applicable local properties and defaults; this does not disable Paint. |

These default paths are distinct:

| Resolution path | Effective defaults |
|---|---|
| Ordinary Bar with no Paint definition | Existing Bar defaults: `bands`, base color `#4a9eff`, `solid_fill: false`, the default three-band palette, no custom Gradient Stops, and opacity `100`. |
| Explicitly enabled Baseline/Target overlay with an empty Paint object | `solid`, theme accent color, `solid_fill: false`, the standard Segment and Gradient Stop palettes, and opacity `100`. It remains isolated from Bar and opposite-side Paint. |
| Missing/invalid preset reference | A diagnostic is reported; use inherited Paint from the same destination when available, otherwise the normal default for that destination. The card and other Paint destinations remain usable. |

For a valid named preset, each omitted property uses that property's normal preset default, not the destination's inherited Paint. Local authored properties then override their matching preset properties.

Supported `fill_style` values are `solid`, `gradient`, `bands`, `soft_bands`, and `band_gradient`. `solid_fill` samples the active color at the current value and paints the revealed Fill uniformly. `segments` and `gradient_stops` retain the documented [fill-style](#fill-styles-reference) formats. Paint coordinates remain anchored to the full Scale; clipping a layer does not rescale its palette. Paint layers are ordered Bar, Baseline, then Target, with markers, Needle, and labels above them. Each layer clips independently to its visible region. Opacity applies only to that Paint layer; it does not fade labels, separators, markers, or Needle.

### Opacity

An empty Opacity input shows the effective value as a hint. The spinner and arrow keys start there. A first decrement from 100 gives 99, or from an inherited 50 gives 49. Clearing the number restores the preset, inherited value or default.

`opacity` is a finite number from `0` to `100`, defaulting to `100`. Zero is valid and makes only that Paint layer fully transparent. Invalid opacity falls back to `100` without discarding other valid Paint properties. A selected preset's opacity follows the same rule as every other property: its value is used when defined, otherwise opacity defaults to `100`; it never inherits opacity from the parent Card. An explicitly authored local opacity overrides it.

```yaml
bar:
  paint:
    fill_style: solid
    color: '#2563eb'
    opacity: 65
```

### Paint presets and shared libraries

Any standalone SBCP Card can contribute a dashboard Paint library under `preset_library.paint`. Each entry defines a named Paint preset using the six Paint properties; a definition does not include another `preset` reference:

```yaml
preset_library:
  paint:
    Warning:
      fill_style: gradient
      gradient_stops:
        - { pos: 0, color: '#facc15' }
        - { pos: 100, color: '#dc2626' }
      opacity: 90
```

Defining a preset and referencing one are separate actions. A standalone Card defines presets by including them in its `preset_library.paint`; a Card or Card Feature references one by setting `preset` at a Paint destination. The Visual Editor offers the **Share Paint Presets** checkbox on each standalone Card, whether or not other Cards already contribute a library. Card Features can reference shared presets but cannot define a library.

All standalone Card libraries on the current dashboard are merged by exact, case-sensitive preset name, including libraries on other views. Names defined by exactly one Card are available. A name defined by two or more Cards is a duplicate conflict, even when the Paint definitions are identical; only that name becomes unavailable, while unique names continue to work. Multiple empty libraries are valid. Each Card that defines a conflicting name displays a duplicate-definition warning in its Messages area. A Card or Feature that references a conflicting name receives a separate conflict-resolution warning and uses the normal fallback Paint for that destination. No Card identifiers, locations or manual linking are needed.

Libraries are isolated between dashboards. Paint preset selection uses the saved dashboard registry, not the current unsaved editor draft. After creating a preset, save the Card and reopen its editor before selecting that preset, including within the same Card. Unsaved changes are not shared with other Cards. When no Card contributes a `preset_library`, the legacy `sbcp_fragments.paint_presets` fallback remains available. One or more Card libraries take precedence over that fallback, including when their Paint definitions are empty.

Duplicate-definition warnings remain visible in Messages when the Paint Presets disclosure is collapsed. Conflicting definitions remain editable, renamable and removable; a conflicting name is unavailable for resolution until it becomes unique.

Reference an exact, case-sensitive name at any Paint destination with `preset`. A selected preset is a complete replacement for that destination: start with its six properties, use each property's standard default when omitted, then apply any locally authored Paint properties as overrides. Omitted properties do not inherit from the previously configured destination or parent Card. For example, a preset without `opacity` uses `100` even if the parent Card's Paint uses another opacity. Editing one property keeps the preset reference and authors only that local override; the other properties continue to come from the preset or its defaults. Invalid or missing preset references produce a Messages diagnostic and fall back to same-destination inherited Paint, then standard defaults (ultimately the theme accent). They never fall back to ordinary Bar Paint for a Baseline or Target destination.

Renaming or deleting a definition never rewrites existing references. After saved dashboard configuration updates the registry, a reference is missing if no Card defines that name, resolves against the remaining definition if exactly one Card defines it, and remains conflicted if multiple Cards still define it. Home Assistant's normal Save/Cancel actions apply to each Card's library edits.

At Entity scope an omitted `preset` keeps ordinary Card-to-Entity inheritance, including the Card preset; choosing an explicit named preset replaces the inherited Paint as described above. The editor's **Inherited** selection removes only the local preset reference; **None** writes `preset: null` and keeps local Paint properties. Selecting a different named preset asks for confirmation only when local Paint overrides would be discarded. **Reapply preset** appears beside the selector when a named preset is explicitly selected and local Paint overrides exist. After confirmation it removes that destination's six local Paint properties and legacy aliases, retains the preset reference and unrelated destination settings, and resolves the preset again; cancel leaves the configuration unchanged. With no local overrides, the action is unavailable. Card and Feature selectors offer None and available names. The entity selector additionally offers Inherited. Reset actions are destination-specific: **Reset to default paint settings** at Card scope and **Reset to Card paint settings** for entity overrides remove local canonical and legacy configuration for that destination.

## Paint controls in the Visual Editor

The CSS text field contains the locally authored color. The adjacent swatch shows the resolved color, including theme variables. An empty opacity field shows the inherited, preset or default percentage as its hint. Typing the same percentage creates a local override. A valid edit to an existing Segment boundary or Gradient Stop position updates the preview while the field is focused. Required positions can retain an unfinished draft. An optional Segment end supports **Auto**.

The shared editor exposes **Enable Paint**, **Paint preset**, **Fill style**, **Base color**, **Solid fill**, **Segments**, **Gradient Stops**, and **Opacity**, as applicable to the selected destination. Enable Paint is distinct from enabling its marker or threshold. The first **Fill style** option shows the style that applies after clearing a local choice. **Default (Bands)** means built-in Bands, **Inherit (Gradient)** follows the parent, and **Preset (Gradient)** follows the directly selected preset. A plain **Gradient** selection is explicit. The Reset action affects only the current Paint destination. Home Assistant Save applies the configuration; Cancel discards the editor draft.

If a dashboard preset refreshes during a Segment boundary or Gradient Stop position edit, the editor keeps the palette rows you were editing. Committing the edit creates a local palette override from those rows.

If a preset refresh removes the gap before the first Segment while you’re editing **From**, the field can lose focus and its validation message can disappear. Your unfinished text stays in place. Select the field again to finish the edit and check the preview.

### Baseline options

| Path | Default | Values | Description | Card Feature |
|---|---:|---|---|---|
| `baseline.enabled` | auto | `true`, `false`, omitted | Controls baseline behavior. Omitted means automatic based on configured baseline source. | Yes |
| `baseline.at` | absent | number, percentage string, entity ID, or source object | Baseline position as a Scale value, visible-Scale percentage, or source with `fixed`, `entity` and/or `percent`. | Yes |
| `baseline.at.fixed` | `null` | number | Fixed baseline value; fallback when the entity does not provide a usable number. | Yes |
| `baseline.at.entity` | `null` | entity ID or `{ id, attribute }` | Dynamic baseline source; its usable numeric state/attribute takes precedence over `fixed`. | Yes |
| `baseline.at.percent` | absent | number | Semantic percentage from Scale minimum (`0`) to maximum (`100`) in a source object; alternatively use `baseline.at: 50%`. Scale Direction controls its physical position. | Yes |
| `baseline.above.paint` | no overlay | Paint object, `null` | Paint for the Scale region above Baseline. Does not inherit Bar Paint. | Yes |
| `baseline.below.paint` | no overlay | Paint object, `null` | Paint for the Scale region below Baseline. Does not inherit Bar Paint. | Yes |
| `baseline.above.color` / `baseline.below.color` | inherited fill | CSS color | Supported legacy side-color inputs. New configuration should use the corresponding `.paint.color`. | Yes |

### Target options

| Path | Default | Values | Description | Card Feature |
|---|---:|---|---|---|
| `target.enabled` | auto | `true`, `false`, omitted | Controls target marker behavior. Omitted means automatic based on configured target source. | Yes |
| `target.at` | absent | number, percentage string, entity ID, or source object | Target position as a Scale value, visible-Scale percentage, or source with `fixed`, `entity` and/or `percent`. | Yes |
| `target.at.fixed` | `null` | number | Fixed target value; fallback when the entity does not provide a usable number. | Yes |
| `target.at.entity` | `null` | entity ID or `{ id, attribute }` | Dynamic target source; its usable numeric state/attribute takes precedence over `fixed`. | Yes |
| `target.at.percent` | absent | number | Semantic percentage from Scale minimum (`0`) to maximum (`100`) in a source object; alternatively use `target.at: 50%`. Scale Direction controls its physical position. | Yes |
| `target.when_above.at` / `target.when_below.at` | `target.at` | number, percentage string, or source object | Optional directional threshold. Each direction can override the shared Target source independently. | Yes |
| `target.when_above.marker` / `target.when_below.marker` | shared marker settings | marker settings object | Independent directional marker configuration. A shared threshold shows one marker; distinct directional thresholds can show two. | Yes |
| `target.when_above.paint` / `target.when_below.paint` | no overlay | Paint object, `null` | Canonical directional Target Paint. Above activates only above its threshold; Below only below its threshold. | Yes |
| `target.shape` | `diamond` | `diamond`, `triangle` | Target marker shape. | Yes |
| `target.color` | `#888888` | CSS color | Target marker color. | Yes |
| `target.direction` | `inward` | `inward`, `outward` | Direction of the triangle Target; the diamond shape is not directional. Entity-level Target direction inherits the card-level value unless overridden. | Yes |
| `target.label.show` | `false` | boolean | Enables the composed Target label; its text, value, and unit components are configured independently below. | Yes — compact |
| `target.label.text` | absent | string | Optional plain text shown before the value and unit. | Yes |
| `target.label.show_value` | `true` | boolean | Includes or omits the formatted Target value independently of text and unit. | Yes |
| `target.label.show_unit` | `true` | boolean | Includes or omits the effective row unit independently of text and value. | Yes |
| `target.label.precision` | inherited | number | Overrides the numeric component's precision; omitted values inherit `formatting.decimal`. The established `target.label.decimal` spelling remains accepted for existing configurations. | Yes |
| `target.when_exceeded.fill_color` | absent | CSS color | Legacy upper-Target color. Its Fill-mode reveal behavior is retained; see [Target](#target-marker). | Yes |

### Peak options

| Path | Default | Values | Description | Card Feature |
|---|---:|---|---|---|
| `stacks[].peak.entity` | absent | Entity ID | Required historical source for Peak on an Actual Stack. | No |
| `stacks[].peak.attribute` | absent | Attribute name | Uses this numeric Attribute of the reference Entity in raw Recorder history. | No |
| `peak.enabled` | `false` | boolean | Shows the Peak marker when a historical result is available. Omitted means hidden. | Yes |
| `peak.color` | `#888888` | CSS color | Peak marker color. | Yes |
| `peak.window` | `today` | calendar preset or rolling duration | Selects the Home Assistant history window used to calculate Peak. Legacy `peak.reset` remains supported. See [legacy windows](#legacy-reset-migration). | Yes |
| `peak.window_entity` | absent | `input_select` entity ID | Uses the selected Dropdown Helper option as Peak's window. `peak.window` remains the static fallback. | Yes |
| `peak.direction` | `inward` | `inward`, `outward` | Direction of the fixed triangle marker. Entity-level Peak direction inherits the card-level value unless overridden. | Yes |
| `peak.label.show` | `false` | boolean | Shows the formatted Peak value label. | Yes — compact |
| `peak.label.text` | absent | string | Optional plain text shown before the value and unit. | Yes |
| `peak.label.show_value` | `true` | boolean | Includes or omits the formatted Peak value independently of text and unit. | Yes |
| `peak.label.show_unit` | `true` | boolean | Includes or omits the effective row unit independently of text and value. | Yes |
| `peak.label.precision` | inherited | number | Overrides the numeric component's precision; omitted values inherit `formatting.decimal`. `peak.label.decimal` remains accepted for existing configurations. | Yes |

### Floor options

| Path | Default | Values | Description | Card Feature |
|---|---:|---|---|---|
| `stacks[].floor.entity` | absent | Entity ID | Required historical source for Floor on an Actual Stack. | No |
| `stacks[].floor.attribute` | absent | Attribute name | Uses this numeric Attribute of the reference Entity in raw Recorder history. | No |
| `floor.enabled` | `false` | boolean | Shows the Floor marker when a historical result is available. Omitted means hidden. | Yes |
| `floor.color` | `#888888` | CSS color | Floor marker color. | Yes |
| `floor.window` | `today` | calendar preset or rolling duration | Selects the Home Assistant history window used to calculate Floor. Legacy `floor.reset` remains supported. See [legacy windows](#legacy-reset-migration). | Yes |
| `floor.window_entity` | absent | `input_select` entity ID | Uses the selected Dropdown Helper option as Floor's window. `floor.window` remains the static fallback. | Yes |
| `floor.direction` | `inward` | `inward`, `outward` | Direction of the fixed triangle marker. Entity-level Floor direction inherits the card-level value unless overridden. | Yes |
| `floor.label.show` | `false` | boolean | Shows the formatted Floor value label. | Yes — compact |
| `floor.label.text` | absent | string | Optional plain text shown before the value and unit. | Yes |
| `floor.label.show_value` | `true` | boolean | Includes or omits the formatted Floor value independently of text and unit. | Yes |
| `floor.label.show_unit` | `true` | boolean | Includes or omits the effective row unit independently of text and value. | Yes |
| `floor.label.precision` | inherited | number | Overrides the numeric component's precision; omitted values inherit `formatting.decimal`. `floor.label.decimal` remains accepted for existing configurations. | Yes |

### Generic reference marker options

| Path | Default | Values | Description | Card Feature |
|---|---:|---|---|---|
| `markers[]` | `[]` | marker entries | Card-level markers are inherited; an entity-level list replaces them, and `markers: []` clears them. | Yes |
| `markers[].at` | required | number, percentage string, entity ID, or source object | Marker position. Use a `%` string for a semantic percentage from Scale minimum (`0%`) to maximum (`100%`); Scale Direction controls its physical position. | Yes |
| `markers[].at.fixed` | absent | number | Marker anchor value on the active scale; fallback for an entity source. | Yes |
| `markers[].at.entity` | absent | entity ID or `{ id, attribute }` | Live marker anchor; a usable entity value/attribute takes precedence over `fixed`. | Yes |
| `markers[].show_marker` | `true` | boolean | Hides only the marker shape when false. The anchor position, lane, and label remain active. | Yes |
| `markers[].lane` | `below` | `above`, `below` | Selects the lane immediately above or below the rail. Inward shapes point into it; labels sit outside. | Yes |
| `markers[].shape` | `circle` | `circle`, `diamond`, `triangle`, `chevron`, `arrow`, `pin` | Marker shape. | Yes |
| `markers[].direction` | `inward` | `inward`, `outward` | Direction for directional shapes; circle and diamond are unaffected. | Yes |
| `markers[].color` | `#888888` | CSS color | Marker shape and label color. | Yes |
| `markers[].label` | hidden | object | Optional text/value/unit label settings. | Yes — compact |
| `markers[].label.show` | `false` | boolean | Enables the generic marker label. `label.entity` does not implicitly enable it. | Yes — compact |
| `markers[].label.text` | absent | string | Optional text component in the label. | Yes |
| `markers[].label.entity` | absent | entity ID or `{ id, attribute }` | Optional independent content source. It supplies label state/attribute and the source entity's unit without affecting `at`. | Yes |
| `markers[].label.show_value` | `true` | boolean | Includes or omits the formatted value component. | Yes |
| `markers[].label.show_unit` | `true` | boolean | Includes or omits the effective source/row unit. | Yes |
| `markers[].label.precision` | inherited | number | Numeric label precision; defaults to the row's `formatting.decimal`. | Yes |
| `markers[].label.decimal` | inherited | number | Compatibility alias for `label.precision`. | Yes |

### Formatting options

| Path | Default | Values | Description | Card Feature |
|---|---:|---|---|---|
| `formatting.decimal` | locale-aware numeric display | number | Sets an explicit number of decimal places, including trailing zeroes. | Yes |
| `formatting.unit` | automatic | string or Entity source object | [Unit text](#unit-override) from a literal, state or Attribute. No numerical conversion. | Yes |
| `formatting.unit.entity` | absent | Entity ID or `{id, attribute}` | Reads nonempty text from the chosen state or Attribute. | Yes |
| `formatting.unit.fixed` | absent | string | Optional fallback when the source has no usable text. | Yes |

Legacy flat options are listed separately in the Legacy Compatibility and Migration section. They remain supported, but new dashboards should prefer the structured paths above.

## Top-Level Card Options

| Option | Type | Default | Description | Card Feature |
|---|---|---|---|---|
| `title` | string | `—` | Optional Lovelace card title | — |
| `entity` | string | `—` | Creates one row without an `entities` list | Yes — optional override |
| `entities` | list | optional with `entity` or `stacks` | Entity IDs or Entity objects, one per row | — |
| `stacks` | list | optional with `entity` or `entities` | [Stacks and Components](#stacks-and-components), one Stack per row | — |
| `sort.entities.by` | string | required when sorting Entities | [Sort](#automatic-entity-and-stack-sorting) by `name`, `value` or `abs_value` | — |
| `sort.entities.direction` | string | `asc` for names, `desc` for numbers | Use `asc` or `desc` | — |
| `sort.stacks.by` | string | required when sorting Stacks | [Sort](#automatic-entity-and-stack-sorting) by `name`, `value`, `abs_value`, `magnitude` or `utilization` | — |
| `sort.stacks.direction` | string | `asc` for names, `desc` for numbers | Use `asc` or `desc` | — |
| `preset_library.paint` | name-to-Paint map | absent | Optional Paint Presets library shared by this standalone Card with its current dashboard. Multiple Cards may contribute libraries; unique names merge and duplicate names conflict. | — |
| `layout` | object | see below | Default layout for all rows | — |
| `scale` | object | `min: 0`, `max: 100`, `direction: normal` | Default Scale for all rows | Yes |
| `bar` | object | see below | Default Bar direction, fill, Needle and animation settings | Yes |
| `baseline` | number/object | disabled | Default Baseline / fill origin; percentages go under `baseline.at` | Yes |
| `target` | number/object | disabled | Default Target marker; percentages go under `target.at` | Yes |
| `peak` | object | disabled | Default structured Peak marker config | Yes |
| `floor` | object | disabled | Default structured Floor marker config | Yes |
| `ranges` | list | `[]` | [Default intervals](#card-ranges) on Entity bars and actual Stacks | — |
| `legend.mode` | string | Automatic (omit) | [Universal Legend](#stack-legend-and-in-segment-labels) starting mode, one of `'off'`, `collapsed`, `compact`, `expanded` | — |
| `stacks[].position` | string or positive integer | unpinned | Reserve `first`, `last` or a one-based Stack slot during [sorting](#automatic-entity-and-stack-sorting) | — |
| `stacks[].sort.by` | string | required when sorting Components | [Sort each side](#component-sorting) by `name`, `value` or `abs_value` | — |
| `stacks[].sort.direction` | string | `asc` for names, `desc` for numbers | Use `asc` or `desc` | — |
| `stacks[].components[].position` | string or positive integer | unpinned | Reserve `first`, `last` or a one-based consumption slot on the current side | — |
| `stacks[].legend` | boolean | Automatic (omit) | Request or suppress this Stack's [Legend group](#stack-legend-and-in-segment-labels) | — |
| `markers` | list | `[]` | Generic reference markers inherited by entity rows unless replaced | Yes |
| `formatting` | object | locale-aware numbers; entity unit | Default decimal precision and displayed unit text | Yes |
| `tap_action` | object | More Info for sources with an Entity, otherwise None | Default Tap for standalone Entities, Stacks and Components. | — |
| `hold_action` | object | `action: none` | Default Hold for standalone Entities, Stacks and Components. | — |
| `double_tap_action` | object | `action: none` | Default Double Tap for standalone Entities, Stacks and Components. | — |
| `label_position` | string | `left` | Legacy alias for `layout.label.position` | — |
| `label_width` | number | `100` | Legacy alias for `layout.label.width` | — |
| `height` | number | `38` | Legacy alias for `layout.height`; minimum rail height is `24` | — |
| `min` | number | `0` | Legacy alias for `scale.min.fixed` | Yes |
| `min_entity` | string | `null` | Legacy alias for `scale.min.entity` | Yes |
| `max` | number | `100` | Legacy alias for `scale.max.fixed` | Yes |
| `max_entity` | string | `null` | Legacy alias for `scale.max.entity` | Yes |
| `fill_style` | string | `bands` (legacy compatibility default) | Legacy flat alias for `bar.fill_style` | Yes |
| `color_mode` | string | `severity` | Legacy compatibility alias for `bar.color_mode` | Yes |
| `color` | string | `#4a9eff` | Legacy flat alias for `bar.color` | Yes |
| `gradient_stops` | list | `null` | Legacy flat alias for `bar.gradient_stops` | Yes |
| `segments` | list | `null` | Legacy flat alias for `bar.segments` | Yes |
| `severity` | list | default 3-band scale | Legacy severity array, normalized into `bar.segments` | Yes |
| `animated` | boolean | `true` | Legacy flat alias for `bar.animated` | Yes |
| `target_entity` | string | `null` | Legacy alias for `target.at.entity` | Yes |
| `target_color` | string | `#888888` | Legacy alias for `target.color` | Yes |
| `show_target_label` | boolean | `false` | Legacy alias for `target.label.show` | Yes |
| `above_target_color` | string | `null` | Legacy alias for `target.when_exceeded.fill_color` | Yes |
| `show_peak` | boolean | `false` | Legacy alias for `peak.enabled` | Yes |
| `peak_color` | string | `#888888` | Legacy alias for `peak.color` | Yes |
| `decimal` | number | `null` | Legacy alias for `formatting.decimal` | Yes |
| `unit` | string | `null` | Legacy alias for `formatting.unit` | Yes |

## Top-Level Entity Options

Entity-level configuration supports the per-row groups and legacy aliases listed below. These values override inherited card defaults for that row; `entity` identifies the row rather than overriding a card setting.

| Option | Type | Default | Description | Card Feature |
|---|---|---|---|---|
| `entities[].entity` | string | required | Home Assistant entity ID for the row | — |
| `entities[].order` | positive integer | 100, 200, … in declaration order | Manual order among Entities and Stacks, also used to break ties | — |
| `entities[].position` | string or positive integer | unpinned | Reserve `first`, `last` or a one-based Entity slot during [sorting](#automatic-entity-and-stack-sorting) | — |
| `entities[].legend` | boolean | Automatic (omit) | Request or suppress this Entity's [Legend group](#stack-legend-and-in-segment-labels) | — |
| `entities[].attribute` | string | absent | Uses one top-level scalar entity attribute as the row's value; omitted keeps using entity state. No domain-specific unit inference is applied. | — |
| `entities[].tap_action` | object | inherits card action, otherwise `action: more-info` | Overrides the card-level tap action for this row; `action: none` disables it. | — |
| `entities[].hold_action` | object | inherits card action, otherwise `action: none` | Overrides the card-level hold action for this row; `action: none` disables it. | — |
| `entities[].double_tap_action` | object | inherits card action, otherwise `action: none` | Overrides the card-level double-tap action for this row; `action: none` disables it. | — |
| `entities[].name` | string | HA friendly name, then entity ID | Overrides the displayed name | — |
| `entities[].icon` | string or `false` | HA icon, then supported device-class/domain fallback | Overrides the icon; `false` removes it. Hero never shows an icon. | — |
| `entities[].layout` | object | inherits card layout | Per-row layout override | — |
| `entities[].scale` | object | inherits card Scale | Per-row Scale override | — |
| `entities[].bar` | object | inherits card bar settings | Per-row Paint, direction, fill and Needle override | — |
| `entities[].baseline.above.paint` / `.below.paint` | Paint object or null | same destination inherited | Per-row directional Baseline Paint; does not inherit Bar Paint | — |
| `entities[].target.when_above.paint` / `.when_below.paint` | Paint object or null | same destination inherited | Per-row directional Target Paint; see strict violation and legacy compatibility rules | — |
| `entities[].target` | object/number | inherits card Target | Per-row Target override; percentages go under `at` | — |
| `entities[].peak` | object | inherits card Peak | Per-row Peak override | — |
| `entities[].floor` | object | inherits card Floor | Per-row Floor override | — |
| `entities[].ranges` | list | inherits Card Ranges | Replaces the full list. `[]` clears it. | — |
| `entities[].markers` | list | inherits card marker list | Replaces the inherited list; `[]` clears it | — |
| `entities[].baseline` | object/number/null | inherits card Baseline | Per-row Baseline override; percentages go under `at`; `null` disables it | — |
| `entities[].formatting` | object | inherits card formatting, otherwise entity unit and locale-aware numbers | Per-row decimal precision and unit text override | — |
| `entities[].label_position` | string | inherits card layout | Legacy alias for `layout.label.position` | — |
| `entities[].label_width` | number | inherits card layout | Legacy alias for `layout.label.width` | — |
| `entities[].height` | number | inherits card height choice | Legacy alias for `layout.height`; omitted heights can adapt | — |
| `entities[].min` / `entities[].min_entity` | number / string | inherits card lower bound | Legacy aliases for `scale.min` | — |
| `entities[].max` / `entities[].max_entity` | number / string | inherits card upper bound | Legacy aliases for `scale.max` | — |
| `entities[].fill_style` / `entities[].color_mode` | string | inherits card fill style | Legacy fill-style aliases | — |
| `entities[].color` | string | inherits card color | Legacy alias for `bar.color` | — |
| `entities[].gradient_stops` | list | inherits card stops | Legacy alias for `bar.gradient_stops`; replaces the list | — |
| `entities[].segments` / `entities[].severity` | list | inherits card segments | Per-row segment definitions; replaces the list | — |
| `entities[].animated` | boolean | inherits card animation setting | Legacy alias for `bar.animated` | — |
| `entities[].target_entity`, `entities[].target_color`, `entities[].show_target_label`, `entities[].above_target_color` | mixed | inherits corresponding card Target settings | Legacy Target overrides | — |
| `entities[].show_peak`, `entities[].peak_color` | mixed | inherits corresponding card Peak settings | Legacy Peak overrides | — |
| `entities[].decimal`, `entities[].unit` | mixed | inherits card formatting, otherwise entity display | Legacy formatting overrides | — |

## Layout Options and Responsive Behavior

These Layout options apply only to the standalone card. Card Feature height and placement are controlled by Home Assistant; `layout` does not change its content or rail height.

Choose the layout with `layout.label.position`. All layouts adapt to the available width and try to preserve the best achievable complete reading (value + unit), while keeping the numeric value ahead of competing name/icon content. They use different spaces, so their fallback behavior differs too. Very narrow cards can still lose units or useful numeric text.

The Visual Editor shows the effective position next to **Inherit** when a row has no local position. A null or unrecognized position with no valid alias is shown as **configured** with its effective position. In an Entity or Stack, choosing **Inherit** removes the local position fields.

| Position | Arrangement | Useful for | Card Feature |
|---|---|---|---|
| `left` | Icon/name, rail, then reading; reading can move above | Familiar labeled rows and multi-metric cards | — |
| `above` | Name/reading header above an icon/rail row | Giving the reading more width without overlaying the rail | — |
| `inside` | Name/reading pills over the rail, optional icon outside | Compact rows where some covered rail detail is acceptable | — |
| `off` | Optional icon, rail, then reading; no name | Metrics identified by surrounding dashboard context | — |
| `hero` | Name and large reading above a full-width rail; no icon | A prominent metric such as solar power or battery state | — |

```yaml
type: custom:sensor-bar-card-plus
title: Left Labels
layout:
  label:
    position: left
bar:
  fill_style: gradient
target:
  at:
    fixed: 65
scale:
  min:
    fixed: 0
  max:
    fixed: 100
entities:
  - entity: sensor.power_usage
    name: Power
    icon: mdi:lightning-bolt
```

### Left

Left is the familiar labeled-row layout: icon and name on the left, rail in the middle, and value + unit on the right. It is useful for several identified metrics in one card.

Those items compete for the same row width. The name can truncate, and the complete reading can move into its own row above the rail when space is constrained. The card can also remove the icon while retaining a useful name if that improves the result. Moving the reading above can preserve both name and icon, at the cost of a taller row.

At a stable width, placement converges to the same result regardless of resize history. The reading is not always inline. An unfit unit can disappear; at extreme widths even the numeric text can ellipsize or clip.

### Above

Above puts the name and right-aligned reading in a header above the rail. The icon belongs to the lower rail row. Choose it when you want more reading space while keeping text clear of the fill and markers.

As the header narrows, competing name text truncates or disappears before a unit is dropped when the complete reading can otherwise fit. Header alignment space can also be reclaimed. The lower icon can remain after the header name disappears because it does not consume the same reading space; it may still hide if the lower row needs more rail width.

The reading stays in the header. At extreme widths the unit can disappear and numeric text can ellipsize or clip. The header adds height even with a 24 px rail.

### Inside

Inside puts the name and reading in contrasting pills over the rail, with an icon outside the rail when space permits. It makes compact rows, but text can obscure some fill, Needle or marker detail.

The card reserves space for the reading and fits useful name text into the remainder. It can remove the icon to widen the rail, then truncate or remove the name as needed. If the complete reading still cannot fit, the unit is omitted; padding can compact to keep the number visible longer. At extreme widths the numeric reading itself can be hidden. A shorter name may remain when removing it would not make that number fit.

The reading stays inside the rail. Arbitrary text and marker labels are not guaranteed to avoid overlap, so shorter names/units or a wider card may give a clearer result.

### Off

Off shows no name. The row contains an optional icon, the rail, and a right-hand reading. It is useful when a section title or surrounding dashboard already identifies the metric.

These items share row width. The icon may disappear when reclaiming its space preserves value + unit, or otherwise keeps the numeric reading fitting while retaining a useful rail. If removing it would not improve the reading, it may remain. When a unit cannot fit, its unused extra space returns to the rail.

The reading stays beside the rail; it does not move above. Very narrow cards can eventually ellipsize or clip the numeric text.

### Hero

Hero emphasizes a large right-aligned reading beside a smaller name in a header above a full-width rail. Hero does not display an entity icon. This is intentional at every width. Choose it for a prominent metric that should be readable at a glance.

The header name can truncate or disappear as space tightens. The card tries smaller supported typography for the complete value + unit group before dropping the unit. Typography can shrink substantially; only after complete-reading fitting is exhausted does number-only fitting take over. At extreme widths an unfit number can be hidden. The rail remains in its own region below the header.

#### Hero size

`layout.hero.size` selects `small`, `medium` (default) or `large` typography. For finer control, `layout.hero.value_size` sets a preferred maximum value size in pixels and takes precedence over the preset. Its accepted configuration range is 12–112; values outside that range are clamped. The rendered size still adapts to available space.

```yaml
layout:
  label:
    position: hero
  hero:
    size: large
    value_size: 72
```

Both settings apply only to Hero. The Visual Editor keeps them when you change the label position, so they take effect again when you return to Hero. The legacy `layout.label.hero_size` alias remains accepted, with `layout.hero.size` taking precedence when both are supplied.

Maximum font size shows the value entered at this scope. An empty field shows the inherited maximum in its placeholder, or “use Hero size preset” when the preset controls the size. Entering a number updates the preview as you type. Clearing it restores the inherited or preset size immediately. Entering the same number as the Card creates a local override. The preset menu identifies its default or inherited choice separately from an explicit Small, Medium or Large.

For a Stack, the Visual Editor offers Hero size controls when Hero is selected in that Stack's Layout. A Stack that inherits its position can render in Hero using the effective sizing from its authored settings and the Card.

### Rail height

`layout.height` requests the rail height, with a normal/default height of **38 px** and an effective minimum of **24 px**. Explicit values below 24 are clamped to 24. An explicit value of 24 or more stays at that requested height as width changes.

When height is omitted, responsive density may reduce the rail to **28 or 24 px**. This depends on available width and content density, not the number of rows. Headers, padding and marker-label space can make the complete row taller than its rail.

```yaml
layout:
  height: 24
  label:
    position: above
```

Representative marker combinations have been tested at a 24 px rail, including opposing above/below lanes at the same position. This does not guarantee collision-free placement for arbitrary marker labels or every configuration.

### Label Width

When `layout.label.position: left` is used, `layout.label.width` sets a responsive width cap for the name area so bars can line up cleanly. The default cap is `100px`, but you can override it globally or per entity; when the card is narrow, the rendered label area may be smaller.

```yaml
type: custom:sensor-bar-card-plus
title: Label Width
layout:
  label:
    position: left
bar:
  fill_style: solid
  color: '#4a9eff'
scale:
  max:
    fixed: 3000
entities:
  - entity: sensor.power_usage
    name: Label
    layout:
      label:
        width: 35
  - entity: sensor.power_usage
    name: Label
    layout:
      label:
        width: 75
  - entity: sensor.power_usage
    name: Label
```

### Icons

For a standalone Card with a single `entity`, set `icon` beside `entity`. This setting belongs only to that row. An explicit `entities` list takes precedence, and Stacks keep their own icons. Adding another Entity in the Visual Editor keeps the icon on the original row.

**Compatibility change.** Earlier versions ignored an explicit shorthand `icon`. A custom icon or `icon: false` now takes effect immediately. Omit the field to keep automatic selection.

Each row resolves its icon in this order:

1. `icon: false` hides the icon and removes its reserved space
2. `icon: mdi:something` uses that explicit icon
3. otherwise use the entity's Home Assistant icon, then a supported device-class or domain fallback if available

Responsive layouts may hide an otherwise configured icon when space is limited. Hero never displays one.

```yaml
type: custom:sensor-bar-card-plus
title: Icon Control
layout:
  label:
    position: left
scale:
  max:
    fixed: 3000
entities:
  - entity: sensor.power_usage
    name: Auto (entity icon)
  - entity: sensor.power_usage
    name: Explicit icon
    icon: mdi:flash
  - entity: sensor.power_usage
    name: No icon
    icon: false
```

## Scale and dynamic value sources

The Scale defines the semantic minimum and maximum for the row. By default, the minimum appears at the rail's left and the maximum at its right. Set `scale.direction: reverse` to place the maximum on the left and minimum on the right; this does not swap the numeric `min` and `max`. Use fixed bounds for a known range, or entity-backed bounds when helpers or sensors define the current range.

Entity-backed sources are live. Home Assistant state changes recalculate the relevant row; changing a source entity does not require reloading or recreating the card. This applies to `scale.min.entity`, `scale.max.entity`, `baseline.at.entity`, `target.at.entity`, `markers[].at.entity`, and `markers[].label.entity`.

### Scale and Bar Direction

Scale Direction controls where values are positioned. Bar Direction controls which side the bar fills from. They are independent:

```yaml
scale:
  min: { fixed: 0 }
  max: { fixed: 100 }
  direction: normal # normal (default) or reverse
bar:
  direction: normal # normal (default) or reverse
```

`normal` Scale Direction places the minimum on the left and maximum on the right. `reverse` places the maximum on the left and minimum on the right. The numeric meanings of `min` and `max` stay the same. Current values, Baseline, Target, Peak, Floor, Reference Markers, Needle and Paint coordinates follow Scale Direction. Baseline `above`/`below` colors and Target-above Paint describe semantic value regions, so an above region can appear physically to the left on a reversed Scale.

With `bar.direction: normal`, reveal fill starts at the physical left edge and runs toward the current value. With `reverse`, it starts at the physical right edge and runs toward the current value. Bar Direction does not move values, markers, the Scale or Paint definitions. A resolved Baseline supplies the reveal origin instead, so Bar Direction does not change Baseline reveal geometry. Bar Direction also applies to a tracking Needle. It has no effect on a full-extent Needle.

For a Scale from 0 to 100 and a value of 30:

| Scale Direction | Bar Direction | Value position | Reveal |
|---|---|---:|---|
| `normal` | `normal` | 30% | left to 30% (30% filled) |
| `reverse` | `normal` | 70% | left to 70% (70% filled) |
| `normal` | `reverse` | 30% | right to 30% (70% filled) |
| `reverse` | `reverse` | 70% | right to 70% (30% filled) |

Segment and Gradient Stop percentages are semantic positions from Scale minimum to maximum: `0%` is the minimum and `100%` is the maximum. Scale Direction automatically changes where those positions appear physically. Keep Paint definitions in semantic order; do not manually reverse Segments or Gradient Stops when reversing the Scale.

Entity sources keep the released state shorthand (`entity: sensor.temperature`). To read one top-level scalar attribute, use the structured EntitySource form `entity: { id: climate.living_room, attribute: temperature }`. A source may also use `fixed` alone as a literal or alongside an entity as its fallback. The entity state/attribute is tried first; `fixed` applies only when that dynamic value is missing, unavailable, or non-numeric. Zero is a valid dynamic value, and an out-of-Scale numeric value does not trigger fallback. Object and array attributes are not suggested by the editor, but manually entered attribute names are retained.

```yaml
scale:
  min:
    entity:
      id: climate.living_room
      attribute: temperature
    fixed: 0
  max: { fixed: 40 }
baseline:
  at:
    entity: { id: climate.living_room, attribute: temperature }
    fixed: 20
target:
  at: { fixed: 24 }
markers:
  - at:
      entity: { id: climate.living_room, attribute: temperature }
      fixed: 22
```

An entity attribute belongs inside `entity` as `{ id, attribute }`; the provisional sibling form `entity: climate.living_room` plus `attribute: temperature` is invalid. Each source reads either the entity state or one attribute.

Source units are not converted. Use entities whose numeric values already match the row's Scale/unit; an independent marker-label source can display its own unit.

### Dynamic `scale.min` and `scale.max`

When **both bounds are dynamic**, they are resolved together:

| Live sources | Effective Scale | Card Feature |
|---|---|---|
| Both usable numbers, minimum below maximum | Use the live pair | Yes |
| Either source missing, unavailable or non-numeric | Use a complete, explicitly configured valid fixed fallback pair; otherwise `0..100` | Yes |
| Both numeric, but minimum equal to or above maximum | Keep the previous valid effective Scale if available; otherwise use the complete valid fixed fallback pair, then `0..100` | Yes |

The card never combines one surviving live bound with an unrelated fallback/default bound in this two-source case. Fixed fallbacks must include **both** bounds and have minimum below maximum. Supplying only one produces a configuration warning: that single fallback cannot supply the complete pair.

```yaml
type: custom:sensor-bar-card-plus
title: Dynamic Scale
scale:
  min:
    entity: sensor.dynamic_min
    fixed: 0
  max:
    entity: sensor.dynamic_max
    fixed: 100
bar:
  fill_style: gradient
entities:
  - entity: sensor.live_value
    name: Live value
```

Here, missing live bounds use `0..100` as an explicitly configured fallback. You can choose a different complete fallback range. The Scale is not expanded automatically to include the current value.

When **only one bound is dynamic**, a usable entity value takes precedence over that bound's configured fixed fallback. An unspecified minimum defaults to 0; an unspecified maximum defaults to 100. If the resulting pair is invalid, the card uses a valid fixed/default pair, otherwise `0..100`.

```yaml
scale:
  min:
    fixed: 0
  max:
    entity: sensor.current_limit
    fixed: 3000
```

Animated transitions smooth changes in the displayed geometry. They do not represent real intermediate sensor readings; the final positions use the current resolved Scale.

### Dynamic Target and fixed fallback

For a moving threshold, use `target.at.entity`, for example a helper controlling a power limit. Its usable numeric value takes precedence over `fixed`; the fixed value is used when the entity is unavailable or non-numeric.

```yaml
type: custom:sensor-bar-card-plus
title: Dynamic Target
target:
  at:
    entity: sensor.power_target
    fixed: 65
  label:
    show: true
entities:
  - entity: sensor.power_usage
    name: Power
```

The same fixed/entity source forms apply to `baseline.at`. A supplied source object replaces that source as a whole: include the fallback in the object if you need it.

### Target values and percentage positions

A number is a value on the active Scale:

```yaml
target:
  at: 50
```

A `%` suffix means a position across the visible Scale:

```yaml
target:
  at: 50%
```

For a Scale from −100 to 100, `at: 50` places Target at value 50 (three-quarters across the rail), while `at: 50%` places it at the midpoint, value 0. A percentage Target label displays the corresponding Scale value.

The structured fixed form `at: { fixed: 50 }` also means value 50. For Target and Baseline, `at: { percent: 50 }` is another percentage form. If a source object includes several supported sources, resolution tries a usable entity value, then a fixed fallback, then the percentage. Use `at: 50%` for a simple percentage position; **do not put `50%` inside `at.fixed`**. Generic Reference Markers also accept structured `at.percent` for compatibility and for an Entity-backed percentage fallback.

With `target.enabled` omitted, a configured and resolved source shows Target automatically. `enabled: false` disables it; `enabled: true` cannot create a position if no source resolves. A shared or coincident Target marker reserves one below-lane slot. Distinct enabled Above and Below markers can reserve two below-lane slots, including while their dynamic positions are temporarily unavailable. Marker visibility is independent from Paint activation: hiding a marker does not disable its Paint, and a visible marker can remain while equality or invalid ordering suppresses Paint.

## Complete example

This card shows power in watts with a live upper limit and fixed fallback. Soft color bands use canonical `bar.paint`; directional Target Paint marks an upper-limit violation, and Peak marks the highest observed value. The second row overrides only its name and displayed decimal precision.

```yaml
type: custom:sensor-bar-card-plus
title: Power Usage
layout:
  label:
    position: above
scale:
  min:
    fixed: 0
  max:
    entity: sensor.power_limit
    fixed: 3000
bar:
  paint:
    fill_style: soft_bands
    segments:
      - from: 0%
        to: 50%
        color: '#22c55e'
      - from: 50%
        to: 80%
        color: '#facc15'
      - from: 80%
        to: 100%
        color: '#ef4444'
target:
  at:
    entity: sensor.power_target
    fixed: 2400
  label:
    show: true
    text: Limit
  when_above:
    paint:
      fill_style: solid
      color: '#dc2626'
peak:
  enabled: true
formatting:
  decimal: 0
entities:
  - entity: sensor.house_power
    name: House
  - entity: sensor.workshop_power
    name: Workshop
    formatting:
      decimal: 1
```

Both power sensors and the limit/Target sources should report compatible watt values. The displayed units come from the power sensors; no unit conversion is performed.

## Fill Styles Reference

All five fill styles apply to both presentations. Segment coordinates and automatic ends, and Gradient Stop percentage positions, work the same in both presentations. Use hex colors for Gradient Stops and for numeric color sampling with `solid_fill` on interpolated styles. Direct Bar, Segment and marker paints accept CSS colors; theme variables depend on the active Home Assistant theme.

| `fill_style` | Description | Card Feature |
|---|---|---|
| `solid` | One solid fill color; best for simple status or branded accents | Yes |
| `gradient` | Smooth color transition across the whole visible rail, using `bar.gradient_stops` | Yes |
| `bands` | Distinct Segment colors with hard boundaries | Yes |
| `soft_bands` | Mostly distinct bands, with short smooth blends where neighboring bands have enough room | Yes |
| `band_gradient` | The Segment color sequence becomes one continuous gradient | Yes |

`bands` is the default when no fill style, palette or color-only configuration selects another style, retaining the original card's band-based behavior. A color configured alone selects a solid bar unless an explicit fill style or palette is inherited. With an explicit style/palette, `bar.color` supplies its solid color and remains the sampling fallback used by `solid_fill`; it does not add stops to an ordinary `bands` gradient. Set `bar.fill_style` explicitly if you want a particular style.

### Fill style details

Paint is laid out across the full semantic Scale and follows Scale Direction. Reveal fill runs from its configured origin to the current value: Bar Direction chooses the physical left or right edge when no resolved Baseline is active, while Baseline supplies a semantic origin when active. A Needle shows the full colored rail by default. Choose `bar.needle.fill_extent: value` to keep the reveal. Legacy `color_mode` aliases are listed under [compatibility](#legacy-compatibility-and-migration).

#### `gradient`

`gradient` blends smoothly between colors positioned across the visible rail. Without custom stops it uses the built-in green/orange/red gradient.

`bar.gradient_stops[].pos` is always a semantic percentage from Scale minimum (`0`) to maximum (`100`). A bare `pos: 50` and `pos: 50%` both mean the midpoint, regardless of Scale values. Scale Direction projects those positions onto the rail, so reversing the Scale reverses the physical Gradient. **This differs from Segment boundaries**, where a bare number is a Scale value. To place colors using Scale values, use Segments with `band_gradient` instead. Do not reverse Gradient Stop definitions manually when reversing the Scale.

```yaml
type: custom:sensor-bar-card-plus
title: Gradient Fill
bar:
  fill_style: gradient
  gradient_stops:
    - pos: 0
      color: '#2563eb'
    - pos: 50
      color: '#06b6d4'
    - pos: 100
      color: '#ef4444'
scale:
  min:
    fixed: 0
  max:
    fixed: 100
entities:
  - entity: sensor.power_usage
    name: Sensor
```

Needle variant:

```yaml
bar:
  fill_style: gradient
  needle: true
```

#### `bands`

Compatibility name: `severity`

`bands` gives each configured range its own color, with an abrupt change at a shared boundary. Authored ranges define Segment coverage; runtime Paint can also show color outside those authored intervals. The first Segment color extends to the rail start and the last extends to the rail end. Between separated Segments, the CSS gradient interpolates from the previous color to the next across the gap. No `bar.color` stop is inserted into these gaps. Adjacent Segments retain a hard boundary.

```yaml
type: custom:sensor-bar-card-plus
title: Bands Fill
layout:
  label:
    position: left
    width: 160
bar:
  fill_style: bands
  segments:
    - from: 0%
      to: 30%
      color: '#22c55e'
    - from: 30%
      to: 60%
      color: '#facc15'
    - from: 60%
      to: 85%
      color: '#f97316'
    - from: 85%
      to: 100%
      color: '#ef4444'
scale:
  min:
    fixed: 0
  max:
    fixed: 100
target:
  at:
    fixed: 65
  label:
    show: true
entities:
  - entity: sensor.power_usage
    name: Sensor
```

Needle variant:

```yaml
bar:
  fill_style: bands
  needle: true
```

#### `soft_bands`

`soft_bands` uses the same ranges as `bands`. Colors stay mostly distinct, with a short smooth blend between neighboring ranges when both are wide enough. Narrow ranges retain a hard boundary rather than being swallowed by the blend.

```yaml
type: custom:sensor-bar-card-plus
title: Soft Bands Fill
bar:
  fill_style: soft_bands
  segments:
    - from: 0%
      to: 30%
      color: '#22c55e'
    - from: 30%
      to: 60%
      color: '#facc15'
    - from: 60%
      to: 85%
      color: '#f97316'
    - from: 85%
      to: 100%
      color: '#ef4444'
scale:
  min:
    fixed: 0
  max:
    fixed: 100
entities:
  - entity: sensor.power_usage
    name: Sensor
```

Needle variant:

```yaml
bar:
  fill_style: soft_bands
  needle: true
```

#### `band_gradient`

Compatibility name: `severity_gradient`

`band_gradient` turns the Segment color sequence into one smooth gradient rather than keeping separate bands. For a list of two or more ranges, the first color starts at the first range's `from`, the last color reaches the last range's `to`, and intermediate colors sit at their range midpoints. Segment boundaries can use Scale values or percentages, as explained below.

```yaml
type: custom:sensor-bar-card-plus
title: Band Gradient Fill
bar:
  fill_style: band_gradient
  segments:
    - from: 0%
      to: 20%
      color: '#22c55e'
    - from: 20%
      to: 35%
      color: '#84cc16'
    - from: 35%
      to: 50%
      color: '#eab308'
    - from: 50%
      to: 65%
      color: '#f59e0b'
    - from: 65%
      to: 80%
      color: '#f97316'
    - from: 80%
      to: 100%
      color: '#ef4444'
scale:
  min:
    fixed: 0
  max:
    fixed: 100
entities:
  - entity: sensor.power_usage
    name: Sensor
```

Needle variant:

```yaml
bar:
  fill_style: band_gradient
  needle: true
```

#### `solid_fill`

`bar.solid_fill: true` uses the color at the current value to color the whole visible fill.

Use it with a multicolor style when you want the fill to change color as the value changes, rather than showing several colors at once. Baseline-side colors and Target's exceeded color still apply over that sampled ordinary color.

```yaml
type: custom:sensor-bar-card-plus
title: Sampled Solid Fill
bar:
  fill_style: bands
  solid_fill: true
  segments:
    - from: 0%
      to: 50%
      color: '#22c55e'
    - from: 50%
      to: 100%
      color: '#ef4444'
scale:
  min:
    fixed: 0
  max:
    fixed: 100
entities:
  - entity: sensor.power_usage
    name: Sensor
```

With `bands`, this uses the current band color; with gradient styles it uses the blended color at the value's position. Leave `solid_fill` off to show the normal multicolor fill.

Needle variant:

```yaml
bar:
  fill_style: bands
  solid_fill: true
  needle: true
```

#### Segment boundaries

Each `bar.segments[]` boundary has its own coordinate meaning. A plain number is a value on the active scale; a string with a `%` suffix is a semantic percentage from the resolved Scale minimum (`0%`) to its maximum (`100%`). You can mix the two forms within one segment or across a list. Scale Direction changes their physical placement automatically; do not reverse Segment definitions manually.

```yaml
type: custom:sensor-bar-card-plus
title: Mixed Segment Coordinates
bar:
  fill_style: bands
  segments:
    - from: 0
      to: 1000
      color: '#22c55e'
    - from: 1000
      to: 75%
      color: '#facc15'
    - from: 75%
      to: 100%
      color: '#ef4444'
scale:
  min:
    fixed: 0
  max:
    fixed: 3000
entities:
  - entity: sensor.power_usage
    name: Power
```

Here, the first segment ends at value `1000`; the next ends at 75% of the visible Scale (value `2250`). The coordinate choice is independent for each `from` and `to`. A range such as `from: 20%` to `to: 70` is also valid when the chosen Scale makes those endpoints ordered.

Practical range rules:

- Supply `from` and `color` for every Segment. An omitted `to` ends at the next valid Segment's configured `from`, or the visible Scale maximum for the last Segment.
- Use ordered, non-overlapping ranges within the visible Scale. Contiguous ranges can meet at a shared boundary.
- Segment coverage and runtime Paint are distinct. For `bands`, the first/last colors extend to the rail edges and colors interpolate across gaps. `soft_bands` adds a short transition around a previous Segment end when neighboring ranges are wide enough; transition width is independent of the gap width. `band_gradient` uses Segment colors as anchors in one continuous gradient.
- Resolved ranges must remain ordered (`from < to`) on the active Scale. Mixed absolute/percentage coordinates are valid when their resolved endpoints are ordered; a Dynamic Scale can change that ordering. A Segment that resolves crossed or equal is suppressed for that Scale update rather than swapped or emitted as reversed Paint stops.
- Overlaps have no supported winner/precedence rule. Avoid overlapping authored ranges rather than relying on incidental output.
- Entity-backed boundaries are unsupported, including entity sources with fixed fallbacks. Use numbers or percentage strings.
- Malformed percentages cause the affected Segment to be ignored with a warning. Do not rely on out-of-range percentages or malformed ranges for special paint effects.

The Visual Editor shows configured Segment coverage separately from undefined ranges. Undefined ranges use a checkerboard preview, and an Undefined row can prepare a new Segment with those missing boundaries. This editor preview describes authored coverage; runtime Paint still follows the selected fill style, as described above.

#### Backward compatibility: `bar.segment_space` (deprecated)

`bar.segment_space` remains accepted for configurations written against older versions, but it is deprecated and is not the recommended way to write new segments. It controls the interpretation of bare numeric boundaries only:

- `segment_space: percent` keeps bare numbers as percentages of the visible bar.
- `segment_space: scale` keeps bare numbers as values on the active scale.
- An explicit `%` suffix always means a percentage, with either legacy setting.

New YAML should omit `segment_space` and add `%` wherever a percentage boundary is intended. The Visual Editor preserves an authored `segment_space` hint through unrelated edits, but does not add or remove that legacy hint when editing Segments. Legacy `severity` values remain percentage-based.

For example, this older form retains percentage semantics for its bare numbers:

```yaml
bar:
  segment_space: percent
  segments:
    - from: 0
      to: 50
      color: '#22c55e'
    - from: 50
      to: 100
      color: '#ef4444'
```

#### `solid`

Compatibility name: `single`

`solid` uses one fixed fill color regardless of value.

```yaml
type: custom:sensor-bar-card-plus
title: Solid Fill
bar:
  fill_style: solid
  color: '#14b8a6'
scale:
  min:
    fixed: 0
  max:
    fixed: 100
entities:
  - entity: sensor.power_usage
    name: Sensor
```

## Needle

Simple form:

```yaml
bar:
  needle: true
```

For a tracking fill, enable **Needle** and choose **Fill extent → To value** in the Card, Entity or Tile Feature editor.

```yaml
bar:
  needle:
    show: true
    fill_extent: value
    color: '#ffffff'
```

- **Full** (`full`, default) paints the entire Scale. Only the Needle moves. This preserves existing gauges.
- **To value** (`value`) uses the ordinary fill edge and Target Paint rules. The Needle follows the edge through updates. Bar Direction selects the physical origin. Scale Direction determines the reading’s position in both modes.
- `needle: true` selects white and Full. `needle: false` keeps ordinary fill without a Needle. Expanded Entity settings inherit omitted fields from the Card independently. **Inherit** on Fill extent clears just that override. **Inherit card settings** clears the local Needle group.
- `color` sets the Needle body and glow. The card adds a light or dark edge. Check contrast against the chosen Paint.
- Both modes support `solid`, `gradient`, `bands`, `soft_bands`, `band_gradient` and `solid_fill`. Bar opacity does not fade the Needle.
- A resolved Baseline suppresses the Needle. An unresolved dynamic Baseline without a usable fallback allows it to appear.

## Baseline

Use `baseline` when the fill should start from a semantic reference point. Without a resolved Baseline, `bar.direction` chooses the physical edge where reveal fill starts. With a resolved Baseline, the fill starts at the projected Baseline position and `bar.direction` does not affect its geometry.

The visible fill spans Baseline to the current value, extending either way as needed. Scale Direction projects both semantic positions onto the rail; values greater than Baseline may appear physically to its left on a reversed Scale. At equality there is no visible fill interval. Colors and markers still use the full Scale; Baseline does not restart a gradient or change what a Scale value means. This is useful for import/export, charge/discharge and other bidirectional values.

An active resolved Baseline also has a thin persistent line at its position, including when value equals Baseline and the fill has zero width. The line uses theme-derived coloring; its visibility depends on the surrounding colors. There is no separate indicator configuration.

With `baseline.enabled` omitted, a resolved configured source activates Baseline automatically. `false` disables it. If neither an entity nor its fallback provides a usable value, Baseline is inactive and reveal fill starts from the physical edge selected by `bar.direction`; the Baseline indicator disappears and a configured Needle can then appear.

### Structured baseline configuration

Recommended baseline syntax uses the structured form:

```yaml
baseline:
  at:
    fixed: 0
```

Dynamic baselines use the same structure:

```yaml
baseline:
  at:
    entity: sensor.dynamic_baseline
```

Use `at: { entity: sensor.dynamic_baseline, fixed: 0 }` when you want a fixed fallback. A numeric `baseline.at` is a Scale value; a percentage string such as `50%` is a semantic position from Scale minimum to maximum, projected according to Scale Direction. Use percentage strings directly under `at`, not inside `fixed`. Legacy numeric shorthand remains accepted; see [compatibility](#legacy-compatibility-and-migration).

Both the standalone Card and Card Feature Visual Editors use one Baseline Value field accepting a number such as `25` or a Scale percentage such as `25%`, alongside optional Entity and Attribute controls. Entity/Attribute remains primary when it resolves; the Value is retained as a fixed or percentage fallback. Per-entity Card settings inherit the card source until edited. Both editors read and write the existing Baseline YAML forms; no new configuration key is required.

### Centered zero baseline

```yaml
type: custom:sensor-bar-card-plus
title: Grid Flow
bar:
  fill_style: gradient
scale:
  min:
    fixed: -3000
  max:
    fixed: 3000
baseline:
  at:
    fixed: 0
entities:
  - entity: sensor.grid_power
    name: Grid
```

### Off-center baseline

```yaml
type: custom:sensor-bar-card-plus
title: Off-center baseline
bar:
  fill_style: band_gradient
  segments:
    - from: 0%
      to: 30%
      color: '#22c55e'
    - from: 30%
      to: 70%
      color: '#facc15'
    - from: 70%
      to: 100%
      color: '#ef4444'
scale:
  min:
    fixed: -2000
  max:
    fixed: 5000
baseline:
  at:
    fixed: 500
entities:
  - entity: sensor.net_power
    name: Net Power
```

### Percentage baseline

On the −100 to 100 Scale below, `50%` is the midpoint, value 0. A percentage Baseline follows that relative position if the Scale changes.

```yaml
type: custom:sensor-bar-card-plus
title: Midpoint Baseline
bar:
  fill_style: gradient
scale:
  min:
    fixed: -100
  max:
    fixed: 100
baseline:
  at: 50%
entities:
  - entity: sensor.power_flow
    name: Flow
```

### Baseline colors and overrides

`baseline.below.color` colors the full Scale region below Baseline; `baseline.above.color` colors the region above it. If a side is not configured, the ordinary fill style remains on that side. Only the part between Baseline and the current value is revealed.

These colors stay tied to their side of the Scale. With `bar.solid_fill: true`, they still appear over the sampled ordinary fill color rather than being replaced by it.

#### Above-baseline color only

```yaml
type: custom:sensor-bar-card-plus
title: Battery Bias
bar:
  fill_style: gradient
scale:
  min:
    fixed: -3200
  max:
    fixed: 3200
baseline:
  at:
    fixed: 0
  above:
    color: '#34d399'
entities:
  - entity: sensor.home_battery_power
    name: Battery
```

#### Above and below baseline colors

```yaml
type: custom:sensor-bar-card-plus
title: Bidirectional Override
bar:
  fill_style: gradient
scale:
  min:
    fixed: -3200
  max:
    fixed: 3200
baseline:
  at:
    fixed: 0
  above:
    color: '#34d399'
  below:
    color: '#ef4444'
entities:
  - entity: sensor.home_battery_power
    name: Battery
```

### Target and baseline interaction

Target uses the same Scale and does not move the fill origin. Canonical Target Paint activates only when the reading strictly violates the corresponding directional threshold. In Fill mode, an activated Above layer paints the revealed intersection above its threshold; Below does the same below its threshold. Target Paint appears above ordinary Bar and Baseline layers. Legacy `target.when_exceeded.fill_color` retains its established Fill-mode behavior without the violation gate: if a Baseline-to-value interval includes positions above Target, that portion receives the legacy upper color even when the reading remains below Target. A full-extent Needle uses strict gating for canonical and legacy Target Paint alike, with color clipped to the threshold-to-reading interval. See [Directional Paint behavior](#directional-paint-behavior).

```yaml
type: custom:sensor-bar-card-plus
title: Target And Baseline Interaction
bar:
  fill_style: band_gradient
  segments:
    - from: 0%
      to: 30%
      color: '#22c55e'
    - from: 30%
      to: 70%
      color: '#facc15'
    - from: 70%
      to: 100%
      color: '#ef4444'
scale:
  min:
    fixed: -100
  max:
    fixed: 100
target:
  label:
    show: true
  when_exceeded:
    fill_color: '#fb7185'
baseline:
  at:
    fixed: 0
entities:
  - entity: sensor.power_flow
    name: Target above baseline
    target:
      at:
        fixed: 28
```

### Dynamic baseline

An entity-backed Baseline moves live when its Home Assistant state changes. The fill origin and persistent indicator move with it; no reload is needed. A usable `entity` value takes precedence over `fixed`, which is the fallback. If neither resolves, the inactive behavior described above applies. `bar.animated` controls visual transitions as it does for other value changes; there is no separate animated-Baseline option.

```yaml
type: custom:sensor-bar-card-plus
title: Dynamic baseline
bar:
  fill_style: gradient
scale:
  min:
    fixed: -3000
  max:
    fixed: 3000
baseline:
  at:
    entity: sensor.dynamic_baseline
    fixed: 0
entities:
  - entity: sensor.grid_power
    name: Grid
```

## Target Marker

### Shared and directional thresholds

`target.at` is the shared threshold. `target.when_above.at` and `target.when_below.at` optionally provide independent upper and lower thresholds. Each source can use fixed values, Scale percentages, entity state/attributes, or the existing fixed/percentage fallbacks. Source selection follows this order: entity directional, entity shared, card directional, then card shared. Once selected, an authored source replaces the inherited source as a whole; within it, a usable entity value takes precedence over fixed, then percentage fallback. An unavailable directional source uses only its own configured fallbacks and does not silently switch to the shared threshold.

The directional `marker` objects configure each marker independently using the existing Target marker appearance, visibility, and label options. A shared threshold produces one marker. A single configured direction produces one marker; distinct directional thresholds can produce two. Coincident thresholds produce one marker, preferring the Above marker when both are enabled. Invalid ordering (lower threshold greater than upper) retains the markers but suppresses both Target Paint overlays. Equality is valid. The comparison uses resolved Scale values before physical projection, so Scale Direction does not change ordering. Target retains its existing marker-lane reservation behavior.

### Directional Paint behavior

The Fill rules below also apply to a tracking Needle. Canonical Above and Below Paint uses a strict threshold violation. In Fill mode, the activated paint is clipped to the intersection of occupied/revealed fill and the corresponding permanent Scale region. With a full-extent Needle, it is clipped to the threshold-to-current-reading interval. Equality activates neither direction. Invalid lower/upper ordering suppresses both directional Target layers.

| Input and mode | When Paint activates | Painted region |
|---|---|---|
| Canonical Above/Below Paint, Fill | Above only when current value is strictly above the upper threshold; Below only when strictly below the lower threshold. | Intersection of revealed fill with threshold-to-Scale-edge region. |
| Canonical Above/Below Paint, full-extent Needle | Above only strictly above; Below only strictly below. | Only the interval between threshold and current value. |
| Legacy upper Target overlay, Fill | Retains the released behavior without a current-value violation gate. | Revealed portion above Target, including where a Baseline-origin reveal extends above Target while the reading is below it. |
| Legacy upper Target overlay, full-extent Needle | Strict violation gate, same as canonical Above Paint; equality does not activate it. | Only the interval from Target to current reading while above Target. |

Legacy Fill-mode compatibility applies to released `target.when_exceeded.fill_color` and `above_target_color` forms. Existing YAML does not need migration to retain that behavior. New configuration should use `target.when_above.paint` / `target.when_below.paint`. `target.color` remains marker color.

Target marks a fixed value, a live entity-backed threshold, or a percentage position on the Scale. See [Target values and percentage positions](#target-values-and-percentage-positions) for the difference between `at: 50` and `at: 50%`, and supported source/fallback forms.

Simple fixed target:

```yaml
target: 65
```

Structured fixed target:

```yaml
target:
  at:
    fixed: 65
  color: '#dbe4ee'
  label:
    show: true
```

Structured entity target:

```yaml
target:
  at:
    entity: sensor.dynamic_target
    fixed: 65
```

Target shape:

```yaml
target:
  at:
    fixed: 65
  shape: triangle
```

Percentage target:

```yaml
target:
  at: 50%
```

Supported Target configuration includes:

- A shared `target.at` threshold, or independent `target.when_above.at` and `target.when_below.at` sources. Sources can be fixed, percentage, or entity-backed with configured fallbacks.
- Independent `target.when_above.marker` and `target.when_below.marker` appearance and visibility settings. Shared or coincident thresholds can show one marker; distinct thresholds can show two. Target markers support Diamond (default) and Triangle shapes.
- Canonical `target.when_above.paint` and `target.when_below.paint`. Each side activates only on a strict threshold violation; equality activates neither. Invalid lower/upper ordering is diagnosed, suppresses both Target Paint layers, and retains normally visible markers.
- Legacy `target.when_exceeded.fill_color` / `above_target_color` compatibility. Fill mode retains its released upper-overlay behavior; a full-extent Needle applies strict violation gating to legacy and canonical Target Paint.
- Optional Target labels using text, value, and unit components.

The Visual Editors organize these controls as **Shared Target**, **Above Target**, and **Below Target**. Shared settings supply threshold and marker defaults, while directional sections expose their optional threshold, independent marker settings, and Paint. At Entity scope, omitted settings inherit from the Card until edited.

Migration note: The default Target marker is a diamond, making it easier to distinguish from Floor. To retain the previous triangle, set `target.shape: triangle`.

### Target labels and exceeded fill

A Target label is hidden by default. Enable it with `target.label.show`; the label can compose optional text, formatted value, and the row unit. Numeric precision inherits `formatting.decimal` unless `target.label.precision` is set. The established `target.label.decimal` alias remains supported.

~~~yaml
target:
  at:
    fixed: 55
  label:
    show: true
    text: Limit
    show_value: true
    show_unit: true
    precision: 1
~~~

`target.when_exceeded.fill_color` is a legacy upper-Target color input. Its Fill-mode reveal behavior remains compatible, including Baseline-origin fills; a full-extent Needle follows strict violation gating. New configuration should use `target.when_above.paint`. See [Directional Paint behavior](#directional-paint-behavior).

~~~yaml
target:
  at:
    entity: sensor.power_target
  when_exceeded:
    fill_color: '#dc2626'
~~~

## Peak Marker

```yaml
peak:
  enabled: true
  color: '#fde68a'
  window: today
  label:
    show: false
```

Peak is the maximum numeric value in the configured Home Assistant history window. The result can be recovered after a reload or card recreation when the necessary Recorder history or statistics are available. Its shape is a fixed triangle; configure its direction, not its shape. `window` defaults to `today`. Peak is hidden by default (`enabled: false`).

## Floor Marker

```yaml
floor:
  enabled: true
  color: '#888888'
  window: yesterday
  label:
    show: true
    decimal: 1
```

Floor is the minimum numeric value in the configured Home Assistant history window. It shares the below marker lane with Target. Like Peak, its shape is a fixed triangle and it is hidden by default.

## Generic Reference Markers

Use `markers:` for configured reference points rather than tracked highs/lows. A marker's `at` controls its position; optional `label.entity` supplies independent numeric or textual label content. Neither source converts values between units.

The Card and Card Feature Visual Editors use a direct Value field for a fixed reference or Scale percentage (`25` or `25%`), with optional Entity and Attribute controls. Entity/Attribute remains primary when it resolves; the configured fixed or percentage fallback is retained and used if it cannot. The `%` suffix denotes a Scale percentage and is separate from the Home Assistant entity's unit.

### Position sources

`at` accepts a finite Scale value (`75` or `{ fixed: 75 }`), a semantic percentage string such as `35%`, an entity ID, or a source object. Use scalar `at: 35%` when percentage is the only position source. Runtime also accepts `{ percent: 35 }`; when Entity/Attribute and a percentage fallback coexist, the supported structured form is:

```yaml
at:
  entity:
    id: sensor.limit
    attribute: position
  percent: 35
```

A usable Entity/Attribute value takes precedence over the percentage fallback. The Visual Editor writes percentage-only positions as scalar strings such as `at: 35%`, and retains structured `at.percent` when it is an Entity/Attribute fallback. Percentages must be from `0%` through `100%`; Scale Direction projects them onto the rail.

Percentage labels show the corresponding value on the effective Scale. Finite fixed/live values outside the Scale remain valid: the shape clamps to the nearest rail endpoint while its label retains the actual value. If no position resolves, the shape and label hide until recovery; an accepted marker still reserves its lane slot.

### Lanes, shapes and visibility

`lane: above` selects the lane immediately above the rail; `lane: below` selects the lane immediately below it. Inward directional shapes point into the rail; outward shapes point away. Labels occupy space outside the rail. Circle and diamond look the same in either direction.

Generic markers support `circle`, `diamond`, `triangle`, `chevron`, `arrow` and `pin`. Defaults are a visible circle in the below lane, inward direction, color `#888888`, and a hidden label. Target supports diamond/triangle only; Peak and Floor are triangles with configurable direction.

`show_marker: false` hides only the glyph. A configured label can remain at the same anchor, and lane capacity/label space remain reserved. Use this for an information label without a visible shape.

Each lane holds **four markers total**, including participating built-ins: Peak uses one above slot; Floor and configured/enabled Target each use one below slot. Without built-ins, up to four generic markers fit in each lane. There is no separate global generic-marker limit.

An enabled Target reserves a slot for a usable fixed value, a valid percentage source, or a configured entity or attribute source. A live source keeps its reservation while the reading is unavailable. An invalid fixed value without a usable source leaves the slot available. A `fixed` value supplied as a mapping or a list is ignored.

Generic markers are considered in list order. A full lane skips excess markers without moving them to the other lane; later markers in the other lane are still considered. Skipped entries remain editable and produce a capacity warning. Malformed entries do not consume capacity. Accepted markers keep their slot while a source is temporarily unresolved or their glyph is hidden.

At card scope, the list is inherited by each row. `entities[].markers` replaces that list rather than merging; `markers: []` clears it for that row.

Actual Stacks also inherit the Card list. `stacks[].markers` replaces it, and an empty list clears it. Each actual Stack applies the four-marker limit to its own lanes. Enabled directional Targets and Floor reserve below slots. Peak reserves an above slot. Peak and Floor require a local reference to reserve space. A configured label on an admitted marker reserves space even when its glyph is hidden or its anchor is temporarily unavailable. Capacity warnings reflect the affected bar's effective settings, including when a Stack rejects an inherited marker. Proportional Stacks suppress all markers and request no Peak or Floor history. A locally configured, enabled Target on a proportional Stack produces an applicability warning even when the fixed value is unusable. Inherited Targets stay quiet on the dashboard.

### Example

This combines built-in and generic references in both lanes:

```yaml
type: custom:sensor-bar-card-plus
scale:
  min: { fixed: 0 }
  max: { fixed: 100 }
target:
  at: 50%
  label: { show: true, text: Target }
peak:
  enabled: true
floor:
  enabled: true
markers:
  - at: 35%
    lane: above
    shape: diamond
    color: "#4488CC"
    label:
      show: true
      text: Prediction
      show_value: true
      show_unit: true
      precision: 0
  - at:
      entity: sensor.warning_threshold
      fixed: 75
    lane: below
    shape: circle
    color: "#F59E0B"
    label:
      show: true
      text: Trigger
      show_value: false
      show_unit: true
entities:
  - entity: sensor.grid_power
```

### Labels

`label.show: true` enables a label; `label.entity` alone does not. The label combines optional `text`, a value (`show_value`, default true), and a unit (`show_unit`, default true). If no component has displayable content, no label is shown.

Without a valid `label.entity`, the label uses the resolved marker-position value and row unit. With a valid independent entity, it uses that entity's state and `unit_of_measurement`; the entity never changes marker position. Numeric content uses `label.precision`, otherwise the row's `formatting.decimal`. Ordinary text states such as `Charging` are displayed as text.

If the label entity is missing, empty, `unknown` or `unavailable`, its value and unit are omitted; configured static text may remain. An invalid label entity is ignored with a warning, falling back to the normal position value and row unit. Source changes update live.

Generic, Peak and Floor labels also accept `label.decimal`; Target retains `target.label.decimal`. Prefer `precision` in new configurations. Use `show_unit: false` to omit units; the former generic label `unit` option is unsupported.

In the standalone card, nearby labels may overlap and are not automatically stacked. Where pointer hover is available, hovering a marker or its label raises the associated label above other labels. Shorter labels or more widely spaced reference points can improve readability.

### Compact Card Feature marker labels

Target, Peak, Floor and Reference Markers use the same label configuration in both presentations. Card Feature labels occupy compact above/below lanes in both Bottom and Inline placement and use the marker's effective color. Reference `show_marker: false` and independent `label.entity` content are supported.

At limited width, a label falls back from its full configured text/value/unit to the configured value/unit, then hides if that still cannot fit. Static text-only labels may show an ellipsis; numeric values and enabled units are never truncated. Glyphs stay at their configured anchors, and full resolved marker information remains in the accessible description. Configured label-lane space stays reserved through temporarily unavailable label or anchor sources. There is no hover promotion or label interaction.

### Independent information labels

A fixed endpoint can anchor a label that follows a separate numeric or textual sensor:

```yaml
markers:
  - at:
      fixed: 100
    show_marker: false
    lane: above
    label:
      show: true
      text: Daily energy
      entity: sensor.daily_energy
      precision: 1
  - at: 0%
    show_marker: false
    lane: below
    label:
      show: true
      entity: sensor.battery_status
```

The first label could display `Daily energy 12.4 kWh`; the second could display `Charging`. Both still count toward their lane capacity and retain normal label placement and endpoint clamping.

## Formatting

The standalone card handles four related display concerns:

- decimal precision
- unit override
- tight time units like `43s` or `4h`
- `?` with the effective unit for `unknown` and `unavailable` readings, plus custom text pass-through

For a Card Feature, `formatting` applies to marker labels, the unknown-reading placeholder and the accessible value description; the parent Tile controls its own primary-value display. Independent Reference label entities retain their own unit.

### Decimal Precision

Use `formatting.decimal` to display exactly how many fractional digits are shown per row, including trailing zeroes. Values are rounded to that precision. When omitted, numeric values use Home Assistant's locale-aware default of up to two fractional digits; for example, `1234.567` displays as `1,234.57` with comma-decimal formatting. Set `formatting.decimal: 3` to retain all three fractional digits.

For example, `decimal: 2` displays `42` as `42.00` and `100.8` as `100.80`.

```yaml
type: custom:sensor-bar-card-plus
title: Decimal Places
layout:
  label:
    position: left
    width: 160
scale:
  min:
    fixed: 0
  max:
    fixed: 40
entities:
  - entity: sensor.temperature
    name: No decimal (0)
    formatting:
      decimal: 0
  - entity: sensor.temperature
    name: One decimal (1)
    formatting:
      decimal: 1
  - entity: sensor.temperature
    name: Two decimals (2)
    formatting:
      decimal: 2
  - entity: sensor.temperature
    name: Raw (no decimal set)
```

### Unit Override

Omit `formatting.unit` for Automatic at Card or Feature level. An Entity or Stack inherits the Card's complete Unit setting until you supply a local one. Supplying a local source replaces both the parent source and its fallback. Precision inherits independently. The flat `unit` alias still works.

A plain string is always literal text, even `sensor.symbol`. To read that Entity's state, use `formatting: {unit: {entity: sensor.symbol}}`. To read an Attribute with a fixed fallback, use the following fragment.

```yaml
formatting:
  unit:
    entity: {id: sensor.meter, attribute: energy_unit}
    fixed: kWh
```

The Card trims the live text. Missing or unavailable sources, blank strings, `unknown`, `unavailable` and non-string values fall back to the fixed text, then to Automatic. Changes take effect independently of the numeric reading. In the editor, enter text under **Unit**, choose **Unit entity** and optionally **Unit attribute**. Removing the Entity keeps your fixed text. Clear both fields to restore inheritance or Automatic.

- Ordinary bars automatically use the primary Entity's unit. The effective unit also applies to Ranges and applicable Marker labels. An independent Reference Marker label retains its own source unit. The Tile Feature uses its own formatting for its accessible description and applicable labels. The parent Tile controls its primary display.
- Stacks infer a common unit from participating Components. A usable explicit unit, including a fixed fallback, asserts compatibility for the existing Stack and capacity calculations. Only choose it if the numbers are already comparable. When an override disappears, normal compatibility checks resume. Conflicting known Component units can suppress the aggregate and composition. Component readings retain their own source metadata. Utilization remains a percentage.
- Changing Unit never rescales a number. A reading of 1200 with Unit `kW` displays as `1200 kW`. Use a source already expressed in the intended unit.

The following example uses fixed text for two separate Entities.

```yaml
type: custom:sensor-bar-card-plus
entities:
  - entity: sensor.solar_power
    name: Solar
    formatting:
      unit: W
  - entity: sensor.daily_energy
    name: Today
    formatting:
      unit: kWh
```

### Tight Time Units

Time units `h`, `m`, and `s` render tight, for example `43s` and `4h`, instead of showing an extra space.

```yaml
type: custom:sensor-bar-card-plus
title: Tight Time Unit - Seconds
bar:
  fill_style: solid
  color: '#2563eb'
scale:
  min:
    fixed: 0
  max:
    fixed: 60
entities:
  - entity: sensor.response_time
    name: Response time
    formatting:
      unit: s
```

### Text States

The standalone card and Card Feature display `?` for `unknown` and `unavailable` readings, with the configured or entity unit when known (for example, `? kW`). Custom text states display without a unit. The Card Feature hides its bar for missing, unknown, unavailable or nonnumeric readings. Independent Reference label entities can still supply textual content while the primary entity is numeric.

```yaml
type: custom:sensor-bar-card-plus
title: Unknown And Unavailable
bar:
  fill_style: bands
  segments:
    - from: 0%
      to: 50%
      color: '#22c55e'
    - from: 50%
      to: 100%
      color: '#ef4444'
layout:
  label:
    position: left
entities:
  - entity: sensor.status_unknown
    name: Unknown
  - entity: sensor.status_unavailable
    name: Unavailable
```

## Interaction and error behavior

Use **Tab** to focus an Entity row with a Tap action and **Enter** or **Space** to activate it. The button uses the row's `name` or Home Assistant friendly name, even when the layout hides the label. With neither name available, it uses the Entity ID and includes the Attribute if configured. The reading stays out of the button name. Give rows that show different Attributes of the same Entity distinct names.

Keep pressing **Tab** to reach the row's enabled **Hold** and **Double Tap** buttons. Each appears on keyboard focus with its target name. Press **Enter** or **Space** once to run that action. You can reach these buttons even if Tap is set to **None**. **Shift+Tab** moves back through the same controls.

Standalone entity rows use Home Assistant's native action configuration through `tap_action`, `hold_action`, and `double_tap_action`. SBCP does not define a separate action schema. By default, tapping opens Home Assistant's more-info dialog; hold and double-tap actions default to `action: none`. Card-level actions apply to rows, and an entity can override an action for its row. Setting an action to `none` explicitly disables it. For example:

```yaml
tap_action:
  action: more-info
hold_action:
  action: none
double_tap_action:
  action: none
entities:
  - entity: sensor.room_temperature
    tap_action:
      action: none
```

The Card Feature does not accept these row-action options: the parent Home Assistant Tile owns its interactions.

If the row's entity cannot be found, the card shows an error in that row; other rows continue to render. An existing entity whose state is `unknown` or `unavailable` displays the [formatting placeholder](#text-states).

### Stack and Component actions

Both actual and proportional Stacks accept Home Assistant action objects. Configure `tap_action`, `double_tap_action` and `hold_action` on a Stack or on each entry in its `components` list. Each gesture uses the first definition in its row below.

| Where you press | Lookup order | Tap when omitted everywhere |
|---|---|---|
| An Entity or Attribute Component | Component → Stack → Card | More Info for the source Entity |
| A fixed number, percentage or Available Component | Component → Stack → Card | None |
| The Stack name, icon or empty track | Stack → Card | None |

Hold and Double Tap default to None everywhere. A Component press triggers at most one action. A local `tap_action: {action: none}` blocks an inherited Tap and leaves the other gestures unchanged. To restore inheritance, remove the field or choose **Default** under **Actions** in the Visual Editor. The default shown in a selector updates when a parent action changes.

For More Info, an explicit `entity` inside the action wins. Without one, a Component uses its source Entity, including when it reads an Attribute. Specify a target for More Info on a Stack, fixed value or Available segment. The Card’s single-row `entity` never supplies that target. See the [solar array example](examples.md#stack-actions-for-solar-arrays).

Hold starts at 500 ms. When Double Tap is enabled, the Card waits up to 250 ms for another tap on the same Component or Stack surface. Use **Tab** to focus a Tap action and **Enter** or **Space** to invoke it. Give Components distinct names so they are easy to identify. These controls work with the Legend off.

Within a Stack, **Tab** visits the enabled Tap targets first, then the Stack's secondary buttons and those of each painted Component. For example, **Hold · Power / Grid** runs the Grid Component's effective Hold action with one **Enter** or **Space**. Hidden, Excluded, zero-width and fully clipped Components have no action buttons.

The hit area follows the segment during animation. Keyboard focus temporarily shows the Component at full opacity above Range fills so its focus indicator stays visible. Moving focus restores the configured Paint. Hidden and Excluded Components have no active segment. A gap left by Hidden belongs to the Stack. After exclusion, a segment that moves into the space receives the press. Legend controls only change selection or visibility.

## Universal Messages

The standalone Card and Tile Feature show active configuration and runtime diagnostics in a shared **Messages** area at the bottom of their content. It is absent when there are no messages and collapsed by default. Its disclosure header shows an icon and count only for severities with active messages. The Needle controls explain why a resolved Baseline takes precedence. This expected behaviour creates no dashboard warning. Each message identifies the affected entity and configuration, explains the problem, and describes the fallback or consequence. Messages update as runtime state changes and clear when the issue recovers; ordinary sensor unavailability remains inline and does not create a message by itself. The [Recorder status table](#recorder-statistics-and-coverage) explains the history states.

| Severity | What it means |
|---|---|
| Information | Context that needs no action. |
| Warning | A result may be incomplete or misleading, a fallback is in use, or a reading is temporarily unavailable. |
| Error | A configuration or structural problem prevents a feature from working correctly. Examples include an invalid Stack mode, a malformed Component list or an unsupported effective history window. |

The dashboard omits harmless substitutions, ordering ties, decorative settings and expected precedence. A Card-wide setting can apply to ordinary bars and be ignored on Stacks. An explicit unsupported Stack setting still generates a warning, such as a local Range on a proportional Stack. The Visual Editor and configuration validation retain authoring guidance. For YAML, use a positive integer for `order` and choose `first`, `last` or a positive whole number for `position`.

## Peak and Floor history windows

`peak.window` and `floor.window` select the history period used to calculate the maximum or minimum for the row's primary entity or configured scalar attribute. Actual Stacks use the recorded reference described below. Both windows default to `today`. Calendar windows use Home Assistant's configured IANA timezone, including its daylight-saving transitions. Week boundaries use Home Assistant's explicit first-weekday preference when set, otherwise the first weekday associated with its locale. The current calendar window runs from its local boundary through now; a previous calendar window covers the complete prior period.

**Recorded references on an Actual Stack.** Open **Bars**, expand the Stack and choose **Peak** or **Floor** under **Overrides**. Select the reference Entity and optionally a numeric Attribute. Enable **Show marker** locally or inherit an enabled Card setting. Choose a time window or a Dropdown Helper. The two markers can use the same history or different sources and periods. A [three-phase example](examples.md#recorded-grid-extrema-on-an-actual-stack) shows both markers on a signed Scale.

- `entity` and `attribute` belong to the individual Stack marker. **Inherit card settings** keeps those fields and restores the Card’s presentation and window defaults. Clearing the reference Entity clears its Attribute. A Card setting alone creates no Stack history.
- `window_entity` selects the period independently. It never supplies the reading. Component readings and their individual extrema are never combined to reconstruct historical totals.
- The reference Entity’s unit also applies to its Attributes. The card compares it with the effective Stack unit, including an explicit `formatting.unit`. Two known, different units hide that marker and produce a warning in **Messages**. Matching or missing units permit a valid result to display. The card checks again when metadata changes and performs no conversion.
- Attribute history needs raw Recorder samples. Long-term statistics cannot supply it. Entity bars and Tile Features continue to use their own sources. Proportional Stacks have no Peak or Floor controls.

The Visual Editor offers these 24 presets:

| Calendar presets (10) | Rolling presets (14) |
|---|---|
| `quarterly` — current quarter-hour | `5m`, `10m`, `15m`, `30m` |
| `hourly` — current hour | `1h`, `2h`, `3h`, `6h`, `12h`, `24h`, `48h` |
| `today`, `yesterday` | `7d`, `14d`, `30d` |
| `this_week`, `previous_week` | |
| `this_month`, `previous_month` | |
| `this_year`, `previous_year` | |

`quarterly` means the current 15-minute interval (`:00`, `:15`, `:30`, or `:45`), not a three-month quarter. Rolling windows count back from the current time; they are not aligned to calendar boundaries. YAML also accepts other positive integer durations written with `m`, `h`, `d`, or `w` (for example `45m` or `10d`) when eligible for the acquisition path. A duration longer than 24 hours must be a whole number of hours. Rolling and absolute windows are limited to 366 days (the longest calendar-year period, including leap years); longer values are rejected before any Recorder request is planned and produce a configuration diagnostic rather than silently selecting a different period.

To change a marker's window from the dashboard, create a Dropdown Helper in Home Assistant and set its entity ID in `window_entity`:

```yaml
peak:
  enabled: true
  window: today
  window_entity: input_select.peak_history_window
floor:
  enabled: true
  window: yesterday
  window_entity: input_select.floor_history_window
```

The helper's current option must be one of the supported calendar aliases or an eligible rolling duration, such as `today`, `previous_week`, `15m`, or `7d`. Peak and Floor can use separate helpers or the same helper. If its state is missing, unavailable, or unsupported, that marker tries its own static `window` and reports the helper problem in Messages. A disabled marker or a working helper keeps an invalid static window out of dashboard Messages. The Visual Editor lists existing `input_select` helpers separately for Peak and Floor; it does not create helpers. At Entity and Actual Stack scope, the helper inherits with the rest of the marker settings and can be overridden independently.

### Recorder, statistics, and coverage

Windows up to and including 24 hours use Home Assistant Recorder state history. Longer windows use Recorder long-term statistics for completed hours and raw state history for the current hour. The statistics source must provide compatible min/max metadata, and its unit must match the entity's unit. Entity Attributes have no long-term statistics. In a longer window, usable raw samples can still give a partial result. **Messages** warns that the true Peak or Floor may lie outside those samples. Without a usable reading the marker is unavailable.

Live observations held while a dashboard is open are bounded per source. The default limit is 50,000 live samples plus compaction slack of up to 5,000 (the cap plus 10%, capped at 5,000). If a long session exceeds the limit, the oldest live transitions are compacted and active cache records share the compacted source history. Equal-timestamp live groups are collapsed to the effective or ambiguous representation used by Peak and Floor calculations; Recorder rows are preserved. `retentionFloor` is the first whole minute after discarded live transitions. Any Peak or Floor window that starts before that boundary is reported `partial`; windows starting at or after it retain exact calculations. Recorder revalidation can restore full coverage only when it provides complete contiguous statistics (or an explicitly complete raw response); a boundary observation alone is not treated as proof of completeness. Normal Recorder-backed windows and shorter sessions are unaffected.

Recorder history availability depends on the instance's Recorder configuration and retention. A returned history response does not prove that the requested period is complete. SBCP reports `partial` when it detects missing or malformed intervals, ambiguous ordering, or an uncovered boundary. Unknown or unreported Recorder retention is not automatically called partial, so not every incomplete period can be detected. When there is no usable historical result, the marker is not placed using the current reading as a substitute.

Recorder diagnostics now appear in the shared **Messages** area rather than on Peak/Floor markers or as row-level badges. A message identifies the affected configuration (for example, Peak or Floor and its window), explains severity and the known problem, and describes the fallback or consequence. Messages update with runtime state and clear when the problem recovers. Ordinary sensor unavailability remains an inline state and does not by itself create a message.

The history states retain these meanings:

| State | Meaning |
|---|---|
| `pending` | Acquisition or resolution is underway. |
| `available` | A usable result was resolved without known incomplete coverage. |
| `partial` | SBCP detected incomplete, ambiguous, or uncovered history relevant to the result. |
| `stale` | History has not been refreshed. A previous value may still be available. |
| `unavailable` | No usable historical value can be produced. |
| `invalid` | The configured window or source is invalid. |

A temporary Recorder outage or missing intervals produce a warning. A missing result caused by an unsupported statistics source, absent statistics metadata, incompatible units, unsupported window boundaries or an invalid effective window produces an error. For example, an Attribute that needs long-term statistics can use a shorter window or a separate recorded entity.

A returned Recorder response does not attest to complete retention or coverage. Unknown or unreported retention gaps may not be detectable, so `available` means no known incompleteness, not proof that every historical transition exists. A missing historical result is never replaced with the current reading. Status descriptions are delivered through Messages; removed marker indicators and their accessibility descriptions are not retained.

Some local calendar boundaries in time zones with a non-whole-hour UTC offset cannot be represented by Home Assistant's UTC-hour statistics buckets. Those long-window requests can be unavailable; raw-history windows of 24 hours or less do not have that statistics boundary limitation.

Native Peak and Floor resolve their values inside SBCP and do not create Home Assistant sensor entities. No helper package is needed to display them. Optional external helpers remain useful when automations or other integrations need reusable historical min/max entities, a max-minus-min delta, or programmatic selection of aggregation windows. These sensors are separate calculations with their own Recorder coverage and aggregation limitations.

### Legacy `reset` migration

The Card and Tile Feature Visual Editors preserve authored `reset` and `window` values when you open the editor, change another field or save. This includes changes to marker visibility, appearance and the Dropdown Helper. Choosing a new **time window** writes the canonical `window` and removes `reset` only for that marker at that scope. Choosing **Inherit** for an Entity window removes both local keys. **Inherit card settings** clears the marker's managed overrides. Unknown sibling properties survive.

At runtime, `window` takes precedence over `reset` even when `window` is invalid. The editor displays the resolved static choice. Calendar aliases include `daily` → `today`, `weekly` → `this_week`, `monthly` → `this_month`, `yearly` → `this_year`, and `last_week`, `last_month` and `last_year` → their `previous_*` forms. Spaced aliases such as `this week` resolve to the form with underscores.

`reset: never` resolves to `today`. The former setting retained an in-memory lifetime/session extremum. Recorder uses a bounded calendar window. Old duration resets started on the first finite sample and expired lazily; rolling windows now move relative to the current time and can recover history after reload. Invalid legacy reset values stay invalid and are diagnosed; they do not fall back to `never` or another valid window.

### Visibility defaults and compatibility

Peak and Floor are both hidden when `enabled` is omitted (`false` by default). Set `enabled: true` to show a marker when its historical value resolves. Target and Baseline have different automatic visibility behavior: an omitted `enabled` can show them when their configured value resolves. The Visual Editor's **Show marker** checkbox for Target/Peak/Floor and **Enable Baseline** checkbox reflect effective visibility, but merely opening the editor or changing an unrelated field does not add an omitted `enabled` key. Entity-level settings inherit the card setting until explicitly overridden. Legacy `show_peak` and `peak_color` remain supported; canonical `peak.enabled` and `peak.color` take precedence where both are supplied. There is no legacy `show_floor` alias.

## Invalid and unsupported configuration

Invalid configuration is reported through non-fatal diagnostics where applicable. A generic marker with an unusable source, lane, or structure is skipped. Recoverable invalid fields, such as shape, direction, visibility, or label options, fall back to supported defaults or inherited values, with a warning where applicable. Valid excess markers remain in configuration but do not render and produce a capacity warning. An invalid effective Peak or Floor window prevents that marker from resolving. A valid helper selection takes precedence over the static window. Legacy invalid `reset` values are not converted to `never`. Generic marker `at.percent` values must be finite and from 0 through 100, matching percentage strings such as `35%`. Entity-backed segment boundaries are unsupported and ignored with a configuration warning. The Card Feature rejects `entities`; standalone presentation options such as `title` and `layout` do not add content. See the relevant sections for details.

## Legacy Compatibility and Migration

The listed legacy aliases and compatibility forms remain accepted. Unlisted or accidental parser behavior is not part of the public configuration contract. The converter preserves recognized flat Bar fields in its minimal structured output for compatibility; new Paint authoring uses `bar.paint` with the six Paint properties.

The Visual Editor reads legacy Paint as authored. A changed Paint control writes the edited property at its canonical destination and removes the aliases for that property. Other Paint properties and destinations retain their authored forms. Opening the editor, refreshing presets, and editing fields outside Paint preserve the legacy forms. Use the property's **Clear** control or the destination's **Reset** control to return to inherited Paint or defaults. Editing a palette to match its inherited colors retains the explicit palette.

The Visual Editor makes malformed legacy palettes read-only. Edit the palette in the YAML editor or use **Reset** in its Paint section to restore inheritance or defaults. Other edits preserve the authored palette and its released runtime behavior. The Entity Bar's **Inherit card settings** control is disabled until you correct or reset a malformed local palette.

| Legacy | Recognized compatibility path | Card Feature |
|---|---|---|
| `color_mode: single` | `bar.fill_style: solid` | Yes |
| `color_mode: gradient` | `bar.fill_style: gradient` | Yes |
| `color_mode: severity` | `bar.fill_style: bands` | Yes |
| `color_mode: severity_gradient` | `bar.fill_style: band_gradient` | Yes |
| `label_position` | `layout.label.position` | — |
| `label_width` | `layout.label.width` | — |
| `height` | `layout.height` | — |
| `min` / `min_entity` | `scale.min.fixed` / `scale.min.entity` | Yes |
| `max` / `max_entity` | `scale.max.fixed` / `scale.max.entity` | Yes |
| `target` (number) / `target_entity` | `target.at.fixed` / `target.at.entity` | Yes |
| `target_color` | `target.color` | Yes |
| `show_target_label` | `target.label.show` | Yes |
| `above_target_color` | `target.when_exceeded.fill_color` | Yes |
| `show_peak` / `peak_color` | `peak.enabled` / `peak.color` | Yes |
| `decimal` / `unit` | `formatting.decimal` / `formatting.unit` | Yes |
| `severity` | `bar.segments` using `%` values when migrating legacy bands | Yes |
| `fill_style` | `bar.fill_style` | Yes |
| `color` | `bar.color` | Yes |
| `gradient_stops` | `bar.gradient_stops` | Yes |
| `segments` | `bar.segments` | Yes |
| `animated` | `bar.animated` | Yes |
| `baseline` (number) | `baseline.at.fixed` | Yes |
| `layout.label.hero_size` | `layout.hero.size` | — |
| `bar.segment_space: percent` / `scale` | Deprecated compatibility input: bare segment numbers remain percentages / active-scale values respectively; new YAML should use `%` suffixes for percentage boundaries | Yes |

### Migrating From The Original Card

Install this card side by side, then update:

- resource URL from the original file to `/local/sensor-bar-card-plus.js` for a manual install, or to the Marketplace-installed resource path shown in the install dialog when managing resources through YAML
- card type from `custom:sensor-bar-card` to `custom:sensor-bar-card-plus`

### Migrating From Legacy Flat YAML

You do not need to migrate existing dashboards immediately. For new configurations, use the grouped options documented above.

Legacy:

```yaml
type: custom:sensor-bar-card-plus
title: Legacy Example
label_position: left
label_width: 150
min: 0
max: 100
color_mode: severity
target: 65
show_target_label: true
severity:
  - from: 0
    to: 50
    color: '#22c55e'
  - from: 50
    to: 100
    color: '#ef4444'
entities:
  - entity: sensor.power_usage
    name: Power
```

Structured (canonical grouped Paint syntax for new configuration):

```yaml
type: custom:sensor-bar-card-plus
title: Structured Example
layout:
  label:
    position: left
    width: 150
scale:
  min:
    fixed: 0
  max:
    fixed: 100
bar:
  paint:
    fill_style: bands
    segments:
      - from: 0%
        to: 50%
        color: '#22c55e'
      - from: 50%
        to: 100%
        color: '#ef4444'
target:
  at:
    fixed: 65
  label:
    show: true
entities:
  - entity: sensor.power_usage
    name: Power
```

When migrating legacy `severity`, remember that legacy band numbers are percentages of the active scale. Use explicit `%` boundaries in structured `bar.segments` to retain that placement. Plain numeric segment boundaries now mean values on the active scale.

New Paint authoring uses grouped `bar.paint` with the six Paint properties. Existing flat Bar fields such as `bar.fill_style`, `bar.color`, and `bar.segments` remain supported compatibility inputs; `bar.color_mode` is a recognized legacy alias.

For a visual comparison, see the [Heritage Dashboard](../examples/dashboards/sensor-bar-card-plus-heritage.yaml).

### Automatic Dashboard Migration

Existing dashboards do not need to be migrated. The recognized legacy aliases listed above remain available. This utility is available if you want to adopt the structured configuration model for an existing Lovelace dashboard.

```bash
python tools/convert-legacy-config.py dashboard.yaml > dashboard-structured.yaml
```

```bash
python tools/convert-legacy-config.py dashboard.yaml dashboard-structured.yaml
```

```bash
cat dashboard.yaml | python tools/convert-legacy-config.py > dashboard-structured.yaml
```

The converter only rewrites Sensor Bar Card Plus cards. All other Lovelace cards, custom cards, `card_mod` configuration, and unrelated YAML are left unchanged.

It traverses dashboards recursively, so nested Sensor Bar Card Plus cards are converted even when they appear inside wrapper cards or more complex dashboard structures.

The conversion is deterministic and follows the same migration rules used by the Heritage Dashboard examples.
