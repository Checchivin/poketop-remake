# Poketop 0.4.1 · The Village That Walked Away

Follow Foxglove Lane west from Mossbank in **Bellwater · The Roads That Forgot Their Names**. Help Pella find her walking house, befriend Thimble, and decide how the village travels. The road and the Bell Ferry are free from the first visit. All play works over your home network without internet access.

## Run in XAMPP

1. Use XAMPP with PHP 8.0 or later and PDO SQLite enabled. Put this checkout anywhere under Apache’s document root, such as `htdocs/games/poketop-remake`, and start Apache in the XAMPP control panel.
2. Open the folder URL with a trailing slash, for example `http://localhost/games/poketop-remake/`. Include your port if Apache uses one, such as `:8080`. The root of the checkout is the game. The browser loads its scripts, fonts, art, and audio locally.
3. Open `check.php` under that same URL on the host to check PHP, the configured save path, and independent in-memory trips through Scout Lodge, across the Bell Ferry and along Foxglove Lane. It leaves the family save unopened.
4. On the first visit, create the guide with a name and four-digit PIN. Choose **Players** for the table code and local address. On each other device on the same Wi-Fi, open the host computer’s LAN address with the same port and folder, choose **New player**, and enter the code. Allow Apache through the host firewall on the home network if needed. To return, use **Sign in** with the saved name and PIN. The table has eight slots including the guide.

Use the arrows, WASD, the touch pad or tap a floor tile to move. Tap a doorway, use the nearby gold button, or press **E** to enter or leave. **Map** opens Here, Region and World views. **Journal**, **Players → Find**, and **Bag → Visit pantry** can guide an explorer between maps. The Bell Ferry asks for **Board** or **Stay here**. Roads that cross a region boundary ask for **Cross** or **Stay here**, including on an automatic route. Press **Esc** or start walking in another direction to cancel a route. A refresh resumes at the last confirmed tile. The speaker button remembers its setting on each browser. Dialogs offer **Read with me** when the device has a local English voice.

### If the valley does not load

On the host computer, open `check.php` under the game's localhost URL, keeping the same folder and port. For example, `http://localhost/github/poketop-remake/check.php` checks the copy under `htdocs/github/poketop-remake`. Confirm that the folder Apache serves contains `index.html`, `storage.php` and the complete release. A second copy or an extra folder from a ZIP can make the URL point to a different release.

The runtime world files sit alongside `storage.php` in this layout.

```text
poketop-remake/
├── world.json
├── lanternfen.json
├── briarwood.json
└── tiled/
    └── fernbell.generated.json
```

Use the filename in the setup message. Restore a missing or damaged file from the matching release and keep the `tiled` folder intact. For a read error, check that Apache can read that file and traverse its parent folders. On the reported Mac, `tiled/fernbell.generated.json` was owner-only. `chmod 644 tiled/fernbell.generated.json` from the game folder gave Apache read access without changing the file contents. XAMPP’s `xamppfiles/logs/php_error_log` or `xamppfiles/logs/error_log` can show the operating system’s reason.

The setup page uses an in-memory game. Once it says **Ready to play**, select **Try again** on the game page or refresh. The generated Fernbell file is included with the release. Authors who edit `tiled/fernbell.tmj` can run `php tiled/convert.php --write` and `php tiled/convert.php --check` from the game folder. The converter gives its published file read permissions for Apache. Release 0.4.1 uses the existing schema 4 save and reference shelf.

## Save location, backup and rollback

- The Mac default is `/Users/Shared/Poketop-XAMPP/mossbank.sqlite3`. On other platforms the save is in `Poketop-XAMPP/mossbank.sqlite3` beside the document root. An existing absolute `POKETOP_SAVE` override continues to take precedence. Keep that file outside the served tree. Apache needs write access to its directory and the file so SQLite can commit updates.
- Stop Apache before changing releases. Copy the save and any SQLite sidecar files next to it to a private backup location outside the document root. Keep the previous release’s files as well. Start this release with the same save configuration. Signing in or resuming an authenticated session upgrades outdoor-only, schema 2 and schema 3 saves to schema 4 in one SQLite transaction. Existing explorers keep their names, PINs, sessions, pending rhythm turns, supplies, locations, friendships, stamps and quest progress. The separate reference shelf keeps its saved comparisons and settings. Old locations default to Mossbank. Invalid positions recover on their map, and an unknown map returns the explorer to camp. Previously owned companions with no first-meeting record say “Already a friend.” The next load leaves migrated data intact.
- To roll back, stop Apache, keep a separate copy of the upgraded save and any sidecars, and restore both the prior release and its matching pre-upgrade backup. Any play since the backup stays in the upgraded copy. Restart Apache and refresh all devices after changing releases.
- For development and demonstrations, set `POKETOP_SAVE` to a fresh disposable file outside the document root. The automated PHP suites use disposable files. The guide’s shelf reads the current session from the game save and writes only its separate reference file.

## Guide’s Reference Shelf

Open **Guide desk → Reference shelf**. Online lookups start off for each save. Choose one of your own Bellwater friends, enter a whole number from 1 to 151, and select **Look up**. The shelf checks its local cache first. An explicit miss or **Refresh from PokéAPI** can make one request if online lookups are on. Enabling the setting, switching Red/Blue and Yellow, switching friends, saving, and viewing a saved copy work without contacting PokéAPI.

**Save comparison** asks you to confirm the preview and Bellwater friend. A saved copy retains its own retrieval time and levels even when you refresh the preview. **Try a question** uses your own Bellwater collection and reveals the answer when asked. The shelf belongs to the guide and stays separate from the game’s Friends cards, journal and rewards.

An online lookup sends an HTTPS GET from the XAMPP host to `https://pokeapi.co/api/v2/pokemon/<number>/`. PokéAPI receives the selected number in the path and standard connection metadata such as the host’s public IP. The host sends `Accept: application/json` and `User-Agent: Poketop-Reference/0.4.1`. cURL adds the usual host and encoding headers. Explorer names, PINs, session keys, table codes, Bellwater friend keys, and typed input outside an explicit lookup stay local. The shelf stores the returned name and number, source URL, API version 2, local format version 1, UTC retrieval time, and the two sets of reported level-up moves. Its local cache follows the fair-use guidance, and its two tables use each move’s own version detail. [PokéAPI fair-use policy](https://pokeapi.co/v2#fair-use-policy) · [Pokémon resource](https://pokeapi.co/v2#pokemon) · [Move version fields](https://pokeapi.co/v2#pokemonmoveversion-type)

### Optional PHP cURL and local storage

On the host, open `check.php` to see whether Apache has PHP cURL. If you want online lookups, enable the cURL extension for the PHP build used by XAMPP Apache in its `php.ini` and restart Apache. If the bundled module is disabled on Windows, look for `extension=curl` in Apache’s PHP configuration. The game, the local question, cached previews and saved comparisons work without cURL. [PHP cURL installation](https://www.php.net/manual/en/curl.installation.php)

The shelf uses the full save path plus `.references.sqlite3`. For example, `mossbank.sqlite3` uses `mossbank.sqlite3.references.sqlite3` in the same private directory. Each configured save has its own file. Keep it outside the served tree. To back it up, stop Apache and copy that file and any SQLite sidecars alongside it separately from the game backup. To remove it from the host, use **Clear all references**, or stop Apache and remove just the reference file and its sidecars. Clear all removes saved copies and previews and turns lookups off. **Remove saved comparison** leaves that number’s cached preview available.

### Five-minute offline family check

1. With the host online, open the shelf as the guide, enable lookups, and preview one number. Try both versions and save it beside a Bellwater friend.
2. Turn lookups off and disconnect internet access while leaving home Wi-Fi up. Sign the guide out and back in. Open the shelf and find the saved comparison.
3. On the child’s device, open **Friends** while someone else in the party earns a story friend or discovers Lanternfen. The friend count, gift card or habitat should update in place.
4. Take the ferry to Lanternfen and finish the hut lamps if they are still open. Visit Wick and choose **Walk with Wick** once befriended.
5. Take the ferry home and visit Pip’s pantry. The guide can reopen the saved comparison and reveal a **Try a question** answer during the outing.

## Five-minute Briarwood playtest

Start at Scout Mae. On two devices, let the adult and child control their own explorers. For solo play use the copy of the clue at Pella’s doorstep.

1. The adult walks into **Seed Library** while the child chooses **Journal → Follow the Briarwood clue**. Read the western sign, follow Foxglove Lane and choose **Cross**. The adult sees Briarwood appear in **Map → World** while staying in the library.
2. Find **Pella** on her empty doorstep. Take the bell and watch the three petals light up. The adult reads the pressed leaf in the library and saves its clue. The child can read it in the **Journal**.
3. Follow the local trail to **Fernbell Trail**. Look for the bell-shaped flower, then compare the stump and stream prints. Pair four large prints with four little prints and count the two little ones left over. This is a good first stopping point.
4. For the full **10–15 minute outing**, take the stream trail to the grove, find the boots and ring the bell for the **Root Choir**. Preview both choices together, confirm one, and check the stamp and the living arch from both devices. Try **Bag → Visit pantry** through the arch.
5. Visit **Thimble** on Fernbell Trail whenever you like. Catch falling seeds with Guard and hum when Thimble listens. Two kind replies also work. Refresh mid-turn to see the same intent, then choose **Walk with Thimble** after the friendship.

**Gather** brings everyone back to camp, including explorers who are signed out. **Replay story** keeps Briarwood’s clues, ending, stamp, and arch, along with the lantern outcome and first-meeting history. It restarts the original story and reopens The Missing Beat while retaining its stamp. Each explorer can track a different story in the journal.

### Lanternfen playtest

Start near Scout Mae. The parent and child each control their own explorer.

1. The parent goes to **Seed Library**. The child uses **Journal → Follow the lantern clue** to find Boatman Sol. If Sol needs help, his **Help Sol** choice still opens the eight-crate puzzle. Read the blank ticket and walk to the marked boarding pier.
2. Choose **Board** and show the parent **Map → World** on their own screen. Lanternfen appears as the child arrives. The parent can stay in the library while the child walks to Nella.
3. Let the child read the signs by the bell, boat and net. Choose the sign by the net. **Reedcross** appears on both docks and in the party’s atlas.
4. Follow the plank trail to the **Lamp Keeper’s Hut**. The parent can read the lantern note from Mossbank’s Boat House, or choose **Players → Find**, then **Board** to join the child. Count two glowing lamps and light three more.
5. Choose the snail nest or the night boat. Both explorers get the Lanternfen stamp and can see their choice in the journal. Refresh in the hut, then use **Bag → Visit pantry**. Look for the shorter lantern path on the return trip.

For a **10–15 minute outing**, let the child explore both trails, befriend Wick on Firefly Boardwalk, practice the lamps again, and stop at Scout Lodge for the letter pointing to Foxglove Lane. Then pick up the unfinished Mossbank story. **Gather** keeps all progress. **Replay story** resets the original story and reopens The Missing Beat while retaining its stamp. The lantern clues, ending, shortcut and stamp stay earned. Each explorer can change their tracked story in the journal. The choice is saved on that browser.

## Regression checks

Run these checks from the checkout root on Mac.

```sh
/Applications/XAMPP/xamppfiles/bin/php tests/regression.php
/Applications/XAMPP/xamppfiles/bin/php tests/references.php
/Applications/XAMPP/xamppfiles/bin/php tiled/convert.php --check
/Applications/XAMPP/xamppfiles/bin/php tests/tiled.php
/Applications/XAMPP/xamppfiles/bin/php tests/world-loading.php
(for file in *.php tests/*.php tiled/*.php; do /Applications/XAMPP/xamppfiles/bin/php -l "$file" || exit; done)
(for file in *.js; do node --check "$file" || exit; done)
git diff --check
```

Use `php` in place of XAMPP’s absolute PHP path on platforms where the configured PHP is already on the command line. The suite covers all thirteen maps, all eight starts, the six shortcut and bridge states, the original campaign and music quest, both lantern and Briarwood endings, first meetings, friendship turns, independent travel, and old saves reopened after migration. Its races use two PHP processes and one disposable SQLite database. PHP test entry points return 404 over HTTP.

The world-loading test copies its runtime files to a temporary folder and gives each request a fresh PHP process. It checks missing, unreadable, malformed and wrong-shaped files, clean errors, and recovery without changing or creating a save on failure.

### Browser regression and screenshots

The browser regression uses Node 24 and a disposable Chrome profile. These are development tools. Run it against a game on loopback with a fresh `POKETOP_SAVE` file. The runner checks that `check.php` reports the exact supplied path and that the table is empty before it creates test players.

For example, serve the checkout on port 18920 using XAMPP Apache. Set `POKETOP_SAVE` to a temporary file in the test instance, such as with Apache’s `SetEnv POKETOP_SAVE /private/tmp/poketop-release-040/game.sqlite3`. Start Chrome in another terminal.

```sh
test_profile=$(mktemp -d)
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless \
  --remote-debugging-port=18921 --remote-debugging-address=127.0.0.1 \
  --user-data-dir="$test_profile" --no-first-run --disable-background-networking about:blank
```

For the short startup scenario, use the extra `startup` mode. It injects one failed world response into a disposable browser session, tries again, and then checks two separate players on the road through Foxglove and Fernbell Trail. This example serves the checkout under `/github/poketop-remake/` on the isolated host with `POKETOP_SAVE` set to the disposable path below.

```sh
/Applications/XAMPP/xamppfiles/bin/php tests/browser.php \
  'http://127.0.0.1:18920/github/poketop-remake/' \
  /private/tmp/poketop-release-041/startup.sqlite3 /private/tmp/poketop-release-041/captures 18921 startup
```

Run the browser test with the local folder URL and disposable save configured on your host.

```sh
/Applications/XAMPP/xamppfiles/bin/php tests/browser.php \
  'http://127.0.0.1:18920/Game%20Mossbank/' \
  /private/tmp/poketop-release-040/game.sqlite3 /private/tmp/poketop-release-040/captures 18921
```

Use a separate disposable save for each campaign variant. The second variant takes the ferry round trip before visiting Scout Mae. Both verify Sol’s **Help Sol** choice and finish all three Mossbank quests.

```sh
php_xampp=/Applications/XAMPP/xamppfiles/bin/php
test_data=/private/tmp/poketop-release-040
"$php_xampp" tests/browser.php 'http://127.0.0.1:18920/Before%20Mossbank/' \
  "$test_data/before.sqlite3" "$test_data/captures" 18921 campaign-before
"$php_xampp" tests/browser.php 'http://127.0.0.1:18920/After%20Mossbank/' \
  "$test_data/after.sqlite3" "$test_data/captures" 18921 campaign-after
```

The reference suite validates exact fixture rows, authorization, cache lifecycle, separate saves and unchanged game rows. Its PHP process races cover pending fetches, expiry, disable and re-enable, clear and re-enable, and logout.

### Reference browser scenario

Use a fresh disposable save for each mode. The `reference` mode requires a fake transport scoped to its loopback Apache test alias. The normal game endpoint has no fixture switch. Generate the prepend file outside the document root from the CLI.

```sh
/Applications/XAMPP/xamppfiles/bin/php tests/reference-browser-fixture.php \
  > /private/tmp/poketop-release-040/reference-prepend.php
```

In the isolated test Apache configuration, use your checkout path in the alias and enable the prepend only for that alias’s reference endpoint.

```apache
Alias "/Fixture Mossbank/" "/Applications/XAMPP/xamppfiles/htdocs/github/poketop-remake/"
<Location "/Fixture Mossbank/">
    SetEnv POKETOP_SAVE /private/tmp/poketop-release-040/fixture.sqlite3
</Location>
<Location "/Fixture Mossbank/references.php">
    php_value auto_prepend_file "/private/tmp/poketop-release-040/reference-prepend.php"
</Location>
```

```sh
/Applications/XAMPP/xamppfiles/bin/php tests/browser.php \
  'http://127.0.0.1:18920/Fixture%20Mossbank/' \
  /private/tmp/poketop-release-040/fixture.sqlite3 /private/tmp/poketop-release-040/captures 18921 reference
```

The runner verifies the fixture before enabling lookups. The automated fixture suite needs only loopback networking. The screenshots below show invented fixture data. The 0.3.1 live check used the normal endpoint and retrieved #9, Blastoise, with both Red/Blue and Yellow groups on XAMPP. It turned online lookups off afterward.

```sh
/Applications/XAMPP/xamppfiles/bin/php tests/browser.php \
  'http://127.0.0.1:18920/Live%20Mossbank/' \
  /private/tmp/poketop-release-040/live.sqlite3 /private/tmp/poketop-release-040/captures 18921 reference-live
```

| Reference scene | In-game screenshot |
| --- | --- |
| Preview beside a Bellwater card | [Comparison](docs/screenshots/references/comparison.png) |
| Saved record after signing back in | [Offline shelf](docs/screenshots/references/offline-shelf.png) |
| The child’s original collection | [Friends](docs/screenshots/references/child-friends.png) |

| Scene | In-game screenshot |
| --- | --- |
| World atlas after the first landing | [Desktop](docs/screenshots/lanternfen/bellwater-atlas.png) · [Portrait phone](docs/screenshots/lanternfen/bellwater-phone.png) |
| Lanternfen’s dock | [Reedcross](docs/screenshots/lanternfen/reedcross-dock.png) |
| Five lanterns | [Lamp Keeper’s Hut](docs/screenshots/lanternfen/lamp-keeper-puzzle.png) |
| Shared lantern outcome | [Lanternfen stamp](docs/screenshots/lanternfen/lanternfen-ending.png) |
| Wick | [Firefly Boardwalk](docs/screenshots/lanternfen/wick-boardwalk.png) |

### Briarwood browser scenario

In the isolated Apache configuration, duplicate the fixture alias and its two location blocks as `/Briarwood Mossbank/`. Keep the same prepend script for that alias’s reference endpoint and give the alias its own empty disposable save. Run the Chrome modes in sequence.

```sh
/Applications/XAMPP/xamppfiles/bin/php tests/browser.php \
  'http://127.0.0.1:18920/Briarwood%20Mossbank/' \
  /private/tmp/poketop-release-040/briarwood.sqlite3 /private/tmp/poketop-release-040/captures 18921 briarwood
```

The scenario uses separate browser sessions, the Seed Library clue, regional consent, a delayed crossing, Thimble’s turns, a cached fixture comparison and a live atlas update during the grove’s ending. The runner checks that browser requests stay on the game’s origin in every mode.

| Briarwood scene | In-game screenshot |
| --- | --- |
| Pella’s empty doorstep | [Foxglove](docs/screenshots/briarwood/foxglove.png) |
| Four matched pairs and two extra prints | [Footprint puzzle](docs/screenshots/briarwood/footprint-puzzle.png) |
| Thimble’s first turn | [Falling-seeds intent](docs/screenshots/briarwood/thimble-intent.png) |
| The new way home | [Restored arch](docs/screenshots/briarwood/restored-arch.png) |
| All three regions | [Bellwater atlas](docs/screenshots/briarwood/three-region-atlas.png) |

### Verified for 0.4.1

The host's `http://localhost/github/poketop-remake/check.php` reproduced the Fernbell read error and reached **Ready to play** after the targeted permission repair. The PHP, Tiled, and startup fixture tests passed. On a separate XAMPP instance with disposable saves, the `startup`, `briarwood`, `reference`, `campaign-before`, `campaign-after`, and default Chrome modes passed. An unreadable layout returned a 503 before SQLite opened a save, and retry after restoring access reopened an existing disposable table byte for byte. The reference modes used local fixtures.

### Verified for 0.4.0

The unmodified 0.3.1 PHP checks and four browser modes passed. For 0.4.0, PHP regression, reference and Tiled tests, syntax checks and `git diff --check` passed. The default, `campaign-before`, `campaign-after`, `reference` and `briarwood` browser modes passed on macOS with XAMPP Apache 2.4.56 and PHP 8.2.4, Node 24 and Chrome. The server used separate disposable saves on port 18920 with spaces in the URL folders. Chrome ran desktop, phone and tablet viewports with emulated touch, including portrait and landscape. Both Briarwood endings and the competing choices were exercised by the PHP suite, with **Stay by the stream** also played in Chrome. The reference browser tests used a local fixture. A Tiled editor round trip and checks on physical devices over home Wi-Fi with internet disconnected remain manual.

### Manual device checklist

- Join from a real phone and a second device on the same Wi-Fi, using the invitation’s LAN address, escaped folder and port. Turn off each device’s internet access while keeping the local Wi-Fi connection. Try optional local English read-aloud and listen for the stamp chime with sound enabled.
- Near a pier, hold a direction through crossing and release it. Check that the explorer waits for a new press on the other shore. Rotate and zoom on both devices. Open the atlas while the other explorer enters and exits the hut.
- Try the ending you did not choose on a separate disposable table. Verify the lit night boat or glowing snail tracks on both screens, including after refreshing. On another disposable table choose **Walk with the seasons** and look for roof lanterns and Mossbank’s seed cart. With the guide elsewhere, try narration, berries and a group roll.

## Authoring

See [the Bellwater region plan](docs/bellwater.md) for the twelve reserved regions, all 19 links, the two open regional connections, and the Fernbell Trail Tiled workflow.
