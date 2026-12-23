# Stacked Bars and Ranges Interactive Showcase

Assignment 228 introduced the showcase. Assignment 230 added the Stack animation section, and Assignment 234 added the Compact Legend and in-segment labels. Assignment 237 added the Ranges view. Assignment 238 added live Range entries to the Legend. Assignment 239 compares full, tracking and transparent Bar Paint with a Needle.

## Install on development Home Assistant

1. Copy the [showcase package](../packages/sensor_bar_card_plus_v112_showcase_package.yaml) into the development instance's existing packages directory, typically `/config/packages/`. If packages are new to that instance, add `packages: !include_dir_named packages` under its existing `homeassistant:` key in `configuration.yaml`. Check the configuration and restart the development instance to load the helpers and sensors. The package can run alongside the existing Playground. [Home Assistant packages](https://www.home-assistant.io/docs/configuration/packages/)
2. Use the existing development SBCP resource if it already serves the matching candidate. If the development instance needs the candidate, copy the three matching files from [dist](../../dist/) into its dedicated development resource directory, with both companions alongside the core. Register only `sensor-bar-card-plus.js` as a JavaScript module and reload the development page. Home Assistant loads dashboard resources across dashboards, so use an instance that can load the development core by itself. [SBCP development resource instructions](../../CONTRIBUTING.md#source-and-generated-bundles)
3. In **Settings → Dashboards → Add dashboard → New dashboard from scratch**, create **Home Energy & Storage**. Open the new dashboard, choose **Edit dashboard → ⋮ → Raw configuration editor**, paste the entire [showcase dashboard YAML](sensor-bar-card-plus-v1.12-showcase.yaml), then save. A dashboard created this way supports saving Visual Editor changes. [Home Assistant dashboards](https://www.home-assistant.io/dashboards/dashboards/#creating-a-new-dashboard)

## Evaluate Card Ranges

### Update an existing UI-managed A237 or A238 dashboard

1. Keep the existing package and helper values. In the development resource directory, replace `sensor-bar-card-plus-editor.js` and `sensor-bar-card-plus-seasonal.js` first, then `sensor-bar-card-plus.js`, all from the same [dist directory](../../dist/). Keep the existing core module registration. Refresh the browser cache for the resource and reload HA.
2. Open **Home Energy & Storage → Edit dashboard → ⋮ → Raw configuration editor**. Under `views:`, replace only the **Ranges** item, starting at `- title: Ranges` and ending before the next view or the end of the dashboard. Copy the final view from the [showcase YAML](sensor-bar-card-plus-v1.12-showcase.yaml) at the same indentation as Overview. Keep Overview and any other local views.
3. Save, exit edit mode and open **Ranges**. Expect seven Living room rows and the existing Grid balancing Card. No package restart is needed for this update.

For an earlier showcase, update the [package](../packages/sensor_bar_card_plus_v112_showcase_package.yaml) first. If you have local package edits, merge the three `input_number` helpers ending in `room_temperature`, `heating_low` and `heating_high` and the **Showcase Room Temperature** template sensor. Check the configuration and restart development HA. Append the Ranges view alongside Overview. The phase controls are shared with Overview.

| Try this in Ranges | Expected result |
| --- | --- |
| Start at 18 °C with limits of 19 and 23 °C. Move to 24 °C. | The same teal band stays visible on all three blue rows. Filled bar has no Needle. Full stays blue across the Scale. To value stops at the white Needle. |
| Move quickly from 24 to 18 to 21 °C. | The tracking edge and white Needle move together. The grey row follows its gold Needle without a Range. |
| Compare the transparent rows. | The 16–28 °C gradient uses the whole 14–30 °C Scale for colour placement. The next row has two overlapping Ranges from 22 to 23 °C. Night comfort below shows only a purple outline over its blue fill. |
| Set Lower limit to 23 °C, then 25 °C. | All three heating bands disappear. Their Legend entries say **Invalid order**. The other Ranges stay visible. |
| Collapse the Legend. Set Lower limit to 20 °C and Upper limit to 26 °C. Reopen it. | The preview stays closed as the bands return. All three heating entries now show 20–26 °C from the helper and sensor Attribute. |
| Set all three phases to 0 W, then move L2 to −600 W. | The gold band spans zero on both tracks. Export sits on the right. **Near balance** appears under both bar names, after the three Components in the Stack group. |
| Set L1 to 1,100 W, L2 to 900 W and L3 to 1,000 W. Allow the Stack to settle. | The 2,500 W guide sits over the centre of L3. At a Card width around 484 px the value fits beneath it. Narrow the Card to see values drop out when they no longer fit. |

## Add Stack animation to an existing showcase

1. Replace the installed showcase package with the [updated package](../packages/sensor_bar_card_plus_v112_showcase_package.yaml). If you have local package edits, merge the two `sbcp_v112_animation_*` entries under `input_number` and the **Showcase Animation Load** entry under `template`. Check the Home Assistant configuration and restart to load the new helpers. Use the three matching development bundles as described above.
2. Open **Edit dashboard → ⋮ → Raw configuration editor** on your existing dashboard. From the [showcase YAML](sensor-bar-card-plus-v1.12-showcase.yaml), copy the last `- type: grid` block in Overview, from the **Stack animation** heading through both slider entities. Append that grid under the existing **Overview** view's `sections:`, at the same indentation as the other grids, then save. This adds only the new section to your saved layout.
3. Start at **600 W** and **50%**. Set **Overall load** to **800 W**, then **400 W**, to grow and shrink both Components together. At **600 W**, move **Load distribution** to **75%** to get **450 W** in blue and **150 W** in green, with the combined reading still at **600 W**. At **0%** or **100%**, one Component disappears. At **0 W**, only Available remains. An isolated change that keeps the same arrangement can animate smoothly. Crossing zero or retargeting a moving Stack applies the new composition immediately.

## Evaluate Legend and in-segment labels

Use the matching candidate bundles from [dist](../../dist/) with the existing A230 showcase package. The default Legend and value labels appear after a resource reload. To add the two authored examples to an existing dashboard, set `legend: {mode: collapsed}` on **Where today's energy came from** and `segment_labels: {show_name: true, show_unit: true}` on the **NAS storage** Stack in **Home server**. Both settings are in the [showcase YAML](sensor-bar-card-plus-v1.12-showcase.yaml). A new installation can paste the complete dashboard as described above.

| Try this | What you should see |
| --- | --- |
| Collapse **Legend** on Household electricity, then move an appliance slider | It stays collapsed. Reopening shows the current Component values grouped under their Stack names. |
| Open the Energy Legend and lower Battery discharge to a very small reading | The complete value and unit stay in the Legend even when the segment has no room for a label. At zero its Legend entry remains. |
| Narrow **Home server** or change a slider | Segment labels step down through the enabled fields as space changes. The 80% expansion guide draws above any centred label it crosses. |
| Move **Overall load** once and pause | The Legend updates immediately. In-segment labels return when the compatible clip transition settles. |
| Set **NAS storage → In-segment labels** to Component name On, Component value Off and Unit Off in the Visual Editor | Only the names that fit appear in the track. Inherit restores the Card setting for each field. |

## Explore the dashboard

The sliders sit below their charts. The initial readings give you a quick installation check.

| Try this | What you should see |
| --- | --- |
| Raise **Heat pump** from 1,600 W to 2,000 W | Both the heat pump bar and the appliance stack update. Appliance demand goes from 4,000 W to 4,400 W. The 5,500 W demand guide stays put. |
| Move **Phase L2** from 900 W to −600 W | Its segment moves to the right of zero on the reversed Stack. Net grid exchange changes from 550 W import to 950 W export. |
| Raise **Rooftop solar** from 12.6 to 18.6 kWh | Solar's share grows from 63% to about 72%. The Stack stays full width and its total changes from 20.0 to 26.0 kWh. |
| Set **NAS capacity** to 1,500 GB | Used space stays at 1,350 GB, Available shrinks from 650 to 150 GB, and the 80% expansion guide now sits below the used amount. |

While editing the dashboard, open **Household electricity → Edit → Bars**. Expand **Appliance demand** to change a component's source or Paint, then reorder the Entity and Stack rows with the bar handles. In **Home server → Edit → Bars → NAS storage**, explore **Capacity**, **Displayed quantity**, **Components** and **Layout**. For a fixed-capacity experiment, change both the positive Capacity and the Scale maximum to the same fixed number. To continue controlling both together from the dashboard, restore their **Showcase NAS Capacity** entity source.

The helper values return to their listed defaults when Home Assistant restarts. To restore the original card configurations, paste the supplied YAML back into this showcase dashboard.
