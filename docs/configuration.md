# Configuration Reference

Use this reference to configure the **Standalone Card** or **Native Tile Feature**. Start with the [installation instructions](../README.md#install) or copy a working [example](examples.md). For a specific option, search this page for the YAML key or follow the links below.

<a name="contents"></a>

<details>
<summary><strong>Contents by chapter and setting</strong></summary>

- [Configuration Overview](#configuration-overview)
  - [Standalone Card Configuration](#standalone-card-configuration)
  - [Native Tile Feature Configuration](#native-tile-feature-configuration)
  - [Scope, Inheritance, and Replacement](#scope-inheritance-and-replacement)
  - [Card and Tile Feature Settings](#card-and-tile-feature-settings)
  - [Row and Reservation Settings](#row-and-reservation-settings)
  - [Decorative Effects](#decorative-effects)
- [Configuration Tree](#configuration-tree)
- [Layout Options and Responsive Behavior](#layout-options-and-responsive-behavior)
  - [Left](#left)
  - [Above](#above)
  - [Inside](#inside)
  - [Off](#off)
  - [Hero](#hero)
    - [Hero Size](#hero-size)
  - [Rail Height](#rail-height)
  - [Label Width](#label-width)
  - [Icons](#icons)
- [Scale and Dynamic Value Sources](#scale-and-dynamic-value-sources)
  - [Source Forms](#source-forms)
  - [Dynamic `scale.min` and `scale.max`](#dynamic-scalemin-and-scalemax)
  - [Scale and Bar Direction](#scale-and-bar-direction)
  - [Complete Example](#complete-example)
- [Bar and Fill](#bar-and-fill)
  - [Needle](#needle)
  - [Corner Radius](#corner-radius)
- [Universal Paint](#universal-paint)
  - [Where Paint Applies](#where-paint-applies)
  - [Fill Styles Reference](#fill-styles-reference)
    - [`solid`](#solid)
    - [`gradient`](#gradient)
    - [`bands`](#bands)
    - [`soft_bands`](#soft_bands)
    - [`band_gradient`](#band_gradient)
    - [`solid_fill`](#solid_fill)
  - [Segment Boundaries](#segment-boundaries)
  - [Stack and Component Paint](#stack-and-component-paint)
  - [Opacity](#opacity)
  - [Paint Presets and Shared Libraries](#paint-presets-and-shared-libraries)
  - [Paint Controls in the Visual Editor](#paint-controls-in-the-visual-editor)
- [Stacks and Components](#stacks-and-components)
  - [Stack Fields](#stack-fields)
  - [Component Fields](#component-fields)
  - [Capacity and Sources](#capacity-and-sources)
  - [Displayed Quantities](#displayed-quantities)
  - [Manual Order](#manual-order)
  - [Editing and Motion](#editing-and-motion)
- [Automatic Sorting](#automatic-sorting)
  - [Entity and Whole-Stack Sorting](#entity-and-whole-stack-sorting)
  - [Sort Keys and Reserved Positions](#sort-keys-and-reserved-positions)
  - [Keyboard Navigation and Position Editing](#keyboard-navigation-and-position-editing)
  - [Component Sorting](#component-sorting)
- [Universal Legend](#universal-legend)
  - [Details and Visibility](#details-and-visibility)
  - [Stack Totals in the Legend](#stack-totals-in-the-legend)
  - [Legend Preferences](#legend-preferences)
  - [In-Segment Stack Labels](#in-segment-stack-labels)
- [Card Ranges](#card-ranges)
  - [Editing a Range](#editing-a-range)
  - [Resolution and Drawing Order](#resolution-and-drawing-order)
- [Baseline](#baseline)
  - [Structured Baseline Configuration](#structured-baseline-configuration)
  - [Centered Zero Baseline](#centered-zero-baseline)
  - [Off-Center Baseline](#off-center-baseline)
  - [Percentage Baseline](#percentage-baseline)
  - [Dynamic Baseline](#dynamic-baseline)
  - [Baseline Colors and Overrides](#baseline-colors-and-overrides)
  - [Target and Baseline Interaction](#target-and-baseline-interaction)
- [Target Marker](#target-marker)
  - [Shared and Directional Thresholds](#shared-and-directional-thresholds)
  - [Dynamic Target and Fixed Fallback](#dynamic-target-and-fixed-fallback)
  - [Target Values and Percentage Positions](#target-values-and-percentage-positions)
  - [Directional Paint Behavior](#directional-paint-behavior)
  - [Target Labels and Exceeded Fill](#target-labels-and-exceeded-fill)
- [Peak and Floor History Windows](#peak-and-floor-history-windows)
  - [Peak Marker](#peak-marker)
  - [Floor Marker](#floor-marker)
  - [Reference Extrema on an Actual Stack](#reference-extrema-on-an-actual-stack)
  - [Calendar and Rolling Windows](#calendar-and-rolling-windows)
  - [Dropdown Helpers](#dropdown-helpers)
  - [Recorder, Statistics, and Coverage](#recorder-statistics-and-coverage)
  - [Visibility Defaults and Compatibility](#visibility-defaults-and-compatibility)
- [Generic Reference Markers](#generic-reference-markers)
  - [Position Sources](#position-sources)
  - [Lanes, Shapes and Visibility](#lanes-shapes-and-visibility)
  - [Example](#example)
  - [Labels](#labels)
  - [Compact Card Feature Marker Labels](#compact-card-feature-marker-labels)
  - [Independent Information Labels](#independent-information-labels)
- [Formatting](#formatting)
  - [Decimal Precision](#decimal-precision)
  - [Unit Override](#unit-override)
  - [Tight Time Units](#tight-time-units)
  - [Text States](#text-states)
- [Interaction and Error Behavior](#interaction-and-error-behavior)
  - [Keyboard and Touch](#keyboard-and-touch)
  - [Stack and Component Actions](#stack-and-component-actions)
- [Universal Messages](#universal-messages)
  - [Invalid and Unsupported Configuration](#invalid-and-unsupported-configuration)
- [Legacy Compatibility and Migration](#legacy-compatibility-and-migration)
  - [Legacy Layout, Scale and Formatting](#legacy-layout-scale-and-formatting)
  - [Legacy Paint Fields](#legacy-paint-fields)
  - [Legacy Marker Fields](#legacy-marker-fields)
  - [Legacy `reset` Migration](#legacy-reset-migration)
  - [Migrating from the Original Card](#migrating-from-the-original-card)
  - [Migrating from Legacy Flat YAML](#migrating-from-legacy-flat-yaml)
  - [Automatic Dashboard Migration](#automatic-dashboard-migration)

</details>

## Configuration Overview

Sensor Bar Card Plus has two forms. Add a Standalone Card to a dashboard to show one or more bars, or add a Native Tile Feature to show one bar inside a Home Assistant Tile. Both forms use the [same installation](../README.md#install).

### Standalone Card Configuration

Add a Card in the dashboard editor or paste this YAML into **Add card → Manual**. This Card reads the living room temperature and uses a Needle that tracks the fill.

```yaml
type: custom:sensor-bar-card-plus
entity: sensor.living_room_temperature
name: Living room
scale: {min: 14, max: 30}
bar:
  needle: {show: true, fill_extent: value, color: '#ffce36'}
  paint: {fill_style: solid, color: '#65717e'}
```

<a href="images/examples/example-needle.png"><img src="images/examples/example-needle.png" width="500" alt="The living room reads 21.5 °C. The Needle and fill end together on the 14–30 °C Scale."></a>

<a name="card-feature-configuration"></a>

### Native Tile Feature Configuration

Add the Feature from the Tile editor or put it in the parent Tile’s `features` list. This Tile shows a battery reading and retains its Home Assistant name, icon and actions.

```yaml
type: tile
entity: sensor.battery_charge
features:
  - type: custom:sensor-bar-card-plus-feature
```

<a href="images/examples/example-tile.png"><img src="images/examples/example-tile.png" width="500" alt="Battery Tile with a 66% reading above the default Bar."></a>

The Visual Editor starts a Feature with its `type` alone. Omit `entity` to follow the Tile. An explicit `entity` can supply a different reading, such as power for a switch. Use `attribute` beside it to select a numeric Attribute. The Feature never writes the inherited ID into YAML.

Configure the Feature directly. It accepts one reading and rejects an `entities` list. The **Messages** panel flags unsupported `stacks`, `legend` and `ranges`. Sorting, row Layout, custom row actions, dashboard settings and publishing a preset library belong to the standalone Card. A Feature can consume a shared preset.

Use the parent’s `features_position` for Bottom or Inline placement. Inline uses the first feature on a horizontal Tile. Home Assistant controls the available height and width. See [four complete Tiles](examples.md#card-feature) and [compact marker labels](#compact-card-feature-marker-labels).

### Scope, Inheritance, and Replacement

Find a setting by its YAML path, for example `bar.needle.fill_extent`. Read dots as levels of nesting. A slash separates related paths and `[]` means one list item. In `stacks[].components[].value`, expand a Stack, then a Component, then set `value`.

Read shared groups from the location you are configuring. For example, `layout.label.position` works at Card level or as `entities[].layout.label.position` on one row. The same `paint.opacity` setting can control `bar.paint.opacity` or `ranges[].paint.opacity`. Each source and action table describes the fields inside one object.

On a narrow screen, scroll a table sideways to see every column. YAML examples without `type` are fragments to merge at the stated level.

| Scope | Where to write it | What omission means |
|---|---|---|
| Card | At the standalone root | Use the runtime default or supply a shared setting for compatible rows. |
| Entity | In an item of `entities` | Follow the Card unless a field identifies this particular row. |
| Stack | In an item of `stacks` | Follow compatible Card settings. **Actual Stack** means `mode: actual` only. |
| Component | In an item of a Stack’s `components` | Use an automatic shade and inherit gestures. Supply a value or choose Available. |
| Tile | Inside the Tile Feature itself | Use Feature defaults and the parent Entity. No standalone Card supplies row defaults. |

**Default** describes an omitted field before local overrides. **Automatic** means the result depends on context. Omit that key in YAML. A selected value equal to today’s default is still an explicit override. In the Visual Editor, clear the override or choose **Inherit** to follow future changes. A suggested value or a placeholder is not saved until you make a choice.

- Settings such as label position, marker color and each gesture can inherit independently.
- A local `markers` or `ranges` list replaces the entire parent list. Use `[]` to clear it. A local palette replaces that palette’s rows.
- Write a complete local source, including its fallback. A structured bound, position or unit can replace the inherited source in one step. See [source forms](#source-forms).
- An explicit preset supplies a complete Paint. Local properties can override it. With no local preset, the applicable parent or destination supplies missing properties.

<a name="top-level-card-options"></a>

### Card and Tile Feature Settings

The scope column tells you where each group can be written. Put a Card setting at the standalone root or a Tile setting inside the Feature object. Groups marked Entity or Stack can also be set on those rows. The [row and reservation settings](#row-and-reservation-settings) below cover individual entries.

For a Standalone Card, start with `entity`, `entities` or `stacks`. A Card can mix Entity and Stack rows. An explicit `entities` list, including an empty one, takes precedence over the single-Entity shorthand.

| YAML property | Default | Accepted values and formats | Scopes | Description |
|---|---|---|---|---|
| `type` | Required | `custom:sensor-bar-card-plus` | Card | Standalone Card. |
| `type` | Required | `custom:sensor-bar-card-plus-feature` | Tile | One entry under the parent Tile’s `features` list. |
| `title` | Empty | Text | Card | Heading above the rows. |
| `entity` | None on Card, parent ID on Tile | Entity ID | Card, Tile | Single reading. See the [row fields](#row-and-reservation-settings) for `attribute`, `name` and `icon`. |
| `entities` | No list | List of IDs or row objects | Card | One [Entity](#row-and-reservation-settings) per item. |
| `stacks` | No list | List of Stack objects | Card | One [Stack](#stacks-and-components) per item. |
| `layout` | Automatic sizing | Object | Card, Entity, Stack | [Label placement and dimensions](#layout-options-and-responsive-behavior). |
| `scale` | 0–100, normal | Object | Card, Entity, Stack, Tile | [Bounds and direction](#scale-and-dynamic-value-sources). |
| `bar` | Reveal, Bands | Object | Card, Entity, Tile | [Direction, motion, Needle and Paint](#bar-and-fill). Card animation and Paint also feed Stacks. |
| `baseline` | Absent | Number, Entity ID, object or `null` | Card, Entity, Tile | [Fill origin](#baseline). A resolved origin suppresses the Needle. |
| `target` | Absent | Number or object | Card, Entity, Actual Stack, Tile | [Shared and directional limits](#target-marker). Only markers apply on an Actual Stack. |
| `peak` / `floor` | Off | Object for each | Card, Entity, Actual Stack, Tile | [Recorded high and low](#peak-and-floor-history-windows). An Actual Stack needs a local reference. |
| `markers` | `[]` | List of marker objects | Card, Entity, Actual Stack, Tile | [Reference Markers](#generic-reference-markers) in two lanes. |
| `ranges` | `[]` | List of intervals | Card, Entity, Actual Stack | [Range outlines and tints](#card-ranges). |
| `formatting` | Automatic | Object | Card, Entity, Stack, Tile | [Decimal places and unit](#formatting). |
| `sort` | Manual | Object | Card, Stack | [Entity and Stack lists](#automatic-entity-and-stack-sorting) on the Card, [Components](#component-sorting) on the Stack. |
| `legend` | Automatic | Object | Card | [Legend mode](#stack-legend-and-in-segment-labels). Individual bars use a boolean. |
| `segment_labels` | Value only | Object | Card, Stack | [Text inside Components](#in-segment-stack-labels). |
| `preset_library` | Absent | Object | Card | Publish [named Paint](#paint-presets-and-shared-libraries) on this dashboard. |
| `dashboard_settings` | Absent | Object | Card | Supply [dashboard preferences](#decorative-effects) for inheriting Cards. |

Set [Tap, Hold and Double Tap](#interaction-and-error-behavior) directly on a Card, Entity, Stack or Component. [Decorative Effects](#decorative-effects) can also be set on the Card itself.

<a name="top-level-entity-options"></a>

### Row and Reservation Settings

Use the fields below on the scopes listed. On a Card with one Entity, write `entity`, `attribute`, `name` and `icon` at the root. The Tile Feature can set its own `entity` and `attribute`. For `order`, `position` or per-bar `legend`, use an item of `entities` or `stacks`. A Component sets its own `position` in `stacks[].components[]`.

The short form `- sensor.battery_charge` and an item with just `entity: sensor.battery_charge` select the same state. At the Card root, only `entity`, `attribute`, `name` and `icon` form the single row.

| YAML property | Default | Accepted values and formats | Scopes | Description |
|---|---|---|---|---|
| `entity` | Required per Entity | Entity ID | Entity | The state to display. The same Entity may appear in multiple rows. |
| `attribute` | State | Top-level Attribute name | Card, Entity, Tile | Read a scalar Attribute of the primary or inherited Entity. Set its unit if needed. |
| `name` | Automatic | Text | Card, Entity | Display name for the shorthand row or this Entity. Defaults to friendly name, then ID. |
| `icon` | Automatic | Icon ID or `false` | Card, Entity | [Override or hide the icon](#icons) on this row. |
| `order` | Steps of 100 | Positive integer | Entity, Stack | [Manual order](#manual-order) across both kinds of bar. |
| `position` | Unpinned | `first`, `last` or positive integer | Entity, Stack, Component | Reserve a slot while the relevant [sort](#automatic-entity-and-stack-sorting) runs. |
| `legend` | Automatic | `true` or `false` | Entity, Stack | Request or suppress this bar’s Legend group. |

Override any group marked **Entity** above on that row. For example, the second sensor below uses its own maximum and opts out of any shared Markers in the `markers` list.

```yaml
type: custom:sensor-bar-card-plus
scale: {min: 0, max: 3000}
markers:
  - at: '75%'
entities:
  - sensor.oven_power
  - entity: sensor.desk_power
    name: Desk
    scale: {max: 800}
    markers: []
```

### Decorative Effects

| YAML property | Default | Accepted values and formats | Scopes | Description |
|---|---|---|---|---|
| `easter_eggs` | Dashboard, then `random` | `random`, `never`, `always` | Card | Set this Card’s seasonal preference. Omit to use the dashboard setting. |
| `dashboard_settings.easter_eggs` | `random` | Same modes | Card | Set the shared preference once on a Card in the saved dashboard. |

In **Decorative Effects**, **On** selects occasional effects (`random`) and **Off** selects `never`. The YAML-only `always` keeps a decoration present during the active period. The editor preserves it during unrelated changes. No effect is needed for normal Card operation.

Choose **Disable decorative effects for this dashboard** on one Card and save the dashboard. Other Cards that inherit the setting follow it. An explicit local choice wins. The editor identifies an existing owner and allows removal there. Duplicate definitions fall back to `random` for Cards without a local override.

## Configuration Tree

Read down a branch to find the YAML nesting. Each `[]` is a list of items. A name in parentheses points to a shared group, described in the linked tables. The trees show structure, so copy the YAML snippets for actual values. [Legacy fields](#legacy-compatibility-and-migration) are listed separately.

```text
Card
├── type
├── title
├── entity
├── attribute
├── name
├── icon
├── entities[]
│   ├── entity
│   ├── attribute
│   ├── name
│   ├── icon
│   ├── order
│   ├── position
│   ├── legend
│   ├── layout (Layout)
│   ├── scale (Scale)
│   ├── bar (Bar)
│   ├── baseline (Baseline)
│   ├── target (Target)
│   ├── peak (History)
│   ├── floor (History)
│   ├── markers[] (Reference)
│   ├── formatting (Formatting)
│   ├── ranges[] (Range)
│   ├── tap_action (Action)
│   ├── hold_action (Action)
│   └── double_tap_action (Action)
├── stacks[]
│   ├── name
│   ├── icon
│   ├── mode
│   ├── order
│   ├── position
│   ├── legend
│   ├── layout (Layout)
│   ├── scale (Scale)
│   ├── formatting (Formatting)
│   ├── capacity
│   │   ├── positive (Stack source)
│   │   └── negative (Stack source)
│   ├── display
│   │   └── quantity
│   ├── paint (Paint)
│   ├── sort (Sort)
│   ├── segment_labels (Segment labels)
│   ├── components[]
│   │   ├── name
│   │   ├── value (Stack source)
│   │   ├── available
│   │   ├── side
│   │   ├── position
│   │   ├── paint (Paint)
│   │   ├── tap_action (Action)
│   │   ├── hold_action (Action)
│   │   └── double_tap_action (Action)
│   ├── target (Actual only, Target without Paint)
│   ├── peak (Actual only, History with local reference)
│   ├── floor (Actual only, History with local reference)
│   ├── markers[] (Actual only, Reference)
│   ├── ranges[] (Actual only, Range)
│   ├── tap_action (Action)
│   ├── hold_action (Action)
│   └── double_tap_action (Action)
├── layout (Layout)
├── scale (Scale)
├── bar (Bar)
├── baseline (Baseline)
├── target (Target)
├── peak (History)
├── floor (History)
├── markers[] (Reference)
├── formatting (Formatting)
├── ranges[] (Range)
├── sort
│   ├── entities (Sort)
│   └── stacks (Sort)
├── legend
│   └── mode
├── segment_labels (Segment labels)
├── preset_library
│   └── paint
│       └── <name> (Paint without preset)
├── easter_eggs
├── dashboard_settings
│   └── easter_eggs
├── tap_action (Action)
├── hold_action (Action)
└── double_tap_action (Action)
```

```text
Tile Feature
├── type
├── entity
├── attribute
├── scale (Scale)
├── bar (Bar)
├── baseline (Baseline)
├── target (Target)
├── peak (History)
├── floor (History)
├── markers[] (Reference)
└── formatting (Formatting)
```

<details>
<summary>Expand the shared groups</summary>

```text
Shared groups
├── Layout
│   ├── height
│   ├── label
│   │   ├── position
│   │   └── width
│   └── hero
│       ├── size
│       └── value_size
├── Scale
│   ├── min (Source without percent)
│   ├── max (Source without percent)
│   └── direction
├── Bar
│   ├── direction
│   ├── animated
│   ├── needle
│   │   ├── show
│   │   ├── color
│   │   └── fill_extent
│   └── paint (Paint)
├── Paint
│   ├── preset
│   ├── fill_style
│   ├── color
│   ├── opacity
│   ├── solid_fill
│   ├── gradient_stops[]
│   │   ├── pos
│   │   └── color
│   └── segments[]
│       ├── from (Boundary)
│       ├── to (Boundary)
│       └── color
├── Baseline
│   ├── enabled
│   ├── at (Source)
│   ├── above
│   │   └── paint (Paint)
│   └── below
│       └── paint (Paint)
├── Target
│   ├── at (Source)
│   ├── enabled
│   ├── shape
│   ├── direction
│   ├── color
│   ├── label (Label)
│   ├── when_above (Side)
│   └── when_below (Side)
├── Side
│   ├── at (Source)
│   ├── marker
│   │   ├── enabled
│   │   ├── shape
│   │   ├── direction
│   │   ├── color
│   │   └── label (Label)
│   └── paint (Paint)
├── History
│   ├── enabled
│   ├── window
│   ├── window_entity
│   ├── entity (local Actual Stack reference only)
│   ├── attribute (local Actual Stack reference only)
│   ├── color
│   ├── direction
│   └── label (Label)
├── Reference
│   ├── at (Source)
│   ├── lane
│   ├── shape
│   ├── direction
│   ├── color
│   ├── show_marker
│   └── label (Label)
├── Label
│   ├── show
│   ├── text
│   ├── show_value
│   ├── show_unit
│   ├── precision
│   └── entity (Entity source, Reference Marker only)
├── Range
│   ├── name
│   ├── start (Source)
│   ├── end (Source)
│   └── paint (Paint)
├── Formatting
│   ├── decimal
│   └── unit
│       ├── fixed
│       └── entity (Entity source)
├── Source (allowed forms depend on destination)
│   ├── fixed
│   ├── percent (unavailable on Scale bounds)
│   └── entity (Entity source)
├── Stack source (choose one kind)
│   ├── fixed
│   ├── percent
│   └── entity (Entity source)
├── Entity source
│   ├── id
│   └── attribute
├── Boundary
│   ├── fixed
│   └── percent
├── Sort
│   ├── by
│   └── direction
├── Segment labels
│   ├── show_name
│   ├── show_value
│   └── show_unit
└── Action
    ├── action
    ├── entity
    └── <Home Assistant action fields>
```

Use `percent` only where the [source table](#source-forms) allows it. A Stack source has **one** kind. History uses `entity` and `attribute` only for an Actual Stack. Only a Reference Marker can give its label a separate Entity. A Paint definition contains no nested `preset`. A Stack’s Target has no Paint.

</details>

## Layout Options and Responsive Behavior

Set the label position and preferred rail height under `layout`. The Tile controls its own layout. An Entity starts with **Left**. A Stack starts with **Above** unless the Card explicitly selects a position. In the editor, **Inherit** shows the effective position for that row.

<a name="layout"></a>

| YAML property | Default | Accepted values and formats | Scopes | Description |
|---|---|---|---|---|
| `layout.height` | Adaptive, normally 38 px | Number in px, minimum 24 | Card, Entity, Stack | Preferred rail height. An omitted height can adapt. |
| `layout.label.position` | `left` or `above` | `left`, `above`, `inside`, `'off'`, `hero` | Card, Entity, Stack | Place or omit the name. Quote `'off'` to keep YAML readers from treating it as false. |
| `layout.label.width` | 100 px | Width in px | Card, Entity, Stack | Cap the name column in Left. |
| `layout.hero.size` | `medium` | `small`, `medium`, `large` | Card, Entity, Stack | Hero value size preset. |
| `layout.hero.value_size` | From preset | Number in px, 12–112 | Card, Entity, Stack | Preferred maximum in Hero. Takes precedence over the preset and clamps at either end. |

<a href="images/examples/label-layouts.png"><img src="images/examples/label-layouts.png" width="490" alt="Five views of the same 7,200 W load, with Left, Above, Inside, Off and Hero labels."></a>

The [comparison Card](examples.md#label-layouts) repeats one reading. The Visual Editor shows an inherited position beside **Inherit**. With an unrecognized or null position and no valid alias it shows **configured** with the effective position. Choose **Inherit** to remove a local position.

### Left

The name sits beside the rail. The value and unit start on the right. When space runs short, the name can truncate, the icon can drop out or the reading can move above the rail. Moving the reading can keep both the name and icon visible at the cost of a taller row. The same width settles on the same placement regardless of resize history. At very small widths even the number can clip.

### Above

The name and reading share a header, leaving the rail clear. The name can shorten or disappear and the header may reclaim alignment space before dropping the unit. The icon shares space with the rail, so it can remain after the name disappears. It can also hide to preserve rail width. Extremely narrow headers may still lose numeric text.

### Inside

Inside puts the name and reading in contrasting pills over the rail, with an icon outside the rail when space permits. It makes compact rows, but text can obscure some fill, Needle or marker detail.

The Card reserves space for the reading and fits useful name text into the remainder. It can remove the icon to widen the rail, then truncate or remove the name as needed. If the complete reading still cannot fit, the unit is omitted. Padding can shrink to keep the number visible longer. At extreme widths the numeric reading itself can be hidden. A shorter name may remain when removing it would not make that number fit.

The reading stays inside the rail. Arbitrary text and marker labels are not guaranteed to avoid overlap, so shorter names/units or a wider card may give a clearer result.

### Off

Off shows no name. The row contains an optional icon, the rail, and a right-hand reading. It is useful when a section title or surrounding dashboard already identifies the metric.

These items share row width. The icon may disappear when reclaiming its space preserves value + unit, or otherwise keeps the numeric reading fitting while retaining a useful rail. If removing it would not improve the reading, it may remain. When a unit cannot fit, its unused extra space returns to the rail.

The reading stays beside the rail. On very narrow Cards the reading may end in an ellipsis or be clipped.

### Hero

The reading has priority over the smaller name in a header above a full-width rail. Hero omits the icon at every width. The name can shorten or disappear. The Card tries smaller sizes for the value and unit together before fitting the number alone. An extremely narrow header can hide the number. The rail stays below the header.

#### Hero Size

Set a numeric maximum for finer control. These settings apply in Hero and the editor keeps them when you change position.

```yaml
layout:
  label: {position: hero}
  hero: {size: large, value_size: 72}
```

Maximum font size shows the value entered at this scope. An empty field shows the inherited maximum in its placeholder, or “use Hero size preset” when the preset controls the size. Entering a number updates the preview as you type. Clearing it restores the inherited or preset size immediately. Entering the same number as the Card creates a local override. The preset menu identifies its default or inherited choice separately from an explicit Small, Medium or Large.

For a Stack, the Visual Editor offers Hero size controls when Hero is selected in that Stack's Layout. A Stack that inherits its position can render in Hero using the effective sizing from its authored settings and the Card.

### Rail Height

A height you set stays fixed as the width changes, subject to the 24 px minimum. An omitted height can fall from 38 to 28 or 24 px according to width and content density, independently of the row count. Headers, padding and marker labels still need space. A 24 px rail works with opposing marker lanes, though arbitrary labels can overlap.

<a href="images/examples/compact-needle.png"><img src="images/examples/compact-needle.png" width="491" alt="A 24 px rail with two different Paint styles. The reading fits above each track."></a>

```yaml
layout: {height: 24, label: {position: above}}
```

### Label Width

Use a smaller cap for short names. The rendered column can shrink further on a narrow Card. Apply this setting to the whole Card or a single row.

```yaml
layout: {label: {position: left, width: 70}}
```

### Icons

For a standalone Card with a single `entity`, set `icon` beside `entity`. This setting belongs only to that row. An explicit `entities` list takes precedence, and Stacks keep their own icons. Adding another Entity in the Visual Editor keeps the icon on the original row.

**Compatibility change.** Earlier versions ignored an explicit shorthand `icon`. A custom icon or `icon: false` now takes effect immediately. Omit the field to keep automatic selection.

For an Entity, `icon: false` removes the icon and its space. An explicit icon such as `mdi:lightning-bolt` replaces the automatic choice. Otherwise the Card looks for the Home Assistant icon, then a supported device-class or domain fallback. Stacks have their own optional `icon`. Responsive layouts may hide icons. Hero always omits them.

```yaml
entities:
  - entity: sensor.house_power
    icon: mdi:lightning-bolt
  - entity: sensor.solar_power
    icon: false
```

## Scale and Dynamic Value Sources

The Scale places a reading between two numbers. It never stretches to include an outlier. Choose bounds in the same unit as the data. A live bound changes with its source without reloading the Card.

<a name="scale"></a>

| YAML property | Default | Accepted values and formats | Scopes | Description |
|---|---|---|---|---|
| `scale.min` | `0` | Number, ID or numeric source | Card, Entity, Stack, Tile | Lower bound, strictly less than the maximum. |
| `scale.max` | `100` | Number, ID or numeric source | Card, Entity, Stack, Tile | Upper bound. Each bound can have a fixed fallback. |
| `scale.direction` | `normal` | `normal`, `reverse` | Card, Entity, Stack, Tile | Put the minimum on the left or right. Neither choice swaps the numeric limits. |

Set fixed limits of 14 and 30 °C for the [living room example](#configuration-overview). In the editor, **Min fallback** and **Max fallback** supply the bounds until you choose live sources.

<a href="images/examples/example-editor-scale.png"><picture><source media="(max-width: 760px)" srcset="images/examples/example-editor-scale-control.png"><img src="images/examples/example-editor-scale.png" width="900" alt="Scale controls with 14 and 30 as the bounds and Normal direction."></picture></a>

### Source Forms

An Entity ID such as `sensor.house_power` selects a state. To read a top-level Attribute in a source object, use `entity: {id: climate.hall, attribute: temperature}`. That inner object accepts just `id` and the optional `attribute`. The primary row, Tile Feature and Actual Stack history references use a different form with `attribute` beside `entity`.

Write the keys below inside a [numeric source destination](#numeric-source-destinations), such as `scale.max` or `target.at`. At Card level this may be `target.at.fixed`, while one Entity row uses `entities[].target.at.fixed`. Stack capacities and Component values use the same keys with the one-source rule below. Tile sources go inside the Feature.

| YAML property | Default | Accepted values and formats | Scopes | Description |
|---|---|---|---|---|
| `fixed` | No literal | Finite number | Card, Entity, Stack, Component, Tile | Absolute reading. On a Stack value or capacity use just one source kind. |
| `percent` | No percentage | Finite number without a percent sign | Card, Entity, Stack, Component, Tile | A Scale position or a share of capacity as specified below. Never a Scale bound. |
| `entity` | None | ID or `{id, attribute}` | Card, Entity, Stack, Component, Tile | Follow a state or Attribute. Numeric sources must supply usable numbers. |
| `entity.id` | Required in an object | Entity ID | Card, Entity, Stack, Component, Tile | One Home Assistant Entity, such as `sensor.power`. |
| `entity.attribute` | State | Nonempty Attribute name | Card, Entity, Stack, Component, Tile | Read the exact key. Nested paths and arrays are unsupported. |

<a name="numeric-source-destinations"></a>

| Destination | Short forms | What a percentage means | Combining sources |
|---|---|---|---|
| `scale.min`, `scale.max` | `0`, `sensor.limit` | No percentage | Optional live source plus `fixed` |
| `baseline.at`, `target.at` and either directional Target `at` | `20`, `'25%'`, `sensor.limit` | Distance from minimum to maximum | Live, then fixed, then percent |
| `markers[].at` | Same | 0–100% of the Scale | Same priority |
| `ranges[].start` and `end` | Same | 0–100% of the Scale | Live with at most one fallback |
| `capacity.positive` and `negative` | Same | Share of the Scale-derived capacity on that side | Choose one kind |
| `components[].value` | Same | Share of the effective side capacity | Choose one kind |
| `segments[].from` and `to` | `20`, `'25%'` | Scale position or Proportional composition | [Literal boundaries only](#segment-boundaries) |
| `gradient_stops[].pos` | `25`, `'25%'` | Both mean 25% | [Literal percentage only](#gradient) |

For a percentage, write `'25%'` or `{percent: 25}` at a position that supports it. Keep the percent sign out of `fixed`. For a state with a fallback, use `{entity: sensor.limit, fixed: 20}`. A usable live zero or an out-of-Scale number still wins. Missing, unknown, unavailable and nonnumeric readings can use the fallback. A supplied object replaces its inherited source. A bare ID on a Scale bound can retain its inherited fixed value. Specify the full pair explicitly when that fallback matters.

The editor offers scalar Attributes and retains manually entered names. Stack values, capacities and Range endpoints require a complete numeric reading. Avoid including units in state text, even though standard Entity bars can read a leading number. Check source units yourself. The Card performs no conversion. [Formatting units](#unit-override) and [independent labels](#independent-information-labels) can read text.

### Dynamic `scale.min` and `scale.max`

When both bounds are live, the Card resolves them together. It never keeps just one live side in that case.

```yaml
scale:
  min: {entity: input_number.low_limit, fixed: 14}
  max: {entity: input_number.high_limit, fixed: 30}
```

| Readings from the two helpers | Effective Scale |
|---|---|
| Two numbers, minimum below maximum | Live pair |
| Either missing, unavailable or nonnumeric | Complete, valid fixed pair. Otherwise 0–100. |
| Two numbers, equal or crossed | Previous valid Scale when available. Otherwise the complete fixed pair, then 0–100. |

A complete fallback needs **two explicit bounds** in ascending order. One alone produces a warning. A missing helper in the example restores 14–30 even if the other helper is usable.

With **one live bound**, its usable reading wins over its fallback. Missing bounds default to 0 or 100. If the result is invalid, the Card tries the fixed or default pair, then 0–100. Transitions smooth changes on screen. Only the final positions describe the latest readings.

### Scale and Bar Direction

**Scale Direction** positions readings, Markers, the Needle, Ranges and Paint. With `reverse` the highest value is on the left. Above and Below still mean numerically higher and lower. Always define colors in order from minimum to maximum.

**Bar Direction** selects the physical edge for a reveal or a tracking Needle. It does not move values, markers or palettes. A resolved Baseline supplies the origin. A full-track Needle ignores Bar Direction. A Stack uses Scale Direction alone.

At 30 on a 0–100 Scale, all four combinations give different results.

| Scale | Bar | Value from left | Revealed interval |
|---|---|---|---|
| `normal` | `normal` | 30% | Left to 30%, width 30% |
| `reverse` | `normal` | 70% | Left to 70%, width 70% |
| `normal` | `reverse` | 30% | Right to 30%, width 70% |
| `reverse` | `reverse` | 70% | Right to 70%, width 30% |

The same combinations appear here at 7.2 kW on a 0–10 kW Scale.

<a href="images/examples/direction-combinations.png"><img src="images/examples/direction-combinations.png" width="490" alt="From top to bottom, normal, reversed Scale, reversed Bar and both reversed at the same reading."></a>

### Complete Example

This Card keeps a 0–3,000 W fallback, reads the upper limit from a helper and shows a Target at three quarters of the current Scale. Reversing both directions makes the fill grow from the right.

```yaml
type: custom:sensor-bar-card-plus
entity: sensor.house_power
scale:
  min: 0
  max: {entity: input_number.house_limit, fixed: 3000}
  direction: reverse
bar:
  direction: reverse
  paint: {fill_style: gradient}
target:
  at: '75%'
  label: {show: true}
```

## Bar and Fill

An ordinary Bar reveals its Paint up to the reading. Put these keys in `bar`. Stack composition uses its own [geometry and Component Paint](#stacks-and-components).

| YAML property | Default | Accepted values and formats | Scopes | Description |
|---|---|---|---|---|
| `bar.direction` | `normal` | `normal`, `reverse` | Card, Entity, Tile | Start a reveal on the left or the right. |
| `bar.animated` | `true` | Boolean | Card, Entity, Tile | Smooth compatible value changes. The Card setting also controls Stack animation. |
| `bar.needle` | Off | Boolean or object | Card, Entity, Tile | Place a [Needle](#needle) on the current reading. |
| `bar.paint` | Bands | [Paint object](#universal-paint) | Card, Entity, Tile | Base fill. This Card setting can also supply the Stack palette. |

### Needle

Use `bar: {needle: true}` for a white Needle on a fully painted rail. To follow the reading with the fill edge as well, choose **Fill extent → To value**.

| YAML property | Default | Accepted values and formats | Scopes | Description |
|---|---|---|---|---|
| `bar.needle.show` | `false` | Boolean | Card, Entity, Tile | Enable the Needle when a reading is available. |
| `bar.needle.color` | `#ffffff` | CSS color | Card, Entity, Tile | Body and glow. The Card supplies a contrasting edge. |
| `bar.needle.fill_extent` | `full` | `full`, `value` | Card, Entity, Tile | Paint the full rail or reveal up to the Needle. |

<a href="images/examples/example-editor-needle.png"><picture><source media="(max-width: 760px)" srcset="images/examples/example-editor-needle-control.png"><img src="images/examples/example-editor-needle.png" width="900" alt="Enable Needle checked, Fill extent set to To value and a gold Needle color."></picture></a>

```yaml
bar:
  needle: {show: true, color: '#ffce36', fill_extent: value}
  paint: {fill_style: solid, color: '#65717e'}
```

On an Entity, the expanded keys inherit independently. The boolean shorthand replaces all three settings, so `true` resets color to white and extent to Full. `false` returns to an ordinary reveal. **Inherit** clears one extent choice. **Inherit card settings** clears the local group.

Both modes support all five fill styles and `solid_fill`. Opacity leaves the Needle visible. Check contrast against the Paint. A resolved [Baseline](#baseline) suppresses the Needle. When its live origin fails without a fallback, the Needle can return. A tracking Needle uses ordinary reveal rules for [Target Paint](#directional-paint-behavior).

### Corner Radius

The inherited CSS property `--sbcp-bar-radius` sets the track and rounded fill corners together. Use **one nonnegative CSS length**, such as `3px`, `0` or `0px`. The Baseline-facing ends and internal Stack joins stay square. Smaller fills can clamp the radius to fit.

With the property unset, the standalone track and rounded fills use 6px. The Tile track follows `--feature-border-radius` with a 12px fallback. Its fill keeps the 6px default. Remove the declaration to restore these defaults.

Set the property with card-mod on the standalone Card's `ha-card` or `:host`. For a Feature, apply it on the **parent Tile**, alongside `features`, on the Tile's `ha-card` or `:host`. The Feature inherits the property. See [both examples](examples.md#square-or-rounded-corners). SBCP has no YAML field or Visual Editor control for this property.

**Invalid CSS is unsupported.** Negative lengths, percentages, multiple radii, slash syntax and malformed values are outside this contract. A malformed override can invalidate clipping, allowing a fill or a Component to paint outside its interval. Remove the override if this happens.

<a href="images/examples/example-round.png"><img src="images/examples/example-round.png" width="500" alt="A 3 px corner radius applied through the parent Tile rounds the track and outer fill corners."></a>

## Universal Paint

**Paint** describes how an area is colored. The fields below are relative to the chosen [Paint destination](#where-paint-applies), such as `bar.paint` or `ranges[].paint`. In this table, `paint.fill_style` means the `fill_style` key inside that object. For a Stack’s own palette, write `paint` directly inside its item in `stacks`. For a Component, write it inside that item in `components`. First choose the area. Then set only the properties that should change. Use `bar.paint` for the base fill, for example `bar.paint.fill_style` to choose a style. Each side of a Baseline or Target has an independent layer. A Stack can draw from a shared palette or give every Component its own Paint.

| YAML property | Default | Accepted values and formats | Scopes | Description |
|---|---|---|---|---|
| `paint.fill_style` | [By destination](#where-paint-applies) | `solid`, `gradient`, `bands`, `soft_bands`, `band_gradient` | Card, Entity, Stack, Component, Tile | Choose a [fill style](#fill-styles-reference). |
| `paint.color` | [By destination](#where-paint-applies) | CSS color | Card, Entity, Stack, Component, Tile | Solid color or sampling fallback. Default Bar color is `#4a9eff`. Default solid overlays use the theme accent with `#4a9eff` as fallback. Quote hex strings in YAML. |
| `paint.solid_fill` | `false` | Boolean | Card, Entity, Stack, Component, Tile | Use one color sampled from the active palette. |
| `paint.segments` | Three default bands | List of [Segments](#segment-boundaries) | Card, Entity, Stack, Component, Tile | Boundaries for the three Segment-based styles. |
| `paint.gradient_stops` | Built-in Gradient | List of [stops](#gradient) | Card, Entity, Stack, Component, Tile | Colors at percentage positions. |
| `paint.opacity` | `100` | Number from 0 to 100 | Card, Entity, Stack, Component, Tile | Opacity of this layer alone. 0 is transparent and 100 is fully opaque. |
| `paint.preset` | None or inherited | Exact name or `null` | Card, Entity, Stack, Component, Tile | Select a [shared preset](#paint-presets-and-shared-libraries). Only the six properties above belong in its definition. |

### Where Paint Applies

These are runtime defaults for each destination. An omitted overlay stays inactive where shown. Editor creations and explicit overrides may supply different values. Stack Paint can inherit the Card palette, while a Component without its own Paint receives an automatic solid shade.

| YAML property | Default | Accepted values and formats | Scopes | Description |
|---|---|---|---|---|
| `bar.paint` | Bands | Paint object | Card, Entity, Tile | Base layer. An Entity can override the Card. |
| `baseline.above.paint` / `baseline.below.paint` | Inactive | Paint or `null` | Card, Entity, Tile | Layer over the base, on the selected side of the origin. |
| `target.when_above.paint` / `target.when_below.paint` | Inactive | Paint or `null` | Card, Entity, Tile | Layer over Bar and Baseline when the threshold is crossed. |
| `ranges[].paint` | Solid accent | Paint object | Card, Entity, Actual Stack | Interval fill and outline above the underlying paints. |
| `stacks[].paint` | Card Bar palette | Paint object | Stack | Palette for the Stack’s Components. |
| `stacks[].components[].paint` | Automatic | Paint object | Component | Color or palette for a single Component. |

The same property names apply at every destination. A local property has priority over an inherited one. At one scope, a valid grouped property wins over its [legacy equivalent](#legacy-paint-fields). An older spelling can still provide an omitted property.

- Omit a layer to follow the same destination on the Card. Baseline and Target layers never borrow the opposite side’s Paint or the ordinary Bar’s colors.
- An empty `paint: {}` enables an overlay with the same destination’s settings or the default solid accent. The theme accent falls back to `#4a9eff`.
- On a Baseline or Target side, `paint: null` disables the layer, including an equivalent legacy setting. `bar.paint: null` is invalid and falls back without turning off the Bar.
- `preset: null` opts out of an inherited preset. Local Paint settings remain in force.

A palette spans the whole Scale even when only a small interval is visible. Labels, separators, Markers and the Needle remain above the Paint layers.

### Fill Styles Reference

The default Bar uses Bands. A color on its own selects Solid unless an explicit parent style or palette already applies. A base color by itself adds no stops to a palette. Set `fill_style` explicitly when you need a specific result.

<a href="images/examples/fill-styles.gif"><img src="images/examples/fill-styles.gif" width="500" alt="Full Needle comparison of Solid, Gradient, Bands, Soft Bands, Band Gradient and a sampled Band Gradient."></a>

<a name="fill-style-details"></a>

#### `solid`

Use one color throughout the painted interval. A named CSS color or a theme variable works as well as a quoted hex code.

```yaml
bar:
  paint: {fill_style: solid, color: '#2563eb', opacity: 65}
```

#### `gradient`

Place at least two stops in the `gradient_stops` list of the chosen [Paint destination](#where-paint-applies), such as `bar.paint.gradient_stops`. Set `pos` and `color` inside each list item. A plain `pos: 50` and `pos: '50%'` both mean halfway across the Scale. The built-in Gradient blends green `#4CAF50` at 0%, orange `#FF9800` at 50% and red `#F44336` at 100%.

| YAML property | Default | Accepted values and formats | Scopes | Description |
|---|---|---|---|---|
| `paint.gradient_stops[].pos` | Required | 0–100, number or percentage string | Card, Entity, Stack, Component, Tile | Percentage from minimum. Use distinct positions in ascending order. |
| `paint.gradient_stops[].color` | Required | CSS color | Card, Entity, Stack, Component, Tile | Color at this stop. See [sampling limits](#solid_fill). |

```yaml
bar:
  paint:
    fill_style: gradient
    gradient_stops:
      - {pos: 0, color: '#00F5D4'}
      - {pos: 70, color: '#FFF200'}
      - {pos: 100, color: '#FF007F'}
```

#### `bands`

Each Segment gives an interval one color. Adjacent Segments meet at a hard boundary. The first and last colors extend to the edges. Across a gap, Paint blends the preceding and following colors. The default boundaries are 0%, 33%, 75% and 100%, with green `#4CAF50`, orange `#FF9800` and red `#F44336` in order.

#### `soft_bands`

The same intervals get a short transition centered on the preceding Segment’s end. The blend spans 1.5 percentage points when both neighbors have room. Narrow Segments retain a hard boundary. A wider gap does not lengthen the transition.

#### `band_gradient`

Turn the Segment colors into a continuous gradient. With two or more Segments, the first color starts at the first `from` and the last reaches the final `to`. Intermediate colors sit at their Segment midpoints. This lets you place gradient colors using Scale values.

#### `solid_fill`

This switch works with a multicolor style. On an Entity or Tile it samples the current reading and uses one uniform color throughout the visible fill. Baseline and Target layers can still paint over it. In a full Needle gauge the entire rail changes color as the value changes.

For a sampled blend on an Entity or Tile, use three- or six-digit hex stops. CSS names such as `red` and `blue` can display in an ordinary Gradient, but may be skipped when computing a sampled color. See [Component sampling](#stack-and-component-paint).

### Segment Boundaries

Write `from`, `to` and `color` inside each `segments[]` entry of a [Paint destination](#where-paint-applies), such as `bar.paint.segments[]` on the Card or Tile Feature.

Each `segments` item has its own bounds and color. A bare number is a Scale value. A percentage follows the distance from minimum to maximum. Mix the two when useful. Only percentage anchors work in Proportional Paint.

| YAML property | Default | Accepted values and formats | Scopes | Description |
|---|---|---|---|---|
| `paint.segments[].from` | Required | Number, percentage string, `{fixed: n}` or `{percent: n}` | Card, Entity, Stack, Component, Tile | Start of the interval. Use literal values only. |
| `paint.segments[].to` | Next start or maximum | Same formats or `null` | Card, Entity, Stack, Component, Tile | End of this interval. Omit for Auto. |
| `paint.segments[].color` | Required | CSS color | Card, Entity, Stack, Component, Tile | Color of this interval. |

On a 0–10,000 W Scale, the first threshold here stays at 2,000 W. The second follows 75% of the Scale, or 7,500 W. Changing the maximum to 8,000 W moves only the second threshold in watts.

```yaml
bar:
  paint:
    fill_style: bands
    segments:
      - {from: 0, color: '#00F5D4'}
      - {from: 2000, color: '#FFF200'}
      - {from: '75%', color: '#FF007F'}
```

<a href="images/examples/segment-coordinates.png"><img src="images/examples/segment-coordinates.png" width="490" alt="Compare fixed thresholds of 2,000 and 6,000 W with 2,000 W and 75% on the same Scale."></a>

- Order the Segments by increasing start. Omitted ends use the next valid start or the Scale maximum for the last item. Adjacent intervals may touch. Overlaps have no supported precedence.
- Ensure `from < to` on every live Scale. A crossed or empty interval disappears for that update. An outlying absolute boundary can be useful for a [temperature palette](examples.md#room-temperatures-seven-day-rolling-peakfloor-and-humidity) on changing bounds.
- A boundary cannot follow an Entity, even with a fallback. Use well-formed percentages from 0 to 100. A malformed grouped palette can fall back as a whole. Invalid individual legacy Segments can be ignored.
- The editor’s checkerboard means a gap in the authored coverage. Choose the **Undefined** row to prepare a Segment for the gap. The actual Bar still follows the chosen style’s interpolation and edge rules.

For an older Card, check the [Segment coordinate compatibility setting](#legacy-paint-fields).

### Stack and Component Paint

A Stack starts with the Card’s Bar palette. Use `stacks[].paint` for a different palette, then `components[].paint` for a specific Component. A color alone on a Stack or Component chooses a solid fill unless it accompanies a preset. Components without their own Paint get solid shades in the order you added them. Each uses the Stack’s opacity and keeps its shade when automatic sorting changes the display order.

To choose the starting color, the Card first samples the middle of the first Component’s explicit Paint, then the middle of the Stack’s configured or inherited Paint. If neither supplies a usable color, it tries the first configured Segment, the theme accent and finally `#4a9eff`.

- **Actual** uses the Bar’s Scale. Color bands can use absolute values or percentages. With `solid_fill: true`, a Component samples its own midpoint before clipping.
- **Proportional** uses the full composition from 0% to 100%. For each Segment, write `from: '0%'` and `to: '100%'` or other percentage boundaries. Even a bare `0` is an absolute value. An absolute Segment boundary, including one in a preset, causes a warning and fallback for that whole Paint. Gradient Stop positions already represent percentages, so `pos: 50` is valid. With `solid_fill: true`, a Component samples the midpoint of its share.

See the [Stack utilization recipe](../examples/recipes/energy/stack-utilization.yaml) for both modes on one Card.

### Opacity

Use 0 for a transparent layer and 100 for a fully opaque one. Invalid opacity falls back to 100 without losing other valid Paint settings. An outline-only Range still draws its outline at 0. If a selected preset omits opacity it supplies 100. A local opacity takes precedence.

An empty Opacity input shows the effective value as a hint. The spinner and arrow keys start there. A first decrement from 100 gives 99, or from an inherited 50 gives 49. Clearing the number restores the preset, inherited value or default.

### Paint Presets and Shared Libraries

Publish named Paint once on a standalone Card and reuse it across the saved dashboard, including other views and Tile Features.

| YAML property | Default | Accepted values and formats | Scopes | Description |
|---|---|---|---|---|
| `preset_library.paint` | No definitions | Mapping of names to objects | Card | Contribute a library to this dashboard. |
| `preset_library.paint.<name>` | Standard Paint defaults | Object with up to six [Paint properties](#universal-paint) | Card | Exact, case-sensitive name. A preset cannot reference another preset. |

```yaml
preset_library:
  paint:
    Warning:
      fill_style: gradient
      gradient_stops:
        - {pos: 0, color: '#facc15'}
        - {pos: 100, color: '#dc2626'}
      opacity: 90
```

Enable **Share Paint Presets**, then save the Card and dashboard. Reopen the editor before selecting a newly created name. A second Card can now use this fragment.

```yaml
bar:
  paint: {preset: Warning, opacity: 60}
```

A named preset supplies all six properties. Omitted properties use preset defaults, including Bands, the default Segments, `solid_fill: false` and opacity 100. The previous destination does not supply omitted properties. A local override such as 60 above changes just that property.

**Duplicate names.** Each contributing Card can define many names. A name defined on more than one Card conflicts even if the definitions match. Other names stay usable. The defining Cards show the duplicate in **Messages**, even with the preset panel closed. A consumer of the conflicting name reports a separate warning and uses the same destination’s inherited Paint or defaults. A missing or invalid name also falls back. [Reproduce a conflict](examples.md#universal-paint-and-presets).

<a href="images/examples/example-conflict.png"><img src="images/examples/example-conflict.png" width="500" alt="Two Cards define Thermal. The warning asks for one definition to be renamed or removed."></a>

Editing, renaming or deleting a definition never rewrites its references. Once saved, one remaining definition resolves the name. No definition leaves it missing. Unsaved drafts and other dashboards have no effect. Any Card library, even an empty one, takes precedence over the [legacy dashboard library](#legacy-paint-fields).

**Selecting a preset.** Choose **Inherited** on an Entity to clear its local reference, or **None** to write `preset: null` and keep local properties. The Card and Tile menus offer None and the available names. Switching presets asks for confirmation if it would discard local overrides. **Reapply preset** appears for an explicit name with local changes. Confirming clears its local properties and their legacy aliases but keeps the name. Cancelling leaves the settings intact.

### Paint Controls in the Visual Editor

The editor shows controls appropriate to the selected area. **Enable Paint** controls that layer independently of the threshold or marker. **Base color** and its CSS text field pair the resolved swatch with your original value. **Opacity** shows its effective starting value when empty. Use **Solid fill**, **Segments** and **Gradient Stops** according to style.

<a href="images/examples/paint-boombox.png"><img src="images/examples/paint-boombox.png" width="900" alt="Preset hero-boombox selected for Grid. The editor reports which Paint settings come from the preset."></a>

The first **Fill style** option shows what clearing the local choice will do. **Default (Bands)** uses the built-in style, **Inherit (Gradient)** follows the parent and **Preset (Gradient)** follows the selected preset. Plain **Gradient** is an explicit choice.

A valid edit to an existing boundary or stop updates the preview as you type. Required positions can retain an unfinished draft. An optional end supports **Auto**. Choose **Add** to commit a new palette row. **Reset to default paint settings** or **Reset to Card paint settings** clears local Paint and aliases for this destination. Save applies the draft. Cancel discards it.

If a dashboard preset refreshes during a Segment boundary or Gradient Stop position edit, the editor keeps the palette rows you were editing. Committing the edit creates a local palette override from those rows.

If a preset refresh removes the gap before the first Segment while you’re editing **From**, the field can lose focus and its validation message can disappear. Your unfinished text stays in place. Select the field again to finish the edit and check the preview.

## Stacks and Components

Put several contributions on one Bar. **Actual** draws amounts from zero against a common Scale. **Proportional** shows the mix of positive contributions. Both can show spare capacity and let you change the main reading independently of the shape.

This complete Card needs no helpers. The computer uses 360 W and the lights use 240 W, leaving 400 W spare.

<a href="images/examples/example-studio.png"><img src="images/examples/example-studio.png" width="500" alt="Studio power at 600 of 1,000 W with Computer, Lights and Spare in the expanded Legend."></a>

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

### Stack Fields

Write these settings on one item in `stacks`. Use the same [Layout](#layout-options-and-responsive-behavior), [Scale](#scale-and-dynamic-value-sources), [Formatting](#formatting) and [gestures](#stack-and-component-actions) as on the Card. The default label position is Above unless the Card explicitly chooses one.

| YAML property | Default | Accepted values and formats | Scopes | Description |
|---|---|---|---|---|
| `stacks[].mode` | Required | `actual`, `proportional` | Stack | In YAML there is no implicit mode. An invalid mode prevents this bar from rendering. |
| `stacks[].name` | `Stack` | Text | Stack | Row heading and name used in sorting. |
| `stacks[].icon` | No icon | Icon ID or `false` | Stack | Optional row icon. Hero omits it. |
| `stacks[].components` | Required | List of Component objects | Stack | Declare contributions, then any computed Available intervals. |
| `stacks[].capacity` | From Scale | Object | Stack | Set the positive and negative limits independently. |
| `stacks[].capacity.positive` | Greater of 0 and maximum | Nonnegative Stack source | Stack | Capacity above zero. |
| `stacks[].capacity.negative` | Greater of 0 and minus minimum | Nonnegative Stack source | Stack | Magnitude of capacity below zero. |
| `stacks[].display` | Automatic | Object | Stack | Choose the primary text independently of the painted composition. |
| `stacks[].display.quantity` | Automatic | One [quantity](#displayed-quantities) | Stack | Set a particular reading. Omit for Automatic. |

The same [order and position](#row-and-reservation-settings) fields determine the Stack’s place among bars. A Stack can also override [Legend participation](#stack-legend-and-in-segment-labels), [segment labels](#in-segment-stack-labels), [Paint](#stack-and-component-paint) and [Component sorting](#component-sorting). Put these fields directly on the Stack.

An Actual Stack accepts [Ranges](#card-ranges), [Target markers](#target-marker) and [Reference Markers](#generic-reference-markers). Supply each [Peak or Floor reference](#reference-extrema-on-an-actual-stack) locally. A Proportional Stack shows the composition without these overlays.

Use `scale.direction: reverse` to mirror a Stack. Its zero separator follows the Scale. Entity Baselines, Target Paint, Needle and `bar.direction` do not apply. Set animation on the Card, and set a Stack’s own Paint on `paint`.

### Component Fields

Use one item per contribution in `components`. Its sign determines the side. A computed Available item needs no sensor.

| YAML property | Default | Accepted values and formats | Scopes | Description |
|---|---|---|---|---|
| `stacks[].components[].name` | Automatic | Text | Component | Legend and label name. An unnamed contribution falls back to its Entity ID or Component number. |
| `stacks[].components[].value` | Required for a contribution | Number, ID, signed percentage or [Stack source](#capacity-and-sources) | Component | A fixed or live amount, or a percentage of the capacity on that side. |
| `stacks[].components[].available` | `false` | Boolean | Component | Use remaining capacity instead. A supplied `value` is ignored. |
| `stacks[].components[].side` | `positive` | `positive`, `negative` | Component | Available only. Choose one spare interval per side, always outermost. |
| `stacks[].components[].paint` | Automatic shade | Paint object | Component | Specify the Component’s [color or palette](#stack-and-component-paint). |
| `stacks[].components[].position` | Unpinned | `first`, `last`, positive integer | Component | Reserve a [place on the current side](#component-sorting) while sorting contributions. |

Tap, Hold and Double Tap inherit [independently](#stack-and-component-actions). Other row settings, including formatting, belong to the Stack as a whole. A duplicate Available item on the same side is ignored and reported. Available contributes no consumption.

### Capacity and Sources

The positive and negative sides are independent. If the Scale is −2,000 to 4,000 W, the default capacities are 2,000 W negative and 4,000 W positive. A Scale entirely above zero has no default negative capacity, and vice versa. A capacity changes utilization and Available. The Scale still controls where an Actual Stack clips.

Use **one** [source](#source-forms) for each side or Component. A live Attribute uses `{entity: {id: sensor.desk, attribute: watts}}`. If multiple kinds appear, the priority is `entity`, `fixed`, `percent`. Even an invalid higher-priority key selects its kind. The lower-priority keys never become fallbacks.

```yaml
stacks:
  - name: Power budget
    mode: actual
    scale: {min: -2000, max: 4000}
    capacity: {positive: '75%'}
    formatting: {unit: W}
    components:
      - {name: Workbench, value: '50%'}
      - {name: Export, value: '-25%'}
      - {name: Headroom, available: true}
```

Here positive capacity is 75% of 4,000 W, or 3,000 W. Workbench uses 50% of that capacity, or 1,500 W. Export contributes −500 W. The spare positive interval is 1,500 W. The net reading is 1,000 W.

- A missing, `null` or empty capacity side uses the Scale. A malformed or negative static override warns and falls back. A configured live capacity that fails stays unknown. A missing capacity on one side leaves the other side independent.
- In **Actual**, opposite signs grow outwards from zero. The visible Scale may clip the composition even though the underlying quantities still count. When the same limit causes both clipping and a capacity overrun, one warning describes both. Separate limits can produce separate messages.
- In **Proportional**, the width divides among participating positive amounts, including positive Available when present. Hidden Components keep their share. Negative contributions are invalid. With no positive sizes there is no share to draw. Negative Available is calculable but takes no space.

**Incomplete readings.** Known contributions can still appear with a striped cue. Check **Messages**. An incalculable total shows `?`. An incomplete total can also prevent computing an Available share. When a Proportional total is incomplete, do not infer missing amounts from the displayed widths.

Supply a complete number such as `12` with unit metadata. A state of `12 kWh` fails the strict numeric check. A conflict between inferred units can prevent drawing the composition. Live capacity checks use the source Entity’s unit even for an Attribute. With two known, conflicting units that capacity stays unknown. Set `formatting.unit` on the Stack only when you have already made the quantities compatible.

### Displayed Quantities

A change in `display.quantity` leaves the composition and sorting keys intact. Choose one literal value from the first column.

| `display.quantity` | Reading |
|---|---|
| `value` | Signed sum of contributions. |
| `abs_value` | Absolute value of the signed sum. |
| `magnitude` | Sum of absolute amounts on both sides. |
| `capacity` | Combined capacity. |
| `capacity.positive`, `capacity.negative` | Capacity on one side. |
| `available` | Sum of unused amounts. Each side stops at zero. |
| `available.positive`, `available.negative` | Unused capacity on one side. |
| `utilization` | Larger of the positive and negative used-capacity percentages. The Legend’s [Overall](#stack-totals-in-the-legend) uses both sides together. |
| `utilization.positive`, `utilization.negative` | Percentage used on one side. |
| `value_capacity` | Signed value and capacity together. Uses positive capacity in Proportional, the applicable side on a one-sided Actual Scale, or combined capacity on a bipolar Scale. |

**Automatic** uses `value_capacity` on a one-sided Actual Stack or a Proportional Stack when the applicable capacity has a valid override. A live override still counts during an outage. Other cases use `value`, including a bipolar Actual Stack. An invalid quantity falls back to `value`. Omit `quantity` to return to Automatic. [Compare three Stacks](a-day-at-home.md#energy).

### Manual Order

By default, Entities come first, then Stacks. The first Entity has order 100 and each successive bar adds 100. With two Entities, set `order: 150` on a Stack to put it between them. Equal orders put Entities before Stacks, then follow declaration order within each list. Setting `order` on one bar leaves the other bars’ default numbers unchanged.

### Editing and Motion

In **Bars**, choose **+ Add entity bar** or **+ Add stacked bar**. A new Entity has an empty Entity picker. A new Stack starts with `mode: actual` and an empty Component list. The editor moves focus to the new Entity or Stack name. Add a contribution and select an Entity in the empty picker, or choose another source type. **Add Available** selects the first free side, positive first, and only the positive side in Proportional.

The **Displayed quantity** menu explains which reading Automatic would use as you change the Scale, mode or capacity. During a compatible value change the segments can move smoothly. A new, removed, reordered or sign-changing Component, a conflicting visual cue, or a reading that interrupts motion can make the complete new composition appear immediately.

<a name="automatic-entity-and-stack-sorting"></a>

## Automatic Sorting

### Entity and Whole-Stack Sorting

The standalone Card starts in manual order. In the Visual Editor, open **Sorting** below **Bars**. Set **Sort Entities by** and **Sort Stacks by** independently. The preview and dashboard show live order while **Bars** keeps the manual order used for ties. Changes in rank never write to your configuration.

| YAML property | Default | Accepted values and formats | Scopes | Description |
|---|---|---|---|---|
| `sort.entities` | Manual | Sort object | Card | Order only the Entity slots. |
| `sort.entities.by` | Required when sorted | `name`, `value`, `abs_value` | Card | Compare the effective name or an unrounded reading. |
| `sort.entities.direction` | By key | `asc`, `desc` | Card | Ascending for names, descending for numbers. |
| `sort.stacks` | Manual | Sort object | Card | Order only the Stack slots. |
| `sort.stacks.by` | Required when sorted | `name`, `value`, `abs_value`, `magnitude`, `utilization` | Card | Compare Stack names or calculated quantities. |
| `sort.stacks.direction` | By key | `asc`, `desc` | Card | Ascending for names, descending for numbers. |

The editor below sorts Entities by absolute value and each Stack by its more heavily used capacity side. A saved direction can differ from the default for a new key.

<a href="../images/at-home/editor-sorting.png"><picture><source media="(max-width: 760px)" srcset="../images/at-home/editor-mobile.png"><img src="../images/at-home/editor-sorting.png" width="900" alt="The Sorting controls use Absolute value for Entities and Utilization for Stacks."></picture></a>

```yaml
sort:
  entities: {by: abs_value, direction: desc}
  stacks: {by: utilization}
```

### Sort Keys and Reserved Positions

| Key | Entity | Whole Stack | Default direction |
|---|---|---|---|
| `name` | Configured name, then Home Assistant friendly name, then Entity ID | Configured name, otherwise Stack | `asc` |
| `value` | State or selected Attribute | Signed total | `desc` |
| `abs_value` | Absolute reading | Absolute value of the signed total | `desc` |
| `magnitude` | — | Sum of the absolute contributions | `desc` |
| `utilization` | — | Higher of the positive and negative capacity percentages | `desc` |

For example, +20 W and −60 W give a signed total of −40 W, an absolute total of 40 W and a magnitude of 80 W. With 100 W of capacity on each side, the sorting utilization is 60%. The Legend shows 40% overall because it combines both capacities. Changing `display.quantity` leaves sorting unchanged. Hidden Components still count. Excluded Components and Available do not contribute to consumption.

Both directions (`asc` and `desc`) work with every supported key. Names follow the Home Assistant language, ignore case and sort Room 2 before Room 10 in ascending order. Compare like units. Numbers are unrounded and there is no unit conversion. Unknown numeric results, including incompatible aggregates and undefined utilization under load at zero capacity, come last among unpinned bars in both directions. Equal keys keep manual order even after earlier updates put them in a different order.

Manual `order` determines where Entity and Stack slots appear. Each collection reserves its own positions. In **Entity, Stack, Entity, Stack**, `position: 2` reserves row three for an Entity or row four for a Stack. Use `first`, `last` or a positive whole number starting at 1. Only rendered Stacks count. Reservations apply before sorting, even if a pinned reading is unavailable. The remaining bars fill the free slots of their own kind. With sorting off for a collection, its positions have no effect.

An invalid mapping, missing or unsupported `by`, or invalid `direction` warns and keeps manual order in the affected collection. Invalid and out-of-range positions warn and leave that bar unpinned. When multiple bars claim one slot in the same collection, all claimants receive a warning and sort normally. For example, `first` and `1` conflict. See [live loads with sliders](examples.md#live-loads-with-sliders) and [rank Stacks by utilization](examples.md#rank-stacks-by-utilization).

Choose **Default (Ascending)** or **Default (Descending)** to let the key determine the direction. An explicit **Ascending** or **Descending** stays selected when you change keys. Returning to **Default** removes only `direction`. Choosing **Manual** removes only the selected collection’s sorting definition. Any positions you set remain saved and become active again when you re-enable sorting.

Expand a bar to set **Entity position** or **Stack position**. Choose **First**, **Last** or **Specific position**. A specific position starts at 1 and accepts positive whole numbers. Clear the number or choose **Unreserved** to remove the reservation.

### Keyboard Navigation and Position Editing

Use **Tab** to move between controls and **Enter** or **Space** to activate buttons. The manual list supports keyboard reordering as well as dragging. Keep these two limits in mind.

- On a page with smooth scrolling, a live rank change during Tab navigation can stop scrolling before the focused item is visible. In WebKit this can also affect End while focus is in the Card. Scroll to the focused control or navigate again before activating it.
- If you clear a **Specific position**, enter an invalid number such as zero and leave the field, the position becomes **Unreserved**. Selecting **Specific position** again can temporarily show the discarded zero or an empty field while the preview uses position 1. Focus the field and Tab out, or reopen the Editor to check the saved value.

### Component Sorting

Expand a Stack in **Bars** and choose **Sort Components by** under **Components**, or put `sort` inside the Stack in YAML. Each side fills independently from zero outward. This works independently of Entity and whole-Stack sorting. Reversing the Scale mirrors the result. Proportional Stacks rank their positive contributions.

Expand a Component to set **Component position on current side**. **First** keeps it nearest zero on whichever side it occupies. **Last** keeps it after the other contributing Components. Computed Available always stays outermost and has no position control. **Manual** on this Stack leaves other Stacks and both Card sorting choices unchanged.

| YAML property | Default | Accepted values and formats | Scopes | Description |
|---|---|---|---|---|
| `stacks[].sort.by` | Required when sorted | `name`, `value`, `abs_value` | Stack | Order each side independently. Omit `sort` for declaration order. |
| `stacks[].sort.direction` | By key | `asc`, `desc` | Stack | Name defaults to ascending. Both numeric keys default to descending. |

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

<a href="../images/at-home/component-order.png"><img src="../images/at-home/component-order.png" width="500" alt="On the export side the signed row puts −750 W next to zero. The absolute row starts with −1,450 W."></a>

The [phase example](examples.md#sort-components-on-each-side-of-zero) compares two negative readings. Play the same sequence on the [Grid view](a-day-at-home.md#two-ways-to-rank-exports) or [edit all three sorts](a-day-at-home.md#try-all-three-sorts-in-the-visual-editor).

<a name="stack-legend-and-in-segment-labels"></a>

## Universal Legend

One Legend can describe all participating bars on a standalone Card. Choose **Layout → Legend** for the Card and the **Legend** control inside a bar for its participation. The editor’s **Automatic** caption shows the result of omitting that choice with the other settings unchanged. For example, **Automatic (Off)** can become **Automatic (Compact)** when you add a Stack.

| YAML property | Default | Accepted values and formats | Scopes | Description |
|---|---|---|---|---|
| `legend.mode` | Automatic | `'off'`, `collapsed`, `compact`, `expanded` | Card | Set the starting view. Quote `'off'` in YAML. |
| `legend` | Automatic | Boolean | Entity, Stack | Include this bar and request activation (`true`) or leave it out (`false`). Omit to join when the Legend opens. |

| Card `legend.mode` | Starting presentation |
|---|---|
| Omitted (Automatic) | Open Compact for a participating Stack, a participating bar with Ranges, or any bar set to On. Marker-only Cards keep their previous appearance by default. |
| `'off'` | Suppress the Legend, even if a bar is set to On. |
| `collapsed` | Show a single line of complete symbols and names, a `+N` count for those that do not fit, and the disclosure arrow. |
| `compact` | Show symbols, names, live values and units, including any selection or visibility changes. |
| `expanded` | Open with interaction controls, Marker details and Stack quantity summaries. |

A bar set to Off keeps its Paint, labels, Markers and Ranges. The Card’s Off always wins. The explicit display modes work on marker-only Cards too. Use the `entities` list to set `legend: true` for a single Entity. A bar still needs an eligible entry. With none, the disclosure disappears.

Groups follow bar order. Identical bars remain independent. A single group needs no heading. Entries appear in the order Components, Ranges, Target, Peak, Floor and Reference Markers. Inherited markers use each bar’s Scale, units and available slots. A common Target appears once. A Reference Marker shows its anchor value and, in Details, any independent label. Peak and Floor include their windows. Proportional Stacks list Components only.

### Details and Visibility

<a href="../images/at-home/legend-highlight.png"><img src="../images/at-home/legend-highlight.png" width="630" alt="Storage Legend in Details with one item highlighted and independent status controls."></a>

**Using the Legend.** Open **Details** to interact with entries. Set `legend.mode: expanded` for Details as the initial view. Saved browser preferences can override that initial choice. Hover or focus to highlight a painted item. Select its name to keep the highlight, then select it again to clear it. A highlighted Range brings its outline forward without reordering fills. Selection leaves the calculations intact. Use the status button beside the entry to change its visibility.

| Entry | Status cycle |
|---|---|
| Component | **Visible → Hidden → Excluded → Visible**. Hidden leaves a gap and keeps the contribution in the calculation. Excluded closes the gap and removes the contribution. |
| Range or Marker | **Visible → Hidden → Visible**. A hidden Marker still tracks its source. Hiding a Target leaves its Paint active. |

Use **Compact** to return to the short list. Press **Enter** or **Space** on a focused button to activate it and **Escape** inside the open Legend to collapse it. Readings keep updating in every presentation. On mouse or trackpad desktops a single-line Details entry uses about 28 px. Touchscreens, including laptops with touch, retain 44 px controls. Longer labels and values can wrap. [Marker-only example](examples.md#marker-only-legend)

<a name="legend-totals"></a>

### Stack Totals in the Legend

In **Details**, a Stack’s summary shows capacity, remaining capacity (**Available**) and utilization. On a bipolar Stack, **Overall** utilization divides the sum of the positive and negative load magnitudes by the combined capacity. Loads in opposite directions both count. With 4,500 W of capacity on each side and 1,850 W of positive load, Overall shows 21%, Positive 41% and Negative 0%. The configurable `display.quantity: utilization` reading uses the higher side percentage, 41% in this example.

Each side still shows its own utilization and can exceed capacity even when Overall is below 100%. Percentages are uncapped. An unresolved reading shows `?`. Zero capacity with no load gives 0%, and zero capacity with a load gives `overflow`.

Excluding an Available Component changes its representation and any proportional share allocation. It leaves consumption, capacity, calculated availability and utilization unchanged. Negative-side Available stays calculable on a proportional Stack and is marked **Not applicable** to its geometry.

### Legend Preferences

The browser remembers whether each Legend is open or folded and which view to show when you reopen it. It also remembers Hidden and Excluded entries across navigation, reloads and later sessions. **An excluded Component still changes the Stack when you return.** To include it again, open **Details** and press **Excluded**. To show a hidden Component, press **Hidden**, then **Excluded**. A hidden Range or Marker needs just one press.

Preferences stay in this browser for this Home Assistant site, dashboard view, Card position and user when available. They do not change YAML or sync between browsers. Selections, highlights and Editor preview interactions stay temporary. A different configured `legend.mode` sets the starting presentation. Card Off and per-bar Off still take precedence.

Moving a Card, reordering entries or changing their sources can reset the choices. Identical Cards are distinguished by position. If the saved definitions no longer match, the Card starts with its configured presentation and all entries Visible. If browser storage is blocked, the controls still work for the current Card.

<a name="stack-labels"></a>

### In-Segment Stack Labels

Use `segment_labels` in **Layout → Stack presentation** for all Stacks or **In-segment labels** for one Stack. Each field inherits independently. Here the Legend starts expanded and the segments show their values.

<a href="images/examples/example-editor-layout.png"><picture><source media="(max-width: 760px)" srcset="images/examples/example-editor-layout-control.png"><img src="images/examples/example-editor-layout.png" width="900" alt="Layout controls show an Expanded Legend and the three Stack segment label options."></picture></a>

| YAML property | Default | Accepted values and formats | Scopes | Description |
|---|---|---|---|---|
| `segment_labels.show_name` | `false` | Boolean | Card, Stack | Show the Component name when space permits. |
| `segment_labels.show_value` | `true` | Boolean | Card, Stack | Include its formatted amount. |
| `segment_labels.show_unit` | `false` | Boolean | Card, Stack | Include the unit alongside the amount. |

To start with the Legend folded and request all three fields, use the following Card fragment.

```yaml
legend:
  mode: collapsed
segment_labels:
  show_name: true
  show_unit: true
```

A segment displays the first fitting label in this order, using only enabled fields. Try name + value + unit, then value + unit, then value. A name can also appear on its own. If the label cannot fit, the Legend still carries the reading. Labels stay centred in their Component. Markers draw over them and can move without hiding them. Labels yield to an Inside primary label and hide during Stack clip animation. The Legend remains current while the clips move.

## Card Ranges

Mark one or more operating intervals independently of the current reading. Omit `ranges` to inherit the Card list. A local list replaces all intervals and Paints. Use `ranges: []` to clear it. A malformed local list warns and leaves the bar without Ranges. A Proportional Stack or Tile cannot draw them.

| YAML property | Default | Accepted values and formats | Scopes | Description |
|---|---|---|---|---|
| `ranges[].name` | Range and item number | Text | Card, Entity, Actual Stack | Identify the interval in the Legend and accessible description. |
| `ranges[].start` | Required | Number, 0–100%, ID or [source](#source-forms) | Card, Entity, Actual Stack | Lower endpoint. A live source can have one fixed or percentage fallback. |
| `ranges[].end` | Required | Same forms as start | Card, Entity, Actual Stack | Upper endpoint. Must resolve strictly above the start. |
| `ranges[].paint` | Solid accent, 100% | [Paint](#universal-paint) | Card, Entity, Actual Stack | Color both outline and interior. Set opacity to 0 for an outline alone. |

On a 14–30 °C Scale, a 25% fallback is 18 °C. With the helper at 19 and the thermostat’s upper limit at 23, the live Range is 19–23 °C. The [complete two-room example](examples.md#comfort-band) replaces it with a fixed outline in the bedroom.

```yaml
ranges:
  - name: Heating limits
    start: {entity: input_number.heating_low, percent: 25}
    end:
      entity: {id: climate.living_room, attribute: target_temp_high}
      fixed: 24
    paint: {color: '#14b8a6', opacity: 40}
```

<a href="images/examples/example-editor-limit.png"><picture><source media="(max-width: 760px)" srcset="images/examples/example-editor-limit-control.png"><img src="images/examples/example-editor-limit.png" width="900" alt="Range endpoints use a heating helper and a thermostat Attribute, with fallbacks of 25% and 24."></picture></a>

### Editing a Range

Open **Ranges** on the Card, under an Entity’s **Overrides**, or in an Actual Stack. **Add Range** starts at 25% and ends at 75% of the Scale. Each new Range has an explicit `paint.opacity: 0` so only its outline shows. Raise Opacity to fill it. An omitted opacity in YAML still defaults to 100% without a preset. Enter a number or a percentage including the `%` sign for each limit. Choosing or changing an Entity or Attribute keeps that field as the fallback. Use **×** to remove the Entity and its Attribute while keeping the fallback. Editing or clearing the fallback leaves the live source in place. Opening a live-only Range adds no fallback. Open **Paint** inside the Range to choose a preset, adjust opacity or edit colors, Segments and Gradient Stops independently of Bar Paint. Use the arrows to change the drawing order.

On an Entity or Actual Stack, **Override** copies the Card list for local editing. **Add Range** while inheriting also copies that list before appending the new interval. **Clear** or removing the last local Range leaves an empty list. **Inherit** discards the local list and follows the Card again.

When you add a Range to an Entity with no local or inherited Needle setting, the editor enables the default white Needle with **Fill extent → To value**. The fill tracks the reading and keeps its existing Bar Paint. The same applies to Card-level Add when the Card contains only one Entity and that Entity inherits its Ranges. An explicit `bar.needle: false` or any existing Needle object takes precedence.

Removing a Range keeps the Needle setting. Loading YAML, copying a list with **Override**, adding a Range to a Stack or adding a shared Range to a multi-bar Card leaves Needle settings alone.

### Resolution and Drawing Order

A finite reading, including zero or a negative number, takes priority even outside the Scale. If the Entity is missing, unknown or unavailable, the Attribute is missing, the value is nonnumeric or a known unit conflicts with the bar, the endpoint uses its fallback. A percentage follows the entire current Scale. A source that recovers takes priority again. Existing live-only limits have no implicit fallback.

Entity and Attribute readings use their source's `unit_of_measurement`. Known units must match the bar's effective unit after trimming, including case. Missing metadata is allowed. When the bar has no known unit and the two live readings disagree, the Card reports incompatible units. The Card performs no conversion. A missing or invalid endpoint, incompatible pair or resolved Start greater than or equal to End hides just that Range and produces a warning. The Card never swaps the endpoints.

Each interval follows Scale Direction, clips at the Scale edges and crosses zero continuously. Bar Direction and the primary reading do not move it. An unavailable reading keeps its track, while an absent primary entity still uses the missing-entity placeholder. Intervals entirely outside the Scale draw nothing.

Range Paint defaults to the solid accent color at 100% opacity. A Range has **one Paint**. Its fill uses the configured opacity. Its outline stays opaque and takes its color from the midpoint of the visible interval. A gradient spans the whole Scale. Set `paint.opacity` to `0` for an outline alone or use a translucent fill to keep the reading visible.

Range fills draw over the Bar, including Target Paint, or the Actual Stack. Outlines draw above all Range fills. Later Ranges draw over earlier ones within each layer. Labels, the Needle and Reference Markers stay in front. Ranges consume no marker slots and have no actions.

The Legend lists each Range separately, including coincident intervals. It shows the resolved start and end in the bar’s number format, even when part or all of the interval falls outside the Scale. An outline-only Range has a hollow swatch. If resolution fails, the entry shows a status such as **Unavailable**, **Invalid order** or **Incompatible units** until the source recovers. [Example](examples.md#comfort-band)

## Baseline

Use a Baseline to start a fill at a meaningful point, such as zero for a meter that can import and export. The interval grows from that point toward the reading. On a reversed Scale, a value above the origin may lie to its left. Gradients and Markers keep their original Scale coordinates.

<a name="baseline-options"></a>

### Structured Baseline Configuration

| YAML property | Default | Accepted values and formats | Scopes | Description |
|---|---|---|---|---|
| `baseline.enabled` | Automatic | Boolean | Card, Entity, Tile | Omit for activation when the source resolves. Set `false` to disable it. |
| `baseline.at` | No origin | Number, percentage, ID or [source](#source-forms) | Card, Entity, Tile | Position of the fill origin. |
| `baseline.above` / `baseline.below` | No overlay | Side object or `null` | Card, Entity, Tile | Independent settings for the higher or lower part of the Scale. |
| `baseline.above.paint` / `baseline.below.paint` | Inactive | [Paint](#universal-paint) or `null` | Card, Entity, Tile | Color the revealed portion on that side. `null` disables that layer. |

In the editor, **Enable Baseline** reflects the effective setting. The active line stays visible even when the value equals the origin and the filled interval is empty. The theme determines its color. There is no separate line option. A resolved Baseline takes precedence over Bar Direction and Needle. If its live source and fallback both fail, the line disappears and the normal fill or Needle returns.

On an Entity, `baseline: null` removes the inherited origin and side settings. Clearing a local override in the editor returns to the Card settings. In either editor, enter a number or a Scale percentage in **Value**. If you also choose an Entity or Attribute, the number or percentage becomes its fallback.

### Centered Zero Baseline

On this −3,000 to 3,000 W Scale, a reading of −1,650 W fills left from the center. The editor’s two Paint summaries show the colors on each side.

<a href="images/examples/example-editor-origin.png"><picture><source media="(max-width: 760px)" srcset="images/examples/example-editor-origin-control.png"><img src="images/examples/example-editor-origin.png" width="900" alt="Baseline enabled at zero. Above uses green and Below uses translucent blue."></picture></a>

```yaml
scale: {min: -3000, max: 3000}
baseline:
  at: 0
  above:
    paint: {fill_style: solid, color: '#22c55e'}
  below:
    paint: {fill_style: solid, color: '#3b82f6', opacity: 55}
```

### Off-Center Baseline

Keep `baseline: {at: 0}` and change the Scale to `{min: -2000, max: 4000}`. Zero now sits one third of the way from the minimum. The visible origin moves while its meaning stays the same.

### Percentage Baseline

Use `baseline: {at: '50%'}` to keep the origin halfway across changing bounds. The midpoint is 0 on −100 to 100 and 1,000 on −2,000 to 4,000. A numeric `at: 50` would keep the origin at the value 50.

### Dynamic Baseline

A live origin and its indicator move when the Entity changes. The example falls back to zero. `bar.animated` controls these transitions too.

```yaml
baseline:
  at: {entity: input_number.power_reference, fixed: 0}
```

### Baseline Colors and Overrides

<a href="images/examples/baseline.png"><img src="images/examples/baseline.png" width="490" alt="Compare a zero origin, the midpoint and a live origin at 2,000 W with independent colors."></a>

<a name="above-baseline-color-only"></a>

<a name="above-and-below-baseline-colors"></a>

Set just `above.paint` to keep the underlying fill on the lower side when there is no inherited Below layer. Add `below.paint` for a second color. Side layers remain over the sampled base color with `solid_fill: true`. See the [complete comparison](examples.md#baseline-origins-and-side-colors) and [opacity example](examples.md#directional-baseline-paint-and-opacity).

### Target and Baseline Interaction

A Target changes neither the Scale nor the fill origin. Its Paint can cover only the part of the revealed interval that qualifies. If the origin is 80, the value is 40 and the Target is 60, canonical Above Paint stays off. The legacy upper color can still cover 60–80. See the [directional rules](#directional-paint-behavior).

## Target Marker

Set a shared limit with `target.at`, then give either side a different threshold if needed. The Target sits in the lower lane. On Actual Stacks it adds markers only. Entity bars and Tile Features can also highlight violations with Paint.

<a name="target-options"></a>

### Shared and Directional Thresholds

| YAML property | Default | Accepted values and formats | Scopes | Description |
|---|---|---|---|---|
| `target.at` | No threshold | Number, percentage, ID or [source](#source-forms) | Card, Entity, Actual Stack, Tile | Shared position for both sides. |
| `target.when_above` / `target.when_below` | Shared threshold and marker | Side object | Card, Entity, Actual Stack, Tile | Set independent limits. One side can stand alone. |
| `target.when_above.at` / `target.when_below.at` | Shared or inherited | Same forms as `at` | Card, Entity, Actual Stack, Tile | Whole source for that direction. |
| `target.when_above.marker` / `target.when_below.marker` | Shared or inherited | Marker object | Card, Entity, Actual Stack, Tile | Override visibility, color, shape, direction or label. |
| `target.when_above.paint` / `target.when_below.paint` | Inactive | [Paint](#universal-paint) or `null` | Card, Entity, Tile | Highlight the part crossing this threshold. Disable with `null`. |

Put the following keys directly under `target` for a shared marker. Use the same keys in `target.when_above.marker` or `target.when_below.marker` for a side. For example, `target.shape` sets the shared shape and `target.when_above.marker.shape` overrides it above the limit. Choose **Shared Target**, **Above Target** or **Below Target** in the editor.

| YAML property | Default | Accepted values and formats | Scopes | Description |
|---|---|---|---|---|
| `target.enabled` | Automatic | Boolean | Card, Entity, Actual Stack, Tile | Show when a source resolves. `false` hides the marker independently of Paint. |
| `target.shape` | `diamond` | `diamond`, `triangle` | Card, Entity, Actual Stack, Tile | A diamond distinguishes Target from Floor. |
| `target.direction` | `inward` | `inward`, `outward` | Card, Entity, Actual Stack, Tile | Point a triangle toward or away from the rail. |
| `target.color` | `#888` | CSS color | Card, Entity, Actual Stack, Tile | Marker and label color. Configure violation Paint separately. |
| `target.label` | Hidden | [Label object](#labels) | Card, Entity, Actual Stack, Tile | Show text, threshold value or unit. |

For each side, prefer the row’s directional source, then its shared source, then the Card’s directional source, then the Card’s shared source. The chosen source replaces the previous one as a whole. A failed directional source uses only its own fallbacks. Appearance properties inherit individually in the same order.

A single shared threshold produces one marker. Two distinct thresholds can produce two. Coincident values show one marker, preferring Above when both are enabled. A lower threshold greater than the upper one keeps otherwise visible markers, reports an error in the ordering and suppresses both layers. The comparison uses the numbers before Scale Direction is applied. [Lane capacity](#lanes-shapes-and-visibility) is based on the configured sources.

### Dynamic Target and Fixed Fallback

A live zero counts. If the helper fails, use the fixed value of 2,500 W. This example also requests a visible label.

```yaml
target:
  at: {entity: input_number.import_limit, fixed: 2500}
  label: {show: true, text: Limit, precision: 0}
```

### Target Values and Percentage Positions

On a −100 to 100 Scale, `target: {at: 50}` means the value 50, three quarters of the way from the minimum. `target: {at: '50%'}` means the midpoint, value 0. The label shows the resulting value. `{fixed: 50}` and `{percent: 50}` express those same choices inside `at`. In a combined source, the live reading takes priority, followed by fixed and then percent.

### Directional Paint Behavior

The editor shows the upper threshold of a [two-limit power meter](examples.md#above-and-below-target-paint). At 2,750 W on a −3,000 to 3,000 W Scale, the last 250 W exceed the 2,500 W limit. The orange diamond marks the threshold. Paint supplies the red interval.

<a href="images/examples/example-editor-threshold.png"><picture><source media="(max-width: 760px)" srcset="images/examples/example-editor-threshold-control.png"><img src="images/examples/example-editor-threshold.png" width="900" alt="Above Target has a local threshold of 2,500 W and red Paint."></picture></a>

```yaml
target:
  when_above:
    at: 2500
    marker: {color: '#f97316'}
    paint: {fill_style: solid, color: '#ef4444', opacity: 85}
  when_below:
    at: -2000
    marker: {color: '#3b82f6'}
    paint: {fill_style: solid, color: '#3b82f6'}
```

| Paint and mode | When it appears | Visible area |
|---|---|---|
| Directional, reveal or tracking Needle | Strictly above the upper limit or below the lower limit | Intersection of the revealed fill and that side of the threshold |
| Directional, full Needle | Same strict comparison | Threshold to current reading |
| Legacy upper color, reveal or tracking Needle | Whenever part of the reveal falls above the Target | Portion above the Target, including a fill that starts at a higher Baseline |
| Legacy upper color, full Needle | Strictly above the Target | Threshold to current reading |

With directional Paint, equality at a threshold causes no violation. Hiding a marker leaves its Paint active. An unresolved threshold cannot activate that side. Use `when_above.paint` and `when_below.paint` for new configurations.

### Target Labels and Exceeded Fill

Enable the [label](#labels) with `target.label.show: true`. Set `show_value: false` and `show_unit: false` to display just the supplied text. For an older installation, [legacy Target fields](#legacy-marker-fields) describe the former exceeded color and the triangle option.

## Peak and Floor History Windows

Peak and Floor use Home Assistant Recorder. They can recover their values after a reload when the necessary history or statistics are available. They never substitute the current reading for a missing result. Entity rows and Tile Features use their own state or numeric Attribute. An Actual Stack needs a separate recorded reference.

<a name="peak-options"></a>

<a name="floor-options"></a>

| YAML property | Default | Accepted values and formats | Scopes | Description |
|---|---|---|---|---|
| `peak.enabled` / `floor.enabled` | `false` | Boolean | Card, Entity, Actual Stack, Tile | Request the marker. Inherit each marker’s own setting. |
| `peak.window` / `floor.window` | `today` | [Calendar or rolling string](#calendar-and-rolling-windows) | Card, Entity, Actual Stack, Tile | Static period and fallback for the helper. |
| `peak.window_entity` / `floor.window_entity` | No helper | `input_select` ID or `null` | Card, Entity, Actual Stack, Tile | Select the window from a Dropdown Helper. Clear a local helper with `null`. |
| `peak.color` / `floor.color` | `#888888` | CSS color | Card, Entity, Actual Stack, Tile | Triangle and label color. |
| `peak.direction` / `floor.direction` | `inward` | `inward`, `outward` | Card, Entity, Actual Stack, Tile | Orient the triangle. Its shape is fixed. |
| `peak.label` / `floor.label` | Hidden | [Label object](#labels) | Card, Entity, Actual Stack, Tile | Show the recorded value, unit or text. |
| `peak.entity` / `floor.entity` | Required for Stack history | Entity ID | Actual Stack | Recorded source for this particular Stack marker. |
| `peak.attribute` / `floor.attribute` | State | Attribute name | Actual Stack | Read a numeric Attribute of that reference. Requires raw Recorder samples. |

### Peak Marker

Peak marks the maximum above the Bar. The editor below selects the last 15 minutes. Home Assistant recorded −1,850 W, 2,180 W and 850 W. Peak remains at 2,180 W.

<a href="images/examples/example-editor-window.png"><picture><source media="(max-width: 760px)" srcset="images/examples/example-editor-window-control.png"><img src="images/examples/example-editor-window.png" width="900" alt="Peak uses Last 15 minutes and the static window, without a Dropdown Helper."></picture></a>

### Floor Marker

Floor marks the minimum in the lower lane, shared with Target. In the same window it stays at −1,850 W. Set either marker independently or use both as in the [grid example](examples.md#compact-peak-and-floor-history-example).

```yaml
peak: {enabled: true, window: 15m, label: {show: true}}
floor: {enabled: true, window: 15m, label: {show: true}}
```

### Reference Extrema on an Actual Stack

Open **Bars**, expand the Stack and choose **Peak** or **Floor** under **Overrides**. Select the reference Entity and optionally a numeric Attribute. Enable **Show marker** locally or inherit an enabled Card setting. Choose a time window or a Dropdown Helper. The two markers can use the same history or different sources and periods. A [three-phase example](examples.md#recorded-grid-extrema-on-an-actual-stack) shows both markers on a signed Scale.

- `entity` and `attribute` belong to the individual Stack marker. **Inherit card settings** keeps those fields and restores the Card’s presentation and window defaults. Clearing the reference Entity clears its Attribute. A Card setting alone creates no Stack history.
- `window_entity` selects the period independently. It never supplies the reading. Component readings and their individual extrema are never combined to reconstruct historical totals.
- The reference Entity’s unit also applies to its Attributes. The card compares it with the effective Stack unit, including an explicit `formatting.unit`. Two known, different units hide that marker and produce a warning in **Messages**. Matching or missing units permit a valid result to display. The card checks again when metadata changes and performs no conversion.
- Attribute history needs raw Recorder samples. Long-term statistics cannot supply it. Entity bars and Tile Features continue to use their own sources. Proportional Stacks have no Peak or Floor controls.

Add this fragment to one item in `stacks`. The meter records the combined reading at each instant, so a phase high at noon and another at 14:00 never become a fictitious simultaneous peak.

```yaml
peak:
  entity: sensor.grid_net
  enabled: true
  window: 15m
floor:
  entity: sensor.grid_net
  enabled: true
  window: 15m
```

<a href="../images/at-home/reference-extrema.png"><img src="../images/at-home/reference-extrema.png" width="500" alt="On a reversed Scale the grid meter’s 15-minute Peak is 900 W and Floor is −2,050 W."></a>

### Calendar and Rolling Windows

Calendar windows follow the Home Assistant IANA time zone, including daylight-saving changes. The configured first weekday or, if absent, the locale determines the start of the week. A current period runs from its local boundary to now. A previous period covers the whole preceding interval.

The Visual Editor offers 10 calendar and 14 rolling presets.

| Calendar presets (10) | Rolling presets (14) |
|---|---|
| `quarterly` · current quarter-hour | `5m`, `10m`, `15m`, `30m` |
| `hourly` · current hour | `1h`, `2h`, `3h`, `6h`, `12h`, `24h`, `48h` |
| `today`, `yesterday` | `7d`, `14d`, `30d` |
| `this_week`, `previous_week` | |
| `this_month`, `previous_month` | |
| `this_year`, `previous_year` | |

`quarterly` means the current 15-minute interval (`:00`, `:15`, `:30` or `:45`). Rolling windows follow the clock. A short window includes the requested number of complete minutes and the current partial minute. A window longer than 24 hours includes the requested number of complete UTC hours and the current partial hour. For example, at 12:34 UTC, `7d` starts at 12:00 UTC seven days earlier.

YAML also accepts a positive integer followed immediately by `m`, `h`, `d` or `w`. Examples include `45m` and `10d`. Above 24 hours the duration must comprise whole hours. A rolling request cannot exceed 366 days. Longer durations are rejected before any Recorder request. See the [calendar aliases and reset migration](#legacy-reset-migration).

### Dropdown Helpers

Create an `input_select` in Home Assistant and populate it with supported periods, such as `today`, `previous_week`, `15m` and `7d`. The editor lists existing helpers separately for each marker. It does not create one. One helper can drive both markers or each can use its own.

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

Each marker tries the helper first. Missing, unavailable or unsupported options produce a message and use that marker’s static window. An invalid static window stays out of dashboard Messages when a valid helper wins or the marker is disabled. Choose a valid static fallback anyway. On an Entity or Actual Stack, the helper inherits separately from the period.

### Recorder, Statistics, and Coverage

Rolling windows through `24h` use raw Recorder state history. For a calendar window, the **start time** matters. If it falls within the last 24 hours, SBCP can use raw history. An older start requires compatible hourly statistics for completed hours. If the window extends to now, raw history supplies the current partial hour.

For example, at noon `24h` uses raw history, while `yesterday` normally requires statistics because it starts at the previous midnight. Even `today` can cross the boundary late on a 25-hour day. The statistics source must provide compatible minimum and maximum metadata in the Entity’s unit.

Attributes have no long-term statistics. If a window requires statistics, usable raw samples can still give a partial result. The **Messages** panel warns that the true Peak or Floor may lie outside those samples. Without a usable reading the marker is unavailable.

Some local calendar boundaries in time zones with a non-whole-hour UTC offset cannot be represented by Home Assistant’s UTC-hour statistics buckets. Requests that require statistics can then be unavailable. Raw-history requests do not have this limitation.

**Retention and completeness.** A returned history response cannot prove that every transition is present. SBCP can detect missing or malformed intervals, ambiguous ordering and uncovered boundaries. Unknown retention gaps can escape detection. Check Recorder inclusion, retention and statistics support for the source before relying on an extreme.

A long-running dashboard limits live history to 50,000 samples per source, with up to 5,000 more before compaction. Observations sharing a timestamp are reduced to an effective or ambiguous reading. Recorder rows remain intact. If old live transitions are discarded, a window starting before the first whole minute after them is partial. Later windows keep their exact calculations. Complete contiguous statistics or explicitly complete raw history can restore coverage. A boundary sample alone cannot.

The **Messages** panel identifies the marker and window, explains any fallback or missing result, and clears on recovery. Ordinary sensor unavailability appears inline. The history states have these meanings.

| State | Meaning |
|---|---|
| `pending` | Acquisition or resolution is underway. |
| `available` | A usable result was resolved without known incomplete coverage. |
| `partial` | SBCP detected incomplete, ambiguous, or uncovered history relevant to the result. |
| `stale` | History has not been refreshed. A previous value may still be available. |
| `unavailable` | No usable historical value can be produced. |
| `invalid` | The configured window or source is invalid. |

A temporary Recorder outage or missing intervals produce a warning. A missing result caused by an unsupported statistics source, absent statistics metadata, incompatible units, unsupported window boundaries or an invalid effective window produces an error. For example, an Attribute that needs long-term statistics can use a shorter window or a separate recorded entity.

Native Peak and Floor read Recorder directly. Their results are available inside Sensor Bar Card Plus and do not create independent Home Assistant entities.

### Visibility Defaults and Compatibility

Peak and Floor start hidden. Use `enabled: true` to show a resolved result. Target and Baseline activate automatically from a usable source unless disabled. Editor checkboxes reflect effective settings. Opening the editor or changing an unrelated property adds no omitted `enabled` field. Check [legacy marker aliases](#legacy-marker-fields) when upgrading.

## Generic Reference Markers

Use `markers` for thresholds, forecasts and points of comparison. The `at` source positions the marker. A separate `label.entity` can supply text or a value from elsewhere. Omit the list to follow the Card on an Entity or Actual Stack. A local list replaces the parent list and `markers: []` clears it. A Tile owns its list directly.

<a name="generic-reference-marker-options"></a>

| YAML property | Default | Accepted values and formats | Scopes | Description |
|---|---|---|---|---|
| `markers[].at` | Required | Number, percentage, ID or [source](#source-forms) | Card, Entity, Actual Stack, Tile | Position. A percentage must be in 0–100 inclusive. |
| `markers[].lane` | `below` | `above`, `below` | Card, Entity, Actual Stack, Tile | Choose a lane. Each holds up to four markers including built-ins. |
| `markers[].shape` | `circle` | `circle`, `diamond`, `triangle`, `chevron`, `arrow`, `pin` | Card, Entity, Actual Stack, Tile | Reference glyph. |
| `markers[].direction` | `inward` | `inward`, `outward` | Card, Entity, Actual Stack, Tile | Toward or away from the rail. Circle and diamond look the same either way. |
| `markers[].show_marker` | `true` | Boolean | Card, Entity, Actual Stack, Tile | Hide the glyph with `false`. Its anchor and label remain. |
| `markers[].color` | `#888888` | CSS color | Card, Entity, Actual Stack, Tile | Glyph and label color. |
| `markers[].label` | Hidden | [Label object](#labels) | Card, Entity, Actual Stack, Tile | Optional text, reading and unit. |

### Position Sources

**Add reference marker** opens a new marker at the fixed value `50`. Change **Value** to suit your Scale. For example, enter `25` for a Scale value or `25%` for a relative position. Adding an Entity or Attribute makes this entry its fallback. In YAML the editor writes a percentage on its own as `at: '25%'`, or keeps `percent: 25` in the object with the live source. The percentage is independent of the sensor’s unit.

```yaml
markers:
  - at: {entity: input_number.reserve, percent: 25}
    lane: above
    shape: pin
    label: {show: true, text: Reserve}
```

Percentage labels show the corresponding Scale value. A finite reading outside the Scale places the glyph at the nearest end but keeps the actual reading in the label. An unresolved position hides both glyph and label until recovery. The slot stays reserved.

### Lanes, Shapes and Visibility

Each lane holds **four markers in total**. Peak reserves one above. Floor and eligible Targets reserve space below. One shared Target source reserves one place. Two separately configured sources can reserve two places even if they temporarily resolve to the same value and show one marker. A valid live source keeps its place during an outage. An invalid fixed Target with no valid source takes no place.

The Card considers references in list order. A full lane skips extra references without moving them to the other lane. Later entries in the other lane can still fit. Excess entries remain editable and produce a warning. A malformed entry consumes no place. `show_marker: false` still reserves one. Label space stays reserved for an admitted marker with a configured label, including while its source is temporarily unavailable.

Each bar counts its own built-ins before its references. An Actual Stack needs a local reference for Peak or Floor to take a slot. Proportional Stacks show no markers and request no history. A locally enabled Target on a Proportional Stack can warn even with an unusable fixed value. Inherited Targets stay quiet on the dashboard.

### Example

<a href="images/examples/example-references.png"><img src="images/examples/example-references.png" width="500" alt="Reference at 3,500 W, an outward Chevron at 75% and a label at the endpoint showing the current 7,200 W load."></a>

On a 0–10,000 W Scale, this Pin follows a helper, the Chevron stays at three quarters and the final label stays at the maximum. The [complete Card](examples.md#generic-references) supplies the primary reading.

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

### Labels

The paths below are relative to the parent marker. Put `label` inside `target`, `target.when_above.marker`, `target.when_below.marker`, `peak`, `floor` or an item of `markers`. For example, set `target.label.show` to show the Target reading. Only a Reference Marker can supply an independent content source through `markers[].label.entity`.

| YAML property | Default | Accepted values and formats | Scopes | Description |
|---|---|---|---|---|
| `label.show` | `false` | Boolean | Card, Entity, Actual Stack, Tile | Enable a label. Text or an Entity alone does not turn it on. |
| `label.text` | Empty | Plain text | Card, Entity, Actual Stack, Tile | Prefix to the value. Can stand alone. |
| `label.show_value` | `true` | Boolean | Card, Entity, Actual Stack, Tile | Include the value when available. |
| `label.show_unit` | `true` | Boolean | Card, Entity, Actual Stack, Tile | Include unit text when available. |
| `label.precision` | Row precision | Nonnegative integer | Card, Entity, Actual Stack, Tile | Use 0–20 for fixed decimal places. Larger nonnegative integers normalize but display with automatic precision of up to two decimal places. |
| `label.entity` | Marker value | ID or `{id, attribute}` | Card, Entity, Actual Stack, Tile | Reference labels only. Read independent content without moving the marker. |
| `label.entity.id` | Required in an object | Entity ID | Card, Entity, Actual Stack, Tile | Entity supplying independent label content. |
| `label.entity.attribute` | State | Attribute name | Card, Entity, Actual Stack, Tile | Top-level scalar Attribute of that Entity. |

If all requested parts are empty the label disappears. A normal label uses the anchor value and the bar’s unit. For a valid independent source, it uses that state or Attribute and the source’s unit. Text such as `Charging` stays text. An unavailable or missing source omits the value and unit while static text may remain. An invalid source definition warns and reverts to the anchor. Use `show_unit` for unit visibility. A label-specific `unit` override is unsupported.

Standalone labels can overlap. Hover a Marker or its label on a pointer device to bring it forward. Prefer shorter labels or more space where hover is unavailable.

### Compact Card Feature Marker Labels

Both Bottom and Inline placement use the same label settings. Labels use the marker color. When width runs short, the Feature tries the value and unit without the prefix, then hides the label if it still cannot fit. A static text-only label can show an ellipsis. Numeric values and enabled units are never truncated.

Glyphs keep their anchors. A configured lane keeps its space during temporary source loss. The accessible description includes the full resolved information. Labels have no hover promotion or separate interaction.

<a href="images/examples/example-grid-tile.png"><img src="images/examples/example-grid-tile.png" width="500" alt="Export and Limit labels in the compact Tile lanes."></a>

### Independent Information Labels

A fixed position can carry an unrelated reading. On a 0–100 Scale these labels use opposite endpoints. The first might read **Daily energy 12.4 kWh** and the second **Charging**. Each takes a lane slot.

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

## Formatting

Choose the number of decimal places and the displayed unit independently. The Tile Feature applies these settings to its labels, accessible reading and unavailable-value placeholder. The parent Tile controls its primary state display.

<a name="formatting-options"></a>

| YAML property | Default | Accepted values and formats | Scopes | Description |
|---|---|---|---|---|
| `formatting.decimal` | Automatic | Integer 0–20 | Card, Entity, Stack, Tile | Number of fractional digits, including trailing zeros. |
| `formatting.unit` | Automatic | Literal text or a live unit object | Card, Entity, Stack, Tile | Replace the unit label without changing the amount. |
| `formatting.unit.entity` | Required for live text | Entity ID or `{id, attribute}` | Card, Entity, Stack, Tile | Follow the source’s text, independently of the primary reading. |
| `formatting.unit.entity.id` | Required in an object | Entity ID | Card, Entity, Stack, Tile | Entity that supplies the unit string. |
| `formatting.unit.entity.attribute` | State | Attribute name | Card, Entity, Stack, Tile | Read a top-level text Attribute. |
| `formatting.unit.fixed` | Automatic | Text | Card, Entity, Stack, Tile | Use when the live source supplies no usable text. |

### Decimal Precision

By default, numbers follow the Home Assistant number format and use up to two fractional digits. For example, 1234.567 appears as **1,234.57** with a comma thousands separator and a decimal point. `decimal: 2` makes 42 display as **42.00** and 100.8 as **100.80** in that format. Precision affects the text only. Marker labels can have their [own precision](#labels).

```yaml
formatting: {decimal: 1, unit: '°C'}
```

### Unit Override

Omit `formatting.unit` to use the Card or Feature default. An Entity or Stack inherits the Card’s complete unit setting. Specifying a local source replaces both the parent source and its fallback. A plain string is always literal text, even `sensor.symbol`. To read that Entity’s state, use `unit: {entity: sensor.symbol}` under `formatting`.

In the editor, enter fallback text in **Unit**, choose **Unit entity** and optionally **Unit attribute**. Here the meter’s `energy_unit` Attribute supplies the label. Removing the Entity preserves the fixed text. Clear both fields to restore inheritance or Automatic.

<a href="images/examples/example-editor-unit-control.png"><img src="images/examples/example-editor-unit-control.png" width="490" alt="Formatting with kWh as the fallback, Meter as Unit entity and energy_unit as Unit attribute."></a>

```yaml
formatting:
  unit:
    entity: {id: sensor.meter, attribute: energy_unit}
    fixed: kWh
```

<a href="images/examples/example-units.png"><img src="images/examples/example-units.png" width="500" alt="The separate preview reads Energy today, 24.8 kWh."></a>

The Card trims live text. A missing, unavailable, blank, `unknown`, `unavailable` or non-string result uses the fallback, then Automatic. Changes update independently of the numeric reading. [Complete live unit example](examples.md#live-energy-unit).

- An Entity’s automatic unit comes from the primary Entity. An Attribute does not imply a domain-specific unit. Applicable Marker labels and Ranges follow the effective bar unit. An independent Reference label uses its source’s unit.
- A Stack infers a common unit from participating Components. A usable explicit unit, including a fallback, declares the numbers compatible for Stack and capacity calculations. If that override disappears, normal checks resume. Conflicting known units can suppress the total and composition. Components retain their source metadata. Utilization remains a percentage. [Recorded references](#reference-extrema-on-an-actual-stack) still check the effective Stack unit.
- Setting the unit to `kW` on a reading of 1,200 displays 1,200 kW in the example locale. It never divides the reading by 1,000.

### Tight Time Units

The units `h`, `m` and `s` follow the number without a space, as in `4h` or `43s`. Other units normally have a separating space.

### Text States

For `unknown` and `unavailable` the Card and Tile Feature display `?` with the effective unit when known, for example `? kW`. Custom text states appear without a unit. The Tile Feature hides the Bar for missing, unavailable or nonnumeric readings. With a numeric primary reading, an independent Reference label can still display text.

## Interaction and Error Behavior

The standalone Card accepts [Home Assistant action objects](https://www.home-assistant.io/dashboards/actions/) on each gesture. The parent Tile owns interactions for its Feature. The same action syntax applies to the Card, an Entity, a Stack and a Component. Put `action` and any `entity` inside `tap_action`, `hold_action` or `double_tap_action` at that scope. For instance, an Entity row’s action name goes at `entities[].tap_action.action`.

| YAML property | Default | Accepted values and formats | Scopes | Description |
|---|---|---|---|---|
| `tap_action` | Source More Info or None | Action object | Card, Entity, Stack, Component | Open the source Entity when one exists. Inheritance is described below. |
| `hold_action` | None | Action object | Card, Entity, Stack, Component | Set a different action for a sustained press. |
| `double_tap_action` | None | Action object | Card, Entity, Stack, Component | Set a different action for two taps on the same target. |
| `action` | Required in each object | Home Assistant action name | Card, Entity, Stack, Component | Use `more-info` for details or `none` to block this gesture. Other options and parameters follow Home Assistant. |
| `entity` | Source when available | Entity ID | Card, Entity, Stack, Component | Explicit Entity for the action, such as a separate More Info target. |

The most specific action object wins for that gesture. It replaces the entire inherited object. Other gestures keep their own settings. For example, leave Tap enabled on the first row but turn it off on the second.

```yaml
tap_action: {action: more-info}
entities:
  - sensor.living_room_temperature
  - entity: sensor.bedroom_temperature
    tap_action: {action: none}
```

### Keyboard and Touch

Use **Tab** to focus an Entity row with a Tap action and **Enter** or **Space** to activate it. The button uses the row's `name` or Home Assistant friendly name, even when the layout hides the label. With neither name available, it uses the Entity ID and includes the Attribute if configured. The reading stays out of the button name. Give rows that show different Attributes of the same Entity distinct names.

Keep pressing **Tab** to reach the row's enabled **Hold** and **Double Tap** buttons. Each appears on keyboard focus with its target name. Press **Enter** or **Space** once to run that action. You can reach these buttons even if Tap is set to **None**. **Shift+Tab** moves back through the same controls.

A Hold starts at 500 ms. When Double Tap is enabled, the Card waits up to 250 ms for the second tap on the same target. Releasing outside the target cancels a pending Hold. An active press can trigger at most one action. See also [keyboard navigation during sorting](#keyboard-navigation-and-position-editing).

### Stack and Component Actions

Both actual and proportional Stacks accept Home Assistant action objects. Configure `tap_action`, `double_tap_action` and `hold_action` on a Stack or on each entry in its `components` list. Each gesture uses the first definition in its row below.

| Where you press | Lookup order | Tap when omitted everywhere |
|---|---|---|
| An Entity or Attribute Component | Component → Stack → Card | More Info for the source Entity |
| A fixed number, percentage or Available Component | Component → Stack → Card | None |
| The Stack name, icon or empty track | Stack → Card | None |

Hold and Double Tap default to None everywhere. A Component press triggers at most one action. A local `tap_action: {action: none}` blocks an inherited Tap and leaves the other gestures unchanged. To restore inheritance, remove the field or choose **Default** under **Actions** in the Visual Editor. The default shown in a selector updates when a parent action changes.

For More Info, an explicit `entity` inside the action wins. Without one, a Component uses its source Entity, including when it reads an Attribute. Specify a target for More Info on a Stack, fixed value or Available segment. The Card’s single-row `entity` never supplies that target. See the [solar array example](examples.md#stack-actions-for-solar-arrays).

<a href="images/examples/example-solar.png"><img src="images/examples/example-solar.png" width="500" alt="East and West have source actions. The final Available segment has no default Tap."></a>

Tab reaches the Stack’s enabled Tap targets first, then its secondary buttons and those of each painted Component. **Hold · Power / Grid** runs the Grid Component’s effective Hold with one **Enter** or **Space**. Use distinct names. These controls work with the Legend off. Hidden, Excluded, zero-width and fully clipped Components have no action buttons.

The hit area follows the segment during animation. Keyboard focus temporarily shows the Component at full opacity above Range fills so its focus indicator stays visible. Moving focus restores the configured Paint. Hidden and Excluded Components have no active segment. A gap left by Hidden belongs to the Stack. After exclusion, a segment that moves into the space receives the press. Legend controls only change selection or visibility.

## Universal Messages

The Card and Tile Feature collect active messages at the bottom of their content. The disclosure starts collapsed. Its header shows a count for each active severity. Open a message to identify the affected setting and reading, the effect and any fallback. Messages update as conditions change. The disclosure disappears when empty.

| Severity | What it means |
|---|---|
| Information | Context that needs no action. |
| Warning | A result may be incomplete or misleading, a fallback is in use, or a reading is temporarily unavailable. |
| Error | A configuration or structural problem prevents a feature from working correctly. Examples include an invalid Stack mode, a malformed Component list or an unsupported effective history window. |

If an Entity is missing, its row reports the error and the others keep working. An existing sensor’s ordinary unavailability stays inline as a [placeholder](#text-states). Check [Recorder status](#recorder-statistics-and-coverage) for a missing historical marker.

A resolved Baseline taking precedence over the Needle is expected. Its editor explains the choice. Ties in sorting, harmless substitutions and some inherited settings that do not apply to a particular bar stay out of dashboard Messages. The Visual Editor can offer additional guidance. A locally configured Range on a Proportional Stack can still produce a warning.

### Invalid and Unsupported Configuration

Correct the affected setting first. Unusable marker sources, lanes and malformed entries can be skipped. Recoverable errors in shape, direction, visibility or label options use supported defaults or inherited settings. Extra references stay editable even when a lane is full. An invalid effective window prevents only that historical result. Unknown keys need not generate a message.

Use `peak` and `floor`, with `enabled` to request a marker. `peak_marker`, `floor_marker`, `show_floor`, `peak.show` and `floor.show` are unsupported. For a fixed origin or threshold, use `baseline.at` or `target.at`. The root of either group has no `fixed` or `show` field. Use `label.show` to control a label.

A Card must have a reading or a collection. The Feature rejects `entities` and an invalid explicit Entity ID. Card-only presentation fields such as `title` or `layout` add no Feature content. An Actual Stack can show a Target marker without applying any Target Paint.

## Legacy Compatibility and Migration

Existing Cards can keep the supported forms below. For new YAML, prefer the structured keys in the last column. Scope names have the same meaning as [above](#scope-inheritance-and-replacement). A local override generally wins over an inherited one. Within a scope, prefer the canonical field and avoid supplying competing spellings.

### Legacy Layout, Scale and Formatting

| YAML property | Default | Accepted values and formats | Scopes | Description |
|---|---|---|---|---|
| `height` | 38 px | Number, minimum 24 | Card, Entity, Stack | `layout.height` |
| `label_position` | Left or Above | [Position](#layout-options-and-responsive-behavior) | Card, Entity, Stack | `layout.label.position` |
| `label_width` | 100 px | Width in px | Card, Entity, Stack | `layout.label.width` |
| `hero_size` / `heroSize` | `medium` | `small`, `medium`, `large` | Card, Entity, Stack | `layout.hero.size` |
| `layout.label.hero_size` / `layout.label.heroSize` | `medium` | Hero size name | Card, Entity, Stack | `layout.hero.size` takes precedence. |
| `min` / `max` | 0 and 100 | Numbers | Card, Entity, Stack, Tile | `scale.min.fixed` and `scale.max.fixed` |
| `min_entity` / `max_entity` | Absent | Entity IDs | Card, Entity, Stack, Tile | `scale.min.entity` and `scale.max.entity` |
| `decimal` | Automatic | Integer 0–20 | Card, Entity, Stack, Tile | `formatting.decimal` |
| `unit` | Automatic | Text or unit source | Card, Entity, Stack, Tile | `formatting.unit` |
| `value` | No literal | Number in a source object | Card, Entity, Stack, Component, Tile | Alias for `fixed` inside a numeric source. The Component’s outer `value` is canonical. |
| `unit.value` | No fallback | Text inside a live unit object | Card, Entity, Stack, Tile | Use `formatting.unit.fixed` for a text fallback. |

For a numeric source that accepts the alias, write `{fixed: 10}` in place of `{value: 10}`. For a Component such as `{value: {fixed: 10}}` keep the outer `value`. Prefer an explicit bound with both Entity and fallback over mixing a structured bound with flat fields.

### Legacy Paint Fields

| YAML property | Default | Accepted values and formats | Scopes | Description |
|---|---|---|---|---|
| `bar.fill_style` | `bands` | Five [fill styles](#fill-styles-reference) | Card, Entity, Tile | `bar.paint.fill_style` |
| `color_mode` / `bar.color_mode` | `severity` | `single`, `gradient`, `severity`, `severity_gradient` | Card, Entity, Tile | Map in order to `solid`, `gradient`, `bands` and `band_gradient` in `bar.paint.fill_style`. |
| `color` / `bar.color` | `#4a9eff` | CSS color | Card, Entity, Tile | `bar.paint.color` |
| `bar.solid_fill` | `false` | Boolean | Card, Entity, Tile | `bar.paint.solid_fill` |
| `segments` / `bar.segments` | Default bands | Segment list | Card, Entity, Tile | `bar.paint.segments`. Use explicit percentage strings when intended. |
| `severity` | Default bands | Numeric `from` and optional `to`, with `color` | Card, Entity, Tile | `bar.paint.segments` with percentage boundaries. |
| `gradient_stops` / `bar.gradient_stops` | Built-in Gradient | Gradient Stop list | Card, Entity, Tile | `bar.paint.gradient_stops` |
| `animated` | `true` | Boolean | Card, Entity, Tile | `bar.animated` |
| `bar.segment_space` | Scale values | `scale` or `percent` | Card, Entity, Tile | Deprecated. Use literal values or percentage strings directly. |
| `sbcp_fragments.paint_presets` | No library | Name-to-Paint mapping | Dashboard | Move to a standalone Card’s `preset_library.paint`. Applies only when there are no Card libraries. |

For a style or sampling switch, keep the parent `bar`. Bare `fill_style` or `solid_fill` at the Card root will not select the style. Put `opacity` inside Paint. An older `color_mode` is different from a modern `fill_style`. Use `soft_bands` directly for Soft Bands.

<a name="backward-compatibility-barsegment_space-deprecated"></a>

**Segment coordinates.** A legacy `bar.segment_space: percent` interprets bare numbers in a Bar Segment list as percentages. `scale` uses Scale values. An explicit percent sign always denotes a percentage. The editor preserves the old hint even while editing Segments. Legacy `severity` supplies percentages and can infer an omitted end from the next start or 100. It does not impose that interpretation on a new local Segment list.

**Editing older Paint.** The Visual Editor writes a changed property at its canonical destination and clears aliases for just that property. Other properties and other destinations keep their spelling. Opening, refreshing presets and making unrelated edits preserve the authored form. **Clear** applies to a property and **Reset** to a destination. Editing a palette to match its parent still leaves an explicit local palette.

The Visual Editor makes malformed legacy palettes read-only. Edit the palette in the YAML editor or use **Reset** in its Paint section to restore inheritance or defaults. Other edits preserve the authored palette and its released runtime behavior. The Entity Bar's **Inherit card settings** control is disabled until you correct or reset a malformed local palette.

### Legacy Marker Fields

| YAML property | Default | Accepted values and formats | Scopes | Description |
|---|---|---|---|---|
| `baseline` | Absent | Number or Entity ID | Card, Entity, Tile | Use `baseline.at`. Place percentage strings inside `at`. |
| `baseline.above` / `baseline.below` | No overlay | Color string | Card, Entity, Tile | Choose the side’s `paint` with solid fill and `color`. |
| `baseline.above.color` / `baseline.below.color` | No overlay | CSS color | Card, Entity, Tile | `baseline.above.paint.color` or `baseline.below.paint.color` |
| `target` | Absent | Number | Card, Entity, Actual Stack, Tile | Shared `target.at.fixed` |
| `target_entity` | Absent | Entity ID | Card, Entity, Tile | `target.at.entity` |
| `target_color` | `#888` | CSS color | Card, Entity, Tile | `target.color` |
| `show_target_label` | `false` | Boolean | Card, Entity, Tile | `target.label.show` |
| `above_target_color` | No overlay | CSS color | Card, Entity, Tile | Alias for `target.when_exceeded.fill_color` |
| `target.when_exceeded.fill_color` | No overlay | CSS color | Card, Entity, Tile | Use `target.when_above.paint` for new work. Check [differences in reveal mode](#directional-paint-behavior). |
| `show_peak` | `false` | Boolean | Card, Entity, Tile | `peak.enabled` |
| `peak_color` | `#888888` | CSS color | Card, Entity, Tile | `peak.color` |
| `label.decimal` | Row precision | Nonnegative integer | Card, Entity, Actual Stack, Tile | `label.precision` on Target, Peak, Floor or a Reference Marker. |
| `peak.reset` / `floor.reset` | `today` | Historical window string or `never` | Card, Entity, Actual Stack, Tile | Use `peak.window` or `floor.window`. See the migration rules below. |

The default Target is now a diamond. Set `target.shape: triangle` for the previous appearance. Legacy `show_peak` and `peak_color` yield to `peak.enabled` and `peak.color` at the same scope. There is no matching flat Floor switch.

### Legacy `reset` Migration

These names belong inside a `peak` or `floor` object at one of the listed scopes. For example, migrate `peak.reset: weekly` to `peak.window: this_week`.

The Card and Tile Feature Visual Editors preserve authored `reset` and `window` values when you open the editor, change another field or save. This includes changes to marker visibility, appearance and the Dropdown Helper. Choosing a new **time window** writes the canonical `window` and removes `reset` only for that marker at that scope. Choosing **Inherit** for an Entity window removes both local keys. **Inherit card settings** clears the marker's managed overrides. Unknown sibling properties survive.

| YAML property | Default | Accepted values and formats | Scopes | Description |
|---|---|---|---|---|
| `window` / `reset` | `today` | `daily`, `weekly`, `monthly`, `yearly` | Card, Entity, Actual Stack, Tile | `today`, `this_week`, `this_month`, `this_year` respectively |
| `window` / `reset` | `today` | `this week`, `this month`, `this year` | Card, Entity, Actual Stack, Tile | Use the corresponding `this_` form. |
| `window` / `reset` | `today` | `last_week`, `last_month`, `last_year` or the same with spaces | Card, Entity, Actual Stack, Tile | Use `previous_week`, `previous_month` or `previous_year`. |
| `reset` | `today` | `never` | Card, Entity, Actual Stack, Tile | Maps to `today` only in the old `reset` field. |

A supplied `window` wins even when invalid. `reset: never` used to retain a session extreme. The current bounded day can recover after a reload. Old duration resets started with the first finite sample and expired lazily. Rolling windows now follow the clock. Invalid legacy reset values remain invalid and are diagnosed.

### Migrating from the Original Card

Install SBCP [alongside the original](../README.md#install). Change the card type from `custom:sensor-bar-card` to `custom:sensor-bar-card-plus`. For manual installation use the new core resource URL, typically `/local/sensor-bar-card-plus.js`. For YAML-managed Marketplace resources, copy the complete URL from the install dialog. Retain the original resource while other cards still use it.

### Migrating from Legacy Flat YAML

Compare the two forms below or open the [Heritage dashboard](../examples/dashboards/sensor-bar-card-plus-heritage.yaml). The original thresholds are percentages, so keep the percent signs when moving them to `bar.paint.segments`.

**Legacy SBCP Configuration**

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

**Equivalent Structured SBCP Configuration**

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

### Automatic Dashboard Migration

Conversion is optional. The [Python converter](../tools/convert-legacy-config.py) processes standalone SBCP Cards, including those nested in wrapper cards. It leaves other card types and unrelated options such as `card_mod` in place. Its minimal structured output can retain supported `bar` properties. It does not move every setting to grouped Paint.

**Work on a copy and compare the output before using it.** In a Card that mixes flat bounds with `baseline: {enabled: false, at: 0}`, the converter can drop the explicit `enabled: false`. That activates the origin at zero. Keep the original file and restore any missing opt-outs. A count from `--check` does not verify equivalent behavior.

From the repository root, use Python 3 with `ruamel.yaml` installed. The first command reports the count. The second writes a separate file.

```bash
python3 tools/convert-legacy-config.py --check dashboard.yaml
python3 tools/convert-legacy-config.py dashboard.yaml dashboard-structured.yaml
```

You can also read from standard input or redirect standard output to a new file.

```bash
python3 tools/convert-legacy-config.py dashboard.yaml > dashboard-structured.yaml
python3 tools/convert-legacy-config.py < dashboard.yaml > dashboard-structured.yaml
```

[Back to the reference](#configuration-reference) · [Examples Guide](examples.md) · [Recipe catalogue](../examples/recipes/README.md)
