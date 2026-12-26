# Stacked Bars, Ranges and Universal Legend

**For a guided tour, start with [A day at home](../../docs/a-day-at-home.md).** Its [eight-view dashboard](sensor-bar-card-plus-at-home.yaml) uses the same [household package](../packages/sensor_bar_card_plus_v112_showcase_package.yaml) as this development showcase. Install the package once. The two dashboards share their sliders. Use the checks below for detailed behavior and upgrades of the existing showcase.

## Upgrade a UI-managed dashboard for Assignment 243

Use the development Home Assistant instance. The existing A237–A239 showcase package supplies every helper and template sensor for this update. Keep the current slider values. No package edit or Home Assistant restart is needed.

1. Back up the current dashboard in **Home Energy & Storage → Edit dashboard → ⋮ → Raw configuration editor**. Copy its complete YAML somewhere safe, then close the editor without saving. Keep the previous three resource files together for rollback.
2. In the existing development resource directory, replace `sensor-bar-card-plus-editor.js` and `sensor-bar-card-plus-seasonal.js` first, then `sensor-bar-card-plus.js`. Take all three files from the same [dist directory](../../dist/). Keep a single JavaScript module registration for the core. Refresh the existing resource's cache key if needed and reload the frontend before editing.
3. Return to the **Raw configuration editor**. Open the [updated showcase YAML](sensor-bar-card-plus-v1.12-showcase.yaml). Copy the complete final view from the line `  - title: Ranges` through the end of the file. In your saved dashboard, replace just that item under `views:`, stopping before the next view at the same indentation. Keep **Overview** and any other views. If you have local changes in Ranges, merge the **Living room**, **Temperature guides** and **Grid balancing** Cards and the two nearby instruction blocks instead.
4. Save, leave edit mode and open **Ranges**. Expect seven Living room bars with one Heating limits entry, a Temperature guides Card with four Marker entries and Grid balancing open in Details. Overview picks up the new controls from the resource. To undo the upgrade, restore the saved YAML and the previous matching trio, companions first, then refresh.

For a showcase older than A237, load the [current package](../packages/sensor_bar_card_plus_v112_showcase_package.yaml) using the installation steps below. Preserve local changes and append the Ranges view if it is missing. The added inputs for that view are `room_temperature`, `heating_low` and `heating_high` with the `sbcp_v112_` prefix, plus **Showcase Room Temperature**.

## Evaluate the Universal Legend

| Try this | What you should see |
|---|---|
| In **Temperature guides**, move the lower and upper limits. Choose **Details**. | Start heating tracks the lower helper. Stop heating tracks the upper sensor Attribute. Peak and Floor show their 15-minute windows and update from Recorder when available. |
| Edit that Card. In **Bars → Living room**, change **Legend** from On to Automatic, then back to On. In **Layout**, set the Card Legend to Off and cancel. | The marker-only Legend disappears on Automatic, returns on On, and disappears under Card Off. Cancel restores the saved settings. Try saving a different starting mode, reopening and restoring Automatic. |
| In **Living room**, check **Bars** for the three blue rows. | Filled bar uses Automatic. Both Needle bars are Off. All three still paint the same band. Only Filled bar contributes Heating limits. |
| In **Grid balancing**, hover or keyboard-focus **Near balance** under Net exchange, then move away. Tap its name twice. | The gold outline comes in front of purple Meter tolerance and the normal order returns. Tapping pins and clears the selection. The matching Range on the other bar stays independent. |
| Hide a Range and the Import guide with their **Visible** buttons. Switch to **Compact**, collapse, move a slider and reopen **Details**. | Hidden status survives and readings stay live. The second tap on each status restores that item. |
| Start at L1 = 1,100 W, L2 = 900 W and L3 = −1,450 W. Tap L2's status three times. | Hidden leaves a gap and 550 W net. Excluded closes the gap and changes the Stack to −350 W while Net exchange remains 550 W. Visible restores it. Check overall and both side quantities. |
| At those same readings, exclude L2 again, hide Meter tolerance and the Import guide, then fold **Grid balancing** in Details. Visit Overview, come back and reload. | The Legend stays folded. The Stack reads −350 W on return. Reopen it to see Details with 28% Overall, 24% Positive and 32% Negative utilization. The two guides remain hidden. Restore all three entries with their status buttons. |
| Switch to Compact, close and reopen the browser, then try Details in the Editor preview and cancel. | The dashboard keeps Compact. Each Card remembers its own choices. Try the same view on a desktop and a touchscreen to compare row heights. |
| In **Grid balancing**, set L1 to 1,100 W, L2 to 750 W and L3 to 0 W. Then change L3 to −900 W. | With 9,000 W combined capacity, Overall starts at 7,150 W Available and 21% utilization. Positive shows 41% and Negative 0%. After the change, Overall rises to 31% while net exchange falls to 950 W. Positive stays at 41% and Negative rises to 20%. |
| Open **Details** on **Home server** in Overview and cycle Available. Repeat with a source on **Where today's energy came from**. | Removing the Available segment leaves the NAS figures intact. Hiding a proportional source reserves its share. Excluding it redistributes the width among the remaining sources. |
| Use Tab, Enter, Space and Escape. Repeat at phone width, with touch and both themes. | Focus is visible, Escape returns it to Legend and closed previews count the entries that do not fit. Legend interactions leave saved YAML unchanged. |

## Install on development Home Assistant

1. Copy the [showcase package](../packages/sensor_bar_card_plus_v112_showcase_package.yaml) into the development instance's existing packages directory, typically `/config/packages/`. If packages are new to that instance, add `packages: !include_dir_named packages` under its existing `homeassistant:` key in `configuration.yaml`. Check the configuration and restart the development instance to load the helpers and sensors. The package can run alongside the existing Playground. [Home Assistant packages](https://www.home-assistant.io/docs/configuration/packages/)
2. Use the existing development SBCP resource if it already serves the matching candidate. If the development instance needs the candidate, copy the three matching files from [dist](../../dist/) into its dedicated development resource directory, with both companions alongside the core. Register only `sensor-bar-card-plus.js` as a JavaScript module and reload the development page. Home Assistant loads dashboard resources across dashboards, so use an instance that can load the development core by itself. [SBCP development resource instructions](../../CONTRIBUTING.md#source-and-generated-bundles)
3. In **Settings → Dashboards → Add dashboard → New dashboard from scratch**, create **Home Energy & Storage**. Open the new dashboard, choose **Edit dashboard → ⋮ → Raw configuration editor**, paste the entire [showcase dashboard YAML](sensor-bar-card-plus-v1.12-showcase.yaml), then save. A dashboard created this way supports saving Visual Editor changes. [Home Assistant dashboards](https://www.home-assistant.io/dashboards/dashboards/#creating-a-new-dashboard)

## Evaluate Card Ranges

On a fresh single-Entity Card, choose Band gradient and leave Needle unconfigured. Open **Ranges → Add Range**. Check the 25%–75% outline, the tracking Needle and the unchanged gradient. In Range Paint check that Opacity contains 0. Clear it and use the down arrow from the 100 hint. The first step should give 99. Cancel and reopen to check that the original Card is unchanged.

Try the Visual Editor on a copy of **Living room**. Open the Card’s **Ranges** and change the upper Attribute. Check the three heating bands in the preview. Under **Filled bar → Overrides → Ranges**, choose **Override**, then change that Range’s opacity. Only the first band should change. **Clear** hides it and **Inherit** restores the shared band. Cancel to leave the original settings intact.

On a copy of **Grid balancing**, open **Exchange by phase → Ranges**. Override the list and change the endpoints of **Near balance**. Check that the Stack updates and **Net exchange** keeps both its original intervals. Save and reopen the copy to verify the local settings.

| Try this in Ranges | Expected result |
| --- | --- |
| Start at 18 °C with limits of 19 and 23 °C. Move to 24 °C. | The same teal band stays visible on all three blue rows. Filled bar has no Needle. Full stays blue across the Scale. To value stops at the white Needle. |
| Move quickly from 24 to 18 to 21 °C. | The tracking edge and white Needle move together. The grey row follows its gold Needle without a Range. |
| Compare the transparent rows. | The 16–28 °C gradient uses the whole 14–30 °C Scale for colour placement. The next row has two overlapping Ranges from 22 to 23 °C. Night comfort below shows only a purple outline over its blue fill. |
| Set Lower limit to 23 °C, then 25 °C. | All three heating bands disappear. The single Heating limits entry says **Invalid order**. The other Ranges stay visible. |
| Collapse the Legend. Set Lower limit to 20 °C and Upper limit to 26 °C. Reopen it. | The preview stays closed as all three bands return. Heating limits now shows 20–26 °C from the helper and sensor Attribute. |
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
