# Bellwater · The Roads That Forgot Their Names

Release 0.4.0 opens Briarwood. Two of the 19 planned regional connections are now playable. The living arch is a shortcut within the Mossbank–Briarwood connection. The local trails and cottage doors connect maps within their regions.

| No. | Region | Stable ID |
| --- | --- | --- |
| 01 | Mossbank Valley | `mossbank_valley` |
| 02 | Lanternfen | `lanternfen` |
| 03 | Briarwood | `briarwood` |
| 04 | Coppercrags | `coppercrags` |
| 05 | Saffron Downs | `saffron_downs` |
| 06 | Gullsong Isles | `gullsong_isles` |
| 07 | Frostcap Reach | `frostcap_reach` |
| 08 | Emberwash | `emberwash` |
| 09 | Cloudstep | `cloudstep` |
| 10 | The Glasswild | `glasswild` |
| 11 | Moonreef | `moonreef` |
| 12 | Starfall Isle | `starfall_isle` |

| Mode | Reserved connections |
| --- | --- |
| Road | **01–03 open**, 01–04, 01–05, 02–10, 02–08, 03–04, 03–07 |
| Ferry | **01–02 open**, 02–06, 05–12, 06–11, 08–11, 10–06, 11–12 |
| Tunnel | 04–07, 05–08 |
| Sky lift | 04–09, 07–09, 09–10 |

## Foxglove Lane and the living arch

`world.json` loads `briarwood.json` after Lanternfen. Region 03 uses `briarwood` for its ID and discovery flag and `foxglove` for its hub. Foxglove Lane pairs `foxglove_lane` with `foxglove_return`. The trail continues through Fernbell Trail and on to the Walking Grove. It also provides the return route before the arch opens. Hollow Oak, Nestbridge, the full dungeons and Coppercrags remain plans.

Each connection uses two `kind: "door"` exits with matching `mode`, reciprocal `reverse` IDs, distinct triggers, a safe `land` tile and arrival `face`. Road crossings between regions ask for consent, and local trails use ordinary walking. The route planner compares walking distance to triggers and from landings. Leave a safe main trail independent of shortcuts.

The server publishes the tile-to-condition table with the map data. Lanternfen’s `g` tiles use `lantern`, the arch’s `a` tiles use `briarwood_arch`, and the grove bridge’s `b` tiles use `briarwood_bridge`. The arch opens with either Briarwood ending. Only **Stay by the stream** opens the bridge, and the southern trail remains available. Each gated exit declares the same `unlock` key as its trigger tile. If you add a condition, update the state-to-condition mapping in PHP and JavaScript and test the combinations with other unlocks.

## Edit Fernbell Trail in Tiled

Open `tiled/fernbell.tmj` in Tiled. Keep the map finite and orthogonal with 24 × 24 pixel tiles. Keep the embedded tileset linked to `fernbell-tiles.png`. Its six tiles from left to right are tree, grass, path, water, obstruction and spawn marker. Use one uncompressed integer tile layer named **Terrain**, followed by a point object layer named **Anchors**. A blank tile blocks walking.

Move anchors with Snap to Grid and keep their stable names. Names correspond to object or exit IDs in `briarwood.json`. `entry` is the recovery tile and the arrival from Foxglove. `grove_arrival` is the arrival from the Walking Grove. The map supplies anchor coordinates and terrain. Keep dialogue, encounter data, exit pairs and other story fields in the regional JSON. Save the JSON map as `tiled/fernbell.tmj`, or use **File → Export As** and choose the Tiled JSON map format. Choose CSV tile encoding with no compression if prompted. The converter uses the tileset’s `firstgid`, rejects tile transforms, and reports unsupported layers, offsets and misplaced points. [Tiled JSON map format](https://doc.mapeditor.org/en/stable/reference/json-map-format/) · [Global tile IDs](https://doc.mapeditor.org/en/stable/reference/global-tile-ids/)

From the checkout root, regenerate and verify the committed layout. Use XAMPP’s PHP path on Mac if PHP is absent from your shell.

```sh
php tiled/convert.php --write
php tiled/convert.php --check
php tests/tiled.php
php tests/regression.php
```

Review and commit changes to the source and generated JSON together. The converter validates the source before replacing the generated file. The game loads only `tiled/fernbell.generated.json` and merges coordinates by anchor ID. Players need no editor or build step. Foxglove and the Walking Grove are hand-authored.

The pilot verifies deterministic exports, moved points, malformed input, and live integration programmatically. Drawing the terrain and moving markers together can help with a larger region. Metadata by stable ID keeps story review readable, at the cost of regenerating a second file whenever the layout changes. For Coppercrags, use this approach for one large terrain map with many landmarks first. Keep quest and travel metadata in regional JSON. An editor round trip remains to be checked.

## Maps, companions and saves

- Mossbank’s exterior and cottages live in `world.json`. Its six house `anchor` tuples set their drawn locations and roof palettes. A room exit is marked `e`. `.`, `,`, `-`, `=`, `r`, `s`, `e`, and `+` are walkable. `#`, `x`, `~`, and `T` block walking. Reserve clear `+` tiles for indoor guide spawns. Give furniture and signs a walkable approach.
- Exterior or interior classification chooses framing and spawn rules. The art theme chooses scenery. Draw repeatable terrain and fixtures into the scenery cache. Draw stateful signs, gate lights and dedications over the cache, using the shared snapshot.
- Put story objects in the map, companion definitions in the catalog, and personal first meetings in the save. Keep existing species indices stable. A new region can append entries through `companions`. Each entry has a stable key, a species tuple, a habitat and a hint. Place an encounter with `speciesKey` to resolve it to the current numeric index. Exercise its field, portrait, encounter and follower artwork. Set `encounter: "friendly"` on a species that uses personal intent and trust turns. Encounters default to the original rhythm mode.
- Exits and quests use confirmed actor position, map, round and location counter. Put shared mutations inside the existing SQLite transaction. Keep the world definition outside the save and state poll. Make data migrations repeatable and preserve valid coordinates.
