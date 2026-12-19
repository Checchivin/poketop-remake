# Bellwater · The Roads That Forgot Their Names

Release 0.3.0 opens Mossbank Valley and Lanternfen. The Bell Ferry is the first of 19 planned connections between regions. The walks inside Lanternfen and the cottage doors connect maps within their regions.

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
| Road | 01–03, 01–04, 01–05, 02–10, 02–08, 03–04, 03–07 |
| Ferry | **01–02 open**, 02–06, 05–12, 06–11, 08–11, 10–06, 11–12 |
| Tunnel | 04–07, 05–08 |
| Sky lift | 04–09, 07–09, 09–10 |

## Add Foxglove Lane when Briarwood is playable

1. Add `briarwood.json` to `world.json` under `regionFiles`. Give the region its reserved ID and number. Copy the structure of `lanternfen.json` and author a playable arrival map. Provide a lowercase-letter ID, name, `type`, `theme`, rectangular collision grid, objects, doors, and an explicit reachable `entry`. The region’s `hub` is the arrival map. If the region has a discovery, store its key in the region definition and chart it after discovery.
2. Add a `kind: "door"`, `mode: "road"` exit in Mossbank using a unique ID such as `foxglove_lane`. Give it its own marked trigger, destination `to`, safe arrival tile `land`, facing `face`, and `reverse: "foxglove_return"`. Author `foxglove_return` in Briarwood with `reverse: "foxglove_lane"` and a separate, walkable landing in Mossbank. Walk the approaches from all eight starts and walk home from the new recovery entry.
3. Give the route and the new map a local art treatment in the Canvas renderer. Add the playable region to the atlas illustration, with its actual working links and labels. Run the world checks with the new map IDs, then verify the main quest, Find, the journal, and the pantry shortcut from the new arrival map.

Use the same pairing for two exits between the same maps. The route planner compares how far players must walk to each trigger and from each landing. A gated link needs matching `unlock` keys on both ends and a matching rule on the server and client. Lanternfen’s gates use `g` for a tile that becomes walkable with the Lanternfen stamp.

## Maps, companions and saves

- Mossbank’s exterior and cottages live in `world.json`. Its six house `anchor` tuples set their drawn locations and roof palettes. A room exit is marked `e`. `.`, `,`, `-`, `=`, `r`, `s`, `e`, and `+` are walkable. `#`, `x`, and `~` block walking. Reserve clear `+` tiles for indoor guide spawns. Give furniture and signs a walkable approach.
- Exterior or interior classification chooses framing and spawn rules. The art theme chooses scenery. Draw repeatable terrain and fixtures into the scenery cache. Draw stateful signs, gate lights and dedications over the cache, using the shared snapshot.
- Put story objects in the map, companion definitions in the catalog, and personal first meetings in the save. Keep existing species indices stable. A new region can append entries through `companions`. Each entry has a stable key, a species tuple, a habitat and a hint. Place an encounter with `speciesKey` to resolve it to the current numeric index. Exercise its field, portrait, duel and follower artwork.
- Exits and quests use confirmed actor position, map, round and location counter. Put shared mutations inside the existing SQLite transaction. Keep the world definition outside the save and state poll. Make data migrations repeatable and preserve valid coordinates.
